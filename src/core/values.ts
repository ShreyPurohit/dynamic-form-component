import type { AnyField, Condition } from "./types";

export type Values = Record<string, unknown>;

export const isRecord = (value: unknown): value is Values =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Own properties only, so submitted data cannot reach into the prototype. */
export const getOwn = (values: unknown, key: string): unknown =>
  isRecord(values) && Object.hasOwn(values, key) ? values[key] : undefined;

export const optionValue = (option: string | { value: string }) =>
  typeof option === "string" ? option : option.value;

export const optionLabel = (option: string | { label: string }) =>
  typeof option === "string" ? option : option.label;

/** Built-in types whose value is a string. */
const TEXT_LIKE = new Set([
  "text",
  "textarea",
  "email",
  "password",
  "url",
  "tel",
  "search",
  "date",
  "time",
  "datetime-local",
  "select",
  "radio",
]);

/** Marks a value whose type does not fit its field. */
export const INVALID = Symbol("invalid");

/** Turns a raw value into its submitted form: `undefined` when empty, INVALID when unusable. */
export const normalize = (field: AnyField, raw: unknown): unknown => {
  switch (field.type) {
    case "number": {
      if (raw === undefined || raw === null || raw === "") return undefined;
      const value =
        typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
      return typeof value === "number" && Number.isFinite(value)
        ? value
        : INVALID;
    }
    case "checkbox":
      if (raw === undefined || raw === null) return false;
      return typeof raw === "boolean" ? raw : INVALID;
    case "checkboxes":
      if (raw === undefined || raw === null) return [];
      return Array.isArray(raw) && raw.every((v) => typeof v === "string")
        ? [...new Set(raw)]
        : INVALID;
    default:
      if (raw === undefined || raw === null || raw === "") return undefined;
      return TEXT_LIKE.has(field.type) && typeof raw !== "string"
        ? INVALID
        : raw;
  }
};

/** The value a control starts with. Never `undefined`, so inputs stay controlled. */
export const getDefaultValue = (
  field: AnyField,
  override?: unknown,
): unknown => {
  const value = override === undefined ? field.defaultValue : override;
  switch (field.type) {
    case "group":
      return getDefaultValues(field.fields ?? [], value);
    case "list": {
      const rows = Array.isArray(value)
        ? value
        : Array.from({ length: field.minItems ?? 0 });
      return rows.map((row) => getDefaultValues(field.fields ?? [], row));
    }
    case "checkbox":
      return value ?? false;
    case "checkboxes":
      return Array.isArray(value) ? [...value] : [];
    case "number":
      return value ?? null;
    default:
      return value ?? (TEXT_LIKE.has(field.type) ? "" : null);
  }
};

export const getDefaultValues = (
  fields: readonly AnyField[],
  overrides?: unknown,
): Values =>
  Object.fromEntries(
    fields.map((field) => [
      field.name,
      getDefaultValue(field, getOwn(overrides, field.name)),
    ]),
  );

/** The fields and values of a form, group or list row, linked to the one around it. */
export interface Scope {
  fields: readonly AnyField[];
  values: unknown;
  parent?: Scope;
}

/** The scope that the field at `path` lives in, e.g. the second row for `links.1.url`. */
export const scopeAt = (
  fields: readonly AnyField[],
  values: unknown,
  path: string,
): Scope => {
  let scope: Scope = { fields, values };
  const segments = path.split(".").slice(0, -1);
  while (segments.length) {
    const name = segments.shift()!;
    const field = scope.fields.find((f) => f.name === name);
    let inner = getOwn(scope.values, name);
    if (field?.type === "list") {
      const index = Number(segments.shift());
      inner = Array.isArray(inner) ? inner[index] : undefined;
    }
    scope = { fields: field?.fields ?? [], values: inner, parent: scope };
  }
  return scope;
};

/** Finds the scope and field a condition or `matches` rule refers to. */
export const resolveField = (
  path: string,
  start: Scope,
):
  | { field: AnyField; scope: Scope; hiddenBy: [AnyField, Scope][] }
  | undefined => {
  const [head, ...rest] = path.split(".");
  let scope: Scope | undefined = start;
  while (scope && !scope.fields.some((f) => f.name === head)) {
    scope = scope.parent;
  }
  if (!scope) return undefined;
  let field = scope.fields.find((f) => f.name === head)!;
  const hiddenBy: [AnyField, Scope][] = [[field, scope]];
  for (const name of rest) {
    if (field.type !== "group") return undefined;
    scope = {
      fields: field.fields ?? [],
      values: getOwn(scope.values, field.name),
      parent: scope,
    };
    const next: AnyField | undefined = scope.fields.find(
      (f) => f.name === name,
    );
    if (!next) return undefined;
    field = next;
    hiddenBy.push([field, scope]);
  }
  return { field, scope, hiddenBy };
};

export const lookup = (
  path: string,
  start: Scope,
  seen: ReadonlySet<AnyField> = new Set(),
): unknown => {
  const target = resolveField(path, start);
  // A hidden field counts as empty, so hiding cascades to what depends on it.
  if (!target || !target.hiddenBy.every(([f, s]) => isVisible(f, s, seen))) {
    return undefined;
  }
  const value = normalize(
    target.field,
    getOwn(target.scope.values, target.field.name),
  );
  return value === INVALID ? undefined : value;
};

const isFilled = (value: unknown) =>
  Array.isArray(value)
    ? value.length > 0
    : value !== undefined && value !== null && value !== false && value !== "";

const evaluate = (
  condition: Condition,
  scope: Scope,
  seen: ReadonlySet<AnyField>,
): boolean => {
  if ("all" in condition) {
    return condition.all.every((c) => evaluate(c, scope, seen));
  }
  if ("any" in condition) {
    return condition.any.some((c) => evaluate(c, scope, seen));
  }
  if ("not" in condition) return !evaluate(condition.not, scope, seen);

  const { field, ...tests } = condition;
  const value = lookup(field, scope, seen);
  const comparable = value ?? null;
  const { min, max } = tests;
  const checks: boolean[] = [];
  if (tests.equals !== undefined) checks.push(comparable === tests.equals);
  if (tests.notEquals !== undefined)
    checks.push(comparable !== tests.notEquals);
  if (tests.in) checks.push(tests.in.includes(comparable as string));
  if (tests.includes !== undefined) {
    checks.push(Array.isArray(value) && value.includes(tests.includes));
  }
  if (min !== undefined) {
    checks.push(typeof value === typeof min && (value as typeof min) >= min);
  }
  if (max !== undefined) {
    checks.push(typeof value === typeof max && (value as typeof max) <= max);
  }
  return checks.length ? checks.every(Boolean) : isFilled(value);
};

export const isVisible = (
  field: AnyField,
  scope: Scope,
  seen: ReadonlySet<AnyField> = new Set(),
): boolean => {
  // Two fields that depend on each other: stop instead of looping forever.
  if (!field.showWhen || seen.has(field)) return true;
  return evaluate(field.showWhen, scope, new Set(seen).add(field));
};

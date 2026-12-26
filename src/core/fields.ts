import type { AnyField, BuiltInType, Condition, Field } from "./types";
import { isRecord, resolveField, type Scope } from "./values";

const BUILT_IN: Record<BuiltInType, true> = {
  text: true,
  textarea: true,
  email: true,
  password: true,
  url: true,
  tel: true,
  search: true,
  number: true,
  date: true,
  time: true,
  "datetime-local": true,
  select: true,
  radio: true,
  checkbox: true,
  checkboxes: true,
  group: true,
  list: true,
};

export const isBuiltInType = (type: string): type is BuiltInType =>
  Object.hasOwn(BUILT_IN, type);

const NAME = /^[A-Za-z_][\w-]*$/;
const RESERVED = new Set(["__proto__", "constructor", "prototype", "root"]);
const NUMBERS = ["minLength", "maxLength", "minItems", "maxItems"] as const;
const STRINGS = [
  "label",
  "description",
  "className",
  "placeholder",
  "matches",
  "autoComplete",
  "addLabel",
] as const;
const BOOLEANS = ["required", "disabled", "integer"] as const;

/** A mistake in a form's configuration. `path` says where, e.g. `fields[2].options`. */
export class FieldConfigError extends Error {
  constructor(
    readonly path: string,
    problem: string,
  ) {
    super(`${path}: ${problem}`);
    this.name = "FieldConfigError";
  }
}

const checked = new WeakSet<object>();

/** Throws a FieldConfigError if the fields are malformed. `types` limits the allowed field types. */
export function assertFields(
  input: unknown,
  types?: readonly string[],
): asserts input is readonly AnyField[] {
  if (!types && isObject(input) && checked.has(input)) return;
  check(input, "fields", types);
  checkReferences(input as readonly AnyField[], "fields");
  checked.add(input as object);
}

const isObject = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

const check = (input: unknown, path: string, types?: readonly string[]) => {
  const fail = (at: string, problem: string): never => {
    throw new FieldConfigError(at, problem);
  };
  if (!Array.isArray(input)) return fail(path, "must be an array");
  const names = new Set<string>();

  input.forEach((field: unknown, index) => {
    const at = `${path}[${index}]`;
    if (!isRecord(field)) return fail(at, "must be an object");
    const { name, type } = field;

    if (typeof name !== "string" || !NAME.test(name) || RESERVED.has(name)) {
      return fail(
        `${at}.name`,
        `${JSON.stringify(name)} is not a valid name. Use letters, digits, "_" and "-", starting with a letter or "_". For nested data, use a "group" field.`,
      );
    }
    if (names.has(name)) fail(`${at}.name`, `"${name}" is used twice`);
    names.add(name);

    if (typeof type !== "string") return fail(`${at}.type`, "must be a string");
    if (types && !isBuiltInType(type) && !types.includes(type)) {
      fail(`${at}.type`, `unknown field type "${type}"`);
    }

    for (const key of STRINGS) {
      if (field[key] !== undefined && typeof field[key] !== "string") {
        fail(`${at}.${key}`, "must be a string");
      }
    }
    for (const key of NUMBERS) {
      if (field[key] !== undefined && typeof field[key] !== "number") {
        fail(`${at}.${key}`, "must be a number");
      }
    }
    for (const key of BOOLEANS) {
      if (field[key] !== undefined && typeof field[key] !== "boolean") {
        fail(`${at}.${key}`, "must be true or false");
      }
    }
    if (
      field.messages !== undefined &&
      !(
        isRecord(field.messages) &&
        Object.values(field.messages).every((m) => typeof m === "string")
      )
    ) {
      fail(`${at}.messages`, "must be an object of strings");
    }
    if (typeof field.pattern === "string") {
      try {
        toRegExp(field.pattern);
      } catch {
        fail(`${at}.pattern`, "is not a valid regular expression");
      }
    }

    if (
      field.options !== undefined ||
      ["select", "radio", "checkboxes"].includes(type)
    ) {
      if (!Array.isArray(field.options)) {
        return fail(`${at}.options`, `must be an array for type "${type}"`);
      }
      field.options.forEach((option: unknown, i) => {
        const valid =
          typeof option === "string" ||
          (isRecord(option) &&
            typeof option.value === "string" &&
            typeof option.label === "string");
        if (!valid) {
          fail(`${at}.options[${i}]`, "must be a string or { value, label }");
        }
      });
    }
    if (type === "group" || type === "list") {
      check(field.fields, `${at}.fields`, types);
    }
    if (field.showWhen !== undefined) {
      checkCondition(field.showWhen, `${at}.showWhen`);
    }
  });
};

const checkCondition = (condition: unknown, path: string): void => {
  if (isRecord(condition)) {
    for (const key of ["all", "any"] as const) {
      const list = condition[key];
      if (Array.isArray(list)) {
        return list.forEach((c, i) =>
          checkCondition(c, `${path}.${key}[${i}]`),
        );
      }
    }
    if (condition.not !== undefined) {
      return checkCondition(condition.not, `${path}.not`);
    }
    if (typeof condition.field === "string") {
      if (condition.in !== undefined && !Array.isArray(condition.in)) {
        throw new FieldConfigError(`${path}.in`, "must be an array");
      }
      return;
    }
  }
  throw new FieldConfigError(path, 'needs "field", "all", "any" or "not"');
};

const conditionFields = (condition: Condition): string[] => {
  if ("all" in condition) return condition.all.flatMap(conditionFields);
  if ("any" in condition) return condition.any.flatMap(conditionFields);
  if ("not" in condition) return conditionFields(condition.not);
  return [condition.field];
};

const checkReferences = (
  fields: readonly AnyField[],
  path: string,
  parent?: Scope,
) => {
  const scope: Scope = { fields, values: {}, parent };
  fields.forEach((field, index) => {
    const at = `${path}[${index}]`;
    const references: [string, string][] = [
      ...(field.showWhen ? conditionFields(field.showWhen) : []).map(
        (name): [string, string] => ["showWhen", name],
      ),
      ...(field.matches
        ? [["matches", field.matches] as [string, string]]
        : []),
    ];
    for (const [key, name] of references) {
      if (!resolveField(name, scope)) {
        throw new FieldConfigError(
          `${at}.${key}`,
          `there is no field "${name}"`,
        );
      }
    }
    if (field.fields) checkReferences(field.fields, `${at}.fields`, scope);
  });
};

/** String patterns match the whole value, like the HTML `pattern` attribute. */
export const toRegExp = (pattern: string | RegExp): RegExp =>
  typeof pattern === "string"
    ? new RegExp(`^(?:${pattern})$`, "u")
    : // "g" and "y" make test() remember its position between calls.
      new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, ""));

/** Keeps the exact types of your fields so submitted data can be typed from them. */
export const defineFields = <const F extends readonly Field[]>(
  fields: F,
): F => {
  assertFields(fields);
  return fields;
};

/**
 * Checks fields that come from JSON, a CMS or a database, and throws a
 * FieldConfigError naming the exact problem. List custom field types in `types`.
 */
export const parseFields = <const T extends string = never>(
  json: unknown,
  { types = [] }: { types?: readonly T[] } = {},
): readonly Field<T>[] => {
  assertFields(json, types);
  return json as unknown as readonly Field<T>[];
};

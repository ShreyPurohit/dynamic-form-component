import { assertFields, toRegExp } from "./fields";
import type { StandardSchemaV1 } from "./standard-schema";
import type {
  AnyField,
  FormData,
  FormErrors,
  MessageContext,
  Messages,
  RuleName,
  ValidationResult,
} from "./types";
import {
  getOwn,
  INVALID,
  isRecord,
  isVisible,
  lookup,
  normalize,
  optionValue,
  resolveField,
  type Scope,
  type Values,
} from "./values";

/** Key for errors that belong to no visible field. */
export const FORM_ERROR = "$form";

const EMAIL =
  /^[\w.!#$%&'*+/=?^`{|}~-]+@[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?)+$/i;

const DATE_FORMATS: Record<string, RegExp> = {
  date: /^\d{4}-\d{2}-\d{2}$/,
  time: /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?$/,
  "datetime-local":
    /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?$/,
};

const isRealDate = (value: string) => {
  const day = value.slice(0, 10);
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day);
};

const items = (limit: unknown) => (limit === 1 ? "1 item" : `${limit} items`);
const characters = (limit: unknown) =>
  limit === 1 ? "1 character" : `${limit} characters`;

const DEFAULT_MESSAGES: Record<RuleName, (context: MessageContext) => string> =
  {
    required: ({ field, label }) =>
      field.type === "checkbox"
        ? `Tick "${label}" to continue`
        : ["select", "radio", "checkboxes"].includes(field.type)
          ? `Choose an option for ${label}`
          : `${label} is required`,
    type: ({ field, label }) =>
      field.type === "number"
        ? `${label} must be a number`
        : `${label} is not valid`,
    email: () => "Enter an email address like name@example.com",
    url: () => "Enter a full web address, starting with https://",
    option: ({ label }) => `Choose one of the options for ${label}`,
    minLength: ({ label, limit }) =>
      `${label} must have at least ${characters(limit)}`,
    maxLength: ({ label, limit }) =>
      `${label} must have at most ${characters(limit)}`,
    pattern: ({ label }) => `${label} is not in the right format`,
    matches: ({ label, limit }) => `${label} must match ${limit}`,
    min: ({ label, limit }) => `${label} must be ${limit} or more`,
    max: ({ label, limit }) => `${label} must be ${limit} or less`,
    integer: ({ label }) => `${label} must be a whole number`,
    minItems: ({ label, limit }) => `${label} needs at least ${items(limit)}`,
    maxItems: ({ label, limit }) => `${label} can have at most ${items(limit)}`,
  };

type Failure = [rule: RuleName, limit?: unknown];

const checkValue = (
  field: AnyField,
  value: unknown,
  scope: Scope,
): Failure | undefined => {
  if (value === INVALID) return ["type"];

  const empty =
    value === undefined ||
    value === false ||
    (Array.isArray(value) && value.length === 0);
  if (empty && field.required) return ["required"];

  if (
    Array.isArray(value) &&
    (field.type === "checkboxes" || field.type === "list")
  ) {
    const { minItems, maxItems } = field;
    // An untouched optional checkbox group is fine; a list's minimum always counts.
    if (
      minItems &&
      value.length < minItems &&
      (field.type === "list" || !empty)
    ) {
      return ["minItems", minItems];
    }
    if (maxItems !== undefined && value.length > maxItems) {
      return ["maxItems", maxItems];
    }
  }
  // Before the empty check: leaving "repeat password" blank is a mismatch too.
  if (field.matches && value !== lookup(field.matches, scope)) {
    return ["matches", labelOf(field.matches, scope)];
  }
  if (empty) return undefined;

  if (field.options) {
    const allowed = new Set(
      field.options
        .filter((o) => typeof o === "string" || !o.disabled)
        .map(optionValue),
    );
    const chosen = Array.isArray(value) ? value : [value];
    if (
      ["select", "radio", "checkboxes"].includes(field.type) &&
      !chosen.every((v) => allowed.has(v))
    ) {
      return ["option"];
    }
  }

  if (typeof value === "number") {
    if (field.integer && !Number.isInteger(value)) return ["integer"];
    if (typeof field.min === "number" && value < field.min) {
      return ["min", field.min];
    }
    if (typeof field.max === "number" && value > field.max) {
      return ["max", field.max];
    }
  }

  if (typeof value === "string") {
    const format = Object.hasOwn(DATE_FORMATS, field.type)
      ? DATE_FORMATS[field.type]
      : undefined;
    if (format) {
      if (
        !format.test(value) ||
        (field.type !== "time" && !isRealDate(value))
      ) {
        return ["type"];
      }
      // These formats sort alphabetically.
      if (typeof field.min === "string" && value < field.min) {
        return ["min", field.min];
      }
      if (typeof field.max === "string" && value > field.max) {
        return ["max", field.max];
      }
    }
    if (field.type === "email" && !EMAIL.test(value)) return ["email"];
    if (field.type === "url" && !/^https?:\/\/[^\s/]/i.test(value))
      return ["url"];
    if (field.minLength && value.length < field.minLength) {
      return ["minLength", field.minLength];
    }
    if (field.maxLength !== undefined && value.length > field.maxLength) {
      return ["maxLength", field.maxLength];
    }
    if (field.pattern && !toRegExp(field.pattern).test(value))
      return ["pattern"];
  }
  return undefined;
};

const labelOf = (path: string, scope: Scope): string =>
  resolveField(path, scope)?.field.label ?? path;

const message = (
  field: AnyField,
  [rule, limit]: Failure,
  messages?: Messages,
): string => {
  const context = { field, label: field.label ?? field.name, limit };
  const custom = field.messages?.[rule] ?? messages?.[rule];
  if (typeof custom === "string") return custom;
  return (custom ?? DEFAULT_MESSAGES[rule])(context);
};

interface Run {
  root: Values;
  messages?: Messages;
  errors: FormErrors;
  /** Paths of the fields that took part, to attach schema errors to. */
  paths: Set<string>;
}

const walk = (scope: Scope, prefix: string, run: Run): Values => {
  const output: Values = {};
  for (const field of scope.fields) {
    if (field.disabled || !isVisible(field, scope)) continue;
    const path = prefix + field.name;
    const raw = getOwn(scope.values, field.name);
    run.paths.add(path);

    if (field.type === "group") {
      if (raw !== undefined && raw !== null && !isRecord(raw)) {
        run.errors[path] = message(field, ["type"], run.messages);
        continue;
      }
      output[field.name] = walk(
        { fields: field.fields ?? [], values: raw, parent: scope },
        `${path}.`,
        run,
      );
      continue;
    }

    if (field.type === "list") {
      const rows = raw ?? [];
      if (!Array.isArray(rows) || !rows.every(isRecord)) {
        run.errors[path] = message(field, ["type"], run.messages);
        continue;
      }
      const failure = checkValue(field, rows, scope);
      if (failure) run.errors[path] = message(field, failure, run.messages);
      // Do not spend time on the rows of an oversized request.
      if (failure?.[0] === "maxItems") continue;
      output[field.name] = rows.map((row, index) =>
        walk(
          { fields: field.fields ?? [], values: row, parent: scope },
          `${path}.${index}.`,
          run,
        ),
      );
      continue;
    }

    const value = normalize(field, raw);
    const failure = checkValue(field, value, scope);
    if (failure) {
      run.errors[path] = message(field, failure, run.messages);
      continue;
    }
    if (value === undefined) continue;
    const problem = field.validate?.(value, run.root);
    if (problem) run.errors[path] = problem;
    output[field.name] = value;
  }
  return output;
};

export interface ValidateOptions<S> {
  /** Any Standard Schema (Zod, Valibot, ArkType…). Receives the cleaned data; its output is returned. */
  schema?: S;
  messages?: Messages;
}

/**
 * Checks `values` against `fields`, in the browser or on a server. On success,
 * `data` holds only visible, enabled, known fields; empty optional ones are left out.
 */
export const validateForm = async <
  const F extends readonly AnyField[],
  S extends StandardSchemaV1 | undefined = undefined,
>(
  fields: F,
  values: unknown,
  { schema, messages }: ValidateOptions<S> = {},
): Promise<ValidationResult<FormData<F, S>>> => {
  assertFields(fields);
  if (!isRecord(values)) {
    return {
      success: false,
      errors: { [FORM_ERROR]: "The form data is not valid" },
    };
  }
  const run: Run = { root: values, messages, errors: {}, paths: new Set() };
  let data: unknown = walk({ fields, values }, "", run);

  if (schema) {
    const result = await schema["~standard"].validate(data);
    if (result.issues) {
      for (const issue of result.issues) {
        const segments = (issue.path ?? []).map((segment) =>
          String(typeof segment === "object" ? segment.key : segment),
        );
        // Show the error on the closest field that is actually on screen.
        while (segments.length && !run.paths.has(segments.join("."))) {
          segments.pop();
        }
        const path = segments.join(".") || FORM_ERROR;
        if (!Object.hasOwn(run.errors, path)) run.errors[path] = issue.message;
      }
    } else {
      data = result.value;
    }
  }

  return Object.keys(run.errors).length
    ? { success: false, errors: run.errors }
    : { success: true, data: data as FormData<F, S> };
};

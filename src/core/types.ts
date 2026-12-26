import type { StandardSchemaV1 } from "./standard-schema";

type Scalar = string | number | boolean | null;

/** A plain-data rule deciding whether a field is shown. */
export type Condition =
  | {
      /** Name of a field in the same group or list row, or in any outer one. Use dots to reach into a group. */
      field: string;
      equals?: Scalar;
      notEquals?: Scalar;
      in?: readonly Scalar[];
      /** For `checkboxes`: the value that must be ticked. */
      includes?: string;
      /** Inclusive limits for `number`, `date`, `time` and `datetime-local` fields. */
      min?: number | string;
      max?: number | string;
    }
  | { all: readonly Condition[] }
  | { any: readonly Condition[] }
  | { not: Condition };

export type Option =
  string | { value: string; label: string; disabled?: boolean };

export type RuleName =
  | "required"
  | "type"
  | "email"
  | "url"
  | "option"
  | "minLength"
  | "maxLength"
  | "pattern"
  | "matches"
  | "min"
  | "max"
  | "integer"
  | "minItems"
  | "maxItems";

/** Returns an error message, or nothing when the value is fine. Only called for non-empty values. */
export type Validator<V> = (
  value: V,
  values: Record<string, unknown>,
) => string | false | null | undefined;

interface BaseField {
  /** Key in the submitted data. Letters, digits, `_` and `-`, starting with a letter or `_`. */
  name: string;
  label?: string;
  description?: string;
  className?: string;
  /** Hidden fields are neither validated nor submitted. */
  showWhen?: Condition;
  /** Replaces the default error messages of this field. */
  messages?: Partial<Record<RuleName, string>>;
}

interface ValueField<V> extends BaseField {
  required?: boolean;
  defaultValue?: V;
  placeholder?: string;
  /** Shown but not editable and, as in HTML, neither validated nor submitted. */
  disabled?: boolean;
  /** Not possible in JSON; use the plain rules there. */
  validate?: Validator<V>;
}

export type TextType =
  "text" | "textarea" | "email" | "password" | "url" | "tel" | "search";

export interface TextField extends ValueField<string> {
  type: TextType;
  minLength?: number;
  maxLength?: number;
  /** A string must match the whole value, like the HTML attribute. */
  pattern?: string | RegExp;
  /** Name of a field that must hold the same value, e.g. to confirm a password. */
  matches?: string;
  autoComplete?: string;
}

export interface NumberField extends ValueField<number> {
  type: "number";
  min?: number;
  max?: number;
  integer?: boolean;
}

export type DateType = "date" | "time" | "datetime-local";

export interface DateField extends ValueField<string> {
  type: DateType;
  min?: string;
  max?: string;
  autoComplete?: string;
}

export interface ChoiceField extends ValueField<string> {
  type: "select" | "radio";
  options: readonly Option[];
}

export interface CheckboxField extends ValueField<boolean> {
  type: "checkbox";
}

export interface CheckboxesField extends ValueField<readonly string[]> {
  type: "checkboxes";
  options: readonly Option[];
  minItems?: number;
  maxItems?: number;
}

export interface GroupField<Custom extends string = never> extends BaseField {
  type: "group";
  fields: readonly Field<Custom>[];
}

export interface ListField<Custom extends string = never> extends BaseField {
  type: "list";
  /** The fields of one row. */
  fields: readonly Field<Custom>[];
  defaultValue?: readonly Record<string, unknown>[];
  minItems?: number;
  maxItems?: number;
  addLabel?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface CustomField<T extends string> extends ValueField<any> {
  type: T;
  options?: readonly Option[];
  /** Free-form settings for your control. */
  props?: Record<string, unknown>;
}

export type Field<Custom extends string = never> =
  | TextField
  | NumberField
  | DateField
  | ChoiceField
  | CheckboxField
  | CheckboxesField
  | GroupField<Custom>
  | ListField<Custom>
  | ([Custom] extends [never] ? never : CustomField<Custom>);

export type BuiltInType = Field["type"];

/** Every field shape at once, for code that handles fields generically. */
export interface AnyField extends BaseField {
  type: string;
  required?: boolean;
  defaultValue?: unknown;
  placeholder?: string;
  disabled?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  validate?: Validator<any>;
  minLength?: number;
  maxLength?: number;
  pattern?: string | RegExp;
  matches?: string;
  autoComplete?: string;
  min?: number | string;
  max?: number | string;
  integer?: boolean;
  options?: readonly Option[];
  minItems?: number;
  maxItems?: number;
  fields?: readonly AnyField[];
  addLabel?: string;
  props?: Record<string, unknown>;
}

type Simplify<T> = { [K in keyof T]: T[K] } & {};

type OptionValue<F> = F extends { options: readonly (infer O)[] }
  ? O extends { value: infer V extends string }
    ? V
    : O extends string
      ? O
      : never
  : string;

/** `Custom` maps custom field types to the values they produce. */
type ValueOf<F, Custom> = F extends { type: infer T }
  ? T extends keyof Custom
    ? Custom[T]
    : T extends TextType | DateType
      ? string
      : T extends "number"
        ? number
        : T extends "checkbox"
          ? boolean
          : T extends "select" | "radio"
            ? OptionValue<F>
            : T extends "checkboxes"
              ? OptionValue<F>[]
              : F extends { fields: infer N extends readonly AnyField[] }
                ? T extends "list"
                  ? InferValues<N, Custom>[]
                  : InferValues<N, Custom>
                : unknown
  : never;

type IsAlwaysPresent<F> = F extends { showWhen: object } | { disabled: true }
  ? false
  : F extends { type: "checkbox" | "checkboxes" | "group" | "list" }
    ? true
    : F extends { required: true }
      ? true
      : false;

/**
 * The submitted data of a set of fields. Only as precise as the fields' types:
 * fields loaded at runtime give `Record<string, unknown>`.
 */
export type InferValues<
  F extends readonly AnyField[],
  Custom = unknown,
> = string extends F[number]["name"]
  ? Record<string, unknown>
  : Simplify<
      {
        [
          K in F[number] as IsAlwaysPresent<K> extends true ? K["name"] : never
        ]: ValueOf<K, Custom>;
      } & {
        [
          K in F[number] as IsAlwaysPresent<K> extends true ? never : K["name"]
        ]?: ValueOf<K, Custom>;
      }
    >;

export type DeepPartial<T> = T extends readonly (infer U)[]
  ? readonly DeepPartial<U>[]
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T;

export interface MessageContext {
  field: AnyField;
  label: string;
  /** The rule's setting, e.g. `8` for `minLength: 8`. */
  limit?: unknown;
}

/** Form-wide replacements for the default error messages, e.g. for translation. */
export type Messages = Partial<
  Record<RuleName, string | ((context: MessageContext) => string)>
>;

/** Messages by field path, e.g. `links.0.url`. `$form` holds errors that belong to no visible field. */
export type FormErrors = Record<string, string>;

export type ValidationResult<T> =
  | { success: true; data: T; errors?: undefined }
  | { success: false; errors: FormErrors; data?: undefined };

/** What a form submits: the schema's output if there is one, else the inferred values. */
export type FormData<F extends readonly AnyField[], S, Custom = unknown> =
  // First, because without `strict`, undefined would count as a schema.
  [S] extends [undefined]
    ? InferValues<F, Custom>
    : S extends StandardSchemaV1<unknown, infer Output>
      ? Output
      : InferValues<F, Custom>;

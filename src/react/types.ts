import type { ComponentProps, ComponentType, ReactNode, Ref } from "react";
import type { FieldValues, UseFormProps } from "react-hook-form";
import type { StandardSchemaV1 } from "../core/standard-schema";
import type {
  AnyField,
  BuiltInType,
  DateType,
  DeepPartial,
  Field,
  FormData,
  InferValues,
  Messages,
  TextType,
} from "../core/types";

/** What every control receives. `V` is the type of value it edits. */
export interface ControlProps<V = unknown> {
  /** Put this on the focusable element; the label points to it. */
  id: string;
  /** For controls a `<label>` cannot point to: use as `aria-labelledby`. */
  labelId: string;
  name: string;
  /** `null` when a number or custom field is empty. */
  value: V | null;
  onChange: (value: V | null) => void;
  onBlur: () => void;
  /** Put this on the focusable element, so the form can focus it on an error. */
  inputRef: Ref<HTMLElement>;
  disabled: boolean;
  "aria-required": true | undefined;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
  /** The field's configuration, including your own `props`. */
  field: AnyField;
}

export interface FieldSlotProps {
  field: AnyField;
  /**
   * `stacked`: label above the control. `inline`: a checkbox beside its label.
   * `fieldset`: several controls under one legend.
   */
  layout: "stacked" | "inline" | "fieldset";
  id: string;
  labelId: string;
  label: ReactNode;
  description?: ReactNode;
  descriptionId: string;
  error?: ReactNode;
  errorId: string;
  /** The control, or the inner fields of a group or list. */
  children: ReactNode;
}

export interface ListSlotProps {
  field: AnyField;
  rows: {
    key: string;
    index: number;
    content: ReactNode;
    remove: () => void;
  }[];
  add: () => void;
  canAdd: boolean;
  canRemove: boolean;
  addLabel: string;
  removeLabel: (index: number) => string;
  /** Put this on the add button; it gets focus when a row is removed. */
  addRef: Ref<HTMLButtonElement>;
}

export interface SubmitSlotProps {
  children: ReactNode;
  isSubmitting: boolean;
}

export interface Slots {
  Field: ComponentType<FieldSlotProps>;
  List: ComponentType<ListSlotProps>;
  SubmitButton: ComponentType<SubmitSlotProps>;
  FormError: ComponentType<{ children: ReactNode }>;
}

/** Text the form itself shows, for translation. */
export interface Labels {
  submit: string;
  add: string;
  remove: (index: number) => string;
  showPassword: string;
  hidePassword: string;
  /** First entry of a `select` without a `placeholder`. */
  choose: string;
}

type ValueOfType<T extends BuiltInType> = T extends
  TextType | DateType | "select" | "radio"
  ? string
  : T extends "number"
    ? number
    : T extends "checkbox"
      ? boolean
      : string[];

export type BuiltInControls = {
  [T in Exclude<BuiltInType, "group" | "list">]: ComponentType<
    ControlProps<ValueOfType<T>>
  >;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ControlMap = Record<string, ComponentType<any>>;

export type CustomTypes<C> = Exclude<keyof C & string, BuiltInType>;

/** Field type -> value type, read from the `ControlProps` each custom control takes. */
export type CustomValues<C> = {
  [T in CustomTypes<C>]: C[T] extends ComponentType<infer P>
    ? P extends { value: infer V }
      ? NonNullable<V>
      : unknown
    : unknown;
};

export interface DynamicFormProps<
  F extends readonly AnyField[],
  S extends StandardSchemaV1 | undefined,
  Custom,
> extends Omit<
  ComponentProps<"form">,
  "onSubmit" | "onReset" | "children" | "noValidate"
> {
  fields: F;
  /**
   * Receives valid data only. Return `{ errors: { path: message } }`, for
   * example a failed `validateForm()` result from your server, to show errors.
   */
  onSubmit: (data: FormData<F, S, Custom>) => unknown;
  /** Extra checks with any Standard Schema: Zod, Valibot, ArkType… */
  schema?: S;
  /** Starting values. Read once; give the form a new `key` to start over. */
  defaultValues?: DeepPartial<InferValues<F, Custom>>;
  /** When to show errors. Defaults to `onTouched`: after leaving a field, then as you type. */
  mode?: UseFormProps<FieldValues>["mode"];
  messages?: Messages;
  labels?: Partial<Labels>;
  /** Your own layout. Without it, all fields, the form error and a submit button are shown. */
  children?: ReactNode;
}

export type FieldsFor<C> = readonly Field<CustomTypes<C>>[];

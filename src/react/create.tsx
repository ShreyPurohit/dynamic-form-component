import { useId, useMemo, useRef, type FormEvent } from "react";
import {
  FormProvider,
  set,
  useForm,
  type FieldErrors,
  type FieldValues,
  type Resolver,
} from "react-hook-form";
import { assertFields, defineFields as coreDefineFields } from "../core/fields";
import type { StandardSchemaV1 } from "../core/standard-schema";
import type { AnyField, FormData, FormErrors } from "../core/types";
import { FORM_ERROR, validateForm } from "../core/validate";
import { getDefaultValues, isRecord, scopeAt } from "../core/values";
import { FormContextProvider, type FormContextValue } from "./context";
import { defaultControls } from "./controls";
import { FormError, FormFields, SubmitButton } from "./fields";
import { defaultSlots } from "./slots";
import type {
  BuiltInControls,
  ControlMap,
  CustomValues,
  DynamicFormProps,
  FieldsFor,
  Labels,
  Slots,
} from "./types";

const DEFAULT_LABELS: Labels = {
  submit: "Submit",
  add: "Add",
  remove: (index) => `Remove item ${index + 1}`,
  showPassword: "Show password",
  hidePassword: "Hide password",
  choose: "Choose…",
};

const findField = (fields: readonly AnyField[], path: string) =>
  scopeAt(fields, {}, path).fields.find(
    (field) => field.name === path.split(".").at(-1),
  );

/** Where react-hook-form should keep the error for `path`. */
const errorPath = (fields: readonly AnyField[], path: string) => {
  const field = findField(fields, path);
  if (!field) return undefined;
  return field.fields ? `${path}.root` : path;
};

const toFieldErrors = (fields: readonly AnyField[], errors: FormErrors) => {
  const result: FieldErrors = {};
  for (const [path, message] of Object.entries(errors)) {
    set(result, errorPath(fields, path) ?? FORM_ERROR, {
      type: "validate",
      message,
    });
  }
  return result;
};

const returnedErrors = (result: unknown): [string, string][] =>
  isRecord(result) && isRecord(result.errors)
    ? Object.entries(result.errors).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      )
    : [];

/**
 * Builds a `DynamicForm` with your own controls and markup. Call it once,
 * outside your components, and import the result where you need forms.
 */
export const createDynamicForm = <C extends ControlMap = Record<never, never>>({
  controls,
  slots,
}: {
  /** Components by field type. Built-in names replace the default control; others add new types. */
  controls?: C & Partial<BuiltInControls>;
  /** Replacements for the markup around controls. */
  slots?: Partial<Slots>;
} = {}) => {
  const allControls: ControlMap = { ...defaultControls, ...controls };
  const allSlots: Slots = { ...defaultSlots, ...slots };

  function DynamicForm<
    const F extends FieldsFor<C>,
    S extends StandardSchemaV1 | undefined = undefined,
  >({
    fields,
    onSubmit,
    schema,
    defaultValues,
    mode = "onTouched",
    messages,
    labels,
    children,
    className,
    ...formProps
  }: DynamicFormProps<F, S, CustomValues<C>>) {
    assertFields(fields);
    const formId = useId();
    const submitting = useRef(false);

    const resolver: Resolver<FieldValues> = async (values) => {
      const result = await validateForm(fields, values, { schema, messages });
      return result.success
        ? { values: result.data as FieldValues, errors: {} }
        : { values: {}, errors: toFieldErrors(fields, result.errors) };
    };
    const form = useForm<FieldValues>({
      mode,
      resolver,
      defaultValues: getDefaultValues(fields, defaultValues),
    });

    const submit = form.handleSubmit(async (data) => {
      const result = await onSubmit(data as FormData<F, S, CustomValues<C>>);
      returnedErrors(result).forEach(([path, message], index) => {
        form.setError(
          errorPath(fields, path) ?? "root",
          { type: "server", message },
          { shouldFocus: index === 0 },
        );
      });
    });

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      // A form inside a portal must not submit the form around it.
      event.stopPropagation();
      if (submitting.current) return;
      submitting.current = true;
      try {
        await submit(event);
      } finally {
        submitting.current = false;
      }
    };

    const context = useMemo<FormContextValue>(
      () => ({
        formId,
        fields,
        controls: allControls,
        slots: allSlots,
        labels: { ...DEFAULT_LABELS, ...labels },
      }),
      [formId, fields, labels],
    );

    return (
      <FormProvider {...form}>
        <FormContextProvider value={context}>
          <form
            {...formProps}
            className={["df-form", className].filter(Boolean).join(" ")}
            noValidate
            onSubmit={handleSubmit}
            onReset={(event) => {
              event.preventDefault();
              form.reset(getDefaultValues(fields, defaultValues));
            }}
          >
            {children ?? (
              <>
                <FormFields />
                <FormError />
                <SubmitButton />
              </>
            )}
          </form>
        </FormContextProvider>
      </FormProvider>
    );
  }

  return {
    DynamicForm,
    /** Like the standalone `defineFields`, but knows your custom field types. */
    defineFields: coreDefineFields as <const F extends FieldsFor<C>>(
      fields: F,
    ) => F,
  };
};

export const { DynamicForm } = createDynamicForm();

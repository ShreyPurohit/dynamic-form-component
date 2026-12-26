import { memo, useRef, type ReactNode } from "react";
import {
  get,
  useController,
  useFieldArray,
  useFormContext,
  useFormState,
  useWatch,
} from "react-hook-form";
import type { AnyField } from "../core/types";
import { FORM_ERROR } from "../core/validate";
import {
  getDefaultValue,
  getDefaultValues,
  isVisible,
  scopeAt,
} from "../core/values";
import { useDynamicFormContext } from "./context";

/** A field's own error. Groups and lists keep theirs under `root`, beside those of their fields. */
const useFieldError = (path: string, isContainer = false) => {
  const { errors } = useFormState();
  const { message }: { message?: unknown } =
    get(errors, isContainer ? `${path}.root` : path) ?? {};
  return typeof message === "string" ? message : undefined;
};

const useFieldIds = (path: string) => {
  const { formId } = useDynamicFormContext();
  const id = `${formId}-${path.replaceAll(".", "-")}`;
  return {
    id,
    labelId: `${id}-label`,
    descriptionId: `${id}-description`,
    errorId: `${id}-error`,
  };
};

interface FieldProps {
  field: AnyField;
  path: string;
}

function ControlField({ field, path }: FieldProps) {
  const { controls, slots } = useDynamicFormContext();
  const ids = useFieldIds(path);
  const error = useFieldError(path);
  const { field: input } = useController({
    name: path,
    defaultValue: getDefaultValue(field),
  });
  const Control = Object.hasOwn(controls, field.type)
    ? controls[field.type]
    : undefined;
  if (!Control) {
    throw new Error(
      `No control for field type "${field.type}" (field "${path}"). Pass one to createDynamicForm({ controls }).`,
    );
  }
  const describedBy = [
    field.description && ids.descriptionId,
    error && ids.errorId,
  ].filter(Boolean);

  return (
    <slots.Field
      field={field}
      layout={
        field.type === "checkbox"
          ? "inline"
          : field.type === "radio" || field.type === "checkboxes"
            ? "fieldset"
            : "stacked"
      }
      {...ids}
      label={field.label ?? field.name}
      description={field.description}
      error={error}
    >
      <Control
        id={ids.id}
        labelId={ids.labelId}
        name={path}
        value={input.value}
        onChange={input.onChange}
        onBlur={input.onBlur}
        inputRef={input.ref}
        disabled={field.disabled ?? false}
        aria-required={field.required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy.join(" ") || undefined}
        field={field}
      />
    </slots.Field>
  );
}

function ContainerField({
  field,
  path,
  children,
}: FieldProps & { children: ReactNode }) {
  const { slots } = useDynamicFormContext();
  return (
    <slots.Field
      field={field}
      layout="fieldset"
      {...useFieldIds(path)}
      label={field.label ?? field.name}
      description={field.description}
      error={useFieldError(path, true)}
    >
      {children}
    </slots.Field>
  );
}

function GroupField({ field, path }: FieldProps) {
  return (
    <ContainerField field={field} path={path}>
      <FieldList fields={field.fields ?? []} prefix={`${path}.`} />
    </ContainerField>
  );
}

function ListField({ field, path }: FieldProps) {
  const { slots, labels } = useDynamicFormContext();
  const addRef = useRef<HTMLButtonElement>(null);
  const {
    fields: rows,
    append,
    remove,
  } = useFieldArray({
    name: path,
    // The default, "id", would clash with a field of that name.
    keyName: "$key",
  });
  const canAdd = rows.length < (field.maxItems ?? Infinity);

  return (
    <ContainerField field={field} path={path}>
      <slots.List
        field={field}
        rows={rows.map((row, index) => ({
          key: row.$key,
          index,
          content: (
            <FieldList
              fields={field.fields ?? []}
              prefix={`${path}.${index}.`}
            />
          ),
          remove: () => {
            remove(index);
            addRef.current?.focus();
          },
        }))}
        add={() => {
          if (canAdd) append(getDefaultValues(field.fields ?? []));
        }}
        canAdd={canAdd}
        canRemove={rows.length > (field.minItems ?? 0)}
        addLabel={field.addLabel ?? labels.add}
        removeLabel={labels.remove}
        addRef={addRef}
      />
    </ContainerField>
  );
}

const PlainField = memo(function PlainField(props: FieldProps) {
  if (props.field.type === "group") return <GroupField {...props} />;
  if (props.field.type === "list") return <ListField {...props} />;
  return <ControlField {...props} />;
});

/** Only fields with `showWhen` re-render as other values change. */
function ConditionalField(props: FieldProps) {
  const { fields } = useDynamicFormContext();
  const { getValues } = useFormContext();
  useWatch();
  // getValues is current even when the watched snapshot is a render behind.
  const scope = scopeAt(fields, getValues(), props.path);
  return isVisible(props.field, scope) ? <PlainField {...props} /> : null;
}

const FieldAt = (props: FieldProps) =>
  props.field.showWhen ? (
    <ConditionalField {...props} />
  ) : (
    <PlainField {...props} />
  );

const FieldList = ({
  fields,
  prefix,
}: {
  fields: readonly AnyField[];
  prefix: string;
}) =>
  fields.map((field) => (
    <FieldAt key={field.name} field={field} path={prefix + field.name} />
  ));

/** Every field of the form, or only those named in `names`, in order. */
export function FormFields({ names }: { names?: readonly string[] }) {
  const { fields } = useDynamicFormContext();
  if (!names) return <FieldList fields={fields} prefix="" />;
  return names.map((name) => <FormField key={name} name={name} />);
}

/** One field by its path, e.g. `email` or `address.city`, wherever you want it. */
export function FormField({ name }: { name: string }) {
  const { fields } = useDynamicFormContext();
  const last = name.split(".").at(-1);
  const field = scopeAt(fields, {}, name).fields.find((f) => f.name === last);
  if (!field) throw new Error(`This form has no field "${name}".`);
  return <FieldAt field={field} path={name} />;
}

/** Errors that belong to no visible field. Renders nothing when there are none. */
export function FormError() {
  const { slots } = useDynamicFormContext();
  const { errors } = useFormState();
  const message = errors.root?.message ?? errors[FORM_ERROR]?.message;
  return typeof message === "string" ? (
    <slots.FormError>{message}</slots.FormError>
  ) : null;
}

export function SubmitButton({ children }: { children?: ReactNode }) {
  const { slots, labels } = useDynamicFormContext();
  const { isSubmitting } = useFormState();
  return (
    <slots.SubmitButton isSubmitting={isSubmitting}>
      {children ?? labels.submit}
    </slots.SubmitButton>
  );
}

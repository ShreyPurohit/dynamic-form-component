import type {
  FieldSlotProps,
  ListSlotProps,
  Slots,
  SubmitSlotProps,
} from "./types";

function Field({
  field,
  layout,
  id,
  labelId,
  label,
  description,
  descriptionId,
  error,
  errorId,
  children,
}: FieldSlotProps) {
  const className = ["df-field", field.className].filter(Boolean).join(" ");
  const labelText = (
    <>
      {label}
      {field.required && (
        <span className="df-required" aria-hidden="true">
          {" *"}
        </span>
      )}
    </>
  );
  const help = description && (
    <p id={descriptionId} className="df-description">
      {description}
    </p>
  );
  const problem = error && (
    <p id={errorId} className="df-error">
      {error}
    </p>
  );

  if (layout === "fieldset") {
    const isRadio = field.type === "radio";
    return (
      <fieldset
        id={id}
        className={className}
        data-type={field.type}
        data-invalid={error ? "" : undefined}
        role={isRadio ? "radiogroup" : undefined}
        aria-required={(isRadio && field.required) || undefined}
        aria-invalid={(isRadio && Boolean(error)) || undefined}
        aria-labelledby={labelId}
        aria-describedby={
          [help && descriptionId, problem && errorId]
            .filter(Boolean)
            .join(" ") || undefined
        }
      >
        <legend id={labelId} className="df-label">
          {labelText}
        </legend>
        {help}
        {children}
        {problem}
      </fieldset>
    );
  }

  const labelElement = (
    <label id={labelId} htmlFor={id} className="df-label">
      {labelText}
    </label>
  );
  return (
    <div
      className={className}
      data-type={field.type}
      data-invalid={error ? "" : undefined}
    >
      {layout === "inline" ? (
        <div className="df-option">
          {children}
          {labelElement}
        </div>
      ) : (
        labelElement
      )}
      {help}
      {layout === "stacked" && children}
      {problem}
    </div>
  );
}

function List({
  rows,
  add,
  canAdd,
  canRemove,
  addLabel,
  removeLabel,
  addRef,
}: ListSlotProps) {
  return (
    <>
      {rows.length > 0 && (
        <ol className="df-rows">
          {rows.map((row) => (
            <li key={row.key} className="df-row">
              {row.content}
              {canRemove && (
                <button
                  type="button"
                  className="df-button df-button-quiet"
                  onClick={row.remove}
                >
                  {removeLabel(row.index)}
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
      <button
        ref={addRef}
        type="button"
        className="df-button"
        // Not `disabled`: that would drop keyboard focus on reaching the limit.
        aria-disabled={!canAdd || undefined}
        onClick={add}
      >
        {addLabel}
      </button>
    </>
  );
}

function SubmitButton({ children, isSubmitting }: SubmitSlotProps) {
  return (
    <button
      type="submit"
      className="df-button df-button-primary"
      aria-disabled={isSubmitting || undefined}
    >
      {children}
    </button>
  );
}

function FormError({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="df-error df-form-error">
      {children}
    </p>
  );
}

export const defaultSlots: Slots = { Field, List, SubmitButton, FormError };

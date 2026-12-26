import { useState, type Ref } from "react";
import { optionLabel, optionValue } from "../core/values";
import { useDynamicFormContext } from "./context";
import type { BuiltInControls, ControlProps } from "./types";

const nativeProps = <E extends HTMLElement>({
  id,
  name,
  onBlur,
  inputRef,
  disabled,
  "aria-required": required,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
}: Omit<ControlProps<never>, "value" | "onChange">) => ({
  id,
  name,
  onBlur,
  disabled,
  ref: inputRef as Ref<E>,
  "aria-required": required,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
});

function TextInput(props: ControlProps<string>) {
  const { field, value, onChange } = props;
  return (
    <input
      {...nativeProps<HTMLInputElement>(props)}
      className="df-input"
      type={field.type}
      value={value ?? ""}
      onChange={(event) => onChange(event.target.value)}
      placeholder={field.placeholder}
      autoComplete={field.autoComplete}
      min={field.min}
      max={field.max}
    />
  );
}

function TextArea(props: ControlProps<string>) {
  const { field, value, onChange } = props;
  return (
    <textarea
      {...nativeProps<HTMLTextAreaElement>(props)}
      className="df-input"
      rows={4}
      value={value ?? ""}
      onChange={(event) => onChange(event.target.value)}
      placeholder={field.placeholder}
      autoComplete={field.autoComplete}
    />
  );
}

function PasswordInput(props: ControlProps<string>) {
  const { field, value, onChange } = props;
  const { labels } = useDynamicFormContext();
  const [shown, setShown] = useState(false);
  return (
    <span className="df-password">
      <input
        {...nativeProps<HTMLInputElement>(props)}
        className="df-input"
        type={shown ? "text" : "password"}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
        placeholder={field.placeholder}
        autoComplete={field.autoComplete}
      />
      <button
        type="button"
        className="df-button df-button-quiet"
        disabled={props.disabled}
        aria-controls={props.id}
        onClick={() => setShown(!shown)}
      >
        {shown ? labels.hidePassword : labels.showPassword}
      </button>
    </span>
  );
}

function NumberInput(props: ControlProps<number>) {
  const { field, value, onChange } = props;
  return (
    <input
      {...nativeProps<HTMLInputElement>(props)}
      className="df-input"
      type="number"
      // NaN stands for text the browser cannot read as a number, such as "-".
      value={value === null || Number.isNaN(value) ? "" : value}
      onChange={({ target }) =>
        onChange(
          target.value !== ""
            ? target.valueAsNumber
            : target.validity.badInput
              ? NaN
              : null,
        )
      }
      placeholder={field.placeholder}
      min={field.min}
      max={field.max}
      step={field.integer ? 1 : "any"}
    />
  );
}

function Select(props: ControlProps<string>) {
  const { field, value, onChange } = props;
  const { labels } = useDynamicFormContext();
  return (
    <select
      {...nativeProps<HTMLSelectElement>(props)}
      className="df-input"
      value={value ?? ""}
      onChange={(event) => onChange(event.target.value)}
      autoComplete={field.autoComplete}
    >
      {!field.options?.some((option) => optionValue(option) === "") && (
        <option value="">{field.placeholder ?? labels.choose}</option>
      )}
      {field.options?.map((option) => (
        <option
          key={optionValue(option)}
          value={optionValue(option)}
          disabled={typeof option === "object" && option.disabled}
        >
          {optionLabel(option)}
        </option>
      ))}
    </select>
  );
}

function Checkbox(props: ControlProps<boolean>) {
  return (
    <input
      {...nativeProps<HTMLInputElement>(props)}
      className="df-check"
      type="checkbox"
      checked={props.value ?? false}
      onChange={(event) => props.onChange(event.target.checked)}
    />
  );
}

function RadioGroup(props: ControlProps<string>) {
  const { id, field, value, onChange, disabled } = props;
  return field.options?.map((option, index) => (
    <label key={optionValue(option)} className="df-option">
      <input
        id={`${id}-${index}`}
        ref={
          index === 0 ? (props.inputRef as Ref<HTMLInputElement>) : undefined
        }
        className="df-check"
        type="radio"
        // Unique per form, or two forms on a page would share one group.
        name={id}
        value={optionValue(option)}
        checked={value === optionValue(option)}
        onChange={() => onChange(optionValue(option))}
        onBlur={props.onBlur}
        disabled={disabled || (typeof option === "object" && option.disabled)}
      />
      {optionLabel(option)}
    </label>
  ));
}

function CheckboxGroup(props: ControlProps<string[]>) {
  const { id, name, field, onChange, disabled } = props;
  const value = props.value ?? [];
  const values = field.options?.map(optionValue) ?? [];
  return field.options?.map((option, index) => (
    <label key={optionValue(option)} className="df-option">
      <input
        id={`${id}-${index}`}
        ref={
          index === 0 ? (props.inputRef as Ref<HTMLInputElement>) : undefined
        }
        className="df-check"
        type="checkbox"
        name={name}
        value={optionValue(option)}
        checked={value.includes(optionValue(option))}
        onChange={(event) =>
          onChange(
            // Submit in the order of the options, not the order of clicks.
            values.filter((v) =>
              v === optionValue(option)
                ? event.target.checked
                : value.includes(v),
            ),
          )
        }
        onBlur={props.onBlur}
        disabled={disabled || (typeof option === "object" && option.disabled)}
      />
      {optionLabel(option)}
    </label>
  ));
}

export const defaultControls: BuiltInControls = {
  text: TextInput,
  email: TextInput,
  url: TextInput,
  tel: TextInput,
  search: TextInput,
  date: TextInput,
  time: TextInput,
  "datetime-local": TextInput,
  textarea: TextArea,
  password: PasswordInput,
  number: NumberInput,
  select: Select,
  radio: RadioGroup,
  checkbox: Checkbox,
  checkboxes: CheckboxGroup,
};

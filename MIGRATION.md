# Moving from version 1 to 2

Version 2 is a redesign, so version 1 forms need changes. To stay on version 1, run `npm install --save-exact dynamic-form-component@1.1.4`. Keep the exact version: `@1` and `^1.1.4` install 1.1.22, which is an older release despite its higher number.

## Install

```bash
npm install dynamic-form-component@2 react-hook-form
```

React 18 or 19 is required. `react-icons` is no longer needed.

## Before and after

```tsx
// Version 1
<DynamicForm
  fields={[
    {
      id: "name",
      label: "Name",
      type: "text",
      validation: {
        required: "Name is required",
        maxLength: { value: 20, message: "Too long" },
      },
      error: { id: "nameErr", css: "text-red-500" },
      css: { wrapper: "mb-4" },
    },
    {
      id: "hobbies",
      label: "Hobbies",
      type: "checkbox",
      options: [{ value: "music", label: "Music", defaultChecked: true }],
    },
  ]}
  layout={{ type: "grid", css: "gap-2" }}
  button={{ id: "go", type: "submit", label: "Send", css: "btn" }}
  onSubmit={save}
/>

// Version 2
<DynamicForm
  fields={[
    {
      name: "name",
      label: "Name",
      type: "text",
      required: true,
      maxLength: 20,
      messages: { maxLength: "Too long" },
      className: "mb-4",
    },
    {
      name: "hobbies",
      label: "Hobbies",
      type: "checkboxes",
      options: [{ value: "music", label: "Music" }],
      defaultValue: ["music"],
    },
  ]}
  className="grid gap-2"
  labels={{ submit: "Send" }}
  onSubmit={save}
/>
```

## Fields

| Version 1                                         | Version 2                                                                                                         |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `id`                                              | `name`. Element ids are generated.                                                                                |
| `type: "checkbox"` with `options`                 | `type: "checkboxes"`                                                                                              |
| `options[].defaultChecked`                        | `defaultValue` on the field                                                                                       |
| `value`                                           | `defaultValue`                                                                                                    |
| `validation.required: "…"`                        | `required: true` and `messages.required`                                                                          |
| `validation.minLength`, `maxLength`, `min`, `max` | The same names directly on the field; messages go in `messages`                                                   |
| `validation.pattern`                              | `pattern`. As a string it must match the whole value.                                                             |
| `validation.validate`                             | `validate`. Return a message, or nothing when valid. It cannot be async; check on submit and return `{ errors }`. |
| `css.wrapper`                                     | `className`                                                                                                       |
| `css.label`, `css.input`, `error`, `icon`         | Style the `df-*` classes, or replace the markup with `createDynamicForm`                                          |

## Form

| Version 1                            | Version 2                                                                |
| ------------------------------------ | ------------------------------------------------------------------------ |
| `layout`                             | `className`, or your own layout as children                              |
| `button.label`                       | `labels.submit`, or `<SubmitButton>Send</SubmitButton>` as a child       |
| `button.css`                         | The `SubmitButton` slot, or your own `<button type="submit">` as a child |
| `button.onClick`, `disabled`, `type` | Your own `<button>` as a child, or the `SubmitButton` slot               |
| `IFormField`                         | `Field`                                                                  |
| `import DynamicForm from`            | `import { DynamicForm } from`                                            |

## Submitted data

- `number` fields give a number instead of text.
- `checkboxes` always give an array, and `checkbox` a boolean.
- Empty optional fields are left out instead of being `""` or `null`.
- `email` and `url` fields now check the format themselves, so you can drop your own pattern.
- `select` adds its own empty first entry, unless one of your options has the value `""`. Set its text with `placeholder`.
- Errors first appear when someone leaves a field. Set `mode="all"` for the old behaviour.

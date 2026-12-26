# dynamic-form-component

[![npm](https://img.shields.io/npm/v/dynamic-form-component)](https://www.npmjs.com/package/dynamic-form-component)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Describe a form as plain data. Get an accessible React form, typed submit data, and the same validation on your server.

**[Try it in the playground](https://shreypurohit.github.io/dynamic-form-component/)**: edit JSON and watch the form change.

![A JSON definition, the workshop booking form it creates, filled in, and the data that form submits](https://raw.githubusercontent.com/ShreyPurohit/dynamic-form-component/main/docs/demo.png)

```tsx
import { DynamicForm } from "dynamic-form-component";
import "dynamic-form-component/styles.css"; // optional

<DynamicForm
  fields={[
    { name: "email", label: "Email", type: "email", required: true },
    {
      name: "plan",
      label: "Plan",
      type: "radio",
      options: ["Free", "Team"],
      required: true,
    },
    {
      name: "seats",
      label: "Seats",
      type: "number",
      min: 2,
      showWhen: { field: "plan", equals: "Team" },
    },
  ]}
  onSubmit={(data) => save(data)}
  //         ^? { email: string; plan: "Free" | "Team"; seats?: number }
/>;
```

**Use it when** your forms come from a CMS, a database or an API, or when you are tired of writing the same label, input and error markup for every form.

- **Plain data.** Conditions, groups, repeatable lists and rules are all JSON. No functions needed.
- **One source of truth.** `validateForm()` checks the same fields on your server, without React.
- **Your components.** Plug in shadcn/ui, MUI or your own controls once, then use them everywhere.
- **Accessible by default.** Labels, descriptions, errors, fieldsets and focus are connected for you.
- **No runtime dependencies.** Built on [react-hook-form](https://react-hook-form.com), which you install next to it. Works with Zod, Valibot and any other [Standard Schema](https://standardschema.dev).

**Look elsewhere if** you already have a JSON Schema ([react-jsonschema-form](https://github.com/rjsf-team/react-jsonschema-form)) or want to generate a form from a Zod schema ([AutoForm](https://github.com/vantezzen/autoform)).

## Install

```bash
npm install dynamic-form-component react-hook-form
```

Needs React 18 or 19. Coming from version 1? See [MIGRATION.md](MIGRATION.md).

## Fields

Every field has a `name` and a `type`. All of them accept:

| Property      | What it does                                                          |
| ------------- | --------------------------------------------------------------------- |
| `label`       | Visible label. Falls back to `name`.                                  |
| `description` | Help text, read out together with the field.                          |
| `showWhen`    | [Condition](#conditions) for showing the field.                       |
| `messages`    | Your own error messages by rule: `{ required: "Tell us your name" }`. |
| `className`   | Class for the wrapper around the field.                               |

All except `group` and `list` also accept `required`, `defaultValue`, `placeholder`, `disabled` and `validate`.

| `type`                                                    | Submits                | Extra properties                                           |
| --------------------------------------------------------- | ---------------------- | ---------------------------------------------------------- |
| `text` `textarea` `email` `password` `url` `tel` `search` | `string`               | `minLength` `maxLength` `pattern` `matches` `autoComplete` |
| `number`                                                  | `number`               | `min` `max` `integer`                                      |
| `date` `time` `datetime-local`                            | `string`, as in HTML   | `min` `max` `autoComplete`                                 |
| `select` `radio`                                          | one option's value     | `options`                                                  |
| `checkboxes`                                              | array of option values | `options` `minItems` `maxItems`                            |
| `checkbox`                                                | `boolean`              |                                                            |
| `group`                                                   | object                 | `fields`                                                   |
| `list`                                                    | array of objects       | `fields` `minItems` `maxItems` `addLabel` `defaultValue`   |

- `options` are strings or `{ value, label, disabled? }`.
- `pattern` must match the whole value, like in HTML.
- `matches` names a field that must hold the same value, such as a repeated password.
- Empty optional fields are left out of the data. Hidden and `disabled` fields are too, and they are not validated.
- `validate: (value, allValues) => "message"` is for rules that plain data cannot express. It is not available in JSON.

### Conditions

```ts
{ field: "plan", equals: "Team" }
{ field: "country", in: ["IN", "US"] }
{ field: "age", min: 18 }
{ field: "toppings", includes: "cheese" }
{ field: "newsletter" }                          // ticked or filled in
{ all: [{ field: "a" }, { not: { field: "b" } }] } // also: any
```

`field` is looked up in the same group or list row first, then in the ones around it. Use dots to reach into a group: `address.country`. A hidden field counts as empty.

### Groups and lists

```ts
{
  name: "guests",
  label: "Guests",
  type: "list",
  maxItems: 5,
  fields: [
    { name: "name", label: "Name", type: "text", required: true },
    { name: "child", label: "Under 12", type: "checkbox" },
    { name: "age", label: "Age", type: "number", showWhen: { field: "child" } },
  ],
}
// guests: { name: string; child: boolean; age?: number }[]
```

## Forms from JSON

`parseFields` checks data you did not write yourself. It throws a `FieldConfigError` that names the exact problem, such as `fields[2].options: must be an array for type "select"`.

```tsx
import { parseFields } from "dynamic-form-component/core";

const fields = parseFields(await response.json());
```

Fields loaded at runtime give `Record<string, unknown>` data, since TypeScript cannot see them. Only load definitions from people you trust to write them: a careless `pattern` can be very slow to run.

## Validate on the server

The `/core` entry has no React in it, so it works in route handlers, server actions and any Node app.

```ts
// fields.ts
import { defineFields } from "dynamic-form-component/core";

export const signUp = defineFields([
  { name: "email", label: "Email", type: "email", required: true },
]);
```

```ts
// actions.ts
"use server";
import { validateForm } from "dynamic-form-component/core";
import { signUp } from "./fields";

export async function createAccount(input: unknown) {
  const result = await validateForm(signUp, input);
  if (!result.success) return { errors: result.errors };
  if (await emailExists(result.data.email)) {
    return { errors: { email: "This email already has an account" } };
  }
  await insertUser(result.data);
}
```

```tsx
// form.tsx
"use client";

<DynamicForm fields={signUp} onSubmit={createAccount} />;
```

When `onSubmit` returns `{ errors }`, each message appears on its field. Use the path as the key: `email`, `address.city`, `guests.0.name`, or `$form` for the whole form.

`validateForm` keeps only fields you defined, so extra keys in a request never reach your database. It does not check the values of [custom field types](#your-own-components) beyond `required`; use a schema for those.

## Use a schema

For rules across fields or custom types, add a schema. It receives the cleaned data, and its output becomes the submit data.

```tsx
const schema = z
  .object({ start: z.string(), end: z.string() })
  .refine((d) => d.end > d.start, {
    path: ["end"],
    message: "Ends before it starts",
  });

<DynamicForm fields={fields} schema={schema} onSubmit={save} />;
await validateForm(fields, input, { schema });
```

## Your own components

Call `createDynamicForm` once and export the result. Use a built-in type name to replace its control, or a new name to add a type.

```tsx
// form.tsx
"use client";

import { createDynamicForm, type ControlProps } from "dynamic-form-component";
import { Input } from "@/components/ui/input";

function TextControl({
  id,
  value,
  onChange,
  onBlur,
  inputRef,
  field,
  ...props
}: ControlProps<string>) {
  return (
    <Input
      id={id}
      ref={inputRef as React.Ref<HTMLInputElement>}
      type={field.type}
      value={value ?? ""}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      disabled={props.disabled}
      aria-invalid={props["aria-invalid"]}
      aria-describedby={props["aria-describedby"]}
    />
  );
}

function Rating({ labelId, value, onChange, field }: ControlProps<number>) {
  return (
    <Stars
      aria-labelledby={labelId}
      max={field.props?.max}
      value={value ?? 0}
      onChange={onChange}
    />
  );
}

export const { DynamicForm, defineFields } = createDynamicForm({
  controls: { text: TextControl, email: TextControl, rating: Rating },
});
```

`{ name: "score", type: "rating", required: true, props: { max: 5 } }` now works and submits a `number`.

With Next.js, keep `"use client"` at the top of that file, and import from `dynamic-form-component/core` in server code. Fields shared with a server can use custom types like this:

```ts
import type { Field } from "dynamic-form-component/core";

export const review = [
  { name: "score", type: "rating", required: true, props: { max: 5 } },
] as const satisfies readonly Field<"rating">[];
```

To change the markup around controls, pass `slots`: `Field`, `List`, `SubmitButton` or `FormError`. Their props are exported as `FieldSlotProps` and so on.

## Your own layout

Without children, the form shows every field, the form error and a submit button. With children, you decide:

```tsx
<DynamicForm fields={fields} onSubmit={save}>
  <div className="two-columns">
    <FormField name="firstName" />
    <FormField name="lastName" />
  </div>
  <FormFields names={["email", "address"]} />
  <FormError />
  <SubmitButton>Create account</SubmitButton>
</DynamicForm>
```

Anything inside can call react-hook-form's `useFormContext()`, for example to show a live total. A field you leave out is still validated, and its error appears in no visible place, so include every field that can fail.

## Styling

`styles.css` is optional and has zero specificity, so any class of yours wins. Change the variables to fit your brand:

```css
.df-form {
  --df-accent: rebeccapurple;
  --df-radius: 0;
  --df-gap: 1rem;
}
```

Also available: `--df-accent-text`, `--df-text`, `--df-muted`, `--df-border`, `--df-background` and `--df-error`. Add `data-theme="auto"` to the form to follow the system's dark mode.

## `DynamicForm` props

| Prop            | What it does                                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------------------------------- |
| `fields`        | The fields. Define them outside your component or memoize them.                                                  |
| `onSubmit`      | Called with valid data only. Return `{ errors }` to show errors. To clear the form afterwards, change its `key`. |
| `schema`        | A Standard Schema for extra checks.                                                                              |
| `defaultValues` | Starting values. Read once; change the form's `key` to start over.                                               |
| `mode`          | When errors appear: `onTouched` (default), `onSubmit`, `onBlur`, `onChange` or `all`.                            |
| `messages`      | Form-wide error messages by rule, as text or `({ label, limit, field }) => text`.                                |
| `labels`        | Texts such as `submit`, `add` and `remove`, for translation.                                                     |
| `children`      | Your own layout.                                                                                                 |

Other props go to the `<form>` element.

## Contributing

```bash
npm install
npm run dev   # playground on http://localhost:5199
npm test
```

[Issues](https://github.com/ShreyPurohit/dynamic-form-component/issues) and pull requests are welcome.

## License

[MIT](LICENSE)

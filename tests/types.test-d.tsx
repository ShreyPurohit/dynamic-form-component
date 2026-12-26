import { expectTypeOf, test } from "vitest";
import { z } from "zod";
import {
  createDynamicForm,
  defineFields,
  DynamicForm,
  parseFields,
  type ControlProps,
  type InferValues,
} from "dynamic-form-component";

test("data is inferred from the fields", () => {
  const fields = defineFields([
    { name: "email", type: "email", required: true },
    { name: "age", type: "number" },
    { name: "ok", type: "checkbox" },
    {
      name: "plan",
      type: "select",
      options: ["free", { value: "pro", label: "Pro" }],
      required: true,
    },
    { name: "days", type: "checkboxes", options: ["mon", "tue"] },
    { name: "why", type: "text", required: true, showWhen: { field: "ok" } },
    { name: "locked", type: "text", required: true, disabled: true },
    {
      name: "home",
      type: "group",
      fields: [{ name: "city", type: "text", required: true }],
    },
    { name: "links", type: "list", fields: [{ name: "url", type: "url" }] },
  ]);
  type Expected = {
    email: string;
    age?: number;
    ok: boolean;
    plan: "free" | "pro";
    days: ("mon" | "tue")[];
    why?: string;
    locked?: string;
    home: { city: string };
    links: { url?: string }[];
  };
  expectTypeOf<InferValues<typeof fields>>().toEqualTypeOf<Expected>();
  <DynamicForm
    fields={fields}
    defaultValues={{ home: { city: "Pune" } }}
    onSubmit={(data) => expectTypeOf(data).toEqualTypeOf<Expected>()}
  />;
});

test("inline fields, without defineFields", () => {
  <DynamicForm
    fields={[
      {
        name: "a",
        type: "text",
        required: true,
        validate: (value) => {
          expectTypeOf(value).toBeString();
          return null;
        },
      },
    ]}
    onSubmit={(data) => expectTypeOf(data).toEqualTypeOf<{ a: string }>()}
  />;
});

test("a schema decides the type when given", () => {
  <DynamicForm
    fields={[{ name: "a", type: "text" }]}
    schema={z.object({ a: z.coerce.date() })}
    onSubmit={(data) => expectTypeOf(data).toEqualTypeOf<{ a: Date }>()}
  />;
});

test("runtime fields give loose data", () => {
  <DynamicForm
    fields={parseFields([])}
    onSubmit={(data) =>
      expectTypeOf(data).toEqualTypeOf<Record<string, unknown>>()
    }
  />;
});

test("custom controls add typed field types", () => {
  const Rating = (props: ControlProps<number>) => props.value;
  const app = createDynamicForm({ controls: { rating: Rating } });
  <app.DynamicForm
    fields={[
      { name: "stars", type: "rating", required: true, props: { max: 5 } },
    ]}
    onSubmit={(data) => expectTypeOf(data).toEqualTypeOf<{ stars: number }>()}
  />;
});

test("mistakes are type errors", () => {
  // @ts-expect-error unknown field type
  defineFields([{ name: "a", type: "rating" }]);
  // @ts-expect-error options are missing
  defineFields([{ name: "a", type: "select" }]);
  const Rating = (props: ControlProps<number>) => props.value;
  // @ts-expect-error a text control edits strings
  createDynamicForm({ controls: { text: Rating } });
  <DynamicForm
    fields={[{ name: "a", type: "number" }]}
    // @ts-expect-error wrong default
    defaultValues={{ a: "1" }}
    onSubmit={() => {}}
  />;
});

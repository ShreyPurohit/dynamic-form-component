// @vitest-environment node
import * as v from "valibot";
import { describe, expect, test } from "vitest";
import { z } from "zod";
import {
  defineFields,
  FieldConfigError,
  parseFields,
  validateForm,
  type Field,
} from "dynamic-form-component/core";

const check = async (field: Omit<Field, "name"> | object, value: unknown) => {
  const fields = [{ name: "x", label: "X", ...field }] as Field[];
  const result = await validateForm(fields, { x: value });
  return result.success ? result.data : result.errors.x;
};

describe("rules", () => {
  test.each([
    [{ type: "text", required: true }, "", "X is required"],
    [{ type: "text" }, "", {}],
    [{ type: "text", minLength: 3 }, "ab", "X must have at least 3 characters"],
    [{ type: "text", minLength: 3 }, "", {}],
    [{ type: "text", maxLength: 1 }, "ab", "X must have at most 1 character"],
    [{ type: "text", pattern: "a|b" }, "ab", "X is not in the right format"],
    [{ type: "text", pattern: "a|b" }, "b", { x: "b" }],
    [{ type: "text", pattern: /b/g }, "abc", { x: "abc" }],
    [{ type: "text" }, 5, "X is not valid"],
    [{ type: "email" }, "a@b", "Enter an email address like name@example.com"],
    [{ type: "email" }, "a.b+c@d-e.co.in", { x: "a.b+c@d-e.co.in" }],
    [
      { type: "url" },
      "javascript:alert(1)",
      "Enter a full web address, starting with https://",
    ],
    [{ type: "url" }, "https://a.b/c", { x: "https://a.b/c" }],
    [{ type: "number" }, "25", { x: 25 }],
    [{ type: "number" }, 0, { x: 0 }],
    [{ type: "number", required: true }, 0, { x: 0 }],
    [{ type: "number" }, null, {}],
    [{ type: "number" }, NaN, "X must be a number"],
    [{ type: "number" }, " ", "X must be a number"],
    [{ type: "number", min: 0 }, -1, "X must be 0 or more"],
    [{ type: "number", max: 0 }, 1, "X must be 0 or less"],
    [{ type: "number", integer: true }, 1.5, "X must be a whole number"],
    [{ type: "date" }, "2026-02-28", { x: "2026-02-28" }],
    [{ type: "date" }, "2026-02-30", "X is not valid"],
    [
      { type: "date", min: "2026-01-01" },
      "2025-12-31",
      "X must be 2026-01-01 or more",
    ],
    [{ type: "time" }, "25:00", "X is not valid"],
    [{ type: "datetime-local" }, "2026-02-28T10:30", { x: "2026-02-28T10:30" }],
    [{ type: "checkbox" }, undefined, { x: false }],
    [{ type: "checkbox", required: true }, false, 'Tick "X" to continue'],
    [
      { type: "select", options: ["a"] },
      "b",
      "Choose one of the options for X",
    ],
    [
      { type: "radio", options: [{ value: "a", label: "A", disabled: true }] },
      "a",
      "Choose one of the options for X",
    ],
    [{ type: "checkboxes", options: ["a", "b"] }, undefined, { x: [] }],
    [{ type: "checkboxes", options: ["a", "b"] }, ["a", "a"], { x: ["a"] }],
    [
      { type: "checkboxes", options: ["a", "b"], required: true },
      [],
      "Choose an option for X",
    ],
    [
      { type: "checkboxes", options: ["a", "b"], maxItems: 1 },
      ["a", "b"],
      "X can have at most 1 item",
    ],
    [{ type: "list", fields: [], minItems: 1 }, [], "X needs at least 1 item"],
    [{ type: "list", fields: [] }, "nope", "X is not valid"],
    [{ type: "group", fields: [] }, [], "X is not valid"],
  ])("%j with %j", async (field, value, expected) => {
    expect(await check(field, value)).toEqual(expected);
  });

  test("matches fails for a different or missing value", async () => {
    const fields = defineFields([
      { name: "password", label: "Password", type: "password" },
      { name: "again", label: "Repeat", type: "password", matches: "password" },
    ]);
    for (const again of ["other", ""]) {
      expect(await validateForm(fields, { password: "secret", again })).toEqual(
        {
          success: false,
          errors: { again: "Repeat must match Password" },
        },
      );
    }
    expect(
      (await validateForm(fields, { password: "s", again: "s" })).success,
    ).toBe(true);
  });

  test("custom validators and messages, field before form", async () => {
    const fields = defineFields([
      {
        name: "a",
        type: "text",
        validate: (value) => value === "no" && "Not that",
      },
      {
        name: "b",
        type: "text",
        required: true,
        messages: { required: "B please" },
      },
      { name: "c", label: "C", type: "text", required: true },
    ]);
    const result = await validateForm(
      fields,
      { a: "no" },
      { messages: { required: ({ label }) => `${label} fehlt` } },
    );
    expect(result.errors).toEqual({
      a: "Not that",
      b: "B please",
      c: "C fehlt",
    });
  });
});

describe("conditions", () => {
  const visible = async (showWhen: object, values: object) => {
    const fields = parseFields([
      { name: "role", type: "text" },
      { name: "age", type: "number" },
      { name: "tags", type: "checkboxes", options: ["a", "b"] },
      { name: "ok", type: "checkbox" },
      { name: "home", type: "group", fields: [{ name: "city", type: "text" }] },
      { name: "x", type: "text", showWhen },
    ]);
    const result = await validateForm(fields, { ...values, x: "here" });
    return result.success && "x" in result.data;
  };

  test.each([
    [{ field: "role" }, { role: "a" }, true],
    [{ field: "role" }, {}, false],
    [{ field: "ok" }, { ok: false }, false],
    [{ field: "role", equals: "a" }, { role: "a" }, true],
    [{ field: "role", notEquals: "a" }, {}, true],
    [{ field: "role", in: ["a", "b"] }, { role: "c" }, false],
    [{ field: "tags", includes: "b" }, { tags: ["b"] }, true],
    [{ field: "age", min: 18 }, { age: "20" }, true],
    [{ field: "age", max: 18 }, {}, false],
    [{ field: "home.city", equals: "Pune" }, { home: { city: "Pune" } }, true],
    [{ not: { field: "ok" } }, {}, true],
    [{ all: [{ field: "ok" }, { field: "role" }] }, { ok: true }, false],
    [{ any: [{ field: "ok" }, { field: "role" }] }, { ok: true }, true],
  ])("%j with %j is %s", async (showWhen, values, expected) => {
    expect(await visible(showWhen, values)).toBe(expected);
  });

  test("hiding cascades, and hidden required fields do not block", async () => {
    const fields = defineFields([
      { name: "a", type: "checkbox" },
      { name: "b", type: "text", showWhen: { field: "a" }, required: true },
      { name: "c", type: "text", showWhen: { field: "b" }, required: true },
    ]);
    expect(
      await validateForm(fields, { a: false, b: "stale", c: "stale" }),
    ).toEqual({
      success: true,
      data: { a: false },
    });
  });

  test("list rows look at their own row first, then outwards", async () => {
    const fields = defineFields([
      { name: "strict", type: "checkbox" },
      {
        name: "rows",
        type: "list",
        fields: [
          { name: "kind", type: "text" },
          {
            name: "note",
            type: "text",
            required: true,
            showWhen: { field: "kind", equals: "other" },
          },
          {
            name: "why",
            type: "text",
            required: true,
            showWhen: { field: "strict" },
          },
        ],
      },
    ]);
    const result = await validateForm(fields, {
      strict: true,
      rows: [{ kind: "other" }, { kind: "plain", note: "dropped", why: "ok" }],
    });
    expect(result.errors).toEqual({
      "rows.0.note": "note is required",
      "rows.0.why": "why is required",
    });
  });

  test("circular conditions end", async () => {
    const fields = defineFields([
      { name: "a", type: "text", showWhen: { field: "b" } },
      { name: "b", type: "text", showWhen: { field: "a" } },
    ]);
    expect((await validateForm(fields, { a: "1", b: "2" })).data).toEqual({
      a: "1",
      b: "2",
    });
  });
});

describe("untrusted data", () => {
  const fields = defineFields([
    { name: "name", type: "text" },
    { name: "plan", type: "text", disabled: true },
    {
      name: "rows",
      type: "list",
      maxItems: 2,
      fields: [{ name: "v", type: "text", required: true }],
    },
  ]);

  test("drops unknown and disabled fields", async () => {
    const values = JSON.parse(
      '{"name":"a","isAdmin":true,"plan":"pro","__proto__":{"polluted":1}}',
    );
    const result = await validateForm(fields, values);
    expect(result.data).toEqual({ name: "a", rows: [] });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("ignores inherited properties", async () => {
    expect(
      (await validateForm(fields, Object.create({ name: "inherited" }))).data,
    ).toEqual({ rows: [] });
  });

  test.each([null, undefined, "x", 3, []])(
    "rejects %j as a whole",
    async (values) => {
      expect((await validateForm(fields, values)).errors).toHaveProperty(
        "$form",
      );
    },
  );

  test("rejects malformed and oversized lists", async () => {
    expect((await validateForm(fields, { rows: [null] })).errors).toEqual({
      rows: "rows is not valid",
    });
    expect((await validateForm(fields, { rows: [{}, {}, {}] })).errors).toEqual(
      {
        rows: "rows can have at most 2 items",
      },
    );
  });
});

describe("Standard Schema", () => {
  const fields = defineFields([
    { name: "from", type: "number", required: true },
    { name: "to", type: "number", required: true },
    { name: "links", type: "list", fields: [{ name: "url", type: "text" }] },
  ]);
  const values = { from: "2", to: "1", links: [{ url: "x" }] };

  test("Zod: refinements, transforms and nested paths", async () => {
    const schema = z
      .object({
        from: z.number(),
        to: z.number(),
        links: z.array(z.object({ url: z.string().min(2, "Short") })),
      })
      .refine((d) => d.to > d.from, {
        path: ["to"],
        message: "Ends before it starts",
      });
    expect((await validateForm(fields, values, { schema })).errors).toEqual({
      "links.0.url": "Short",
      to: "Ends before it starts",
    });
    const sum = z
      .object({ from: z.number(), to: z.number() })
      .transform((d) => d.from + d.to);
    expect((await validateForm(fields, values, { schema: sum })).data).toBe(3);
  });

  test("Valibot, whose paths are objects", async () => {
    const schema = v.object({
      links: v.array(
        v.object({ url: v.pipe(v.string(), v.minLength(2, "Short")) }),
      ),
    });
    expect((await validateForm(fields, values, { schema })).errors).toEqual({
      "links.0.url": "Short",
    });
  });

  test("errors for fields that are not shown go to the form", async () => {
    const schema = z.object({ secret: z.string("Secret missing") });
    expect((await validateForm(fields, values, { schema })).errors).toEqual({
      $form: "Secret missing",
    });
  });
});

describe("parseFields", () => {
  const ok = { name: "a", type: "text" };
  test.each<[unknown, string]>([
    [{}, "fields: must be an array"],
    [[null], "fields[0]: must be an object"],
    [[{ ...ok, name: "a.b" }], "fields[0].name"],
    [[JSON.parse('{"name":"__proto__","type":"text"}')], "fields[0].name"],
    [[{ ...ok, name: "constructor" }], "fields[0].name"],
    [[ok, ok], 'fields[1].name: "a" is used twice'],
    [[{ ...ok, type: "rating" }], 'unknown field type "rating"'],
    [[{ ...ok, type: "toString" }], 'unknown field type "toString"'],
    [[{ ...ok, label: { evil: 1 } }], "fields[0].label: must be a string"],
    [[{ ...ok, messages: { required: 5 } }], "fields[0].messages"],
    [[{ ...ok, required: "false" }], "fields[0].required"],
    [[{ ...ok, minLength: "3" }], "fields[0].minLength"],
    [
      [{ ...ok, pattern: "(" }],
      "fields[0].pattern: is not a valid regular expression",
    ],
    [[{ ...ok, type: "select" }], "fields[0].options"],
    [[{ ...ok, type: "select", options: [1] }], "fields[0].options[0]"],
    [[{ ...ok, type: "group" }], "fields[0].fields: must be an array"],
    [
      [{ ...ok, type: "list", fields: [{ name: "b" }] }],
      "fields[0].fields[0].type",
    ],
    [[{ ...ok, showWhen: {} }], "fields[0].showWhen"],
    [
      [{ ...ok, showWhen: { any: [{ field: "zzz" }] } }],
      'there is no field "zzz"',
    ],
    [[{ ...ok, matches: "zzz" }], 'there is no field "zzz"'],
  ])("%j", (json, problem) => {
    expect(() => parseFields(json)).toThrow(FieldConfigError);
    expect(() => parseFields(json)).toThrow(problem);
  });

  test("allows listed custom types", () => {
    const json = [{ name: "a", type: "rating" }];
    expect(parseFields(json, { types: ["rating"] })).toBe(json);
  });
});

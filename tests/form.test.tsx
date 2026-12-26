import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { StrictMode, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { useFormContext } from "react-hook-form";
import { describe, expect, test, vi } from "vitest";
import { z } from "zod";
import {
  createDynamicForm,
  defineFields,
  DynamicForm,
  FormError,
  FormField,
  FormFields,
  SubmitButton,
  validateForm,
  type ControlProps,
  type Field,
} from "dynamic-form-component";

const setup = (
  fields: readonly Field[],
  props: Partial<Parameters<typeof DynamicForm>[0]> = {},
) => {
  const onSubmit = vi.fn();
  const user = userEvent.setup();
  const view = render(
    <StrictMode>
      <DynamicForm fields={fields} onSubmit={onSubmit} {...props} />
    </StrictMode>,
  );
  return {
    ...view,
    user,
    onSubmit,
    submit: async () => {
      await user.click(screen.getByRole("button", { name: "Submit" }));
      return onSubmit.mock.calls.at(-1)?.[0];
    },
  };
};

const options = [{ value: "a", label: "Option A" }, "b"];

describe("submitting", () => {
  test("gives typed values for every built-in control", async () => {
    const { user, submit } = setup([
      { name: "text", type: "text", label: "Text" },
      { name: "bio", type: "textarea", label: "Bio" },
      { name: "age", type: "number", label: "Age" },
      { name: "day", type: "date", label: "Day" },
      { name: "pick", type: "select", label: "Pick", options },
      { name: "one", type: "radio", label: "One", options },
      {
        name: "many",
        type: "checkboxes",
        label: "Many",
        options: ["x", "y", "z"],
      },
      { name: "ok", type: "checkbox", label: "I agree" },
      { name: "pw", type: "password", label: "Password" },
    ]);
    await user.type(screen.getByLabelText("Text"), "hi");
    await user.type(screen.getByLabelText("Bio"), "me");
    await user.type(screen.getByLabelText("Age"), "-1.5");
    fireEvent.change(screen.getByLabelText("Day"), {
      target: { value: "2026-02-28" },
    });
    await user.selectOptions(screen.getByLabelText("Pick"), "Option A");
    await user.click(screen.getByLabelText("b"));
    await user.click(screen.getByLabelText("z"));
    await user.click(screen.getByLabelText("x"));
    await user.click(screen.getByLabelText("I agree"));
    await user.type(screen.getByLabelText("Password"), "secret");
    expect(await submit()).toEqual({
      text: "hi",
      bio: "me",
      age: -1.5,
      day: "2026-02-28",
      pick: "a",
      one: "b",
      many: ["x", "z"],
      ok: true,
      pw: "secret",
    });
  });

  test("leaves empty optional fields out and keeps booleans and arrays", async () => {
    const { submit } = setup([
      { name: "text", type: "text" },
      { name: "n", type: "number" },
      { name: "one", type: "radio", options },
      { name: "ok", type: "checkbox" },
      { name: "many", type: "checkboxes", options },
    ]);
    expect(await submit()).toEqual({ ok: false, many: [] });
  });

  test("starts from field defaults, overridden by defaultValues", async () => {
    const { submit } = setup(
      [
        { name: "a", type: "text", defaultValue: "field" },
        { name: "b", type: "text", defaultValue: "field" },
        { name: "one", type: "radio", options, defaultValue: "a" },
        { name: "many", type: "checkboxes", options, defaultValue: ["b"] },
        { name: "zero", type: "number", defaultValue: 0 },
        {
          name: "g",
          type: "group",
          fields: [
            { name: "x", type: "text", defaultValue: "in" },
            { name: "y", type: "text" },
          ],
        },
      ],
      { defaultValues: { b: "form", g: { y: "form" } } },
    );
    expect(await submit()).toEqual({
      a: "field",
      b: "form",
      one: "a",
      many: ["b"],
      zero: 0,
      g: { x: "in", y: "form" },
    });
  });

  test("a cleared number with a default stays empty", async () => {
    const { user, submit } = setup([
      { name: "n", type: "number", label: "N", defaultValue: 5 },
    ]);
    await user.clear(screen.getByLabelText("N"));
    expect(screen.getByLabelText("N")).toHaveValue(null);
    expect(await submit()).toEqual({});
  });

  test("ignores a second click while submitting", async () => {
    let finish = () => {};
    const onSubmit = vi.fn(
      () => new Promise<void>((resolve) => (finish = resolve)),
    );
    const { user } = setup([], { onSubmit });
    const button = screen.getByRole("button", { name: "Submit" });
    await user.click(button);
    await user.click(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(button).toHaveAttribute("aria-disabled", "true");
    await act(async () => finish());
    await user.click(button);
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  test("a reset button restores the defaults", async () => {
    const { user } = setup(
      [
        { name: "t", type: "text", label: "T", defaultValue: "old" },
        { name: "one", type: "radio", options, defaultValue: "a" },
      ],
      {
        children: (
          <>
            <FormFields />
            <button type="reset">Reset</button>
          </>
        ),
      },
    );
    await user.type(screen.getByLabelText("T"), "er");
    await user.click(screen.getByLabelText("b"));
    await user.click(screen.getByText("Reset"));
    expect(screen.getByLabelText("T")).toHaveValue("old");
    expect(screen.getByLabelText("Option A")).toBeChecked();
  });

  test("fields added later get their defaults", async () => {
    const first: Field[] = [{ name: "a", type: "text" }];
    const onSubmit = vi.fn();
    const { rerender } = render(
      <DynamicForm fields={first} onSubmit={onSubmit} />,
    );
    rerender(
      <DynamicForm
        fields={[
          ...first,
          { name: "b", type: "text", required: true, defaultValue: "late" },
        ]}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0]![0]).toEqual({ b: "late" });
  });
});

describe("errors", () => {
  test("block the submit, focus the first field and are linked to it", async () => {
    const { submit, onSubmit, user } = setup([
      { name: "a", type: "text", label: "A" },
      {
        name: "b",
        type: "text",
        label: "B",
        required: true,
        description: "Help",
      },
      { name: "one", type: "radio", label: "One", options, required: true },
    ]);
    await submit();
    expect(onSubmit).not.toHaveBeenCalled();
    const input = screen.getByRole("textbox", { name: "B" });
    expect(input).toHaveFocus();
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription("Help B is required");
    expect(
      screen.getByRole("radiogroup", { name: "One" }),
    ).toHaveAccessibleDescription("Choose an option for One");
    await user.type(input, "x");
    await waitFor(() => expect(input).toBeValid());
  });

  test("appear after leaving a field, not while first typing", async () => {
    const { user } = setup([{ name: "e", type: "email", label: "E" }]);
    await user.type(screen.getByLabelText("E"), "nope");
    expect(screen.queryByText(/name@example.com/)).toBeNull();
    await user.tab();
    expect(await screen.findByText(/name@example.com/)).toBeInTheDocument();
  });

  test("returned from onSubmit land on their fields or the form", async () => {
    const { user, submit } = setup(
      [
        { name: "email", type: "text", label: "Email" },
        {
          name: "links",
          type: "list",
          label: "Links",
          fields: [{ name: "url", type: "text", label: "URL" }],
          defaultValue: [{}],
        },
      ],
      {
        onSubmit: () => ({
          errors: {
            email: "Taken",
            links: "Too few",
            "links.0.url": "Dead",
            $form: "Try later",
          },
        }),
      },
    );
    await submit();
    expect(await screen.findByText("Taken")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveFocus();
    expect(
      screen.getByRole("group", { name: "Links" }),
    ).toHaveAccessibleDescription("Too few");
    expect(screen.getByLabelText("URL")).toHaveAccessibleDescription("Dead");
    expect(screen.getByRole("alert")).toHaveTextContent("Try later");
    await user.type(screen.getByLabelText("Email"), "x");
    await waitFor(() => expect(screen.queryByText("Taken")).toBeNull());
  });

  test("from a schema about a hidden field are still visible", async () => {
    const { submit, onSubmit } = setup([{ name: "a", type: "text" }], {
      schema: z.object({ gone: z.string("Gone is missing") }) as never,
    });
    await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Gone is missing",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("the browser and a server agree", async () => {
    const fields = defineFields([
      { name: "a", label: "A", type: "text", required: true },
      {
        name: "b",
        label: "B",
        type: "text",
        required: true,
        showWhen: { field: "a", equals: "x" },
      },
    ]);
    const { user, submit } = setup(fields);
    await submit();
    expect(await screen.findByText("A is required")).toBeInTheDocument();
    expect((await validateForm(fields, {})).errors).toEqual({
      a: "A is required",
    });
    await user.type(screen.getByLabelText(/^A/), "x");
    await submit();
    expect(await screen.findByText("B is required")).toBeInTheDocument();
    expect((await validateForm(fields, { a: "x" })).errors).toEqual({
      b: "B is required",
    });
  });
});

describe("conditions, groups and lists", () => {
  test("a field appears, is submitted, and keeps its value while hidden", async () => {
    const { user, submit } = setup([
      { name: "on", type: "checkbox", label: "On" },
      { name: "why", type: "text", label: "Why", showWhen: { field: "on" } },
    ]);
    expect(screen.queryByLabelText("Why")).toBeNull();
    await user.click(screen.getByLabelText("On"));
    await user.type(screen.getByLabelText("Why"), "because");
    expect(await submit()).toEqual({ on: true, why: "because" });
    await user.click(screen.getByLabelText("On"));
    expect(await submit()).toEqual({ on: false });
    await user.click(screen.getByLabelText("On"));
    expect(screen.getByLabelText("Why")).toHaveValue("because");
  });

  test("rows can be added and removed, with focus following", async () => {
    const { user, submit } = setup([
      {
        name: "links",
        type: "list",
        label: "Links",
        minItems: 1,
        maxItems: 3,
        addLabel: "Add link",
        fields: [
          { name: "id", type: "text", label: "Id" },
          { name: "other", type: "checkbox", label: "Other" },
          {
            name: "note",
            type: "text",
            label: "Note",
            showWhen: { field: "other" },
          },
        ],
      },
    ]);
    expect(screen.queryByRole("button", { name: /Remove/ })).toBeNull();
    const add = screen.getByRole("button", { name: "Add link" });
    await user.click(add);
    await waitFor(() =>
      expect(screen.getAllByLabelText("Id")[1]).toHaveFocus(),
    );
    await user.keyboard("second");
    await user.click(screen.getAllByLabelText("Other")[1]!);
    expect(screen.getAllByLabelText("Note")).toHaveLength(1);
    await user.click(add);
    await user.click(add);
    expect(screen.getAllByLabelText("Id")).toHaveLength(3);
    await user.click(screen.getByRole("button", { name: "Remove item 1" }));
    expect(add).toHaveFocus();
    expect(await submit()).toEqual({
      links: [{ id: "second", other: true }, { other: false }],
    });
  });

  test("a list shows its own error beside those of its rows", async () => {
    const { submit } = setup(
      [
        {
          name: "l",
          type: "list",
          label: "L",
          minItems: 2,
          fields: [{ name: "v", type: "text", label: "V", required: true }],
        },
      ],
      { defaultValues: { l: [{}] } },
    );
    await submit();
    expect(
      await screen.findByText("L needs at least 2 items"),
    ).toBeInTheDocument();
    expect(screen.getByText("V is required")).toBeInTheDocument();
  });
});

describe("customising", () => {
  const Rating = ({
    id,
    value,
    onChange,
    onBlur,
    inputRef,
    field,
  }: ControlProps<number>) => (
    <button
      id={id}
      type="button"
      ref={inputRef as React.Ref<HTMLButtonElement>}
      onBlur={onBlur}
      onClick={() => onChange((value ?? 0) + 1)}
    >
      {value ?? 0} of {String(field.props?.max)}
    </button>
  );
  const Upper = ({ id, value, onChange }: ControlProps<string>) => (
    <input
      id={id}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value.toUpperCase())}
    />
  );
  const custom = createDynamicForm({
    controls: { rating: Rating, text: Upper },
    slots: {
      SubmitButton: ({ children }) => (
        <button className="mine">{children}</button>
      ),
    },
  });

  test("new controls, replaced controls and slots", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(
      <custom.DynamicForm
        fields={[
          {
            name: "stars",
            type: "rating",
            label: "Stars",
            required: true,
            props: { max: 5 },
          },
          { name: "code", type: "text", label: "Code" },
        ]}
        labels={{ submit: "Send" }}
        onSubmit={onSubmit}
      />,
    );
    await user.click(screen.getByText("Send"));
    const stars = screen.getByRole("button", { name: /Stars/ });
    expect(await screen.findByText("Stars is required")).toBeInTheDocument();
    expect(stars).toHaveFocus();
    await user.click(stars);
    await user.type(screen.getByLabelText("Code"), "ab");
    expect(screen.getByText("Send")).toHaveClass("mine");
    await user.click(screen.getByText("Send"));
    expect(onSubmit.mock.calls[0]![0]).toEqual({ stars: 1, code: "AB" });
  });

  test("your own layout, with access to react-hook-form", async () => {
    const Live = () => (
      <output>{String(useFormContext().watch("home.city"))}</output>
    );
    const { user } = setup(
      [
        { name: "a", type: "text", label: "A" },
        {
          name: "home",
          type: "group",
          fields: [{ name: "city", type: "text", label: "City" }],
        },
      ],
      {
        children: (
          <>
            <FormField name="home.city" />
            <Live />
            <FormFields names={["a"]} />
            <FormError />
            <SubmitButton>Save</SubmitButton>
          </>
        ),
      },
    );
    expect(screen.getAllByRole("textbox")[0]).toBe(
      screen.getByLabelText("City"),
    );
    await user.type(screen.getByLabelText("City"), "Pune");
    expect(screen.getByRole("status")).toHaveTextContent("Pune");
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  test.each<[string, ReactNode]>([
    [
      'no field "nope"',
      <DynamicForm key="1" fields={[]} onSubmit={() => {}}>
        <FormField name="nope" />
      </DynamicForm>,
    ],
    ["inside a <DynamicForm>", <FormFields key="2" />],
    [
      'No control for field type "zzz"',
      <DynamicForm
        key="3"
        fields={[{ name: "a", type: "zzz" } as never]}
        onSubmit={() => {}}
      />,
    ],
  ])("mistakes are explained: %s", (message, element) => {
    const silence = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(element)).toThrow(message);
    silence.mockRestore();
  });
});

const everything = defineFields([
  {
    name: "name",
    label: "Name",
    type: "text",
    required: true,
    description: "As on your ID",
  },
  {
    name: "pw",
    label: "Password",
    type: "password",
    autoComplete: "new-password",
  },
  { name: "age", label: "Age", type: "number" },
  { name: "bio", label: "Bio", type: "textarea" },
  {
    name: "size",
    label: "Size",
    type: "select",
    options: ["S", "M"],
    defaultValue: "M",
  },
  {
    name: "plan",
    label: "Plan",
    type: "radio",
    options: ["Free", "Pro"],
    defaultValue: "Pro",
    required: true,
  },
  {
    name: "days",
    label: "Days",
    type: "checkboxes",
    options: ["Mon", "Tue"],
    defaultValue: ["Tue"],
    required: true,
  },
  { name: "ok", label: "I agree", type: "checkbox", required: true },
  {
    name: "home",
    label: "Home",
    type: "group",
    fields: [{ name: "city", label: "City", type: "text" }],
  },
  {
    name: "links",
    label: "Links",
    type: "list",
    minItems: 1,
    fields: [{ name: "url", label: "URL", type: "url", required: true }],
  },
]);

test("no accessibility violations found by axe, before and after errors", async () => {
  const { container, submit } = setup(everything);
  const violations = async () =>
    (
      await axe.run(container, { rules: { region: { enabled: false } } })
    ).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`);
  expect(await violations()).toEqual([]);
  await submit();
  expect(await screen.findByText("Name is required")).toBeInTheDocument();
  expect(await violations()).toEqual([]);
});

test("server HTML already contains the default values", () => {
  const html = document.createElement("div");
  html.innerHTML = renderToString(
    <DynamicForm
      fields={everything}
      defaultValues={{ name: "Asha" }}
      onSubmit={() => {}}
    />,
  );
  expect(html.querySelector("input[type=text]")).toHaveAttribute(
    "value",
    "Asha",
  );
  expect(html.querySelector("input[value=Pro]")).toHaveAttribute("checked");
  expect(html.querySelector("input[value=Tue]")).toHaveAttribute("checked");
  expect(html.querySelector("option[selected]")).toHaveTextContent("M");
});

test("two forms with the same fields do not share ids or radio groups", async () => {
  const fields: Field[] = [
    { name: "one", type: "radio", options: ["x", "y"], defaultValue: "x" },
  ];
  render(
    <>
      <DynamicForm fields={fields} onSubmit={() => {}} />
      <DynamicForm fields={fields} onSubmit={() => {}} />
    </>,
  );
  await userEvent.click(screen.getAllByLabelText("y")[1]!);
  expect(screen.getAllByLabelText("x")[0]).toBeChecked();
  const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
  expect(new Set(ids).size).toBe(ids.length);
});

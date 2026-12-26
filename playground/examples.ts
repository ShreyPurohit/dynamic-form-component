import type { Field } from "dynamic-form-component";

export const examples: Record<string, readonly Field[]> = {
  "Workshop booking": [
    {
      name: "name",
      label: "Full name",
      type: "text",
      required: true,
      autoComplete: "name",
    },
    {
      name: "email",
      label: "Email",
      type: "email",
      required: true,
      autoComplete: "email",
    },
    {
      name: "session",
      label: "Session",
      type: "radio",
      required: true,
      options: ["Morning", "Afternoon"],
    },
    { name: "lunch", label: "I'd like lunch", type: "checkbox" },
    {
      name: "diet",
      label: "Dietary needs",
      type: "checkboxes",
      options: ["Vegetarian", "Vegan", "Gluten-free"],
      showWhen: { field: "lunch" },
    },
    {
      name: "guests",
      label: "Guests",
      type: "list",
      addLabel: "Add a guest",
      maxItems: 3,
      fields: [
        { name: "name", label: "Guest name", type: "text", required: true },
        { name: "age", label: "Age", type: "number", min: 0, integer: true },
      ],
    },
  ],
  "Account sign-up": [
    {
      name: "email",
      label: "Email",
      type: "email",
      required: true,
      autoComplete: "email",
    },
    {
      name: "password",
      label: "Password",
      type: "password",
      required: true,
      minLength: 12,
      description: "At least 12 characters. A short sentence works well.",
      autoComplete: "new-password",
    },
    {
      name: "repeat",
      label: "Repeat password",
      type: "password",
      matches: "password",
      messages: { matches: "The two passwords are different" },
      autoComplete: "new-password",
    },
    {
      name: "terms",
      label: "I accept the terms",
      type: "checkbox",
      required: true,
    },
  ],
  "Delivery address": [
    {
      name: "address",
      label: "Address",
      type: "group",
      fields: [
        {
          name: "street",
          label: "Street",
          type: "text",
          required: true,
          autoComplete: "street-address",
        },
        {
          name: "city",
          label: "City",
          type: "text",
          required: true,
          autoComplete: "address-level2",
        },
        {
          name: "country",
          label: "Country",
          type: "select",
          required: true,
          options: [
            { value: "IN", label: "India" },
            { value: "US", label: "United States" },
            { value: "OTHER", label: "Somewhere else" },
          ],
        },
        {
          name: "pin",
          label: "PIN code",
          type: "text",
          required: true,
          pattern: "\\d{6}",
          messages: { pattern: "A PIN code has 6 digits" },
          showWhen: { field: "country", equals: "IN" },
        },
      ],
    },
    { name: "when", label: "Deliver on", type: "date", min: "2026-01-01" },
    {
      name: "note",
      label: "Note for the courier",
      type: "textarea",
      maxLength: 200,
    },
  ],
};

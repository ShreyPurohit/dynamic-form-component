// New Next.js projects have `strict` off, where `undefined` fits every type.
import {
  defineFields,
  DynamicForm,
  validateForm,
} from "dynamic-form-component";

const fields = defineFields([{ name: "a", type: "number", required: true }]);

export const form = (
  <DynamicForm fields={fields} onSubmit={(data) => data.a.toFixed()} />
);

export const check = async () => {
  const result = await validateForm(fields, {});
  return result.success ? result.data.a.toFixed() : result.errors.a;
};

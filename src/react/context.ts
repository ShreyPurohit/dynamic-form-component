import { createContext, useContext } from "react";
import type { AnyField } from "../core/types";
import type { ControlMap, Labels, Slots } from "./types";

export interface FormContextValue {
  formId: string;
  fields: readonly AnyField[];
  controls: ControlMap;
  slots: Slots;
  labels: Labels;
}

const FormContext = createContext<FormContextValue | null>(null);

export const FormContextProvider = FormContext.Provider;

export const useDynamicFormContext = (): FormContextValue => {
  const context = useContext(FormContext);
  if (!context) {
    throw new Error(
      "FormField, FormFields, FormError and SubmitButton must be inside a <DynamicForm>.",
    );
  }
  return context;
};

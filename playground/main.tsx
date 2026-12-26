import "@fontsource-variable/public-sans";
import {
  DynamicForm,
  FieldConfigError,
  parseFields,
  type Field,
} from "dynamic-form-component";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import "../src/styles.css";
import { examples } from "./examples";
import "./playground.css";

const names = Object.keys(examples);
const toJson = (name: string) => JSON.stringify(examples[name], null, 2);

const read = (
  json: string,
): { fields: readonly Field[] } | { problem: string } => {
  try {
    return { fields: parseFields(JSON.parse(json)) };
  } catch (error) {
    if (error instanceof FieldConfigError) return { problem: error.message };
    return { problem: `Not valid JSON yet: ${(error as Error).message}` };
  }
};

function Playground() {
  const [example, setExample] = useState(names[0]!);
  const [json, setJson] = useState(() => toJson(names[0]!));
  const [form, setForm] = useState(() => ({
    fields: examples[names[0]!]!,
    version: 0,
  }));
  const [data, setData] = useState<unknown>();
  const result = read(json);
  const problem = "problem" in result ? result.problem : undefined;

  const edit = (next: string) => {
    setJson(next);
    const parsed = read(next);
    // While the JSON is broken, keep the last form that worked.
    if ("problem" in parsed) return;
    setForm(({ version }) => ({ fields: parsed.fields, version: version + 1 }));
    setData(undefined);
  };

  return (
    <>
      <header>
        <h1>Describe a form in JSON. Get a working React form.</h1>
        <p>
          Edit the yellow sheet and fill in the white one. The pink copy is what
          your code receives.
        </p>
        <p>
          <code>npm install dynamic-form-component react-hook-form</code>
          <a href="https://github.com/ShreyPurohit/dynamic-form-component#readme">
            Read the docs
          </a>
        </p>
      </header>
      <main>
        <section className="sheet definition" aria-labelledby="definition">
          <h2 id="definition">Definition</h2>
          <label>
            Example
            <select
              value={example}
              onChange={(event) => {
                setExample(event.target.value);
                edit(toJson(event.target.value));
              }}
            >
              {names.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <textarea
            aria-label="Form definition in JSON"
            aria-describedby="problem"
            aria-invalid={problem ? true : undefined}
            spellCheck={false}
            value={json}
            onChange={(event) => edit(event.target.value)}
          />
          <p id="problem" role="status">
            {problem ?? "The form is up to date."}
          </p>
        </section>
        <section className="sheet form" aria-labelledby="form">
          <h2 id="form">{example}</h2>
          <DynamicForm
            key={form.version}
            fields={form.fields}
            onSubmit={(submitted) => setData(submitted)}
          />
        </section>
        <section className="sheet copy" aria-labelledby="copy">
          <h2 id="copy">Submitted data</h2>
          <div role="status">
            {data === undefined ? (
              <p>Submit the form to get your copy.</p>
            ) : (
              <pre>{JSON.stringify(data, null, 2)}</pre>
            )}
          </div>
        </section>
      </main>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Playground />
  </StrictMode>,
);

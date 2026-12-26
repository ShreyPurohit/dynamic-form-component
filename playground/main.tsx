import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/schibsted-grotesk";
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
import { formatJson, Highlighted } from "./json";
import "./playground.css";

const INSTALL = "npm install dynamic-form-component react-hook-form";
const REPO = "https://github.com/ShreyPurohit/dynamic-form-component";
const names = Object.keys(examples);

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

function Install() {
  const [copied, setCopied] = useState(false);
  return (
    <div className="install">
      <code>{INSTALL}</code>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(INSTALL);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}

function Workbench() {
  const [example, setExample] = useState(names[0]!);
  const [json, setJson] = useState(() => formatJson(examples[names[0]!]));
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
    <main>
      <div className="examples" role="group" aria-label="Examples">
        {names.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === example}
            onClick={() => {
              setExample(name);
              edit(formatJson(examples[name]));
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="workbench">
        <section className="editor" aria-labelledby="editor">
          <h2 id="editor">Fields</h2>
          <div className="code">
            <pre aria-hidden="true">
              <Highlighted json={json} />
              {"\n"}
            </pre>
            <textarea
              aria-label="Fields in JSON"
              aria-describedby="problem"
              aria-invalid={problem ? true : undefined}
              autoCapitalize="off"
              autoComplete="off"
              spellCheck={false}
              wrap="off"
              value={json}
              onChange={(event) => edit(event.target.value)}
            />
          </div>
          <p id="problem" role="status" data-problem={problem ? "" : undefined}>
            {problem ?? "Edit anything. The form updates as you type."}
          </p>
        </section>
        <section className="preview" aria-labelledby="preview">
          <h2 id="preview">{example}</h2>
          <DynamicForm
            key={form.version}
            fields={form.fields}
            onSubmit={(submitted) => setData(submitted)}
          />
        </section>
        <section className="result" aria-labelledby="result">
          <h2 id="result">Submitted data</h2>
          <div role="status">
            {data === undefined ? (
              <p>Fill in the form and submit it to see what your code gets.</p>
            ) : (
              <pre>
                <Highlighted json={formatJson(data)} />
              </pre>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function Page() {
  return (
    <>
      <header>
        <nav aria-label="Project">
          <strong>dynamic-form-component</strong>
          <a href={`${REPO}#readme`}>Docs</a>
          <a href={REPO}>GitHub</a>
          <a href="https://www.npmjs.com/package/dynamic-form-component">npm</a>
        </nav>
        <h1>React forms from plain data</h1>
        <p>
          List your fields as JSON or TypeScript. Get an accessible form, typed
          results, and the same checks on your server.
        </p>
        <Install />
      </header>
      <Workbench />
      <footer>
        <p>
          Works with React 18 and 19, and with your own components.{" "}
          <a href={`${REPO}#your-own-components`}>See how to plug them in</a>
        </p>
      </footer>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
);

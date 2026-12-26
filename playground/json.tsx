import type { ReactNode } from "react";

const WIDTH = 78;

const oneLine = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(oneLine).join(", ")}]`;
  if (typeof value === "object" && value !== null) {
    const entries = Object.entries(value).map(
      ([key, v]) => `${JSON.stringify(key)}: ${oneLine(v)}`,
    );
    return entries.length ? `{ ${entries.join(", ")} }` : "{}";
  }
  return JSON.stringify(value);
};

/** Like JSON.stringify, but keeps whatever fits on one line there. */
export const formatJson = (value: unknown, indent = "", used = 0): string => {
  const flat = oneLine(value);
  if (indent.length + used + flat.length <= WIDTH && indent) return flat;
  if (typeof value !== "object" || value === null) return flat;
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (!value.length) return "[]";
    const rows = value.map((v) => inner + formatJson(v, inner));
    return `[\n${rows.join(",\n")}\n${indent}]`;
  }
  const rows = Object.entries(value).map(([key, v]) => {
    const start = `${JSON.stringify(key)}: `;
    return inner + start + formatJson(v, inner, start.length);
  });
  return rows.length ? `{\n${rows.join(",\n")}\n${indent}}` : "{}";
};

const TOKEN =
  /("(?:\\.|[^"\\\n])*")(?=(\s*:)?)|\b(true|false|null)\b|-?\d+(?:\.\d+)?/g;

export function Highlighted({ json }: { json: string }) {
  const parts: ReactNode[] = [];
  let end = 0;
  for (const match of json.matchAll(TOKEN)) {
    const [text, string, colon] = match;
    const kind = string ? (colon ? "key" : "string") : "literal";
    parts.push(
      json.slice(end, match.index),
      <span key={match.index} className={`token-${kind}`}>
        {text}
      </span>,
    );
    end = match.index + text.length;
  }
  return (
    <>
      {parts}
      {json.slice(end)}
    </>
  );
}

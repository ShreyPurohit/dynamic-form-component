import { copyFile } from "node:fs/promises";
import { defineConfig } from "tsdown";

const shared = {
  format: ["esm", "cjs"] as ["esm", "cjs"],
  platform: "neutral" as const,
  target: "es2022",
  dts: true,
  fixedExtension: true,
};

export default defineConfig([
  {
    ...shared,
    entry: { index: "src/index.ts" },
    // One file for the client entry, so the directive covers all of it.
    outputOptions: { banner: '"use client";' },
    onSuccess: () => copyFile("src/styles.css", "dist/styles.css"),
  },
  { ...shared, entry: { core: "src/core/index.ts" }, clean: false },
]);

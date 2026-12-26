import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    setupFiles: "tests/setup.ts",
    coverage: {
      include: ["src/**"],
      exclude: ["src/styles.css"],
      thresholds: { statements: 90, branches: 85, functions: 90, lines: 90 },
    },
    typecheck: { enabled: true, include: ["tests/**/*.test-d.{ts,tsx}"] },
  },
});

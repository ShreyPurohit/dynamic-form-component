import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  root: import.meta.dirname,
  // Relative, so the build works from any folder, such as GitHub Pages.
  base: "./",
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  server: { port: 5199, strictPort: true },
});

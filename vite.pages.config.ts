import { defineConfig } from "vite";

export default defineConfig({
  base: "/specreplay/",
  // Include only assets referenced by the workspace, never an entire public directory.
  publicDir: false,
  build: { outDir: "build/pages" },
});

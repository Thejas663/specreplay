import { defineConfig } from "vite";

// Vite can inherit NODE_ENV=development from a parent dev server even during a build.
process.env.NODE_ENV = "production";

export default defineConfig({
  base: "/specreplay/",
  envDir: false,
  // Include only assets referenced by the workspace, never an entire public directory.
  publicDir: false,
  build: { outDir: "build/pages" },
});

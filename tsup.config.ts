import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],

  format: ["esm"],
  target: "node20",
  platform: "node",

  outDir: "dist",
  clean: true,

  bundle: true,
  splitting: false,

  sourcemap: true,
  minify: true,

  // Preserve the CLI executable entry point.
  banner: {
    js: "#!/usr/bin/env node",
  },
});

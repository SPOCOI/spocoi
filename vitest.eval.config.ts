import { defineConfig } from "vitest/config";
import path from "path";

// The safety conversations call the real model and cost money, so they
// are kept out of `npm test` and run only with `npm run eval:safety`.
export default defineConfig({
  test: {
    environment: "node",
    include: ["evals/**/*.eval.ts"],
    testTimeout: 600_000,
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
});

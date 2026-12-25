import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
    // Phase 1 has no units yet; later phases add them under tests/unit.
    passWithNoTests: true,
  },
});

import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    // Some tests simulate minutes of walking. On a busy computer they need longer than the usual 5 seconds.
    testTimeout: 30_000,
    include: ["tests/unit/**/*.test.ts"],
  },
});

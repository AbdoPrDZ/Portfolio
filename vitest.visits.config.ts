import { defineConfig, mergeConfig } from "vitest/config";
import base from "./vitest.config.ts";

// Automated visitors walk through whole buildings. Each file takes about a minute at most, and they run
// beside each other. Run with: npm run test:visits
export default mergeConfig(
  { ...base, test: { ...base.test, include: [] } },
  defineConfig({
    test: { include: ["tests/visits/**/*.test.ts"], testTimeout: 120_000 },
  }),
);

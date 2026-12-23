import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const SIM_RULE =
  "src/sim runs without React and without a renderer, so it can be tested without a browser. Move this to src/scene or src/ui.";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/sim/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "zustand", message: `${SIM_RULE} "zustand/vanilla" is allowed.` },
            { name: "zustand/react", message: SIM_RULE },
          ],
          patterns: [
            {
              regex:
                "^(react|react-dom|three|@types/three|@react-three|postprocessing|motion|next)(/|$)",
              message: SIM_RULE,
            },
            // These folders import React or Three.js, so importing them would bring both in.
            { regex: "^(@|\\.\\.?(/\\.\\.)*)/(app|scene|ui)(/|$)", message: SIM_RULE },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportExpression",
          message: "Use a normal import in src/sim, so the import rule can check it.",
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    ".next-try/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".agents/**",
    "assets/**",
    "media/**",
    "public/**",
    "playwright-report/**",
    "test-results/**",
    "coverage/**",
  ]),
]);

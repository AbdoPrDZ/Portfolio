import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

/** A build for browser tests only, with the developer pages, in a folder of its own: npm run build:try */
const TRY = process.env.TRY === "1";

export default function config(phase: string): NextConfig {
  return {
    ...(TRY && { distDir: ".next-try" }),
    // Pages named `page.dev.tsx` exist only while developing. The real build does not even see them.
    pageExtensions:
      TRY || phase === PHASE_DEVELOPMENT_SERVER ? ["dev.tsx", "tsx", "ts"] : ["tsx", "ts"],
    // AGENTS.md is written by hand. Without these two lines, `next dev` adds its own text to it.
    agentRules: false,
    experimental: { agentUpgrade: false },
    poweredByHeader: false,
    turbopack: {
      rules: {
        "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
      },
    },
  };
}

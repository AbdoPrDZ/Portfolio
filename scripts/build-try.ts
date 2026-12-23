// Builds the site with the developer pages into `.next-try`, for browser tests only: npm run build:try
// It is never published.
import { spawnSync } from "node:child_process";

const { status } = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], {
  env: { ...process.env, TRY: "1" },
  stdio: "inherit",
});
process.exit(status ?? 1);

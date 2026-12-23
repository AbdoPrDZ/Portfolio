import { defineConfig, devices } from "@playwright/test";

const PORT = 3210;
/** The build with the developer pages, where every building and exhibit can be tried by itself. */
const TRY_PORT = 3211;

// 3D is drawn on the graphics card where a headless browser can reach it, which is many times faster.
// Without one, or with SOFTWARE=1, it is drawn on the processor.
const drawing =
  process.platform === "win32" && !process.env.SOFTWARE
    ? ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu", "--enable-unsafe-swiftshader"]
    : ["--enable-unsafe-swiftshader"];

// The robots speak with the voice of the computer. Nobody has to hear the tests.
drawing.push("--mute-audio");

// The tests run against the production build: run `npm run build` and `npm run build:try` first.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // All pages share one graphics card. When it is late the city goes slower, and everything in it takes longer.
  workers: 4,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: { args: drawing },
      },
      testIgnore: "try/**",
    },
    {
      name: "try",
      use: {
        ...devices["Desktop Chrome"],
        baseURL: `http://localhost:${TRY_PORT}`,
        launchOptions: { args: drawing },
      },
      testMatch: "try/**",
    },
  ],
  webServer: [
    {
      command: `npm run start -- --port ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
    },
    {
      command: `npm run start -- --port ${TRY_PORT}`,
      env: { TRY: "1" },
      url: `http://localhost:${TRY_PORT}`,
      reuseExistingServer: false,
    },
  ],
});

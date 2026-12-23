import { spawn, type ChildProcess } from "node:child_process";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "@playwright/test";

const root = join(import.meta.dirname, "../..");
const MB = 1024 * 1024;
const SIZE = { width: 1920, height: 1080 };

/** Starts a finished build, and waits until it answers. */
export async function serve(port: number, env: Record<string, string>): Promise<ChildProcess> {
  const server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--port", String(port)],
    { cwd: root, env: { ...process.env, ...env }, stdio: "ignore" },
  );
  for (let i = 0; i < 120; i++) {
    try {
      await fetch(`http://localhost:${port}`);
      return server;
    } catch {
      await new Promise((done) => setTimeout(done, 250));
    }
  }
  server.kill();
  throw new Error(`The server on port ${port} did not start`);
}

/** A browser that draws with the graphics card. */
export const launch = (...more: string[]) =>
  chromium.launch({
    args: [
      ...(process.platform === "win32" ? ["--use-angle=d3d11"] : []),
      "--ignore-gpu-blocklist",
      "--enable-gpu",
      "--mute-audio",
      ...more,
    ],
  });

/** A page that shows the city and has nothing more to load. */
export async function enter(browser: Browser, url: string) {
  const page = await browser.newPage({ viewport: SIZE, timezoneId: "Europe/Rome" });
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.goto(url);
  await page.waitForFunction(() => "game" in window && "view" in window, null, { timeout: 60_000 });
  // The city would make its picture coarser on a slow computer. Here every picture has the same number of points.
  await page.evaluate(() => {
    const { view } = window as unknown as {
      view: { scene: { userData: Record<string, unknown> } };
    };
    view.scene.userData.sharp = 1;
  });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
  return page;
}

export const cardOf = (page: Page) =>
  page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2")!;
    const about = gl.getExtension("WEBGL_debug_renderer_info");
    return String(gl.getParameter(about ? about.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  });

/** Megabytes that the page uses after everything free was given back. */
export async function heapOf(page: Page) {
  const session = await page.context().newCDPSession(page);
  await session.send("HeapProfiler.collectGarbage");
  const { usedSize } = await session.send("Runtime.getHeapUsage");
  await session.detach();
  return Number((usedSize / MB).toFixed(1));
}

/** What the browser fetches until the visitor can walk, and what comes after that by itself. */
export async function downloads(browser: Browser, url: string) {
  const context = await browser.newContext({ viewport: SIZE });
  const page = await context.newPage();
  const fetched = await counting(page);
  await page.goto(url);
  await page.locator("canvas[data-at]").waitFor({ timeout: 60_000 });
  const before = fetched();
  await page.waitForLoadState("networkidle");
  const all = fetched();
  await context.close();
  return { before, all };
}

/** Counts the megabytes that a page fetches from now on. */
export async function counting(page: Page) {
  const session = await page.context().newCDPSession(page);
  await session.send("Network.enable");
  let bytes = 0;
  session.on("Network.loadingFinished", ({ encodedDataLength }) => (bytes += encodedDataLength));
  return () => bytes / MB;
}

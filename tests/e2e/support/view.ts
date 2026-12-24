import { expect, type Page } from "@playwright/test";
import axe from "axe-core";

export function recordProblems(page: Page) {
  const errors: string[] = [];
  const warnings = new Set<string>();
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
    if (message.type() === "warning") warnings.add(message.text());
  });
  return { errors, warnings };
}

/** The WCAG 2.2 A and AA problems that can be found without a person. */
export async function accessibilityProblems(page: Page) {
  await page.evaluate(axe.source);
  return page.evaluate(async () => {
    const { violations } = await (window as unknown as { axe: typeof axe }).axe.run({
      runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"],
    });
    return violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(" | ")}`);
  });
}

/** Takes a picture of the 3D view without the text on top of it. */
export const picture = async (page: Page) =>
  (await page.screenshot({ style: "[data-overlay] { visibility: hidden }" })).toString("base64");

/** Counts the different colours in a picture, how bright it is, and how much of it differs from a second one. */
export function compare(page: Page, first: string, second = first) {
  return page.evaluate(
    async ([a, b]) => {
      const pixels = async (data: string) => {
        const image = await createImageBitmap(
          await (await fetch(`data:image/png;base64,${data}`)).blob(),
        );
        const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, image.width, image.height).data;
      };
      const [one, two] = [await pixels(a!), await pixels(b!)];
      const colours = new Set<number>();
      let [different, light] = [0, 0];
      for (let i = 0; i < one.length; i += 4) {
        colours.add(((one[i]! >> 4) << 8) | ((one[i + 1]! >> 4) << 4) | (one[i + 2]! >> 4));
        light += one[i]! + one[i + 1]! + one[i + 2]!;
        const change = [0, 1, 2].map((c) => Math.abs(one[i + c]! - two[i + c]!));
        if (Math.max(...change) > 40) different++;
      }
      const points = one.length / 4;
      return {
        colours: colours.size,
        bright: light / (points * 3 * 255),
        different: different / points,
      };
    },
    [first, second],
  );
}

export const view = (page: Page) => page.locator("canvas");

/** Opens the city at noon, so its pictures do not depend on when the tests run. */
export async function enter(page: Page, path = "/city", hour: number | null = 12) {
  if (hour !== null) {
    await page.addInitScript((noon) => localStorage.setItem("prs-land.hour", `${noon}`), hour);
  }
  await page.goto(path);
  await expect(view(page)).toHaveAttribute("data-at", /./, { timeout: 25_000 });
  // Behind the loading screen nobody can press anything.
  await expect(page.getByText("The 3D view is ready")).toBeAttached({ timeout: 25_000 });
}
export const place = async (page: Page) => {
  const [x = 0, y = 0, z = 0] = (await view(page).getAttribute("data-at"))!.split(" ").map(Number);
  return { x, y, z };
};
/** Waits for a place or a movement, never for a time: how fast this computer draws must not matter. */
export const until = (page: Page, test: (at: { x: number; y: number; z: number }) => boolean) =>
  expect.poll(async () => test(await place(page)), { timeout: 25_000, intervals: [50] }).toBe(true);
export const untilMotion = (page: Page, motion: string | RegExp) =>
  expect(view(page)).toHaveAttribute("data-motion", motion, { timeout: 25_000 });

/** Writes down every movement, because a jump is over before a test can look twice. */
export async function rememberMotions(page: Page) {
  await view(page).evaluate((canvas) => {
    const seen = new Set<string>();
    Object.assign(window, { seen });
    new MutationObserver(() => seen.add(canvas.dataset.motion!)).observe(canvas, {
      attributeFilter: ["data-motion"],
    });
  });
  return () => page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]);
}

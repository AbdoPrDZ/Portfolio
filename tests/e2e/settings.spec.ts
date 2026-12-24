import { expect, test, type Page } from "@playwright/test";
import { accessibilityProblems, enter, place, recordProblems, until, view } from "./support/view";

test.use({ viewport: { width: 800, height: 600 } });

const isReady = (page: Page) =>
  expect(page.getByText("The 3D view is ready")).toBeAttached({ timeout: 25_000 });
const panel = (page: Page) => page.getByRole("region", { name: "Settings" });
/** How many points the picture has from left to right. */
const width = (page: Page) => view(page).evaluate((canvas: HTMLCanvasElement) => canvas.width);

test("a bar shows how far the city is, never goes back, and leaves the way free", async ({
  page,
}) => {
  const { errors } = recordProblems(page);
  await page.addInitScript(() => {
    const seen: number[] = [];
    Object.assign(window, { seen });
    new MutationObserver(() => {
      const bar = document.querySelector("[role=progressbar]");
      if (bar) seen.push(Number(bar.getAttribute("aria-valuenow")));
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  await enter(page);
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
  expect(new Set(seen).size).toBeGreaterThan(4);
  expect(seen.at(-1)).toBe(100);

  // At once, also while the screen still fades.
  const start = await place(page);
  await view(page).click({ position: { x: 720, y: 300 } });
  await page.keyboard.down("KeyD");
  await until(page, ({ x, z }) => Math.hypot(x - start.x, z - start.z) > 2);
  await page.keyboard.up("KeyD");
  await expect(page.locator("[data-loading]")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("while the city loads its buttons wait, and the normal portfolio can be reached", async ({
  page,
}) => {
  // The people never come: the city starts without them.
  await page.route("**/people.bin", () => {});
  await page.goto("/city");
  await expect(page.getByRole("progressbar")).toBeVisible();
  await expect(page.getByRole("link", { name: "Normal portfolio" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Settings" })).toHaveCount(0);
  await isReady(page);
  await expect(page.getByRole("button", { name: "Settings" })).toBeVisible();
});

test("graphics are chosen with the keyboard alone, work at once, and this device remembers them", async ({
  page,
}) => {
  const { errors } = recordProblems(page);
  await enter(page);
  await page.keyboard.press("KeyO");
  await expect(panel(page)).toBeVisible();
  await expect(panel(page).getByRole("radio", { name: "Automatic" }).first()).toBeFocused();

  await page.keyboard.press("ArrowRight");
  await expect.poll(() => width(page)).toBe(800);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => width(page)).toBe(600);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => width(page)).toBe(480);
  const effects = panel(page).getByRole("switch", { name: "Streaks of light and bursts" });
  await expect(effects).not.toBeChecked();
  await effects.focus();
  await page.keyboard.press("Space");
  await expect(panel(page).getByText("You have chosen each part yourself.")).toBeVisible();
  await panel(page).getByText("Show pictures per second").click();
  await expect(page.getByText(/^\d+ FPS$/)).toBeVisible();

  // The keys belong to the city again.
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  const start = await place(page);
  await page.keyboard.down("KeyD");
  await until(page, ({ x, z }) => Math.hypot(x - start.x, z - start.z) > 2);
  await page.keyboard.up("KeyD");

  await page.reload();
  await isReady(page);
  await expect.poll(() => width(page)).toBe(480);
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(panel(page).getByRole("switch", { name: "Streaks of light" })).toBeChecked();
  await panel(page).getByRole("button", { name: "Reset everything" }).click();
  await expect(panel(page).getByRole("radio", { name: "Automatic" }).first()).toBeChecked();
  await expect(page.getByText(/^\d+ FPS$/)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the sound can be set, together with the button for it", async ({ page }) => {
  await enter(page);
  await page.getByRole("button", { name: "Settings" }).click();
  const sound = panel(page).getByRole("switch", { name: "Sounds of the city" });
  await expect(sound).toBeChecked();
  await page.getByRole("button", { name: "Turn the sound off" }).click();
  await expect(sound).not.toBeChecked();
  await panel(page).getByRole("slider", { name: "City" }).fill("35");
  await panel(page).getByRole("slider", { name: "Speed" }).fill("150");
  const kept = await page.evaluate(() => localStorage.getItem("prs-land.settings"));
  expect(JSON.parse(kept!)).toMatchObject({ volume: { all: 1, city: 0.35 }, mouse: 1.5 });
});

for (const [device, size] of [
  ["a computer", { width: 1280, height: 720 }],
  ["a phone", { width: 360, height: 640 }],
] as const) {
  test(`the settings are accessible and fit on ${device}`, async ({ page }) => {
    await page.setViewportSize(size);
    await enter(page);
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(panel(page)).toBeVisible();
    expect(await accessibilityProblems(page)).toEqual([]);
    const box = (await panel(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
  });
}

test("a browser that cannot draw the city shows the way to the normal portfolio", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const own = HTMLCanvasElement.prototype.getContext;
    Object.assign(HTMLCanvasElement.prototype, {
      getContext(this: HTMLCanvasElement, kind: string, ...more: unknown[]) {
        return kind.startsWith("webgl") ? null : own.apply(this, [kind, ...more] as never);
      },
    });
  });
  await page.goto("/city");
  await expect(page.getByRole("alert").filter({ hasText: "cannot be shown" })).toBeVisible();
  expect(await accessibilityProblems(page)).toEqual([]);
  await page.getByRole("link", { name: "The normal portfolio shows the same projects" }).click();
  await expect(page).toHaveURL("/portfolio");
});

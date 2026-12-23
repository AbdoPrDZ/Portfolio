import { expect, test, type Page } from "@playwright/test";
import {
  compare,
  enter,
  picture,
  place,
  recordProblems,
  until,
  untilMotion,
  view,
} from "./support/view";

// A small window keeps these tests fast where 3D is drawn on the processor.
test.use({ viewport: { width: 640, height: 400 } });

/** A few steps to the side: straight ahead stands the landmark. */
async function walkAside(page: Page) {
  const start = await place(page);
  await page.keyboard.down("KeyD");
  await until(page, ({ x, z }) => Math.hypot(x - start.x, z - start.z) > 3);
  await page.keyboard.up("KeyD");
  await untilMotion(page, "idle");
}

test("a visitor enters the city and walks on the plaza", async ({ page }) => {
  const { errors, warnings } = recordProblems(page);
  await enter(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pr’s Land");
  await expect(page.getByText("The 3D view is ready")).toBeAttached();
  const before = await picture(page);
  expect((await compare(page, before)).colours).toBeGreaterThan(40);

  await walkAside(page);
  const { y } = await place(page);
  expect(y).toBeCloseTo(0, 1);
  expect((await compare(page, before, await picture(page))).different).toBeGreaterThan(0.05);
  expect(errors).toEqual([]);
  test.info().annotations.push({ type: "warnings", description: [...warnings].join("\n") });
  if (warnings.size) console.log(`Console warnings on /city:\n${[...warnings].join("\n")}`);
});

test("the page gives nothing of the game to scripts, and shows no tools", async ({ page }) => {
  await enter(page);
  expect(await page.evaluate(() => "game" in window || "view" in window)).toBe(false);
  await expect(page.getByRole("navigation", { name: "Buildings" })).toHaveCount(0);
});

test("the scene still draws after leaving the city and coming back", async ({ page }) => {
  const { errors } = recordProblems(page);
  await enter(page);
  await page.getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.locator("canvas")).toHaveCount(0);

  await page.getByRole("link", { name: "Enter the city" }).click();
  await expect(view(page)).toHaveAttribute("data-at", /./, { timeout: 25_000 });
  expect((await compare(page, await picture(page))).colours).toBeGreaterThan(20);
  expect(errors).toEqual([]);
});

test("the city asks nothing from other servers", async ({ page, baseURL }) => {
  const others = new Set<string>();
  page.on("request", (request) => {
    const { origin, protocol } = new URL(request.url());
    if (protocol.startsWith("http") && origin !== baseURL) others.add(origin);
  });
  await enter(page);
  await page.waitForLoadState("networkidle");
  expect([...others]).toEqual([]);
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });

  test("a visitor walks with the stick", async ({ page }) => {
    await enter(page);
    const start = await place(page);
    const phone = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", points: [number, number][]) =>
      phone.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      });
    await touch("touchStart", [[150, 200]]);
    await touch("touchMove", [[150, 140]]);
    await untilMotion(page, "walk");
    await until(page, ({ x, z }) => Math.hypot(x - start.x, z - start.z) > 2);
    await touch("touchEnd", []);
    await untilMotion(page, "idle");
  });
});

test.describe("the time of day", () => {
  const clock = (page: Page) => page.getByRole("region", { name: "Time of day" });
  const hour = (page: Page) => page.getByRole("slider", { name: "Hour of the day" });

  test("is changed with the keyboard alone, and is still there after a reload", async ({
    page,
  }) => {
    await enter(page, "/city", null);
    await expect(clock(page)).toContainText("Your time");
    await page.keyboard.press("KeyN");
    await expect(hour(page)).toBeFocused();
    await page.keyboard.press("Home");
    await expect(hour(page)).toHaveAttribute("aria-valuetext", "00:00");
    await expect(clock(page)).toContainText("Chosen time");
    // The keys belong to the slider now, and nobody walks away.
    const before = await place(page);
    await page.keyboard.press("ArrowRight");
    await expect(hour(page)).toHaveAttribute("aria-valuetext", "00:15");
    expect(await place(page)).toEqual(before);
    await page.keyboard.press("Escape");
    await expect(hour(page)).toBeHidden();

    await enter(page, "/city", null);
    await expect(clock(page)).toContainText("00:15");
    await page.keyboard.press("KeyN");
    await page.getByRole("button", { name: "My time" }).press("Enter");
    await expect(clock(page)).toContainText("Your time");
  });

  test("makes the city dark at night and bright at noon", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await enter(page);
    await page.keyboard.press("KeyN");
    const light = async (name: string) => {
      await page.getByRole("button", { name, exact: true }).click();
      await page.waitForTimeout(400);
      return (await compare(page, await picture(page))).bright;
    };
    const night = await light("Night");
    const noon = await light("Noon");
    expect(noon).toBeGreaterThan(night * 1.4);
  });
});

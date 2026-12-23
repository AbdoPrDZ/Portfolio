import { expect, test, type Page } from "@playwright/test";
import { enter, place, recordProblems, untilMotion, view } from "./support/view";

// The view does not turn by itself then, so the same keys always lead to the drone.
test.use({ viewport: { width: 1000, height: 640 }, contextOptions: { reducedMotion: "reduce" } });

const goggles = (page: Page) => page.getByRole("region", { name: "Drone", exact: true });
const fly = (page: Page) => page.getByRole("button", { name: "Fly the drone" });
const drone = async (page: Page) => {
  const [x, y, z] = ((await view(page).getAttribute("data-drone")) ?? "").split(" ").map(Number);
  return { x: x!, y: y!, z: z! };
};

/** It waits across from the first car, on the right of the way to the pavilion. */
async function walkToTheDrone(page: Page) {
  await page.keyboard.down("KeyW");
  await page.keyboard.down("KeyD");
  await expect(fly(page)).toBeVisible({ timeout: 25_000 });
  await page.keyboard.up("KeyW");
  await page.keyboard.up("KeyD");
}

test("a visitor puts the goggles on, flies over the plaza and takes them off, with the keyboard alone", async ({
  page,
}) => {
  test.slow();
  const { errors } = recordProblems(page);
  await enter(page);
  await walkToTheDrone(page);
  await page.keyboard.press("KeyE");
  await untilMotion(page, "fly");
  await expect(goggles(page)).toBeVisible({ timeout: 15_000 });
  const stands = await place(page);
  await expect.poll(async () => (await drone(page)).y).toBeGreaterThan(1.5);

  const from = await drone(page);
  await page.keyboard.down("KeyW");
  await page.keyboard.down("Space");
  await expect.poll(async () => (await drone(page)).y, { timeout: 15_000 }).toBeGreaterThan(9);
  await page.keyboard.up("Space");
  await page.keyboard.up("KeyW");
  const there = await drone(page);
  // It looks at the plaza when it starts.
  expect(from.z - there.z).toBeGreaterThan(4);
  await expect(goggles(page)).toContainText(/\d+ m high/);
  await page.keyboard.down("KeyC");
  await expect.poll(async () => (await drone(page)).y, { timeout: 15_000 }).toBeLessThan(6);
  await page.keyboard.up("KeyC");
  // From behind, and through its camera again.
  await page.keyboard.press("KeyV");
  await expect(page.getByRole("button", { name: "See through the drone" })).toBeVisible();
  await page.keyboard.press("KeyV");
  await expect(page.getByRole("button", { name: "See the drone from behind" })).toBeVisible();

  await page.keyboard.press("KeyE");
  await untilMotion(page, "idle");
  await expect(goggles(page)).toBeHidden();
  const { x, z } = await place(page);
  expect(Math.hypot(x - stands.x, z - stands.z)).toBeLessThan(0.05);
  // They walk on at once, and their own view is the one that they had.
  await expect(page.getByRole("button", { name: "See through your own eyes" })).toBeVisible();
  await page.keyboard.down("KeyS");
  await untilMotion(page, "walk");
  await page.keyboard.up("KeyS");
  expect(errors).toEqual([]);
});

test.describe("on a phone", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 780 } });

  test("two buttons go up and down, and one takes the goggles off", async ({ page }) => {
    test.slow();
    await enter(page);
    await walkToTheDrone(page);
    await fly(page).tap();
    await expect(goggles(page)).toBeVisible({ timeout: 15_000 });
    // The buttons come with the first touch of the picture.
    await page.touchscreen.tap(300, 300);
    const hold = async (name: string, until: () => Promise<void>) => {
      const box = (await page.getByRole("button", { name, exact: true }).boundingBox())!;
      const touch = await page.context().newCDPSession(page);
      const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
      await until();
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    await hold("Up", () =>
      expect.poll(async () => (await drone(page)).y, { timeout: 15_000 }).toBeGreaterThan(5),
    );
    await hold("Down", () =>
      expect.poll(async () => (await drone(page)).y, { timeout: 15_000 }).toBeLessThan(4),
    );
    await goggles(page).getByRole("button", { name: "Take the goggles off" }).tap();
    await untilMotion(page, "idle");
    await expect(goggles(page)).toBeHidden();
  });
});

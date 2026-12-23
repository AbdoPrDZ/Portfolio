import { expect, test, type Page } from "@playwright/test";
import { enter, place, recordProblems, until, untilMotion } from "./support/view";

// The view does not turn by itself then, so the same keys always lead to the car.
test.use({ viewport: { width: 1000, height: 640 }, contextOptions: { reducedMotion: "reduce" } });

const panel = (page: Page) => page.getByRole("region", { name: "Car", exact: true });
const getIn = (page: Page) => page.getByRole("button", { name: "Get into the car" });

/** The first car stands beside the way from the start to the pavilion. */
async function walkToTheCar(page: Page) {
  await page.keyboard.down("KeyW");
  await page.keyboard.down("KeyA");
  await expect(getIn(page)).toBeVisible({ timeout: 25_000 });
  await page.keyboard.up("KeyW");
  await page.keyboard.up("KeyA");
}

test("a visitor drives, lets the car take them to a district and gets out, with the keyboard alone", async ({
  page,
}) => {
  test.slow();
  const { errors } = recordProblems(page);
  await enter(page);
  await walkToTheCar(page);
  await page.keyboard.press("KeyE");
  await untilMotion(page, "drive");
  await expect(panel(page).getByRole("status")).toContainText("You drive.");
  await expect(getIn(page)).toBeHidden();

  const from = await place(page);
  await page.keyboard.down("KeyW");
  await until(page, ({ x, z }) => Math.hypot(x - from.x, z - from.z) > 5);
  await expect(panel(page)).not.toContainText(/^0 km\/h/);
  // With Shift the store of the boost gets empty, and it fills again.
  const boost = panel(page).getByRole("meter", { name: "Boost" });
  await expect(boost).toHaveAttribute("aria-valuenow", "100");
  await page.keyboard.down("ShiftLeft");
  await expect.poll(async () => Number(await boost.getAttribute("aria-valuenow"))).toBeLessThan(90);
  await page.keyboard.up("ShiftLeft");
  await page.keyboard.up("KeyW");

  await page.keyboard.press("Digit6");
  await expect(panel(page).getByRole("status")).toContainText("The car drives to Infrastructure");
  await expect(panel(page).getByRole("status")).toContainText("You have arrived: Infrastructure", {
    timeout: 60_000,
  });
  const { x, z } = await place(page);
  expect(Math.hypot(x + 95, z - 165)).toBeLessThan(40);

  await page.keyboard.press("KeyE");
  await untilMotion(page, "idle");
  await expect(panel(page)).toBeHidden();
  await expect(getIn(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe("on a phone", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 780 } });

  test("the list of places leaves the street in sight, and the visitor can take over", async ({
    page,
  }) => {
    await enter(page);
    await walkToTheCar(page);
    await getIn(page).tap();
    await untilMotion(page, "drive");
    const lake = panel(page).getByRole("button", { name: "The lake" });
    await expect(lake).toBeHidden();
    await panel(page).getByRole("button", { name: "Show the places" }).tap();
    await lake.tap();
    await expect(panel(page).getByRole("status")).toContainText("The car drives to the lake");
    await expect(lake).toBeHidden();
    await panel(page).getByRole("button", { name: "I want to drive" }).tap();
    await expect(panel(page).getByRole("status")).toContainText("You drive.");
    await panel(page).getByRole("button", { name: "Get out" }).tap();
    await untilMotion(page, "idle");
  });
});

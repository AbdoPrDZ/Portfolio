import { expect, test, type Locator, type Page } from "@playwright/test";
import { enter, place, recordProblems, until } from "../support/view";

/** Out of the cabin, straight on. Who stands in a corner of it goes along the wall until the door is before them. */
async function leave(page: Page, panel: Locator) {
  await page.keyboard.down("KeyW");
  const isOut = () =>
    panel.waitFor({ state: "hidden", timeout: 2500 }).then(
      () => true,
      () => false,
    );
  for (const side of [null, "KeyA", "KeyD"]) {
    if (side) await page.keyboard.down(side);
    const isDone = await isOut();
    if (side) await page.keyboard.up(side);
    if (isDone) break;
  }
  await expect(panel).toBeHidden();
  await page.keyboard.up("KeyW");
}

test.use({ viewport: { width: 900, height: 700 } });

test("a visitor rides an elevator with the keyboard alone", async ({ page }) => {
  const { errors } = recordProblems(page);
  await enter(page, "/dev/building/b2");
  await page.getByRole("button", { name: "Elevator 1" }).press("Enter");
  await expect(page.getByRole("button", { name: "Call the elevator" })).toBeVisible();
  await page.keyboard.press("KeyE");
  // The offer is gone as soon as the doors open.
  await expect(page.getByRole("button", { name: "Call the elevator" })).toBeHidden();
  await page.waitForTimeout(800);

  const panel = page.getByRole("region", { name: "Elevator" });
  await page.keyboard.down("KeyW");
  await expect(panel).toBeVisible();
  // Not only in the door: up to the back wall.
  const door = await place(page);
  await until(page, ({ x, z }) => Math.hypot(x - door.x, z - door.z) > 0.8);
  await page.keyboard.up("KeyW");
  const floors = panel.getByRole("listitem");
  await expect(floors).toHaveCount(3);
  await expect(panel.getByRole("status")).toContainText("Floor 0");

  await page.keyboard.press("Digit2");
  await expect(panel.getByRole("status")).toContainText("Going to floor 2");
  await until(page, ({ y }) => y > 8);
  await expect(panel.getByRole("status")).toContainText("Floor 2", { timeout: 15_000 });

  // The visitor was turned to the door, so forward is the way out.
  await page.waitForTimeout(1200);
  await leave(page, panel);
  expect((await place(page)).y).toBeGreaterThan(8);
  expect(errors).toEqual([]);
});

test("the buttons of the cabin work with the mouse, and walking goes on after them", async ({
  page,
}) => {
  await enter(page, "/dev/building/b2");
  await page.getByRole("button", { name: "Elevator 1" }).click();
  await page.getByRole("button", { name: "Call the elevator" }).click();
  await page.waitForTimeout(900);
  const panel = page.getByRole("region", { name: "Elevator" });
  await page.keyboard.down("KeyW");
  await expect(panel).toBeVisible();
  await page.keyboard.up("KeyW");
  const first = panel.getByRole("button", { name: /^1/ });
  await first.click();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect(first).toHaveAttribute("aria-current", "location", { timeout: 15_000 });
  await page.waitForTimeout(1200);
  await leave(page, panel);
});

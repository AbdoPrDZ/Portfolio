import { expect, test } from "@playwright/test";
import { compare, enter, picture, place, recordProblems, until } from "../support/view";

test.use({ viewport: { width: 900, height: 700 } });

test("a visitor chooses a room with the keyboard, and the lights and the elevator bring them there", async ({
  page,
}) => {
  const { errors } = recordProblems(page);
  await enter(page, "/dev/building/b1");
  await page.getByRole("button", { name: "Elevator 1" }).press("Enter");
  const guide = page.getByRole("region", { name: "Floors", exact: true });
  await expect(guide).toBeVisible();

  await page.keyboard.press("KeyF");
  // The keyboard is on the floor where they are.
  await expect(guide.getByRole("button", { name: /^Floor 0/ })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(guide.getByRole("button", { name: /^Floor 0/ })).toBeHidden();
  await page.keyboard.press("KeyF");
  await guide.getByRole("button", { name: "Install a module" }).press("Enter");
  const goal = guide.getByRole("status");
  await expect(goal).toContainText("Install a module");

  // The elevator was called for them. They walk in, and choose no floor.
  await page.waitForTimeout(1500);
  const panel = page.getByRole("region", { name: "Elevator" });
  await page.keyboard.down("KeyW");
  await expect(panel).toBeVisible();
  await page.waitForTimeout(250);
  await page.keyboard.up("KeyW");
  await until(page, ({ y }) => y > 10);
  await expect(panel.getByRole("status")).toContainText("Floor 2", { timeout: 15_000 });
  await expect(goal).toContainText("Install a module");
  await guide.getByRole("button", { name: "Stop showing the way" }).press("Enter");
  await expect(goal).toBeHidden();
  expect(errors).toEqual([]);
});

test("V changes between the own eyes and the view from behind, and this device remembers it", async ({
  page,
}) => {
  await enter(page, "/dev/playground");
  const view = page.getByRole("button", { name: "See through your own eyes" });
  await expect(view).toHaveAttribute("aria-pressed", "false");
  const behind = await picture(page);
  await page.keyboard.press("KeyV");
  const back = page.getByRole("button", { name: "See yourself from behind" });
  await expect(back).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(async () => (await compare(page, behind, await picture(page))).different, {
      timeout: 20_000,
    })
    .toBeGreaterThan(0.03);
  // Forward stays forward.
  const start = await place(page);
  await page.keyboard.down("KeyW");
  await until(page, ({ z }) => z > start.z + 2);
  await page.keyboard.up("KeyW");

  await enter(page, "/dev/playground");
  await expect(back).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("KeyV");
  await expect(view).toHaveAttribute("aria-pressed", "false");
});

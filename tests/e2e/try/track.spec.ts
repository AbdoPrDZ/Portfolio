import { expect, test } from "@playwright/test";
import { enter, place, recordProblems, until } from "../support/view";

test.use({ viewport: { width: 1100, height: 700 } });

test("the car on the test track is used with the keyboard alone, and its board can be read", async ({
  page,
}) => {
  const { errors } = recordProblems(page);
  await enter(page, "/dev/building/f1");
  await page.getByRole("button", { name: "Test track" }).press("Enter");
  await expect(page.getByRole("button", { name: "Look at: The test track" })).toBeVisible();
  await page.keyboard.press("KeyE");
  const panel = page.getByRole("dialog", { name: "The test track" });

  // It started by itself when the visitor came near.
  const stop = panel.getByRole("button", { name: "Stop the car" });
  await expect(stop).toBeVisible();
  await stop.press("Enter");
  await expect(panel).toContainText("It stands still. Start it.");

  const knob = panel.getByRole("slider", { name: "Stop distance" });
  await knob.press("Home");
  await expect(knob).toHaveAttribute("aria-valuetext", "6 cm");
  await knob.press("End");
  await expect(knob).toHaveAttribute("aria-valuetext", "56 cm");

  const alone = panel.getByRole("button", { name: /^One wall/ });
  await alone.press("Enter");
  await expect(alone).toHaveAttribute("aria-pressed", "true");
  await panel.getByRole("button", { name: "Start the car" }).press("Enter");
  await expect(panel).toContainText(/Right: \d+ cm, left: .+ so it turns there\./, {
    timeout: 20_000,
  });
  await panel.getByRole("button", { name: "Take all walls away" }).press("Enter");
  await expect(alone).toHaveAttribute("aria-pressed", "false");
  await panel.getByRole("button", { name: "Put a wall in its way" }).press("Enter");
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();

  // Over the edge, and a wall right where they look.
  const before = await place(page);
  await page.keyboard.down("KeyA");
  await until(page, ({ x, z }) => Math.hypot(x - before.x, z - before.z) > 2.4);
  await page.keyboard.up("KeyA");
  expect(errors).toEqual([]);
});

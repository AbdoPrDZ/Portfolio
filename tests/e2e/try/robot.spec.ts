import { expect, test, type Page } from "@playwright/test";
import { enter, recordProblems, until } from "../support/view";

test.use({ viewport: { width: 1440, height: 810 } });

const card = (page: Page) => page.getByRole("region", { name: "Conversation" });
/** Through the entrance, as everybody comes in. */
async function comeIn(page: Page, code = "b1") {
  await enter(page, `/dev/building/${code}`);
  await page.keyboard.down("KeyW");
  await until(page, ({ z }) => z < 13);
  await page.keyboard.up("KeyW");
}

test("the robot welcomes a visitor, who talks to it with the keyboard alone", async ({ page }) => {
  const { errors } = recordProblems(page);
  await comeIn(page);
  await expect(card(page)).toContainText("I’m Ledger");
  await expect(card(page).getByRole("button", { name: "Lead me" })).toBeVisible();

  await page.keyboard.press("Digit1");
  await expect(card(page)).toContainText("Ground floor, reception.");
  await expect(card(page).getByRole("button", { name: "Lead me" })).toBeHidden();
  await page.keyboard.press("KeyN");
  await expect(card(page)).toContainText("This is a small company in miniature.", {
    timeout: 15_000,
  });
  await page.keyboard.press("KeyN");

  // Everything that was said can be read again.
  await page.keyboard.press("KeyT");
  await card(page).getByRole("button", { name: "What was said" }).press("Enter");
  const said = card(page).getByRole("listitem");
  await expect(said).toHaveCount(3);
  await expect(said.first()).toContainText("Welcome to the ERP and Odoo Tower.");
  await page.keyboard.press("Escape");
  await expect(said).toHaveCount(0);

  await page.keyboard.press("KeyT");
  await card(page).getByRole("button", { name: "Stop leading" }).press("Enter");
  await expect(card(page)).toContainText("at the desk", { timeout: 15_000 });
  expect(errors).toEqual([]);
});

test("the voice can be turned off, and stays off", async ({ page }) => {
  await comeIn(page);
  await card(page).getByRole("button", { name: "Turn the voice off" }).click();
  await expect(card(page).getByRole("button", { name: "Turn the voice on" })).toBeVisible();
  // The subtitles do not depend on it.
  await expect(card(page)).toContainText("I’m Ledger");
  await page.reload();
  await comeIn(page);
  await expect(card(page).getByRole("button", { name: "Turn the voice on" })).toBeVisible();
});

test("the robot can be read, heard and skipped while an exhibit is open", async ({ page }) => {
  await comeIn(page);
  await page.keyboard.press("Digit3");
  await expect(card(page)).toContainText("This is a small company in miniature.");
  await page.keyboard.down("KeyW");
  await expect(page.getByRole("button", { name: /Look at/ })).toBeVisible();
  await page.keyboard.up("KeyW");
  await page.keyboard.press("KeyE");
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("This is a small company in miniature.");
  await expect(card(page)).toHaveCount(0);
  await panel.getByRole("button", { name: "Skip" }).click();
  await expect(panel).not.toContainText("This is a small company in miniature.");
  await page.keyboard.press("Escape");
  await expect(card(page)).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("everything can be tapped, and nothing covers the stick", async ({ page }) => {
    await comeIn(page);
    // The first touch turns the help and the keys into those of a touch screen.
    await page.touchscreen.tap(300, 700);
    const lead = card(page).getByRole("button", { name: "Lead me" });
    await expect(lead).toHaveText("Lead me");
    const box = (await card(page).boundingBox())!;
    expect(box.y + box.height).toBeLessThan(844 / 2);
    await card(page).getByRole("button", { name: "Take me to …" }).tap();
    await card(page).getByRole("button", { name: "Install a module" }).tap();
    await expect(card(page)).toContainText("leads the way");
  });
});

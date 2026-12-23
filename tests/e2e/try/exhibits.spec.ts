import { expect, test, type Page } from "@playwright/test";
import { enter, place, recordProblems, until, untilMotion } from "../support/view";

test.use({ viewport: { width: 1000, height: 640 } });

const TYPES = [
  "story-wall",
  "screen",
  "object-with-callouts",
  "layer-model",
  "flow-line",
  "switchboard",
  "checkpoint",
  "comparison",
  "timeline",
  "decision-wall",
  "code-wall",
  "module-install",
];
const panel = (page: Page) => page.getByRole("dialog");
const go = (page: Page, name: RegExp) =>
  page.getByRole("listitem").getByRole("button", { name }).press("Enter");

const AMOUNTS = ["plain", "least", "most"];
/** Installing takes its time, so this one is tried in three tests beside each other. */
const SLOW = TYPES.slice(11);
const PARTS = [
  ...[TYPES.slice(0, 4), TYPES.slice(4, 8), TYPES.slice(8, 11)].map((types) => ({
    types,
    amounts: AMOUNTS,
  })),
  ...AMOUNTS.map((amount) => ({ types: SLOW, amounts: [amount] })),
];

for (const { types, amounts } of PARTS) {
  test(`can be read in full: ${types.join(", ")}, ${amounts.join(", ")}`, async ({ page }) => {
    if (types === SLOW) test.slow();
    const { errors } = recordProblems(page);
    await enter(page, "/dev/exhibits");
    for (const type of types) {
      for (const amount of amounts) {
        await go(page, new RegExp(`^${type}, ${amount}`));
        await page.keyboard.press("KeyE");
        await expect(panel(page).getByRole("heading").first()).toContainText(`${type}, ${amount}`);
        // Every state of the board is drawn once.
        const buttons = panel(page).locator("li button:enabled");
        for (let i = 0; i < (await buttons.count()); i++) {
          await buttons.nth(i).click();
          // What takes time keeps the other buttons waiting.
          await expect(panel(page).locator("[aria-disabled=true]:not([aria-pressed])")).toHaveCount(
            0,
            {
              timeout: 15_000,
            },
          );
        }
        await page.keyboard.press("Escape");
        await expect(panel(page)).toBeHidden();
      }
    }
    const check = page.getByRole("button", { name: "Can everything be read?" });
    await check.click();
    const report = page.locator("[data-spilled]");
    expect(JSON.parse((await report.getAttribute("data-spilled"))!)).toEqual([]);
    const smallest = Number(/([\d.]+) m$/.exec((await report.textContent())!)![1]);
    expect(smallest).toBeGreaterThanOrEqual(0.079);
    expect(errors).toEqual([]);
  });
}

test("an exhibit is used with the keyboard alone, and walking goes on afterwards", async ({
  page,
}) => {
  await enter(page, "/dev/exhibits");
  const start = await place(page);
  await go(page, /^flow-line, least/);
  // Another exhibit stands at the start, so its prompt does not tell that the visitor has arrived.
  await until(page, ({ z }) => z !== start.z);
  const prompt = page.getByRole("button", { name: /Look at/ });
  await expect(prompt).toBeVisible();
  const before = await place(page);
  await page.keyboard.press("KeyE");
  await expect(panel(page)).toBeVisible();
  await expect(prompt).toBeHidden();
  await expect(panel(page).getByRole("button", { name: "Close" })).toBeFocused();

  // Tab reaches every control, and stays inside the panel.
  await page.keyboard.press("Tab");
  await expect(panel(page).getByRole("button", { name: "Start" })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(panel(page).locator("[aria-current=step]")).toHaveText("2. Send");
  // These keys walk everywhere else.
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(400);
  await page.keyboard.up("KeyW");
  expect(await place(page)).toEqual(before);

  await page.keyboard.press("KeyE");
  await expect(panel(page)).toBeHidden();
  await page.keyboard.down("KeyS");
  await untilMotion(page, "walk");
  await page.keyboard.up("KeyS");
});

test("modules are installed with the keyboard, and what happens is announced", async ({ page }) => {
  // Two installations with all their steps, and other tests at the same time.
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await enter(page, "/dev/exhibits");
  await go(page, /^module-install, least/);
  await page.keyboard.press("KeyE");
  const news = panel(page).getByRole("status");
  await expect(news).toHaveText("Only the core is there. Choose a module.");
  const two = panel(page).getByRole("button", { name: "Install: two" });
  await panel(page).getByRole("button", { name: "Let a step fail" }).press("Enter");
  await two.press("Enter");
  await expect(news).toHaveText(/transaction begins/, { timeout: 15_000 });
  await expect(two).toBeFocused();
  await expect(news).toHaveText(/The database is as it was/, { timeout: 15_000 });
  await panel(page).getByRole("button", { name: "Let a step fail" }).press("Enter");
  await two.press("Enter");
  await expect(news).toHaveText("two is installed. It brought data only.", { timeout: 15_000 });
});

test("a request is refused or passes at the checkpoint, and the answer is announced", async ({
  page,
}) => {
  await enter(page, "/dev/exhibits");
  await go(page, /^checkpoint, least/);
  await page.keyboard.press("KeyE");
  const answer = panel(page).getByRole("status");
  await panel(page).getByRole("button", { name: "Send: A box" }).click();
  await expect(answer).toHaveText("Refused. It has corners.");
  await panel(page).getByRole("button", { name: "Send: A ball" }).click();
  await expect(answer).toHaveText("Passed. It is round.");
});

test("on a small screen the panel leaves the exhibit in sight", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await enter(page, "/dev/exhibits");
  // The developer tools cover most of this screen, so they are used without looking.
  await page
    .getByRole("listitem")
    .getByRole("button", { name: /^timeline, least/ })
    .dispatchEvent("click");
  await page.keyboard.press("KeyE");
  const box = (await panel(page).boundingBox())!;
  expect(box.y).toBeGreaterThan(300);
  expect(box.width).toBe(390);
});

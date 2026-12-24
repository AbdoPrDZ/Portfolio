import { expect, test } from "@playwright/test";
import {
  compare,
  enter,
  picture,
  place,
  recordProblems,
  rememberMotions,
  until,
  untilMotion,
} from "../support/view";

const PLAYGROUND = "/dev/playground";

// A small window keeps these tests fast where 3D is drawn on the processor.
test.use({ viewport: { width: 640, height: 400 } });

test("a visitor walks, runs and jumps across the playground with the keyboard", async ({
  page,
}) => {
  const { errors, warnings } = recordProblems(page);
  await enter(page, PLAYGROUND);
  const before = await picture(page);
  expect((await compare(page, before)).colours).toBeGreaterThan(20);
  const start = await place(page);

  await page.keyboard.down("KeyW");
  await untilMotion(page, "walk");
  await until(page, ({ z }) => z > start.z + 3);
  await page.keyboard.down("ShiftLeft");
  await untilMotion(page, "run");
  const motions = await rememberMotions(page);
  await page.keyboard.press("Space");
  await until(page, ({ z }) => z > 14);
  await page.keyboard.up("ShiftLeft");
  await page.keyboard.up("KeyW");
  await untilMotion(page, "idle");

  expect(await motions()).toContain("jump");
  const { x, y, z } = await place(page);
  expect(Math.abs(x - start.x)).toBeLessThan(0.5);
  expect(y).toBeCloseTo(0, 1);
  expect(z).toBeLessThan(22);
  expect((await compare(page, before, await picture(page))).different).toBeGreaterThan(0.01);
  expect(errors).toEqual([]);
  test.info().annotations.push({ type: "warnings", description: [...warnings].join("\n") });
  if (warnings.size)
    console.log(`Console warnings on the playground:\n${[...warnings].join("\n")}`);
});

test("after one click the view follows the mouse, until Escape", async ({ page }) => {
  await enter(page, PLAYGROUND);
  const hint = page.getByText("to look around with the mouse");
  await expect(hint).toBeVisible();
  const start = await place(page);
  await page.mouse.click(200, 200);
  await expect(hint).toBeHidden();
  // A quarter of a turn to the right, with no button held.
  await page.mouse.move(200 + Math.PI / 2 / 0.0024, 200, { steps: 8 });
  await page.keyboard.down("KeyW");
  await until(page, ({ x }) => x < start.x - 3);
  expect(Math.abs((await place(page)).z - start.z)).toBeLessThan(1);
  await page.keyboard.up("KeyW");
  // The browser itself gives the mouse back when somebody presses Escape. Here the page does the same.
  await page.evaluate(() => document.exitPointerLock());
  await expect(hint).toBeVisible();
});

test("a button keeps its own keys, and walking goes on after it", async ({ page }) => {
  await enter(page, PLAYGROUND);
  const help = page.getByRole("button", { name: "How to move" });
  await help.focus();
  await page.keyboard.press("Space");
  await expect(page.getByText("Run. Each further click is faster, up to three")).toBeVisible();
  await untilMotion(page, "idle");
  const start = await place(page);
  await page.keyboard.down("ArrowUp");
  await until(page, ({ z }) => z > start.z + 1);
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });

  test("a visitor walks with the stick, looks around and jumps", async ({ page }) => {
    await enter(page, PLAYGROUND);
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
    await until(page, ({ z }) => z > start.z + 2);
    await touch("touchMove", [[150, 110]]);
    await untilMotion(page, "run");
    await touch("touchEnd", []);
    await untilMotion(page, "idle");

    const motions = await rememberMotions(page);
    await page.getByRole("button", { name: "Jump" }).tap();
    await expect.poll(motions).toContain("jump");
    await untilMotion(page, "idle");

    const before = await picture(page);
    await touch("touchStart", [[400, 200]]);
    await touch("touchMove", [[520, 200]]);
    await touch("touchEnd", []);
    await expect
      .poll(async () => (await compare(page, before, await picture(page))).different)
      .toBeGreaterThan(0.05);
  });
});

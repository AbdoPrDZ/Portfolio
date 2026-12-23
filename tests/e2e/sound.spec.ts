import { expect, test, type Page } from "@playwright/test";
import { enter, recordProblems, view } from "./support/view";

const sound = (page: Page, state: string) =>
  expect(view(page)).toHaveAttribute("data-sound", state, { timeout: 15_000 });

test("the city is silent until the visitor does something, and M turns its sound off and on", async ({
  page,
}) => {
  const { errors } = recordProblems(page);
  const loaded: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/assets/sounds/")) loaded.push(new URL(request.url()).pathname);
  });
  await enter(page, "/city");
  await sound(page, "waits");
  expect(loaded).toEqual([]);

  await page.keyboard.press("ArrowUp");
  await sound(page, "plays");
  await expect
    .poll(() => [...loaded].sort())
    .toEqual(["/assets/sounds/car.bin", "/assets/sounds/city.bin"]);

  await page.keyboard.press("m");
  await sound(page, "quiet");
  await page.keyboard.press("m");
  await sound(page, "plays");
  await page.keyboard.press("m");
  await sound(page, "quiet");

  // It stays as the visitor left it, and then nothing is loaded either.
  loaded.length = 0;
  await enter(page, "/city");
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(1000);
  await sound(page, "waits");
  expect(loaded).toEqual([]);
  expect(errors).toEqual([]);
});

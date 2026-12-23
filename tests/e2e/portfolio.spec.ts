import { expect, test, type Page } from "@playwright/test";
import axe from "axe-core";
import { assets } from "../../src/content/assets.ts";
import { projects, shownProjects } from "../../src/content/projects/index.ts";
import { enter } from "./support/view";

const PHONE = { width: 360, height: 740 };
const PAGES = [
  "/",
  "/portfolio",
  "/portfolio/j-erp",
  "/portfolio/digital-clock",
  "/portfolio/wallet-app",
  "/portfolio/realtime-packages",
  "/credits",
];

/** The WCAG 2.2 A and AA problems that can be found without a person. */
async function accessibilityProblems(page: Page) {
  await page.evaluate(axe.source);
  return page.evaluate(async () => {
    const { violations } = await (window as unknown as { axe: typeof axe }).axe.run({
      runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"],
    });
    return violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(" | ")}`);
  });
}

for (const [size, viewport] of [
  ["a computer", { width: 1280, height: 800 }],
  ["a phone", PHONE],
] as const) {
  test(`the pages are accessible and fit on ${size}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(viewport);
    for (const path of PAGES) {
      await page.goto(path);
      expect(await accessibilityProblems(page), path).toEqual([]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        `${path} scrolls sideways`,
      ).toBeLessThanOrEqual(0);
    }
  });
}

test("the city page is accessible", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 400 });
  await enter(page);
  await expect(page.getByText("The 3D view is ready")).toBeAttached();
  expect(await accessibilityProblems(page)).toEqual([]);
});

test("every project is listed, and only those shown in full can be opened", async ({
  page,
  request,
}) => {
  await page.goto("/portfolio");
  const list = page.locator("#projects");
  for (const { name, summary } of projects) {
    await expect(list.getByRole("heading", { name, exact: true })).toBeVisible();
    await expect(list.getByText(summary, { exact: true })).toBeVisible();
  }
  const opened = await list
    .locator("h4 a")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  expect(opened.sort()).toEqual(shownProjects.map(({ id }) => `/portfolio/${id}`).sort());

  for (const { id, visibility } of projects) {
    const { status } = await request.get(`/portfolio/${id}`).then((r) => ({ status: r.status() }));
    expect(status, id).toBe(visibility === "show" ? 200 : 404);
  }
});

test("no link inside the site is broken, and links outside are approved ones", async ({
  page,
  request,
}) => {
  const inside = new Set<string>();
  const outside = new Set<string>();
  for (const path of ["/", "/portfolio", ...shownProjects.map(({ id }) => `/portfolio/${id}`)]) {
    const html = await (await request.get(path)).text();
    for (const [, href = ""] of html.matchAll(/<a [^>]*?href="([^"]+)"/g)) {
      if (href.startsWith("/") || href.startsWith("#")) {
        inside.add(href.startsWith("#") ? `${path}${href}` : href);
      } else outside.add(new URL(href).host);
    }
  }
  expect([...outside].sort()).toEqual(["github.com", "linkedin.com"]);

  for (const href of inside) {
    const [path = "", anchor] = href.split("#");
    const response = await request.get(path);
    expect(response.status(), href).toBe(200);
    if (anchor) expect(await response.text(), href).toContain(`id="${anchor}"`);
  }
  await page.goto("/portfolio#skills");
  await expect(page.getByRole("heading", { name: "Skills", exact: true })).toBeInViewport();
});

test("a visitor can find and read a project with the keyboard alone", async ({ page }) => {
  await page.goto("/portfolio");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to the content" })).toBeFocused();
  await expect(page.getByRole("link", { name: "Skip to the content" })).toBeInViewport();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Enterprise, 10 projects" })).toBeFocused();

  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Mobile, 6 projects" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Mobile apps and updates" })).toBeInViewport();

  await page.keyboard.press("Tab");
  await expect(
    page.locator("#mobile").getByRole("link", { name: "OTACenter", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/portfolio/otacenter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("OTACenter");
  await expect(page).toHaveTitle("OTACenter | Pr's Land");

  await page.getByRole("link", { name: "All projects" }).press("Enter");
  await expect(page).toHaveURL("/portfolio#mobile");
});

test("the pages can be read without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto("/portfolio");
  await page.locator("#projects").getByRole("link", { name: "LocalMind", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Where it stands" })).toBeVisible();
  await context.close();
});

test("a filled place shows its picture, and an empty one is left out", async ({ page }) => {
  await page.goto("/portfolio/digital-clock");
  const pictures = page.locator("figure img");
  await expect(pictures).toHaveCount(3);
  for (const picture of await pictures.all()) {
    await picture.scrollIntoViewIfNeeded();
    await expect
      .poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    expect((await picture.getAttribute("alt"))?.length).toBeGreaterThan(20);
  }

  await page.goto("/portfolio/j-erp");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("J-ERP");
  await expect(page.locator("figure, img")).toHaveCount(0);
  await expect(page.getByText(/coming soon/i)).toHaveCount(0);
});

test("other people's work is credited", async ({ page }) => {
  await page.goto("/portfolio/face-recognition");
  await expect(page.getByText("Marcelo Rovai, MJRoBot.org")).toBeVisible();
  await expect(page.getByText("Anirban Kar", { exact: true })).toBeVisible();
  await page.goto("/portfolio/realtime-packages");
  for (const name of ["Kakajan SH", "Romario Chinloy", "Thiery Laverdure"]) {
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  }
});

test("every file from somebody else is credited", async ({ page }) => {
  await page.goto("/portfolio");
  await page.getByRole("link", { name: "Credits" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Credits");
  for (const { name, file, author, licence } of assets) {
    const row = page
      .getByRole("row")
      .filter({ has: page.getByRole("rowheader", { name: name ?? file, exact: true }) });
    await expect(row).toContainText(author);
    await expect(row).toContainText(licence);
  }
});

test("developer pages are not in the published site", async ({ request }) => {
  for (const path of [
    "/dev/media",
    "/dev/map",
    "/dev/playground",
    "/dev/city",
    "/dev/building/b1",
    "/dev/exhibits",
    "/dev/people",
    "/dev/robots",
    "/dev/sound",
  ]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});

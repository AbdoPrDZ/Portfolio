import { expect, test, type Page } from "@playwright/test";

/** Text that only Three.js and Rapier contain, also after the build has shortened the code. */
const MARKERS = { three: "THREE.WebGLRenderer", rapier: "rapier" };

function recordScripts(page: Page) {
  const bodies: Promise<string>[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script" || response.url().endsWith(".js")) {
      bodies.push(response.text().catch(() => ""));
    }
  });
  return async () => {
    const code = (await Promise.all(bodies)).join("\n");
    return {
      three: code.includes(MARKERS.three),
      rapier: code.includes(MARKERS.rapier),
      bytes: code.length,
    };
  };
}

for (const path of ["/", "/portfolio", "/portfolio/j-erp", "/credits"]) {
  test(`${path} does not download 3D code, even when its link to the city is used`, async ({
    page,
  }) => {
    const scripts = recordScripts(page);
    await page.goto(path, { waitUntil: "networkidle" });
    for (const link of await page.locator('a[href="/city"]').all()) await link.hover();
    await page.waitForTimeout(500);
    await page.waitForLoadState("networkidle");

    const found = await scripts();
    expect(found.bytes).toBeGreaterThan(0);
    expect(found).toMatchObject({ three: false, rapier: false });
  });
}

test("/city downloads 3D code, so the check above can find it", async ({ page }) => {
  const scripts = recordScripts(page);
  await page.goto("/city");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByText("The 3D view is ready")).toBeAttached();
  expect(await scripts()).toMatchObject({ three: true, rapier: true });
});

test("the first page leads to both views with the keyboard", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pr’s Land");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Enter the city" })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/portfolio");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Abderrahmane GUERGUER");
});

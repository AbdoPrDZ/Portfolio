import { execFile } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeWebSizes } from "../../scripts/lib/pictures";

const SECRET = "Secret Street 5";

/** A wide picture that was stored lying on its side, with a hidden note, like a photo from a phone. */
const photo = (width = 1000, height = 2400) =>
  sharp({ create: { width, height, channels: 4, background: { r: 0, g: 90, b: 200, alpha: 0.5 } } })
    .withExif({ IFD0: { Copyright: SECRET, Orientation: "6" } })
    .withMetadata({ orientation: 6 })
    .png()
    .toBuffer();

describe("web versions of a picture", () => {
  it("removes hidden data, turns it upright and never makes it larger", async () => {
    const original = await photo();
    expect((await sharp(original).metadata()).exif).toBeDefined();

    const sizes = await makeWebSizes(original);
    expect(sizes.map(({ width, height }) => [width, height])).toEqual([
      [640, 267],
      [1280, 533],
      [1920, 800],
    ]);
    for (const { data } of sizes) {
      const { exif, xmp, iptc, orientation, format, hasAlpha } = await sharp(data).metadata();
      expect({ exif, xmp, iptc, orientation }).toEqual({});
      expect({ format, hasAlpha }).toEqual({ format: "webp", hasAlpha: false });
      expect(data.includes(SECRET)).toBe(false);
    }
  });

  it("keeps the size of a small picture", async () => {
    const small = await sharp(await photo())
      .resize({ width: 200, height: 300 })
      .toBuffer();
    expect((await makeWebSizes(small)).map(({ width }) => width)).toEqual([200]);
  });
});

describe("npm run media", () => {
  let root = "";
  const list = () => JSON.parse(readFileSync(join(root, "src/content/media.files.json"), "utf8"));
  const run = async (...args: string[]) => {
    try {
      const { stdout } = await promisify(execFile)(
        process.execPath,
        ["scripts/media.ts", ...args],
        {
          env: { ...process.env, MEDIA_ROOT: root },
        },
      );
      return stdout;
    } catch (error) {
      return `failed: ${(error as { stderr: string }).stderr}`;
    }
  };

  beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), "prs-land-media-"));
    for (const folder of ["media/inbox/j-erp", "media/inbox/unknown", "src/content"]) {
      mkdirSync(join(root, folder), { recursive: true });
    }
    writeFileSync(join(root, "src/content/media.files.json"), "{}");
    writeFileSync(join(root, "media/inbox/j-erp/modules.png"), await photo());
    writeFileSync(join(root, "media/inbox/j-erp/install-module.mp4"), "a recording");
    writeFileSync(join(root, "media/inbox/unknown/thing.png"), await photo());
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("publishes only what was approved, and says when a file has changed", async () => {
    const before = await run();
    expect(before).toContain("j-erp/modules.png waits");
    expect(before).toContain("unknown/thing.png is not in the list");
    expect(before).toContain("j-erp/install-module.mp4 cannot be published yet");
    expect(list()).toEqual({});

    expect(await run("approve", "j-erp/modules")).toContain("Say what the picture shows");
    expect(await run("approve", "unknown/thing", "--alt", "A thing")).toContain("not in the list");
    expect(await run("approve", "j-erp/install-module", "--alt", "x")).toContain("converter");
    expect(list()).toEqual({});

    expect(await run("approve", "j-erp/modules", "--alt", "A blue area.")).toContain("on the site");
    const published = list()["j-erp/modules"];
    expect(published).toMatchObject({ alt: "A blue area.", sizes: [{}, {}, {}] });
    for (const { file } of published.sizes) {
      expect(existsSync(join(root, "public", file)), file).toBe(true);
    }
    expect(await run()).toContain("j-erp/modules.png is on the site since");

    writeFileSync(join(root, "media/inbox/j-erp/modules.png"), await photo(1001));
    expect(await run()).toContain("j-erp/modules.png has changed");

    expect(await run("remove", "j-erp/modules")).toContain("was removed");
    expect(list()).toEqual({});
    expect(existsSync(join(root, "public", published.sizes[0].file))).toBe(false);
  }, 60_000);
});

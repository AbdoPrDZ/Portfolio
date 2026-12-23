import sharp from "sharp";

/** Wide enough for a phone, a page and a large screen. */
const WIDTHS = [640, 1280, 1920];

export type WebSize = { width: number; height: number; data: Buffer };

/**
 * Makes the web versions of a picture. A new file is written from the pixels alone, so the place, the
 * camera and everything else that was hidden in the original is gone. Never makes a picture larger.
 */
export async function makeWebSizes(original: Buffer): Promise<WebSize[]> {
  // Turn the picture upright first: the note that says how to turn it is about to be removed.
  const upright = await sharp(original).rotate().flatten({ background: "#ffffff" }).toBuffer();
  const { width: full } = await sharp(upright).metadata();
  const widths = [...new Set(WIDTHS.map((width) => Math.min(width, full)))];

  return Promise.all(
    widths.map(async (width) => {
      const { data, info } = await sharp(upright)
        .resize({ width })
        .webp({ quality: 86, smartSubsample: true })
        .toBuffer({ resolveWithObject: true });
      return { width: info.width, height: info.height, data };
    }),
  );
}

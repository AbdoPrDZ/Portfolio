import {
  DataArrayTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
} from "three";
import { cellAt, GRAIN_NAMES, SHEET, SHEET_SIZE } from "./sheet";

const ADDRESS = "/assets/textures/materials.webp";
const POINTS = SHEET.cell * SHEET.cell;

/** Takes the grey cells of the picture apart: each grain becomes one layer with four numbers for each point. */
async function read(into: Uint8Array) {
  const answer = await fetch(ADDRESS);
  if (!answer.ok) throw new Error(`${ADDRESS}: ${answer.status}`);
  const picture = await createImageBitmap(await answer.blob(), { colorSpaceConversion: "none" });
  const canvas = document.createElement("canvas");
  canvas.width = SHEET_SIZE.width;
  canvas.height = SHEET.cell;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  for (const [layer] of GRAIN_NAMES.entries()) {
    // A row of the picture has two grains. Between two of them the page may do something else.
    const { left, top } = cellAt(layer, 0);
    if (left === 0) {
      context.drawImage(picture, 0, -top);
      await new Promise((done) => setTimeout(done));
    }
    for (let part = 0; part < 4; part++) {
      const { data } = context.getImageData(left + part * SHEET.cell, 0, SHEET.cell, SHEET.cell);
      // The first row of a picture is its upper end, and that of a texture its lower one.
      for (let row = 0; row < SHEET.cell; row++) {
        const [from, to] = [row * SHEET.cell, layer * POINTS + (SHEET.cell - 1 - row) * SHEET.cell];
        for (let i = 0; i < SHEET.cell; i++) into[(to + i) * 4 + part] = data[(from + i) * 4]!;
      }
    }
  }
  picture.close();
}

let known: { texture: DataArrayTexture; loaded: Promise<unknown> } | null = null;

/** All grains, as layers of one texture. It is asked for once. Without it everything has its plain colours. */
export function grains() {
  if (known) return known;
  const layers = GRAIN_NAMES.length;
  const data = new Uint8Array(POINTS * layers * 4).fill(128);
  const texture = new DataArrayTexture(data, SHEET.cell, SHEET.cell, layers);
  texture.format = RGBAFormat;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  const loaded = read(data).then(
    () => {
      texture.needsUpdate = true;
    },
    (error: unknown) => console.warn(error),
  );
  known = { texture, loaded };
  return known;
}

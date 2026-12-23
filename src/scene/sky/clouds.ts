import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
} from "three";
import { heaps, hills, NOISE } from "./noise";

/** A picture from which the clouds are made: large shapes in red, and their fine edges in green. */
export function cloudPicture() {
  const large = [hills(4, 3), hills(9, 5), heaps(8, 7), hills(24, 11)] as const;
  const fine = [heaps(16, 13), heaps(34, 17), hills(60, 19)] as const;
  const data = new Uint8Array(NOISE * NOISE * 4);
  for (let y = 0; y < NOISE; y++) {
    for (let x = 0; x < NOISE; x++) {
      const at = (y * NOISE + x) * 4;
      const [a, b, c, d] = large.map((noise) => noise(x, y)) as [number, number, number, number];
      const [e, f, g] = fine.map((noise) => noise(x, y)) as [number, number, number];
      data[at] = 255 * (a * 0.46 + b * 0.24 + c * 0.22 + d * 0.08);
      data[at + 1] = 255 * (e * 0.55 + f * 0.3 + g * 0.15);
      data[at + 3] = 255;
    }
  }
  const picture = new DataTexture(data, NOISE, NOISE, RGBAFormat);
  picture.wrapS = picture.wrapT = RepeatWrapping;
  picture.magFilter = LinearFilter;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.needsUpdate = true;
  return picture;
}

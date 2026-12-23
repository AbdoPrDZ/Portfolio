import { scatter } from "@/city/kit/flat";

// Random shapes from which clouds and waves are made. Each begins again at the edges of its picture.

/** Points on each side of such a picture. */
export const NOISE = 256;

/** Smooth random hills. `cells` of them fit side by side. */
export function hills(cells: number, seed: number) {
  const random = scatter(seed);
  const corners = Float32Array.from({ length: cells * cells }, () => random());
  const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x: number, y: number) => {
    const [u, v] = [(x / NOISE) * cells, (y / NOISE) * cells];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [s, t] = [ease(u - i), ease(v - j)];
    const at = (a: number, b: number) => corners[((j + b) % cells) * cells + ((i + a) % cells)]!;
    return (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t;
  };
}

/** Round heaps: high in the middle of each and low between them. */
export function heaps(cells: number, seed: number) {
  const random = scatter(seed);
  const middles = Array.from({ length: cells * cells }, () => [random(), random()] as const);
  return (x: number, y: number) => {
    const [u, v] = [(x / NOISE) * cells, (y / NOISE) * cells];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    let nearest = 2;
    for (let b = -1; b <= 1; b++) {
      for (let a = -1; a <= 1; a++) {
        const [mx, my] = middles[((j + b + cells) % cells) * cells + ((i + a + cells) % cells)]!;
        nearest = Math.min(nearest, Math.hypot(i + a + mx - u, j + b + my - v));
      }
    }
    return 1 - Math.min(1, nearest);
  };
}

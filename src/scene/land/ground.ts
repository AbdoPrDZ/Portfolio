import {
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";
import type { Paving } from "@/city/kit/land";
import { scatter } from "@/city/kit/flat";
import { acrossLake, draped, heightAt, net, softNormalAt, waterAt } from "@/city/kit/terrain";
import type { Point } from "@/city/plan";
import { clamp } from "@/sim/space";
import type { Skin } from "@/scene/skins/base";

/** One picture of the stones covers this many metres. */
const TILE = 2.4;
/** The grass is a little lower than the stones, so the two never fight for the same place. */
const LOW = -0.05;
/** Here the fine net ends and the mountains begin: behind the hedge. */
const NEAR = 275;
/** Further than the fog lets anybody see. */
const FAR = 640;

function repeated(size: number, draw: (paint: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d")!);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  // More would hardly be sharper, and the ground is half of most pictures.
  texture.anisotropy = 4;
  return texture;
}
const grey = (value: number) => `rgb(${value} ${value} ${value})`;

/** Stones in rows, nearly white: the colour of the ground is in its points. */
export const stoneTexture = () =>
  repeated(256, (paint) => {
    const random = scatter(5);
    const [rows, columns] = [4, 2];
    const [w, h] = [256 / columns, 256 / rows];
    paint.fillStyle = grey(214);
    paint.fillRect(0, 0, 256, 256);
    for (let row = 0; row < rows; row++) {
      for (let column = -1; column < columns; column++) {
        // The stone at the edge is the same one that begins again on the other side.
        const seed = scatter(row * 7 + ((column + columns) % columns) * 3 + 1);
        seed();
        paint.fillStyle = grey(240 + Math.floor(seed() * 15));
        paint.fillRect(column * w + (row % 2) * (w / 2) + 1.5, row * h + 1.5, w - 3, h - 3);
      }
    }
    for (let i = 0; i < 500; i++) {
      paint.fillStyle = `rgb(120 130 150 / ${random() * 0.08})`;
      paint.fillRect(random() * 256, random() * 256, 1 + random() * 2, 1 + random() * 2);
    }
  });

/** Short strokes, lighter and darker than the grass itself. */
export const grassTexture = () =>
  repeated(256, (paint) => {
    const random = scatter(9);
    paint.fillStyle = grey(236);
    paint.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const [x, y, long] = [random() * 256, random() * 256, 3 + random() * 6];
      paint.strokeStyle = random() < 0.5 ? "rgb(255 255 255 / 0.5)" : "rgb(150 165 130 / 0.35)";
      paint.lineWidth = 1 + random();
      paint.beginPath();
      paint.moveTo(x, y);
      paint.lineTo(x + (random() - 0.5) * 4, y - long);
      paint.stroke();
    }
  });

/** The ground of streets and squares with its colours. A round one gets rows of stones that follow the circle. */
export function pavingGeometry(paving: Paving[], { land }: Skin) {
  const made = numbers();
  for (const { of, pieces, round } of paving) {
    const { r, g, b } = new Color(of === "bed" ? land.grass : land.paved[of]);
    for (const piece of pieces) {
      const away = piece.map(([x, y]) => Math.hypot(x, y));
      // The same number of whole stones around the circle, wherever the piece is.
      const middle = away.reduce((a, b) => a + b, 0) / away.length;
      const stones = Math.round((Math.PI * 2 * middle) / TILE);
      const start = Math.atan2(piece[0]![1], piece[0]![0]);
      for (const part of draped(piece)) {
        const first = made.positions.length / 3;
        for (const { at, high } of part) {
          const [x, y] = at;
          const normal = softNormalAt(at);
          made.positions.push(x, high, -y);
          made.normals.push(normal.x, normal.y, normal.z);
          made.colours.push(r, g, b);
          if (!round) {
            made.uvs.push(x / TILE, y / TILE);
            continue;
          }
          let angle = Math.atan2(y, x);
          if (angle - start > Math.PI) angle -= Math.PI * 2;
          if (angle - start < -Math.PI) angle += Math.PI * 2;
          made.uvs.push((angle / (Math.PI * 2)) * stones, Math.hypot(x, y) / TILE);
        }
        // Seen from above the corners must go around to the left.
        const area = part.reduce((sum, { at: [x, y] }, i) => {
          const [nx, ny] = part[(i + 1) % part.length]!.at;
          return sum + x * ny - nx * y;
        }, 0);
        for (let i = 1; i < part.length - 1; i++) {
          made.index.push(
            first,
            ...(area > 0 ? [first + i, first + i + 1] : [first + i + 1, first + i]),
          );
        }
      }
    }
  }
  return geometryOf(made);
}

/** Pieces of the meadow on each side of the city: what is behind the camera is then not drawn. */
const PARTS = 5;

/** What the ground is made of at a place: grass, sand at the water, and rock where it is steep. */
function groundColour(
  at: Point,
  up: number,
  light: number,
  colours: Record<"grass" | "sand" | "rock" | "bed", Color>,
) {
  const colour = colours.grass.clone().multiplyScalar(light);
  const shore = acrossLake(at);
  if (shore < 1.16) colour.lerp(colours.sand, clamp((1.16 - shore) / 0.08, 0, 1));
  if (waterAt(at) > 0.1) colour.lerp(colours.bed, clamp(waterAt(at) / 1.4, 0, 1));
  const steep = clamp((0.84 - up) / 0.12, 0, 1);
  return colour.lerp(colours.rock.clone().multiplyScalar(0.85 + light * 0.15), steep);
}

/** The green ground under everything, with lighter and darker places, and the mountains around the city. */
export function meadowGeometries({ land }: Skin) {
  const random = scatter(3);
  const colours = {
    grass: new Color(land.grass),
    sand: new Color(land.sand),
    rock: new Color(land.rock),
    bed: new Color(land.lakeBed),
  };
  const { xs, ys, high } = net;
  const lights = xs.map(() => ys.map(() => 0.88 + random() * 0.2));
  const node = (made: Numbers, at: Point, height: number, light: number) => {
    const [x, y] = at;
    const normal = softNormalAt(at);
    const { r, g, b } = groundColour(at, normal.y, light, colours);
    made.positions.push(x, height + LOW, -y);
    made.normals.push(normal.x, normal.y, normal.z);
    made.colours.push(r, g, b);
    // On a rock wall the picture goes down with the wall.
    made.uvs.push(x / 3, (height - y) / 3);
  };

  const geometries = [];
  const part = (all: number[], i: number) => {
    const [from, to] = [all[0]!, all.at(-1)!];
    return [from + ((to - from) * i) / PARTS, from + ((to - from) * (i + 1)) / PARTS] as const;
  };
  for (let row = 0; row < PARTS; row++) {
    for (let column = 0; column < PARTS; column++) {
      const [x0, x1] = part(xs, column);
      const [y0, y1] = part(ys, row);
      const made = numbers();
      const known = new Map<number, number>();
      const pointOf = (i: number, j: number) => {
        const id = i * ys.length + j;
        let point = known.get(id);
        if (point === undefined) {
          point = made.positions.length / 3;
          known.set(id, point);
          node(made, [xs[i]!, ys[j]!], high(i, j), lights[i]![j]!);
        }
        return point;
      };
      for (let j = 0; j < ys.length - 1; j++) {
        if (ys[j]! < y0 || ys[j]! >= y1) continue;
        for (let i = 0; i < xs.length - 1; i++) {
          if (xs[i]! < x0 || xs[i]! >= x1) continue;
          if (Math.hypot(xs[i]!, ys[j]!) > NEAR + 6) continue;
          const [sw, se, ne, nw] = [
            pointOf(i, j),
            pointOf(i + 1, j),
            pointOf(i + 1, j + 1),
            pointOf(i, j + 1),
          ] as const;
          made.index.push(sw, se, ne, sw, ne, nw);
        }
      }
      if (made.index.length) geometries.push(geometryOf(made));
    }
  }

  // Behind the hedge larger triangles are enough.
  const made = numbers();
  const [turns, rings] = [144, 18];
  for (let ring = 0; ring <= rings; ring++) {
    const r = NEAR + (ring / rings) ** 1.3 * (FAR - NEAR);
    for (let turn = 0; turn <= turns; turn++) {
      const angle = ((turn % turns) / turns) * Math.PI * 2;
      const at: Point = [Math.cos(angle) * r, Math.sin(angle) * r];
      node(made, at, heightAt(at) - (ring ? 0 : 1.5), 0.94);
      if (ring === rings || turn === turns) continue;
      const here = ring * (turns + 1) + turn;
      const out = here + turns + 1;
      made.index.push(here, out, out + 1, here, out + 1, here + 1);
    }
  }
  geometries.push(geometryOf(made));
  return geometries;
}

type Numbers = Record<"positions" | "normals" | "colours" | "uvs" | "index", number[]>;
const numbers = (): Numbers => ({ positions: [], normals: [], colours: [], uvs: [], index: [] });

function geometryOf({ positions, normals, colours, uvs, index }: Numbers) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colours, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

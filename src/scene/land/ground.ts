import { BufferGeometry, Color, Float32BufferAttribute } from "three";
import type { Paved, Paving } from "@/city/kit/land";
import { scatter } from "@/city/kit/flat";
import { acrossLake, draped, heightAt, net, softNormalAt, waterAt } from "@/city/kit/terrain";
import type { Point } from "@/city/plan";
import { clamp } from "@/sim/space";
import { GRAIN_NAMES, GRAINS, type Grain } from "@/scene/materials/sheet";
import type { Skin } from "@/scene/skins/base";

/** The grass is a little lower than the stones, so the two never fight for the same place. */
const LOW = -0.05;
/** Here the fine net ends and the mountains begin: behind the hedge. */
const NEAR = 275;
/** Further than the fog lets anybody see. */
const FAR = 640;

/** What each kind of paving is made of. */
const STONES: Record<Paved, Grain> = {
  stone: "slabs",
  light: "slabs",
  dark: "setts",
  line: "setts",
  road: "asphalt",
  mark: "asphalt",
};
/** Nowhere near a line. */
const NO_LINE = 9;

/** How far a point is from the middle of a long piece of ground, to the left or to the right. */
function fromMiddle(piece: Point[]) {
  const [a, b, c, d] = piece as [Point, Point, Point, Point];
  const between = ([ax, ay]: Point, [bx, by]: Point): Point => [(ax + bx) / 2, (ay + by) / 2];
  const long = ([ax, ay]: Point, [bx, by]: Point) => Math.hypot(ax - bx, ay - by);
  const [from, to] =
    long(a, b) > long(b, c) ? [between(b, c), between(d, a)] : [between(a, b), between(c, d)];
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const far = Math.hypot(dx, dy) || 1;
  return ([x, y]: Point) => ((x - from[0]) * dy - (y - from[1]) * dx) / far;
}

/**
 * The ground of streets and squares with its colours. A round one gets rows of stones that follow the circle. Its
 * points also say of which grain they are, and how far they are from the middle of a line.
 */
export function pavingGeometry(paving: Paving[], { land }: Skin) {
  const made = numbers();
  const paved: number[] = [];
  for (const { of, pieces, round } of paving) {
    const { r, g, b } = new Color(of === "bed" ? land.grass : land.paved[of]);
    const grain = of === "bed" ? "grass" : STONES[of];
    const { metres } = GRAINS[grain];
    const layer = GRAIN_NAMES.indexOf(grain);
    for (const piece of pieces) {
      const aside = of === "line" ? fromMiddle(piece) : () => NO_LINE;
      const away = piece.map(([x, y]) => Math.hypot(x, y));
      // The same number of whole stones around the circle, wherever the piece is.
      const middle = away.reduce((a, b) => a + b, 0) / away.length;
      const stones = Math.round((Math.PI * 2 * middle) / metres);
      const start = Math.atan2(piece[0]![1], piece[0]![0]);
      for (const part of draped(piece)) {
        const first = made.positions.length / 3;
        for (const { at, high } of part) {
          const [x, y] = at;
          const normal = softNormalAt(at);
          made.positions.push(x, high, -y);
          made.normals.push(normal.x, normal.y, normal.z);
          made.colours.push(r, g, b);
          paved.push(layer, aside(at));
          if (!round) {
            made.uvs.push(x / metres, y / metres);
            continue;
          }
          let angle = Math.atan2(y, x);
          if (angle - start > Math.PI) angle -= Math.PI * 2;
          if (angle - start < -Math.PI) angle += Math.PI * 2;
          made.uvs.push((angle / (Math.PI * 2)) * stones, Math.hypot(x, y) / metres);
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
  const geometry = geometryOf(made);
  geometry.setAttribute("paved", new Float32BufferAttribute(paved, 2));
  return geometry;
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
    made.uvs.push(x / GRAINS.grass.metres, (height - y) / GRAINS.grass.metres);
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

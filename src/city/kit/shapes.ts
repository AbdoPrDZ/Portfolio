import { vec, type Vec3 } from "../../sim/space.ts";
import type { Material, Part, Rect } from "./types.ts";

export const rect = (x0: number, x1: number, z0: number, z1: number): Rect => ({
  x0: Math.min(x0, x1),
  x1: Math.max(x0, x1),
  z0: Math.min(z0, z1),
  z1: Math.max(z0, z1),
});
export const middle = ({ x0, x1, z0, z1 }: Rect, y = 0): Vec3 =>
  vec((x0 + x1) / 2, y, (z0 + z1) / 2);
export const wide = ({ x0, x1 }: Rect) => x1 - x0;
export const deep = ({ z0, z1 }: Rect) => z1 - z0;
export const grow = ({ x0, x1, z0, z1 }: Rect, by: number) =>
  rect(x0 - by, x1 + by, z0 - by, z1 + by);

/** What is left of a rectangle after a hole is cut out of it. */
export function cut(whole: Rect, hole: Rect): Rect[] {
  const x0 = Math.max(whole.x0, hole.x0);
  const x1 = Math.min(whole.x1, hole.x1);
  const z0 = Math.max(whole.z0, hole.z0);
  const z1 = Math.min(whole.z1, hole.z1);
  if (x0 >= x1 || z0 >= z1) return [whole];
  return [
    rect(whole.x0, x0, whole.z0, whole.z1),
    rect(x1, whole.x1, whole.z0, whole.z1),
    rect(x0, x1, whole.z0, z0),
    rect(x0, x1, z1, whole.z1),
  ].filter((piece) => wide(piece) > 0.01 && deep(piece) > 0.01);
}
export const cutAll = (whole: Rect, holes: Rect[]) =>
  holes.reduce((pieces, hole) => pieces.flatMap((piece) => cut(piece, hole)), [whole]);

type Look = Pick<Part, "material" | "level"> & Partial<Pick<Part, "stops" | "unseen">>;

/** A box over a rectangle, from one height to another. */
export function block(area: Rect, bottom: number, top: number, look: Look): Part {
  return {
    stops: "wall",
    ...look,
    at: middle(area, (bottom + top) / 2),
    size: vec(wide(area), top - bottom, deep(area)),
  };
}

/** A hole in a wall. Measured along the wall, and from the height of its foot. */
export type Opening = {
  from: number;
  to: number;
  bottom: number;
  top: number;
  /** Closed with a thin pane, for example of glass. */
  pane?: Material;
};

/** A straight wall with holes in it. */
export function wall(
  line: {
    along: "x" | "z";
    /** The other coordinate of its middle. */
    at: number;
    from: number;
    to: number;
    thick: number;
    bottom: number;
    top: number;
  },
  look: Look,
  openings: Opening[] = [],
): Part[] {
  const { along, at, thick, bottom, top } = line;
  const [from, to] = [Math.min(line.from, line.to), Math.max(line.from, line.to)];
  const piece = (a: number, b: number, low: number, high: number, over: Partial<Look> = {}) => {
    const half = (over.material ? 0.08 : thick) / 2;
    const area =
      along === "x" ? rect(a, b, at - half, at + half) : rect(at - half, at + half, a, b);
    return block(area, low, high, { ...look, ...over });
  };
  const parts: Part[] = [];
  let done = from;
  for (const hole of [...openings].sort((a, b) => a.from - b.from)) {
    if (hole.from > done) parts.push(piece(done, hole.from, bottom, top));
    if (hole.bottom > 0.01) parts.push(piece(hole.from, hole.to, bottom, bottom + hole.bottom));
    if (bottom + hole.top < top - 0.01) {
      parts.push(piece(hole.from, hole.to, bottom + hole.top, top));
    }
    if (hole.pane) {
      parts.push(
        piece(hole.from, hole.to, bottom + hole.bottom, bottom + hole.top, { material: hole.pane }),
      );
    }
    done = hole.to;
  }
  if (done < to) parts.push(piece(done, to, bottom, top));
  return parts;
}

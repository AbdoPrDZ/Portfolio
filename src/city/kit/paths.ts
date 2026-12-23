import { groundDistance, vec, type Vec3 } from "../../sim/space.ts";
import { bayArea, objectArea, obstacles } from "./free.ts";
import { grow } from "./shapes.ts";
import type { Layout, Rect } from "./types.ts";

/** A robot is a little wider than a person, and needs some air beside it. */
export const CLEARANCE = 0.45;

export type Node = { id: string; level: number; at: Vec3 };
export type Link = {
  to: number;
  length: number;
  /** How to get there. A walk goes in a straight line. */
  by: "walk" | "stairs" | "elevator";
  /** The way of a flight, from this end to the other. */
  points?: Vec3[];
  /** The number of the elevator. */
  elevator?: number;
};
export type Paths = {
  nodes: Node[];
  links: Link[][];
  find(id: string, level?: number): number;
  /** Whether somebody can walk straight from one place to another on a floor. */
  clear(level: number, from: Vec3, to: Vec3): boolean;
  /** Whether a robot fits here. */
  isFree(level: number, at: Vec3): boolean;
};

/** Whether a straight line passes through a rectangle. */
function crosses(a: Vec3, b: Vec3, { x0, x1, z0, z1 }: Rect) {
  let [low, high] = [0, 1];
  for (const [from, by, min, max] of [
    [a.x, b.x - a.x, x0, x1],
    [a.z, b.z - a.z, z0, z1],
  ] as const) {
    if (Math.abs(by) < 1e-9) {
      if (from <= min || from >= max) return false;
      continue;
    }
    const [one, two] = [(min - from) / by, (max - from) / by];
    low = Math.max(low, Math.min(one, two));
    high = Math.min(high, Math.max(one, two));
  }
  return low < high - 1e-9;
}

const made = new WeakMap<Layout, Paths>();

/** The ways through a building: every place a robot goes to, and which of them see each other. */
export function pathsOf(layout: Layout): Paths {
  const known = made.get(layout);
  if (known) return known;

  const blocked = layout.levels.map((_, level) =>
    obstacles(layout, level).map((area) => grow(area, CLEARANCE)),
  );
  const isFree = (level: number, { x, z }: Vec3) =>
    !blocked[level]!.some((area) => x > area.x0 && x < area.x1 && z > area.z0 && z < area.z1);
  const clear = (level: number, from: Vec3, to: Vec3) =>
    !blocked[level]!.some((area) => crosses(from, to, area));

  const nodes: Node[] = layout.places.map(({ id, level, at }) => ({ id, level, at }));
  // Corners to walk around: of everything that stands free, and of the desk.
  layout.levels.forEach((height, level) => {
    const things = [
      ...layout.bays.filter((bay) => bay.level === level && !bay.open).map(bayArea),
      ...layout.furniture.filter((object) => object.level === level).map(objectArea),
      ...layout.parts
        .filter(({ material, ...part }) => part.level === level && material === "wood")
        .map(({ at, size }) => ({
          x0: at.x - size.x / 2,
          x1: at.x + size.x / 2,
          z0: at.z - size.z / 2,
          z1: at.z + size.z / 2,
        })),
    ].map((area) => grow(area, CLEARANCE + 0.15));
    const corners: Vec3[] = things.flatMap(({ x0, x1, z0, z1 }) => [
      vec(x0, height, z0),
      vec(x1, height, z0),
      vec(x0, height, z1),
      vec(x1, height, z1),
    ]);
    for (const at of corners) {
      const { width, depth } = layout.building.size;
      const indoors = Math.abs(at.x) < width / 2 && Math.abs(at.z) < depth / 2;
      if (indoors && isFree(level, at)) nodes.push({ id: "", level, at });
    }
  });

  const links: Link[][] = nodes.map(() => []);
  const join = (a: number, b: number, link: Omit<Link, "to">) => {
    links[a]!.push({ ...link, to: b });
    links[b]!.push({
      ...link,
      to: a,
      ...(link.points && { points: [...link.points].reverse() }),
    });
  };
  for (let a = 0; a < nodes.length; a++) {
    for (let b = a + 1; b < nodes.length; b++) {
      const [one, two] = [nodes[a]!, nodes[b]!];
      if (one.level !== two.level || !clear(one.level, one.at, two.at)) continue;
      join(a, b, { by: "walk", length: groundDistance(one.at, two.at) });
    }
  }

  const find = (id: string, level?: number) => {
    const index = nodes.findIndex(
      (node) => node.id === id && (level === undefined || node.level === level),
    );
    if (index < 0) throw new Error(`${layout.building.id} has no place "${id}" on floor ${level}`);
    return index;
  };
  for (const { level, points } of layout.climbs) {
    const length = points
      .slice(1)
      .reduce((sum, point, i) => sum + groundDistance(points[i]!, point), 0);
    join(find("stairs", level), find("stairs", level + 1), { by: "stairs", length, points });
  }
  for (const { index } of layout.shafts) {
    for (let level = 1; level < layout.levels.length; level++) {
      join(find(`${level - 1}.elevator-${index}`), find(`${level}.elevator-${index}`), {
        by: "elevator",
        elevator: index,
        length: 8,
      });
    }
  }

  const paths = { nodes, links, find, clear, isFree };
  made.set(layout, paths);
  return paths;
}

export type Leg = { by: Link["by"]; level: number; points: Vec3[]; elevator?: number };
type Step = { from: number; link: Link };

/**
 * The shortest way from some places to others, each with the distance that comes before or after it. The
 * answer is the place where it starts, and every step from there.
 */
export function search(
  paths: Paths,
  starts: ReadonlyMap<number, number>,
  ends: ReadonlyMap<number, number>,
  ways: readonly Link["by"][],
): { start: number; end: number; steps: Step[] } | null {
  const best = paths.nodes.map((_, index) => starts.get(index) ?? Infinity);
  const came: (Step | null)[] = paths.nodes.map(() => null);
  const open = new Set(starts.keys());
  let end = -1;
  let shortest = Infinity;
  while (open.size) {
    let current = -1;
    for (const index of open) if (current < 0 || best[index]! < best[current]!) current = index;
    if (best[current]! >= shortest) break;
    open.delete(current);
    const whole = best[current]! + (ends.get(current) ?? Infinity);
    if (whole < shortest) [end, shortest] = [current, whole];
    for (const link of paths.links[current]!) {
      const length = best[current]! + link.length;
      if (!ways.includes(link.by) || length >= best[link.to]!) continue;
      best[link.to] = length;
      came[link.to] = { from: current, link };
      open.add(link.to);
    }
  }
  if (end < 0) return null;
  const steps: Step[] = [];
  let start = end;
  for (let step = came[end]; step; step = came[start]) {
    steps.unshift(step);
    start = step.from;
  }
  return { start, end, steps };
}

/** The shortest way between two places, or null. `ways` says what may be used between the floors. */
export function route(
  paths: Paths,
  from: number,
  to: number,
  ways: readonly Link["by"][] = ["walk", "stairs", "elevator"],
): Leg[] | null {
  const found = search(paths, new Map([[from, 0]]), new Map([[to, 0]]), ways);
  return (
    found &&
    found.steps.map(({ from: start, link }) => {
      const node = paths.nodes[start]!;
      return {
        by: link.by,
        level: node.level,
        points: link.points ?? [node.at, paths.nodes[link.to]!.at],
        ...(link.elevator !== undefined && { elevator: link.elevator }),
      };
    })
  );
}

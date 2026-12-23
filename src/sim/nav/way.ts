import { search, type Paths } from "../../city/kit/paths.ts";
import { groundDistance, mixVec, type Vec3 } from "../space.ts";

/** A line to walk along. */
export type Way = {
  points: Vec3[];
  /** The distance from the start to each point. */
  along: number[];
  length: number;
  /** The parts that are stairs. A flight leads from `level` to the next one. */
  flights: { from: number; to: number; level: number; up: boolean }[];
};

/** Somewhere on a floor, or on a flight of stairs with the points still to walk down and up. */
export type Spot =
  { level: number; at: Vec3 } | { level: number; at: Vec3; flight: { down: Vec3[]; up: Vec3[] } };

export function wayAlong(points: Vec3[], flights: Way["flights"] = []): Way {
  const along = [0];
  for (let i = 1; i < points.length; i++) {
    along.push(along[i - 1]! + groundDistance(points[i - 1]!, points[i]!));
  }
  return { points, along, length: along.at(-1)!, flights };
}

/** The point at a distance from the start. */
export function pointOn({ points, along }: Way, distance: number): Vec3 {
  if (distance <= 0) return points[0]!;
  const next = along.findIndex((length) => length > distance);
  if (next < 0) return points.at(-1)!;
  const [from, to] = [along[next - 1]!, along[next]!];
  return mixVec(points[next - 1]!, points[next]!, (distance - from) / (to - from));
}

const lengthOf = (points: Vec3[]) => wayAlong(points).length;

/** The places of the network that can be reached in a straight line. */
function seenFrom(paths: Paths, level: number, at: Vec3) {
  const near = paths.nodes.flatMap((node, index) =>
    node.level === level ? [{ index, node, length: groundDistance(at, node.at) }] : [],
  );
  const seen = near.filter(({ node }) => paths.clear(level, at, node.at));
  // Somewhere tight, where nothing is seen: go to what is near.
  const use = seen.length ? seen : near.sort((a, b) => a.length - b.length).slice(0, 2);
  return new Map(use.map(({ index, length }) => [index, length]));
}

/**
 * The shortest way for a robot from any place to any other in its building, on foot and by the stairs. If
 * both are on one floor and nothing is between them, it is a straight line.
 */
export function wayTo(paths: Paths, from: Spot, to: { level: number; at: Vec3 }): Way | null {
  const flight = "flight" in from ? from.flight : null;
  if (!flight && from.level === to.level && paths.clear(from.level, from.at, to.at)) {
    return wayAlong([from.at, to.at]);
  }
  const starts = flight
    ? new Map([
        [paths.find("stairs", from.level), lengthOf(flight.down)],
        [paths.find("stairs", from.level + 1), lengthOf(flight.up)],
      ])
    : seenFrom(paths, from.level, from.at);
  const found = search(paths, starts, seenFrom(paths, to.level, to.at), ["walk", "stairs"]);
  if (!found) return null;

  const points: Vec3[] = [];
  const flights: Way["flights"] = [];
  const add = (more: Vec3[]) => {
    for (const point of more) {
      const last = points.at(-1);
      if (!last || groundDistance(last, point) > 0.001) points.push(point);
    }
  };
  const climb = (more: Vec3[], level: number, up: boolean) => {
    const start = points.length ? wayAlong([...points, more[0]!]).length : 0;
    add(more);
    flights.push({ from: start, to: lengthOf(points), level, up });
  };
  if (flight) {
    const up = paths.nodes[found.start]!.level > from.level;
    climb(up ? flight.up : flight.down, from.level, up);
  } else add([from.at]);
  add([paths.nodes[found.start]!.at]);
  for (const { from: start, link } of found.steps) {
    const { level } = paths.nodes[start]!;
    const next = paths.nodes[link.to]!;
    if (link.points) climb(link.points, Math.min(level, next.level), next.level > level);
    add([next.at]);
  }
  add([to.at]);
  return wayAlong(points, flights);
}

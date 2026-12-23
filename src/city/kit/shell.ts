import { vec } from "../../sim/space.ts";
import type { Building } from "../schema.ts";
import { HALL, hasHall, OUTER, SLAB } from "./core.ts";
import { facadeOf } from "./facade.ts";
import { portal } from "./portal.ts";
import { block, rect, wall, type Opening } from "./shapes.ts";
import type { Door, Part, Rect, Sign } from "./types.ts";

const PARAPET = 0.9;
/** The canopy over the entrance, and the board on it that carries the name. */
const CANOPY = { half: 3.9, low: 3.45, high: 4.65 };
export const ENTRANCE = { width: 3.2, height: 3, glass: 3.4, top: 4.6 };
const SIDE_DOOR = { width: 2.4, height: 2.7 };

/** The wall between two windows, and their lowest and highest point on the ground floor and above it. */
const WINDOWS = {
  plain: { between: 0.9, ground: { bottom: 0.5, top: 4.6 }, upper: { bottom: 0.6, top: 3.4 } },
  crafted: { between: 0.5, ground: { bottom: 0.3, top: 5.25 }, upper: { bottom: 0.12, top: 3.8 } },
};

/** An even number of windows on each side, so the middle of a wall is never glass. */
function windows(length: number, between = WINDOWS.plain.between) {
  const count = Math.max(2, Math.round(length / 3.1 / 2) * 2);
  const each = length / count;
  return Array.from({ length: count }, (_, i) => ({
    middle: -length / 2 + (i + 0.5) * each,
    half: (each - between) / 2,
  }));
}

/** The middle of every wall between two windows, and of the corners. */
const edges = (length: number) => {
  const all = windows(length);
  const each = length / all.length;
  return [...all.map(({ middle }) => middle - each / 2), length / 2].map((at) =>
    Math.max(-length / 2 + 0.2, Math.min(length / 2 - 0.2, at)),
  );
};

/** The outside: walls with windows, the entrance, the roof and the name. */
export function buildShell(
  building: Building,
  levels: number[],
  roof: number,
  /** Rooms with an open side instead of windows, by floor. */
  open: { level: number; area: Rect }[],
  /** A door to a place beside the building: on which side, and where along it. */
  beside: { side: -1 | 1; z: number } | null,
): { parts: Part[]; doors: Door[]; sign: Sign } {
  const { width, depth } = building.size;
  const [halfX, halfZ] = [width / 2, depth / 2];
  const hall = hasHall(building);
  const look = WINDOWS[building.finish ?? "plain"];
  const parts: Part[] = [];
  const doors: Door[] = [
    {
      id: "entrance",
      kind: "entrance",
      level: 0,
      at: vec(0, 0, halfZ - OUTER / 2),
      heading: 0,
      width: ENTRANCE.width,
      height: ENTRANCE.height,
    },
  ];
  if (beside) {
    doors.push({
      id: "side",
      kind: "side",
      level: 0,
      at: vec(beside.side * (halfX - OUTER / 2), 0, beside.z),
      heading: (beside.side * Math.PI) / 2,
      width: SIDE_DOOR.width,
      height: SIDE_DOOR.height,
    });
  }
  const glass = { material: "glass", level: "shell" } as const;
  const trim = { material: "trim", level: "shell" } as const;

  const sides = [
    { name: "front", along: "x" as const, at: halfZ - OUTER / 2, length: width },
    { name: "back", along: "x" as const, at: -halfZ + OUTER / 2, length: width },
    { name: "left", along: "z" as const, at: -halfX + OUTER / 2, length: depth },
    { name: "right", along: "z" as const, at: halfX - OUTER / 2, length: depth },
  ];

  levels.forEach((bottom, level) => {
    const top = (levels[level + 1] ?? roof) - SLAB;
    const pane = level === 0 ? look.ground : look.upper;
    for (const { name, along, at, length } of sides) {
      const openings: Opening[] = [];
      const taken: { from: number; to: number }[] = [];
      const take = (from: number, to: number) => taken.push({ from, to });

      if (name === "front" && hall) {
        take(-HALL.halfWidth, HALL.halfWidth);
        openings.push({ from: -HALL.halfWidth, to: HALL.halfWidth, bottom: 0, top: top - bottom });
      } else if (name === "front" && level === 0) {
        take(-ENTRANCE.glass, ENTRANCE.glass);
        openings.push({ from: -ENTRANCE.glass, to: ENTRANCE.glass, bottom: 0, top: ENTRANCE.top });
      }
      if (beside && level === 0 && name === (beside.side < 0 ? "left" : "right")) {
        const [from, to] = [beside.z - SIDE_DOOR.width / 2, beside.z + SIDE_DOOR.width / 2];
        take(from - 0.3, to + 0.3);
        openings.push({ from, to, bottom: 0, top: SIDE_DOOR.height });
      }
      for (const { area } of open.filter((room) => room.level === level)) {
        const [from, to] = along === "x" ? [area.x0, area.x1] : [area.z0, area.z1];
        const edge = along === "x" ? (at > 0 ? area.z1 : area.z0) : at > 0 ? area.x1 : area.x0;
        if (Math.abs(edge - at) > OUTER) continue;
        const [a, b] = [Math.max(from, -length / 2 + 0.6), Math.min(to, length / 2 - 0.6)];
        take(a, b);
        openings.push({ from: a, to: b, bottom: 0, top: top - bottom - 0.4 });
        const line = (thick: number) =>
          along === "x"
            ? rect(a, b, at - thick / 2, at + thick / 2)
            : rect(at - thick / 2, at + thick / 2, a, b);
        parts.push(
          block(line(0.1), bottom, bottom + 1.1, {
            material: "rail",
            level: "shell",
            stops: "none",
          }),
          block(line(0.1), bottom, top, { ...trim, stops: "barrier", unseen: true }),
        );
      }
      for (const { middle, half } of windows(length, look.between)) {
        const [from, to] = [middle - half, middle + half];
        if (taken.some((range) => from < range.to && to > range.from)) continue;
        openings.push({ from, to, ...pane, pane: "glass" });
      }
      const inset = along === "z" ? OUTER : 0;
      parts.push(
        ...wall(
          {
            along,
            at,
            from: -length / 2 + inset,
            to: length / 2 - inset,
            thick: OUTER,
            bottom,
            top,
          },
          { material: level === 0 && building.finish ? "stone" : "facade", level: "shell" },
          openings,
        ),
      );
    }

    // The front of the hall is glass from the street to the roof, held by posts.
    const front = halfZ - OUTER / 2;
    const strip = (x0: number, x1: number) => rect(x0, x1, front - 0.04, front + 0.04);
    const post = (x: number) => rect(x - 0.07, x + 0.07, front - 0.12, front + 0.12);
    const reach = hall ? HALL.halfWidth : ENTRANCE.glass;
    const height = hall ? top : ENTRANCE.top;
    if (level === 0) {
      const half = ENTRANCE.width / 2;
      parts.push(
        block(strip(-reach, -half), bottom, height, glass),
        block(strip(half, reach), bottom, height, glass),
        block(strip(-half, half), ENTRANCE.height, height, glass),
        block(post(-half), bottom, height, trim),
        block(post(half), bottom, height, trim),
        block(rect(-half, half, front - 0.1, front + 0.1), 3, 3.14, trim),
      );
    } else if (hall) {
      parts.push(block(strip(-reach, reach), bottom, top, glass));
    }
    if (hall) {
      for (const x of [-4, 4, ...(level > 0 ? [-2, 0, 2] : [])]) {
        parts.push(block(post(x), bottom, top, trim));
      }
    }

    // A band covers the edge of each floor.
    const [low, high, out] = [top, top + SLAB, 0.08];
    parts.push(
      block(rect(-halfX - out, halfX + out, halfZ - OUTER, halfZ + out), low, high, trim),
      block(rect(-halfX - out, halfX + out, -halfZ - out, -halfZ + OUTER), low, high, trim),
      block(rect(-halfX - out, -halfX + OUTER, -halfZ + OUTER, halfZ - OUTER), low, high, trim),
      block(rect(halfX - OUTER, halfX + out, -halfZ + OUTER, halfZ - OUTER), low, high, trim),
    );
  });

  const edge = (area: Rect) =>
    block(area, roof, roof + PARAPET, { material: "facade", level: "shell" });
  parts.push(
    edge(rect(-halfX, halfX, halfZ - OUTER, halfZ)),
    edge(rect(-halfX, halfX, -halfZ, -halfZ + OUTER)),
    edge(rect(-halfX, -halfX + OUTER, -halfZ + OUTER, halfZ - OUTER)),
    edge(rect(halfX - OUTER, halfX, -halfZ + OUTER, halfZ - OUTER)),
    ...facadeOf(building, levels, roof, [edges(width), edges(depth)]),
  );
  if (building.finish) {
    const { parts: entrance, sign } = portal(building);
    return { parts: [...parts, ...entrance], doors, sign };
  }
  parts.push(
    // The roof over the entrance, which carries the name.
    block(rect(-2.8, 2.8, halfZ + 0.08, halfZ + 2.4), 3.2, 3.45, trim),
    block(
      rect(-CANOPY.half, CANOPY.half, halfZ + 2.1, halfZ + 2.18),
      CANOPY.low,
      CANOPY.high,
      trim,
    ),
    block(
      rect(-CANOPY.half, CANOPY.half, halfZ + 2.06, halfZ + 2.22),
      CANOPY.high,
      CANOPY.high + 0.14,
      { material: "accent", level: "shell", stops: "none" },
    ),
  );

  return {
    parts,
    doors,
    sign: {
      kind: "building",
      level: "shell",
      at: vec(0, 4.05, halfZ + 2.2),
      heading: 0,
      width: 7.5,
      height: 1.1,
      lines: [building.name],
    },
  };
}

import type { Building } from "../schema.ts";
import { LOBBY, SLAB, STRIP, type Core } from "./core.ts";
import { scatter } from "./flat.ts";
import { block, cut, deep, grow, rect, wide } from "./shapes.ts";
import type { Door, Material, Part, Rect, RoomPlan } from "./types.ts";

// What makes the rooms of a crafted building: ceilings of wood with lines of lamps, carpets, frames around doors and
// at the feet of walls, and lamps in the hall. Everything is only put on: nobody bumps into it, and no way is another
// one because of it.

/** The foot of a wall, and the frame of a door: how high or wide, and how far they stand out. */
const FOOT = { high: 0.09, out: 0.012 };
const FRAME = { wide: 0.07, out: 0.03 };
/** Wood under a ceiling hangs so far below it, so that it seems to float. */
const RAFT = { below: 0.34, thick: 0.07 };
const LINE = 0.09;

type Plan = {
  building: Building;
  core: Core;
  levels: number[];
  roof: number;
  rooms: RoomPlan[];
  doors: Door[];
  /** Everything that is built so far. */
  parts: Part[];
  /** The hall, which is open from the ground to the roof. */
  hole: Rect | null;
};

export function fittingsOf(plan: Plan): Part[] {
  const { building, core, levels, roof, rooms, doors, parts, hole } = plan;
  if (!building.finish) return [];
  const all: Part[] = [];

  levels.forEach((bottom, level) => {
    const ceiling = (levels[level + 1] ?? roof) - SLAB - 0.05;
    const put = (area: Rect, low: number, high: number, material: Material) => {
      if (wide(area) > 0.004 && deep(area) > 0.004 && high - low > 0.004)
        all.push(block(area, low, high, { material, level, stops: "none" }));
    };

    /** A raft of wood under the ceiling, with a line of lamps along each of its long sides and more between them. */
    const raft = (area: Rect, lines: number, under = RAFT.below) => {
      const [low, high] = [ceiling - under - RAFT.thick, ceiling - under];
      put(area, low, high, "slats");
      const isLong = wide(area) > deep(area);
      const across = isLong ? deep(area) : wide(area);
      for (let i = 0; i < lines; i++) {
        const at = lines === 1 ? across / 2 : 0.35 + ((across - 0.7) * i) / (lines - 1);
        const line = isLong
          ? rect(area.x0 + 0.5, area.x1 - 0.5, area.z0 + at - LINE / 2, area.z0 + at + LINE / 2)
          : rect(area.x0 + at - LINE / 2, area.x0 + at + LINE / 2, area.z0 + 0.5, area.z1 - 0.5);
        put(line, low - 0.025, low, "lamp");
      }
    };

    // The lobby: a line of lamps before the wall of the core, which is of wood, and one in its middle.
    const lobby = (t: number, thick: number) => core.area(0.4, core.length - 0.4, t, t + thick);
    put(lobby(STRIP + 0.32, LINE), ceiling - 0.02, ceiling, "lamp");
    if (level > 0) put(lobby((STRIP + LOBBY) / 2 + 0.4, 0.06), ceiling - 0.02, ceiling, "lamp");
    // Wood on the wall of the stairs and elevators, up to the ceiling. Doors and ways stay as they are.
    all.push(...cladding(parts, core, level, bottom));

    for (const { area, type, level: of } of rooms) {
      if (of !== level || type === "outdoor" || type === "reception") continue;
      const isWide = wide(area) > 20;
      const areas = isWide && hole ? sides(area, hole) : [area];
      for (const one of areas) {
        const inner = grow(one, -Math.min(1.15, Math.min(wide(one), deep(one)) * 0.16));
        raft(inner, Math.min(wide(inner), deep(inner)) > 7.4 ? 3 : 2);
        // A carpet, with the floor of the house left free around it.
        put(grow(one, -0.55), bottom, bottom + 0.008, type === "view" ? "wood" : "carpet");
      }
    }
    if (level === 0) {
      // The ground floor is high: blades of wood hang on both sides of the hall.
      const whole = core.area(0.6, core.length - 0.6, LOBBY + 0.3, core.across - 0.6);
      for (const one of hole ? sides(whole, hole) : [whole]) {
        const count = Math.round(deep(one) / 0.62);
        const low = ceiling - 1.02;
        for (let i = 0; i <= count; i++) {
          const z = one.z0 + (deep(one) * i) / count;
          put(rect(one.x0, one.x1, z - 0.025, z + 0.025), low, low + 0.34, "wood");
          if (i % 3 === 1 && i < count) {
            const at = z + deep(one) / count / 2;
            put(
              rect(one.x0 + 0.4, one.x1 - 0.4, at - 0.05, at + 0.05),
              low + 0.12,
              low + 0.16,
              "lamp",
            );
          }
        }
      }
      if (hole) {
        // Between the lobby and the hall.
        const between = rect(hole.x0 + 0.5, hole.x1 - 0.5, whole.z0, hole.z0 - 0.5);
        if (!core.side) raft(between, 3, 0.7);
      }
    }

    // The edges of the floors around the hall: stone, with a line of light at their foot.
    if (hole && level > 0) {
      const { x0, x1, z0, z1 } = hole;
      for (const [area, line] of [
        [rect(x0, x0 + 0.05, z0, z1), rect(x0 + 0.05, x0 + 0.09, z0 + 0.05, z1)],
        [rect(x1 - 0.05, x1, z0, z1), rect(x1 - 0.09, x1 - 0.05, z0 + 0.05, z1)],
        [
          rect(x0 + 0.05, x1 - 0.05, z0, z0 + 0.05),
          rect(x0 + 0.09, x1 - 0.09, z0 + 0.05, z0 + 0.09),
        ],
      ] as const) {
        put(area, bottom - SLAB - 0.08, bottom + 0.04, "facade");
        put(line, bottom - SLAB - 0.06, bottom - SLAB - 0.025, "lamp");
      }
    }

    for (const { kind, at, heading, width, height } of doors.filter(
      (door) => door.level === level,
    )) {
      if (kind !== "room" && kind !== "elevator") continue;
      const isAcross = Math.abs(Math.sin(heading)) < 0.5;
      const half = 0.1 + FRAME.out;
      const around = (from: number, to: number) =>
        isAcross
          ? rect(at.x + from, at.x + to, at.z - half, at.z + half)
          : rect(at.x - half, at.x + half, at.z + from, at.z + to);
      const [w, f] = [width / 2, FRAME.wide];
      put(around(-w - f, -w), bottom, bottom + height + f, "trim");
      put(around(w, w + f), bottom, bottom + height + f, "trim");
      put(around(-w, w), bottom + height, bottom + height + f, "trim");
    }

    // The foot of every inner wall.
    for (const { material, at, size, level: of, heading = 0 } of parts) {
      if (of !== level || (material !== "inner" && material !== "core") || heading) continue;
      if (Math.abs(at.y - size.y / 2 - bottom) > 0.05 || size.y < 1) continue;
      if (Math.min(size.x, size.z) > 0.25) continue;
      const area = rect(at.x - size.x / 2, at.x + size.x / 2, at.z - size.z / 2, at.z + size.z / 2);
      const { out, high } = FOOT;
      const isLong = size.x > size.z;
      for (const side of [-1, 1]) {
        put(
          isLong
            ? rect(area.x0, area.x1, at.z + side * (size.z / 2), at.z + side * (size.z / 2 + out))
            : rect(at.x + side * (size.x / 2), at.x + side * (size.x / 2 + out), area.z0, area.z1),
          bottom,
          bottom + high,
          "trim",
        );
      }
    }
  });
  if (hole) all.push(...mobile(building, hole, roof));
  return all;
}

/** What is beside the hall, on both sides, and before it. */
const sides = (area: Rect, hole: Rect) =>
  cut(area, {
    ...hole,
    x0: hole.x0 - 0.2,
    x1: hole.x1 + 0.2,
    z0: Math.min(area.z0, hole.z0),
  }).filter((one) => wide(one) > 2 && deep(one) > 2);

/** Strips of wood on the lobby side of the core, in the same pieces as the wall behind them. */
function cladding(parts: Part[], core: Core, level: number, bottom: number): Part[] {
  const front = core.area(0, core.elevatorsEnd, STRIP - 0.2, STRIP);
  const isIn = ({ at }: Part) =>
    at.x > front.x0 && at.x < front.x1 && at.z > front.z0 && at.z < front.z1;
  return parts
    .filter((part) => part.level === level && part.material === "core" && part.stops === "wall")
    .filter(isIn)
    .flatMap(({ at, size }) => {
      const isLong = core.side ? size.z > 0.25 : size.x > 0.25;
      if (!isLong) return [];
      const { x0, x1, z0, z1 } = rect(
        at.x - size.x / 2,
        at.x + size.x / 2,
        at.z - size.z / 2,
        at.z + size.z / 2,
      );
      const [near] = [core.point(0, STRIP)];
      const area = core.side
        ? rect(near!.x, near!.x + (core.mirrored ? -0.018 : 0.018), z0, z1)
        : rect(x0, x1, near!.z, near!.z + 0.018);
      const low = Math.max(at.y - size.y / 2, bottom + FOOT.high);
      return [block(area, low, at.y + size.y / 2, { material: "slats", level, stops: "none" })];
    });
}

/**
 * The sculpture in the hall: modules of one system. Cubes of the materials of the house hang one over the other on
 * thin rods, each with a line of light between its two halves, and together they are one figure.
 */
function mobile({ id }: Building, hole: Rect, roof: number): Part[] {
  const random = scatter(id.charCodeAt(1) * 7 + 3);
  const parts: Part[] = [];
  const middle = { x: (hole.x0 + hole.x1) / 2, z: hole.z0 + deep(hole) * 0.52 };
  const top = roof - 0.2;
  const put = (area: Rect, low: number, high: number, material: Material) =>
    parts.push(block(area, low, high, { material, level: "shell", stops: "none" }));
  const looks: Material[] = ["facade", "wood", "trim", "facade", "wood", "facade", "trim"];
  const count = 11;
  for (let i = 0; i < count; i++) {
    const part = i / (count - 1);
    const size = 0.62 + random() * 0.72;
    const turn = i * 2.4;
    const far = 0.5 + random() * 1.7;
    const [x, z] = [middle.x + Math.cos(turn) * far * 1.25, middle.z + Math.sin(turn) * far];
    const y = 8.6 + part * (roof - 13.4);
    const at = (half: number) => rect(x - half, x + half, z - half, z + half);
    const half = size / 2;
    put(at(half), y, y + size * 0.46, looks[i % looks.length]!);
    put(at(half - 0.05), y + size * 0.46, y + size * 0.54, "lamp");
    put(at(half), y + size * 0.54, y + size, looks[(i + 3) % looks.length]!);
    put(at(0.012), y + size, top, "trim");
  }
  return parts;
}

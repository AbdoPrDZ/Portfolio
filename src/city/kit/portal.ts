import { vec } from "../../sim/space.ts";
import type { Building } from "../schema.ts";
import { HALL, hasHall } from "./core.ts";
import { block, rect } from "./shapes.ts";
import type { Material, Part, Sign } from "./types.ts";

// The entrance of a crafted building: a wide flat roof of bronze that hangs from the wall, wood and lamps under it,
// the name on its edge, and on both sides the feet of the frame of the hall.

/** The lowest thing over the heads of people is the wood under the roof. */
const ROOF = { half: 5.3, out: 4.1, low: 3.5, high: 4.36, edge: 0.14 };

export function portal(building: Building): { parts: Part[]; sign: Sign } {
  const wall = building.size.depth / 2;
  const { half, out, low, high, edge } = ROOF;
  const put = (
    [x0, x1, z0, z1]: [number, number, number, number],
    bottom: number,
    top: number,
    material: Material,
    stops: Part["stops"] = "none",
  ) => block(rect(x0, x1, wall + z0, wall + z1), bottom, top, { material, level: "shell", stops });

  const parts: Part[] = [
    put([-half, half, 0.1, out], low + 0.05, low + 0.3, "trim"),
    put([-half + 0.12, half - 0.12, 0.1, out - 0.12], low, low + 0.05, "soffit"),
    // Its edge is higher than the roof itself: it carries the name.
    put([-half, half, out - edge, out], low - 0.02, high, "trim"),
    ...[-1, 1].map((side) =>
      put([side * half, side * (half - edge), 0.1, out - edge], low - 0.02, high, "trim"),
    ),
    put([-half + 0.02, half - 0.02, out - 0.03, out + 0.012], low - 0.055, low - 0.02, "signal"),
  ];
  // Lamps in the wood: small ones in two rows, and a long one before the doors.
  for (const z of [1.5, 3]) {
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 1.72;
      parts.push(put([x - 0.09, x + 0.09, z - 0.09, z + 0.09], low - 0.012, low, "lamp"));
    }
  }
  parts.push(put([-1.7, 1.7, 0.42, 0.52], low - 0.012, low, "lamp"));
  // Two rods hold it.
  for (const x of [-4.4, 4.4]) {
    const [near, far, foot, head] = [0.1, out - 0.5, low + 0.3, low + 2.6];
    const [run, rise] = [far - near, head - foot];
    parts.push({
      material: "trim",
      level: "shell",
      at: vec(x, (foot + head) / 2, wall + (near + far) / 2),
      size: vec(0.055, 0.055, Math.hypot(run, rise)),
      heading: 0,
      slope: Math.atan2(rise, run),
      stops: "none",
    });
  }
  if (hasHall(building)) {
    for (const side of [-1, 1]) {
      const [a, b] = [side * (HALL.halfWidth + 0.02), side * (HALL.halfWidth + 0.52)];
      parts.push(put([a, b, 0.08, 1.7], 0, 5.4, "facade", "wall"));
    }
  }
  return {
    parts,
    sign: {
      kind: "building",
      level: "shell",
      at: vec(0, (low + high) / 2, wall + out + 0.014),
      heading: 0,
      // As wide as the edge, so that name and roof are one piece.
      width: half * 2 - 0.04,
      height: high - low - 0.06,
      lines: [building.name],
    },
  };
}

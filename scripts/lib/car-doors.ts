// The doors of the car. In the free model they are only drawn into the plates of the body. Here they are cut out along
// these lines and get an inner side. The panes of the model look only to the outside, so from the inside they are clear.

import { empty, plate, unit } from "./car-solids.ts";
import type { Shape } from "./simplify.ts";
import { facing } from "./turned.ts";

/**
 * The outline of a door in the file: up, and along the car where it begins and where it ends. Read from a picture of the
 * side with 700 points for each metre.
 */
export const OUTLINE: [up: number, front: number, rear: number][] = [
  [0.281, 1.0915, -0.1675],
  [0.386, 1.12, -0.191],
  [0.514, 1.14, -0.219],
  [0.657, 1.1485, -0.243],
  [0.8, 1.151, -0.257],
  [0.833, 1.151, -0.2578],
  [0.886, 1.129, -0.256],
  [0.929, 1.1, -0.2536],
  [0.964, 1.069, -0.251],
  [1.007, 0.993, -0.247],
  [1.022, 0.95, -0.237],
  [1.064, 0.886, -0.23],
  [1.117, 0.8, -0.22],
  [1.193, 0.686, -0.207],
  [1.267, 0.557, -0.194],
  [1.303, 0.457, -0.189],
  [1.324, 0.343, -0.184],
  [1.337, 0.171, -0.181],
];
/** The seam at the bottom rises a little to the rear. */
const BOTTOM = { front: 0.271, rear: 0.291 };
/** How far out the plate of the door is at each height. */
const SIDE: [up: number, out: number][] = [
  [0.28, 0.842],
  [0.35, 0.864],
  [0.45, 0.9],
  [0.6, 0.931],
  [0.8, 0.949],
  [0.88, 0.935],
  [0.95, 0.895],
  [1.05, 0.8],
  [1.15, 0.768],
  [1.25, 0.724],
  [1.337, 0.69],
];

function between(table: readonly number[][], up: number, column: number) {
  const last = table.length - 1;
  if (up <= table[0]![0]!) return table[0]![column]!;
  for (let i = 1; i <= last; i++) {
    const [a, b] = [table[i - 1]!, table[i]!];
    if (up <= b[0]!)
      return a[column]! + ((b[column]! - a[column]!) * (up - a[0]!)) / (b[0]! - a[0]!);
  }
  return table[last]![column]!;
}
export const outOf = (up: number) => between(SIDE, up, 1);

/** Whether something at the side of the car belongs to its door. `along` is in the file, before the car is centred. */
export function inDoor(up: number, along: number) {
  const [front, rear] = [between(OUTLINE, up, 1), between(OUTLINE, up, 2)];
  const low =
    BOTTOM.front +
    ((OUTLINE[0]![1] - along) / (OUTLINE[0]![1] - OUTLINE[0]![2])) * (BOTTOM.rear - BOTTOM.front);
  return up > low && up < 1.345 && along > rear && along < front;
}

/** How thick a door is, and its pane. */
const THICK = { plate: 0.085, pane: 0.03, line: 1.015 };
/** How far out the inner side of a door is at a height, while it is shut. */
export const innerOf = (up: number) => outOf(up) - 0.008 - THICK.plate;

/** The rim of the left door and its inner side, so that it is not a thin plate when it stands open. */
export function lining(middle: number): Shape {
  const shape = empty();
  const rows = OUTLINE.map(([up, front, rear]) => {
    const isPane = up > THICK.line;
    // A little smaller than the hole, so that nothing touches.
    const [z0, z1] = [rear - middle + 0.006, front - middle - 0.006];
    const out = outOf(up) - 0.008;
    return { up, z0, z1, out, in: out - (isPane ? THICK.pane : THICK.plate) };
  });
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = [rows[i - 1]!, rows[i]!];
    const slope = unit([-(b.up - a.up), b.in - a.in, 0]);
    // The pane itself is clear from here.
    if (a.up < THICK.line)
      plate(
        shape,
        [
          [a.in, a.up, a.z0],
          [a.in, a.up, a.z1],
          [b.in, b.up, b.z1],
          [b.in, b.up, b.z0],
        ],
        slope,
        "soft",
        3,
      );
    for (const [end, looks] of [
      ["z0", -1],
      ["z1", 1],
    ] as const) {
      plate(
        shape,
        [
          [a.in, a.up, a[end]],
          [a.out, a.up, a[end]],
          [b.out, b.up, b[end]],
          [b.in, b.up, b[end]],
        ],
        unit([0, ((a[end] - b[end]) * looks) / 1, (b.up - a.up) * looks]),
        "soft",
      );
    }
  }
  for (const [row, looks] of [
    [rows[0]!, -1],
    [rows.at(-1)!, 1],
  ] as const) {
    plate(
      shape,
      [
        [row.in, row.up, row.z0],
        [row.out, row.up, row.z0],
        [row.out, row.up, row.z1],
        [row.in, row.up, row.z1],
      ],
      [0, looks, 0],
      "soft",
      3,
    );
  }
  return facing(shape);
}

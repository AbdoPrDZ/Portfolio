// The doors of the car. In the free model they are only drawn into the plates of the body. Here they are cut out along
// these lines, and behind them the car gets what somebody sees when one of them stands open, or who drives it with
// their own eyes: a floor, a roof, two seats, a wheel to steer and a board with a light line. The panes of the model
// look only to the outside, so from here they are clear.

import { partPlace, type CarPart } from "../../src/scene/car/parts.ts";
import type { Shape } from "./simplify.ts";
import { facing } from "./turned.ts";

type V3 = [number, number, number];

/**
 * The outline of a door in the file: up, and along the car where it begins and where it ends. Read from a picture of the
 * side with 700 points for each metre.
 */
const OUTLINE: [up: number, front: number, rear: number][] = [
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
const outOf = (up: number) => between(SIDE, up, 1);

/** Whether something at the side of the car belongs to its door. `along` is in the file, before the car is centred. */
export function inDoor(up: number, along: number) {
  const [front, rear] = [between(OUTLINE, up, 1), between(OUTLINE, up, 2)];
  const low =
    BOTTOM.front +
    ((OUTLINE[0]![1] - along) / (OUTLINE[0]![1] - OUTLINE[0]![2])) * (BOTTOM.rear - BOTTOM.front);
  return up > low && up < 1.345 && along > rear && along < front;
}

const empty = (): Shape => ({ places: [], lights: [], pictures: [], order: [] });

/** A flat piece with four corners that looks to one side, in some smaller pieces, so the light can change along it. */
function plate(shape: Shape, corners: [V3, V3, V3, V3], looks: V3, part: CarPart, across = 1) {
  const [a, b, c, d] = corners;
  const at = (from: V3, to: V3, share: number) =>
    from.map((v, i) => v + (to[i]! - v) * share) as V3;
  for (let i = 0; i < across; i++) {
    const first = shape.places.length / 3;
    const [from, to] = [i / across, (i + 1) / across];
    for (const one of [at(a, b, from), at(a, b, to), at(d, c, to), at(d, c, from)]) {
      shape.places.push(...one);
      shape.lights.push(...looks);
      shape.pictures.push(partPlace(part), 1);
    }
    shape.order.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
}

const unit = (v: V3): V3 => {
  const long = Math.hypot(...v) || 1;
  return [v[0] / long, v[1] / long, v[2] / long];
};

/** A line from the side, as wide as from one place to another: seats and the board. Its ends are closed. */
function wide(profile: [along: number, up: number][], from: number, to: number, part: CarPart) {
  const shape = empty();
  const count = profile.length;
  const middle = profile.reduce(([z, y], p) => [z + p[0] / count, y + p[1] / count], [0, 0]);
  profile.forEach(([z, y], i) => {
    const [nextZ, nextY] = profile[(i + 1) % count]!;
    let looks: V3 = unit([0, nextZ - z, y - nextY]);
    const out = looks[1] * (y - middle[1]!) + looks[2] * (z - middle[0]!);
    if (out < 0) looks = [0, -looks[1], -looks[2]];
    plate(
      shape,
      [
        [from, y, z],
        [to, y, z],
        [to, nextY, nextZ],
        [from, nextY, nextZ],
      ],
      looks,
      part,
      2,
    );
  });
  for (const x of [from, to]) {
    const first = shape.places.length / 3;
    const looks: V3 = [x === from ? Math.sign(from - to) : Math.sign(to - from), 0, 0];
    for (const [z, y] of [middle as [number, number], ...profile]) {
      shape.places.push(x, y, z);
      shape.lights.push(...looks);
      shape.pictures.push(partPlace(part), 1);
    }
    for (let i = 0; i < count; i++)
      shape.order.push(first, first + 1 + i, first + 1 + ((i + 1) % count));
  }
  return facing(shape);
}

/** A thin ring that leans toward the driver. */
function ring([x, y, z]: V3, radius: number, thick: number, leans: number, part: CarPart) {
  const shape = empty();
  const [parts, sides] = [radius > 0.1 ? 40 : 20, 6];
  const [sin, cos] = [Math.sin(leans), Math.cos(leans)];
  const put = ([a, b, c]: V3): V3 => [a, b * cos + c * sin, c * cos - b * sin];
  for (let i = 0; i <= parts; i++) {
    const angle = (i / parts) * Math.PI * 2;
    for (let k = 0; k <= sides; k++) {
      const turn = (k / sides) * Math.PI * 2;
      const [own, looks] = [radius + Math.cos(turn) * thick, Math.cos(turn)];
      const at = put([Math.cos(angle) * own, Math.sin(angle) * own, Math.sin(turn) * thick]);
      shape.places.push(at[0] + x, at[1] + y, at[2] + z);
      shape.lights.push(...put([Math.cos(angle) * looks, Math.sin(angle) * looks, Math.sin(turn)]));
      shape.pictures.push(partPlace(part), 1);
    }
  }
  for (let i = 0; i < parts; i++)
    for (let k = 0; k < sides; k++) {
      const a = i * (sides + 1) + k;
      const b = a + sides + 1;
      shape.order.push(a, b, a + 1, a + 1, b, b + 1);
    }
  return facing(shape);
}

/** So far inside the plate of the car the walls behind an open door begin. */
const INSIDE = 0.014;
/** How thick a door is, and its pane. */
const THICK = { plate: 0.085, pane: 0.03, line: 1.015 };
/** Between these heights the wall before the seats is open, for the windscreen. Its posts are so wide. */
const SCREEN = { from: 0.95, to: 1.31, post: 0.075 };

/** What stands behind the doors, around the seats. `middle` is where the car is centred along the file. */
export function cabin(middle: number): Shape[] {
  const walls = empty();
  const rows = OUTLINE.map(([up, front, rear]) => ({
    up,
    out: outOf(up) - INSIDE,
    front: front - middle,
    rear: rear - middle,
  }));
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = [rows[i - 1]!, rows[i]!];
    for (const [end, away] of [
      ["front", -1],
      ["rear", 1],
    ] as const) {
      const looks = unit([0, (a[end] - b[end]) * away, (b.up - a.up) * away]);
      const isScreen = end === "front" && a.up > SCREEN.from && b.up < SCREEN.to;
      // Around the windscreen only its two posts are left.
      for (const [from, to] of isScreen
        ? [
            [1, 1 - SCREEN.post / a.out],
            [SCREEN.post / a.out - 1, -1],
          ]
        : [[1, -1]])
        plate(
          walls,
          [
            [a.out * from!, a.up, a[end]],
            [a.out * to!, a.up, a[end]],
            [b.out * to!, b.up, b[end]],
            [b.out * from!, b.up, b[end]],
          ],
          looks,
          "trim",
          isScreen ? 1 : 8,
        );
    }
  }
  for (const [row, looks] of [
    [rows[0]!, 1],
    [rows.at(-1)!, -1],
  ] as const) {
    plate(
      walls,
      [
        [row.out, row.up, row.front],
        [-row.out, row.up, row.front],
        [-row.out, row.up, row.rear],
        [row.out, row.up, row.rear],
      ],
      [0, looks, 0],
      "trim",
      10,
    );
  }

  const seats = [1, -1].flatMap((side) => {
    const [from, to] = [side * 0.4 - 0.25, side * 0.4 + 0.25];
    return [
      wide(
        [
          [0.17, 0.3],
          [0.2, 0.4],
          [0.15, 0.43],
          [-0.24, 0.385],
          [-0.3, 0.3],
        ],
        from,
        to,
        "leather",
      ),
      // The back leans, and is narrower at the top.
      wide(
        [
          [-0.2, 0.38],
          [-0.3, 0.44],
          [-0.44, 0.94],
          [-0.5, 0.97],
          [-0.55, 0.92],
          [-0.42, 0.3],
          [-0.26, 0.3],
        ],
        from + 0.02,
        to - 0.02,
        "leather",
      ),
      wide(
        [
          [-0.46, 0.98],
          [-0.47, 1.12],
          [-0.51, 1.14],
          [-0.55, 1.12],
          [-0.54, 0.98],
        ],
        side * 0.4 - 0.12,
        side * 0.4 + 0.12,
        "leather",
      ),
    ];
  });
  const board = [
    wide(
      [
        [0.5, 0.6],
        [0.46, 0.8],
        [0.52, 0.9],
        [0.74, 0.93],
        [0.76, 0.6],
      ],
      -0.78,
      0.78,
      "trim",
    ),
    // From the board to the foot of the windscreen, and a low hood over the instruments.
    wide(
      [
        [0.52, 0.88],
        [0.56, 0.945],
        [0.8, 0.965],
        [1.12, 1.0],
        [1.12, 0.8],
        [0.6, 0.8],
      ],
      -0.73,
      0.73,
      "trim",
    ),
    wide(
      [
        [0.44, 0.9],
        [0.45, 0.985],
        [0.52, 1.0],
        [0.72, 0.96],
        [0.6, 0.88],
      ],
      0.2,
      0.6,
      "trim",
    ),
    // A thin line along the board, and the block between the seats.
    wide(
      [
        [0.452, 0.8],
        [0.452, 0.815],
        [0.47, 0.815],
        [0.47, 0.8],
      ],
      -0.74,
      0.74,
      "metal",
    ),
    wide(
      [
        [0.55, 0.3],
        [0.5, 0.62],
        [0.1, 0.5],
        [-0.3, 0.52],
        [-0.34, 0.3],
      ],
      -0.1,
      0.1,
      "trim",
    ),
    ...[0.315, 0.485].flatMap((x) => [
      ring([x, 0.942, 0.443], 0.052, 0.004, 0.08, "metal"),
      ring([x, 0.942, 0.443], 0.012, 0.004, 0.08, "metal"),
    ]),
  ];
  return [facing(walls), ...seats, ...board];
}

/** What the driver holds: a ring with three arms around 0, that looks along z. The city turns it with the wheels. */
export function steering(): Shape[] {
  const radius = 0.178;
  const arm: [along: number, up: number][] = [
    [-0.004, -0.009],
    [-0.004, 0.009],
    [0.006, 0.009],
    [0.006, -0.009],
  ];
  return [
    ring([0, 0, 0], radius, 0.0165, 0, "trim"),
    ...[-1, 1].map((side) =>
      wide(
        arm,
        Math.min(side * 0.04, side * radius),
        Math.max(side * 0.04, side * radius),
        "metal",
      ),
    ),
    wide(
      [
        [-0.006, -radius],
        [-0.006, -0.03],
        [0.008, -0.03],
        [0.008, -radius],
      ],
      -0.01,
      0.01,
      "metal",
    ),
    wide(
      [
        [-0.016, -0.045],
        [-0.022, 0],
        [-0.016, 0.045],
        [0.05, 0.04],
        [0.05, -0.04],
      ],
      -0.055,
      0.055,
      "trim",
    ),
  ];
}

/** The inner side of the left door with its rim, so that it is not a thin plate when it stands open. */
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
        "trim",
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
        "trim",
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
      "trim",
      3,
    );
  }
  const rest = wide(
    [
      [-0.45, 0.66],
      [-0.42, 0.72],
      [0.42, 0.76],
      [0.48, 0.7],
    ],
    outOf(0.7) - THICK.plate - 0.06,
    outOf(0.7) - THICK.plate + 0.01,
    "leather",
  );
  const first = shape.places.length / 3;
  shape.places.push(...rest.places);
  shape.lights.push(...rest.lights);
  shape.pictures.push(...rest.pictures);
  shape.order.push(...rest.order.map((i) => i + first));
  return facing(shape);
}

/** The same thing on the other side of the car. */
export function mirrored(shape: Shape): Shape {
  const turn = (all: number[]) => all.map((v, i) => (i % 3 ? v : -v));
  const order = shape.order.map((_, i) => shape.order[i - (i % 3) + [0, 2, 1][i % 3]!]!);
  return { ...shape, places: turn(shape.places), lights: turn(shape.lights), order };
}

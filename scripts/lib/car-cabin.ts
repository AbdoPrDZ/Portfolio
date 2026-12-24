// The inside of the car. The free model has none, so all of it is built here: a board with two screens, a wheel to steer,
// two front seats, a bench behind them, and a roof that follows the real one. The city draws it only while somebody
// drives with their own eyes, or while a door is open. The car looks to +z, its left side is +x, and it stands on 0.

import type { CarPart } from "../../src/scene/car/parts.ts";
import { DASH, STEERING } from "../../src/scene/car/seats.ts";
import {
  block,
  disc,
  empty,
  knob,
  moved,
  onBothSides,
  plate,
  ring,
  soft,
  together,
  tube,
  unit,
  type V3,
} from "./car-solids.ts";
import { OUTLINE, outOf } from "./car-doors.ts";
import type { Shape } from "./simplify.ts";
import { facing } from "./turned.ts";

/** So far inside the plate of the car the walls behind an open door begin. */
const INSIDE = 0.014;
/** Up to this height a wall closes the room before the feet. Over it there is the board. */
const BOARD = 0.95;
/** How wide the posts behind the doors are. */
const POST = 0.12;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const line = (count: number, at: (t: number) => V3) =>
  Array.from({ length: count + 1 }, (_, i) => at(i / count));

/** The floor, the wall before the feet and the posts behind the doors. `middle` is where the car is centred along the file. */
function walls(middle: number): Shape {
  const shape = empty();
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
      if (end === "front" && a.up > BOARD) continue;
      const looks = unit([0, (a[end] - b[end]) * away, (b.up - a.up) * away]);
      for (const [from, to] of end === "front"
        ? [[1, -1]]
        : [
            [1, 1 - POST / a.out],
            [POST / a.out - 1, -1],
          ])
        plate(
          shape,
          [
            [a.out * from!, a.up, a[end]],
            [a.out * to!, a.up, a[end]],
            [b.out * to!, b.up, b[end]],
            [b.out * from!, b.up, b[end]],
          ],
          looks,
          end === "front" ? "carpet" : "soft",
          end === "front" ? 8 : 1,
        );
    }
  }
  const { up, out, front, rear } = rows[0]!;
  for (const [near, far, wide] of [
    [front, rear, out],
    [rear, -0.86, 0.72],
  ] as const)
    plate(
      shape,
      [
        [wide, up, near],
        [-wide, up, near],
        [-wide, up, far],
        [wide, up, far],
      ],
      [0, 1, 0],
      "carpet",
      10,
    );
  return facing(shape);
}

/** One front seat around the middle of its place, which is where somebody sits in it. */
function seat(): Shape {
  /** How much further up the sides of the cushion are, and further forward those of the back. */
  const bolster = (x: number) => soft(0.135, 0.215, Math.abs(x));
  const cushion = ([x, y, z]: V3): V3 => {
    const top = soft(-0.03, 0.06, y);
    return [x, y + 0.365 + z * 0.1 + bolster(x) * 0.05 * top * soft(0.27, 0.12, z), z - 0.045];
  };
  /** The back leans. It is narrow at the shoulders and holds the sides. */
  const LEAN = 0.27;
  const back = ([x, y, z]: V3): V3 => {
    const front = soft(-0.04, 0.05, z);
    const own = x * mix(1, 0.8, soft(0.02, 0.3, y));
    const deep =
      z + bolster(x) * 0.055 * front * soft(0.3, 0.05, y) + 0.012 * Math.cos(y * 7) * front;
    const [sin, cos] = [Math.sin(LEAN), Math.cos(LEAN)];
    return [own, 0.655 + y * cos + deep * sin, -0.385 - y * sin + deep * cos];
  };
  /** Folds across the middle, as wide as three fingers. */
  const folds = (at: number) => -0.0055 * (1 - Math.abs(Math.sin((at * Math.PI) / 0.056))) ** 2;
  const seam = (to: (at: V3) => V3, from: V3, until: V3) =>
    tube(
      line(14, (t) =>
        to([mix(from[0], until[0], t), mix(from[1], until[1], t), mix(from[2], until[2], t)]),
      ),
      0.0022,
      "stitch",
      { sides: 4 },
    );
  return together([
    block([0.51, 0.13, 0.52], 0.045, "leather", {
      parts: [12, 1, 6],
      bend: cushion,
      without: ["bottom"],
    }),
    block([0.285, 0.03, 0.44], 0.012, "suede", {
      parts: [2, 1, 32],
      bend: ([x, y, z]) => cushion([x, y + 0.057 + folds(z), z + 0.005]),
      without: ["bottom"],
    }),
    block([0.5, 0.62, 0.1], 0.045, "leather", { parts: [12, 8, 1], bend: back }),
    block([0.28, 0.46, 0.03], 0.012, "suede", {
      parts: [2, 33, 1],
      bend: ([x, y, z]) => back([x, y - 0.045, z + 0.045 + folds(y)]),
      without: ["back"],
    }),
    // The head leans on the same piece. Under it two openings for belts, as in a car for races.
    block([0.25, 0.17, 0.085], 0.04, "leather", {
      parts: [4, 3, 1],
      bend: ([x, y, z]) => back([x * (1 - soft(0, 0.09, y) * 0.14), y + 0.375, z + 0.012]),
    }),
    ...[-1, 1].map((side) =>
      block([0.075, 0.024, 0.02], 0.01, "gloss", {
        bend: ([x, y, z]) => back([x + side * 0.06, y + 0.262, z + 0.052]),
        without: ["back"],
      }),
    ),
    ...[-1, 1].flatMap((side) => [
      seam(cushion, [side * 0.146, 0.0665, 0.2], [side * 0.146, 0.0665, -0.22]),
      seam(back, [side * 0.144, -0.27, 0.0515], [side * 0.144, 0.19, 0.0515]),
    ]),
    // What carries it, on two rails.
    moved(
      block([0.44, 0.1, 0.44], 0.015, "trim", { without: ["bottom", "top"] }),
      [0, 0.32, -0.07],
    ),
    ...[-1, 1].map((side) =>
      moved(block([0.03, 0.02, 0.62], 0.004, "steel", { without: ["bottom"] }), [
        side * 0.17,
        0.292,
        -0.03,
      ]),
    ),
  ]);
}

/** The belt beside a front seat: from the post behind the door to its lock. */
function belt(): Shape[] {
  const [top, low]: V3[] = [
    [0.7, 1.13, -0.555],
    [0.675, 0.36, -0.42],
  ];
  return [
    moved(block([0.05, 0.075, 0.03], 0.01, "trim"), top!),
    tube(
      [top!, [0.7, 1.0, -0.535], [0.693, 0.75, -0.5], [0.685, 0.5, -0.45], low!],
      [0.0025, 0.023],
      "belt",
      { up: [0, 0, 1], sides: 6 },
    ),
    moved(block([0.012, 0.045, 0.05], 0.004, "steel"), [0.689, 0.62, -0.475]),
    // The lock, between the seat and the block in the middle.
    moved(block([0.03, 0.085, 0.045], 0.01, "trim"), [0.143, 0.46, -0.26], [-0.3, 0, 0]),
    moved(block([0.022, 0.008, 0.032], 0.003, "signal"), [0.143, 0.505, -0.273], [-0.3, 0, 0]),
  ];
}

/** The bench: two places with a rest between them, a shelf under the rear window, and what is beside it. */
function rear(): Shape[] {
  const place = (x: number): Shape[] => [
    block([0.56, 0.17, 0.46], 0.05, "leather", {
      parts: [8, 1, 4],
      bend: ([a, y, z]) => [
        a + x,
        y + 0.4 + z * 0.14 + 0.03 * soft(0.16, 0.26, Math.abs(a)) * soft(0, 0.06, y),
        z - 0.94,
      ],
      without: ["bottom"],
    }),
    block([0.55, 0.6, 0.11], 0.045, "leather", {
      parts: [8, 6, 1],
      bend: ([a, y, z]) => [
        a + x,
        0.75 + y,
        -1.2 - y * 0.36 + z + 0.035 * soft(0.16, 0.26, Math.abs(a)) * soft(0, 0.04, z),
      ],
    }),
    block([0.32, 0.42, 0.02], 0.009, "suede", {
      parts: [2, 28, 1],
      bend: ([a, y, z]) => [
        a + x,
        0.74 + y,
        -1.2 - y * 0.36 + z + 0.052 - 0.005 * (1 - Math.abs(Math.sin((y * Math.PI) / 0.06))) ** 2,
      ],
      without: ["back"],
    }),
    moved(
      block([0.24, 0.12, 0.08], 0.035, "leather", { parts: [2, 1, 1] }),
      [x, 1.075, -1.29],
      [-0.3, 0, 0],
    ),
  ];
  return [
    ...place(0.31),
    ...place(-0.31),
    moved(block([0.09, 0.62, 0.12], 0.03, "soft"), [0, 0.72, -1.185], [-0.345, 0, 0]),
    // The step under the bench.
    moved(
      block([1.3, 0.12, 0.04], 0.01, "carpet", { without: ["bottom", "back"] }),
      [0, 0.33, -0.73],
    ),
    // A wall behind the bench, so nobody looks past it into the boot.
    moved(
      block([1.5, 0.8, 0.03], 0.01, "carpet", { parts: [4, 3, 1], without: ["back"] }),
      [0, 0.68, -1.4],
    ),
    // The shelf, with two loudspeakers.
    block([1.5, 0.03, 0.56], 0.012, "carpet", {
      parts: [6, 1, 4],
      bend: ([x, y, z]) => [x, y + 1.082 - z * 0.13, z - 1.56],
      without: ["bottom"],
    }),
    ...onBothSides([
      moved(disc(0.075, "speaker"), [0.42, 1.1005, -1.5], [Math.PI / 2 + 0.13, 0, 0]),
      moved(ring(0.078, 0.005, "steel", 28), [0.42, 1.1005, -1.5], [Math.PI / 2 + 0.13, 0, 0]),
      // The wall beside it, with a rest for an arm.
      block([0.07, 0.82, 0.86], 0.02, "soft", {
        parts: [1, 4, 4],
        bend: ([x, y, z]) => [x + 0.755 - 0.03 * soft(0.1, 0.4, y), y + 0.7, z - 1.02],
        without: ["bottom", "left"],
      }),
      moved(block([0.03, 0.2, 0.5], 0.014, "leather", { parts: [1, 1, 3] }), [0.715, 0.83, -0.92]),
      moved(block([0.09, 0.045, 0.44], 0.02, "soft", { parts: [1, 1, 3] }), [0.69, 0.68, -0.9]),
      moved(disc(0.06, "speaker"), [0.717, 0.5, -0.72], [0, Math.PI / 2, 0]),
      moved(ring(0.062, 0.004, "steel", 24), [0.717, 0.5, -0.72], [0, Math.PI / 2, 0]),
    ]),
  ];
}

/** Air comes out here: a ring with four small wings, that looks to the back. */
const vent = (x: number, y: number, z: number): Shape[] => [
  moved(ring(0.036, 0.0045, "steel", 28), [x, y, z]),
  moved(disc(0.035, "gloss"), [x, y, z + 0.012]),
  ...[-0.018, -0.006, 0.006, 0.018].map((up) =>
    moved(
      block([Math.sqrt(0.033 ** 2 - up ** 2) * 2, 0.0025, 0.016], 0.001, "trim"),
      [x, y + up, z + 0.005],
      [0.35, 0, 0],
    ),
  ),
];

/** The board under the windscreen, from one door to the other. */
function board(): Shape[] {
  /** To its front the car gets narrower. */
  const narrow = (x: number, z: number) => x * mix(1, 0.9, soft(0.5, 1.1, z));
  const { cluster, middle } = DASH;
  return [
    block([1.6, 0.09, 0.64], 0.035, "soft", {
      parts: [12, 1, 6],
      bend: ([x, y, z]) => [narrow(x, z + 0.79), y + 0.925 + z * 0.045, z + 0.79],
      without: ["bottom"],
    }),
    // Its face, covered as the seats are, with a seam.
    block([1.59, 0.13, 0.1], 0.03, "leather", {
      parts: [10, 2, 1],
      bend: ([x, y, z]) => [x, y + 0.86, z + 0.535 + 0.012 * (y / 0.065) ** 2],
      without: ["front"],
    }),
    tube(
      [
        [-0.79, 0.9, 0.4885],
        [0.79, 0.9, 0.4885],
      ],
      0.0022,
      "stitch",
      { sides: 4 },
    ),
    moved(block([1.585, 0.02, 0.03], 0.006, "steel", { parts: [8, 1, 1] }), [0, 0.79, 0.5]),
    // The line of light under it.
    moved(block([1.57, 0.006, 0.012], 0.002, "glow", { parts: [10, 1, 1] }), [0, 0.776, 0.497]),
    // Under that it leaves room for the knees.
    block([1.57, 0.2, 0.2], 0.03, "soft", {
      parts: [8, 3, 1],
      bend: ([x, y, z]) => [x, y + 0.675, z + 0.62 - y * 0.5],
      without: ["front"],
    }),
    // The box before the passenger, and its handle.
    block([0.46, 0.12, 0.02], 0.008, "soft", {
      bend: ([x, y, z]) => [x - 0.45, y + 0.675, z + 0.516 - y * 0.5],
      without: ["front"],
    }),
    block([0.07, 0.01, 0.012], 0.004, "steel", {
      bend: ([x, y, z]) => [x - 0.45, y + 0.712, z + 0.486],
    }),
    // A hood over the instruments, and the dark place in which they stand.
    block([0.4, 0.03, 0.24], 0.014, "soft", {
      parts: [10, 1, 3],
      bend: ([x, y, z]) => [
        x + cluster.at[0],
        y + 1.008 - 0.045 * (x / 0.2) ** 2 - z * 0.05,
        z + 0.52 + 0.03 * (x / 0.2) ** 2,
      ],
    }),
    moved(
      block([cluster.size[0] + 0.03, cluster.size[1] + 0.024, 0.03], 0.012, "gloss"),
      [cluster.at[0], cluster.at[1], cluster.at[2] + 0.018],
      [cluster.leans, 0, 0],
    ),
    // The screen in the middle, turned to the driver a little.
    moved(
      block([middle.size[0] + 0.022, middle.size[1] + 0.022, 0.018], 0.008, "gloss"),
      [
        middle.at[0] + Math.sin(middle.turns) * 0.01,
        middle.at[1] - 0.002,
        middle.at[2] + Math.cos(middle.turns) * 0.01,
      ],
      [middle.leans, middle.turns, 0],
    ),
    // What is under it: air, warmth and light, with three knobs.
    block([0.27, 0.17, 0.06], 0.014, "gloss", {
      parts: [1, 3, 1],
      bend: ([x, y, z]) => [x, y + 0.755, z + 0.5 - y * 0.18],
      without: ["front"],
    }),
    ...[-0.085, 0, 0.085].flatMap((x) => [
      moved(
        knob(
          [
            [0, 0.021],
            [0.02, 0.019],
            [0.023, 0.016],
            [0.023, 0],
          ],
          "steel",
        ),
        [x, 0.765, 0.47],
      ),
      moved(ring(0.0235, 0.0018, "glow", 20, 4), [x, 0.765, 0.4685]),
    ]),
    ...[-0.1, -0.06, -0.02, 0.02, 0.06, 0.1].map((x) =>
      moved(block([0.028, 0.012, 0.01], 0.003, x > 0.09 ? "signal" : "button"), [x, 0.71, 0.48]),
    ),
    ...vent(-0.2, 0.862, 0.483),
    ...onBothSides(vent(0.725, 0.862, 0.483)),
    // A lever on each side of the wheel, on the column that carries it.
    tube(
      [
        [STEERING.at[0], STEERING.at[1] + 0.01, STEERING.at[2] + 0.05],
        [STEERING.at[0], STEERING.at[1] - 0.06, STEERING.at[2] + 0.2],
      ],
      [0.045, 0.04],
      "trim",
      { sides: 12 },
    ),
    ...[-1, 1].map((side) =>
      tube(
        [
          [STEERING.at[0] + side * 0.03, STEERING.at[1] + 0.005, STEERING.at[2] + 0.075],
          [STEERING.at[0] + side * 0.1, STEERING.at[1] + 0.02, STEERING.at[2] + 0.07],
          [STEERING.at[0] + side * 0.15, STEERING.at[1] + 0.035, STEERING.at[2] + 0.06],
        ],
        (way) => [0.004 + way * 0.004, 0.005 + way * 0.005],
        "trim",
        { sides: 8 },
      ),
    ),
  ];
}

/** The block between the seats: levers, a place for two cups, and a rest for the arms. */
function tunnel(): Shape[] {
  /** It climbs to the board. */
  const climbs = (z: number) => 0.14 * soft(0.18, 0.5, z);
  const button = (x: number, z: number, part: CarPart) =>
    moved(
      block([0.02, 0.008, 0.013], 0.003, part),
      [x, 0.594 + climbs(z), z],
      [-0.4 * soft(0.18, 0.3, z), 0, 0],
    );
  return [
    block([0.225, 0.32, 1.12], 0.025, "soft", {
      parts: [1, 1, 14],
      bend: ([x, y, z]) => [x, y + 0.42 + climbs(z - 0.02) * soft(-0.1, 0.16, y), z - 0.02],
      without: ["bottom"],
    }),
    block([0.17, 0.014, 0.66], 0.005, "gloss", {
      parts: [1, 1, 14],
      bend: ([x, y, z]) => [x, y + 0.583 + climbs(z + 0.17), z + 0.17],
      without: ["bottom"],
    }),
    ...[-0.08, 0.08].map((x) =>
      tube(
        line(14, (t) => [x * 1.08, 0.587 + climbs(mix(-0.15, 0.49, t)), mix(-0.15, 0.49, t)]),
        0.003,
        "steel",
        { sides: 4 },
      ),
    ),
    // Where cups stand.
    ...[-0.02, -0.105].flatMap((z) => [
      moved(ring(0.037, 0.004, "steel", 26), [0, 0.592, z], [Math.PI / 2, 0, 0]),
      moved(disc(0.036, "trim"), [0, 0.5915, z], [Math.PI / 2, 0, 0]),
    ]),
    // The gears: a soft cuff, a stick, and a handle that fits a hand.
    moved(
      knob(
        [
          [0, 0.052],
          [0.018, 0.046],
          [0.045, 0.022],
          [0.055, 0.011],
        ],
        "suede",
        18,
      ),
      [0, 0.59, 0.11],
      [Math.PI / 2, 0, 0],
    ),
    moved(ring(0.052, 0.004, "steel", 26), [0, 0.592, 0.11], [Math.PI / 2, 0, 0]),
    tube(
      [
        [0, 0.62, 0.112],
        [0, 0.71, 0.1],
      ],
      0.007,
      "steel",
      { sides: 8 },
    ),
    block([0.056, 0.042, 0.085], 0.02, "leather", {
      parts: [2, 2, 2],
      bend: ([x, y, z]) => [x, y + 0.722 - z * 0.2, z + 0.097],
    }),
    moved(disc(0.012, "glow", 14), [0, 0.7455, 0.088], [Math.PI / 2 - 0.2, 0, 0]),
    // The brake for the hand.
    tube(
      [
        [-0.072, 0.585, -0.17],
        [-0.072, 0.625, -0.06],
      ],
      [0.011, 0.012],
      "trim",
      { sides: 8 },
    ),
    tube(
      [
        [-0.072, 0.621, -0.07],
        [-0.072, 0.662, 0.045],
      ],
      [0.015, 0.017],
      "leather",
      { sides: 10 },
    ),
    tube(
      [
        [-0.072, 0.66, 0.04],
        [-0.072, 0.666, 0.056],
      ],
      0.01,
      "steel",
      { sides: 8 },
    ),
    // It starts here.
    moved(
      knob(
        [
          [0, 0.021],
          [0.006, 0.019],
          [0.006, 0],
        ],
        "signal",
      ),
      [0.045, 0.607 + climbs(0.25), 0.25],
      [Math.PI / 2 - 0.35, 0, 0],
    ),
    moved(
      ring(0.023, 0.003, "steel", 24),
      [0.045, 0.609 + climbs(0.25), 0.25],
      [Math.PI / 2 - 0.35, 0, 0],
    ),
    ...[0.22, 0.25, 0.28].map((z) => button(-0.05, z, "button")),
    ...[0.22, 0.25, 0.28].map((z) => button(-0.02, z, "button")),
    // The rest for two arms.
    block([0.215, 0.075, 0.34], 0.03, "leather", {
      parts: [4, 1, 3],
      bend: ([x, y, z]) => [x, y + 0.61 + 0.006 * Math.cos(x * 14), z - 0.36],
      without: ["bottom"],
    }),
    ...[-0.075, 0.075].map((x) =>
      tube(
        line(4, (t) => [x, 0.6525, mix(-0.5, -0.22, t)]),
        0.0022,
        "stitch",
        { sides: 4 },
      ),
    ),
  ];
}

/** For the feet: three pedals and two mats. */
function footwell(): Shape[] {
  const pedal = (x: number, y: number, wide: number, high: number, z = 0.655): Shape[] => [
    tube(
      [
        [x, y + 0.02, z + 0.02],
        [x, y + 0.2, z + 0.1],
      ],
      [0.006, 0.01],
      "trim",
      { sides: 6 },
    ),
    moved(block([wide, high, 0.012], 0.005, "steel"), [x, y, z], [0.42, 0, 0]),
    ...[-0.3, 0, 0.3].map((up) =>
      moved(
        block([wide * 0.72, 0.008, 0.006], 0.002, "trim", { without: ["front"] }),
        [x, y + up * high * 0.9, z - 0.006 + up * high * 0.41],
        [0.42, 0, 0],
      ),
    ),
  ];
  const mat = (x: number, z: number, long: number): Shape[] => {
    const [w, l] = [0.21, long / 2];
    const edge = Array.from({ length: 28 }, (_, i): V3 => {
      const angle = (i / 28) * Math.PI * 2;
      const round = (v: number) => Math.sign(v) * Math.abs(v) ** 0.35;
      return [x + round(Math.cos(angle)) * w, 0.297, z + round(Math.sin(angle)) * l];
    });
    return [
      moved(block([w * 2, 0.012, long], 0.005, "suede", { without: ["bottom"] }), [x, 0.29, z]),
      tube(edge, 0.004, "leather", { sides: 4, isRing: true }),
    ];
  };
  return [
    ...pedal(0.275, 0.4, 0.05, 0.15),
    ...pedal(0.385, 0.43, 0.085, 0.065, 0.62),
    ...pedal(0.5, 0.43, 0.075, 0.065, 0.62),
    moved(block([0.07, 0.2, 0.015], 0.006, "trim"), [0.625, 0.4, 0.67], [0.5, 0, 0]),
    ...onBothSides([...mat(0.4, 0.36, 0.5), ...mat(0.4, -0.66, 0.1)]),
    // The step over which everybody gets in.
    ...onBothSides([
      moved(block([0.07, 0.05, 1.3], 0.015, "soft", { without: ["bottom"] }), [0.715, 0.3, 0.13]),
      moved(
        block([0.045, 0.006, 0.6], 0.002, "steel", { without: ["bottom"] }),
        [0.715, 0.327, 0.12],
      ),
    ]),
  ];
}

/** A soft edge over each door, where the roof ends. It follows the line of the door. */
function rail(middle: number): Shape {
  const over = OUTLINE.filter(([up]) => up > 1.0);
  const front = over.map(([up, along]): V3 => [
    outOf(up) - 0.03,
    up + 0.008,
    along - middle + 0.004,
  ]);
  const [up, , end] = over.at(-1)!;
  return tube(
    [
      ...front,
      [outOf(up) - 0.03, up + 0.008, -0.2],
      [outOf(up) - 0.03, up + 0.008, end - middle - 0.03],
    ],
    [0.03, 0.017],
    "roof",
    { sides: 8 },
  );
}

/** The plates of the roof meet in a groove, from the windscreen to the rear window. A strip covers it from below. */
const GROOVE: V3[] = [
  [0.581, 1.338, 0.24],
  [0.577, 1.35, 0.18],
  [0.571, 1.383, 0.05],
  [0.565, 1.399, -0.1],
  [0.56, 1.407, -0.25],
  [0.556, 1.411, -0.4],
  [0.549, 1.411, -0.55],
  [0.541, 1.405, -0.7],
  [0.533, 1.396, -0.85],
  [0.526, 1.382, -1.0],
  [0.52, 1.362, -1.15],
];

/** What hangs under the roof: a mirror, two lamps, two shades against the sun and two handles. */
function ceiling(): Shape[] {
  return [
    tube(
      [
        [0, 1.36, 0.385],
        [0, 1.315, 0.33],
      ],
      0.007,
      "trim",
      { sides: 8 },
    ),
    moved(
      block([0.24, 0.066, 0.022], 0.011, "trim", { parts: [4, 1, 1] }),
      [0, 1.3, 0.318],
      [0, 0.25, 0],
    ),
    moved(
      block([0.222, 0.05, 0.004], 0.002, "mirror", { without: ["front"] }),
      [0.0028, 1.3, 0.307],
      [0, 0.25, 0],
    ),
    // The lamps.
    moved(
      block([0.17, 0.028, 0.13], 0.012, "roof", { without: ["top"] }),
      [0, 1.405, 0.12],
      [0.12, 0, 0],
    ),
    ...[-0.045, 0.045].map((x) =>
      moved(block([0.045, 0.006, 0.06], 0.003, "button"), [x, 1.391, 0.115], [0.12, 0, 0]),
    ),
    ...onBothSides([
      moved(
        block([0.4, 0.014, 0.15], 0.006, "roof", { parts: [2, 1, 1] }),
        [0.36, 1.386, 0.165],
        [0.16, 0, -0.04],
      ),
      tube(
        [
          [0.625, 1.375, 0.02],
          [0.605, 1.352, 0],
          [0.6, 1.346, -0.07],
          [0.605, 1.352, -0.14],
          [0.625, 1.375, -0.16],
        ],
        [0.009, 0.006],
        "roof",
        { sides: 8 },
      ),
    ]),
  ];
}

/** Everything around the seats. `roof` is the inner side of the real one. */
export function cabin(middle: number, roof: Shape): Shape[] {
  const own = seat();
  return [
    walls(middle),
    roof,
    moved(own, [DASH.seats, 0, 0]),
    moved(own, [-DASH.seats, 0, 0]),
    ...onBothSides(belt()),
    ...rear(),
    ...board(),
    ...tunnel(),
    ...footwell(),
    ...ceiling(),
    ...onBothSides([rail(middle), tube(GROOVE, [0.032, 0.007], "roof", { sides: 8 })]),
  ];
}

/** What the driver holds, around 0: it looks along z, and its driver is behind it. The city turns it with the wheels. */
export function steering(): Shape[] {
  const { radius } = STEERING;
  /** It is flat at the bottom, and a little thicker where the hands are. */
  const rim = Array.from({ length: 56 }, (_, i): V3 => {
    const angle = (i / 56) * Math.PI * 2 + Math.PI / 2;
    const [x, y] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    const flat = -radius * 0.8;
    return [x, y < flat ? flat + (y - flat) * 0.12 : y, 0];
  });
  const thick = (way: number): [number, number] => {
    const side = Math.abs(Math.sin(way * Math.PI * 2));
    const more = 0.0035 * soft(0.75, 0.95, side);
    return [0.0148 + more, 0.017 + more];
  };
  const mark = line(5, (t) => {
    const angle = Math.PI / 2 + (t - 0.5) * 0.16;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius, 0];
  });
  return [
    tube(rim, thick, "soft", { sides: 12, up: [0, 0, 1], isRing: true }),
    tube(mark, [0.0158, 0.018], "glow", { sides: 12, up: [0, 0, 1] }),
    // The middle, with the horn under it.
    block([0.135, 0.11, 0.045], 0.022, "soft", {
      parts: [4, 3, 1],
      bend: ([x, y, z]) => [
        x * (1 - 0.18 * soft(0.02, -0.055, y)),
        y - 0.004,
        z + 0.004 - 0.008 * Math.cos(x * 16) * soft(0, -0.02, z),
      ],
    }),
    moved(ring(0.024, 0.0025, "steel", 28), [0, 0.002, -0.0275]),
    moved(disc(0.022, "gloss"), [0, 0.002, -0.0268]),
    ...[-1, 1].flatMap((side) => [
      // Arms with a metal frame, and buttons for the thumbs.
      block([0.115, 0.042, 0.016], 0.007, "steel", {
        parts: [4, 1, 1],
        bend: ([x, y, z]) => [
          x + side * 0.112,
          y * mix(1.15, 0.75, soft(-0.05, 0.05, x * side)) + 0.004,
          z + 0.004,
        ],
      }),
      block([0.075, 0.027, 0.008], 0.003, "gloss", {
        bend: ([x, y, z]) => [x + side * 0.101, y + 0.004, z - 0.0055],
        without: ["front"],
      }),
      ...[-0.018, 0, 0.018].map((x) =>
        moved(block([0.01, 0.01, 0.004], 0.0015, "button", { without: ["front"] }), [
          side * 0.101 + x,
          0.004,
          -0.0105,
        ]),
      ),
      // The arms below, and the wings behind the wheel that change the gears.
      tube(
        [
          [side * 0.022, -0.045, 0.006],
          [side * 0.034, -radius * 0.82, 0.002],
        ],
        [0.007, 0.004],
        "steel",
        {
          sides: 6,
          up: [0, 0, 1],
        },
      ),
      block([0.034, 0.075, 0.004], 0.0018, "steel", {
        parts: [1, 3, 1],
        bend: ([x, y, z]) => [x + side * (0.139 + y * 0.12), y + 0.012, z + 0.034],
      }),
    ]),
  ];
}

/** The inner side of the left door with its rim, so that it is not a thin plate when it stands open. */
export function doorPanel(rim: Shape, inner: (up: number) => number): Shape {
  /** On the panel, at a height and a place along the car, and so far out of it into the car. */
  const on = (up: number, along: number, out = 0): V3 => [inner(up) - out, up, along];
  return together([
    rim,
    // A cushion as on the seats, with a seam around it.
    block([0.03, 0.17, 1.0], 0.013, "leather", {
      parts: [1, 3, 8],
      bend: ([x, y, z]) => {
        const up = y * mix(1, 0.72, soft(-0.4, 0.45, z)) + 0.82;
        return [inner(up) + x - 0.006, up + 0.012 * soft(-0.1, 0.5, z), z + 0.06];
      },
      without: ["left"],
    }),
    tube(
      line(10, (t) => {
        const at = on(0.892, mix(-0.42, 0.53, t), 0.0225);
        return at;
      }),
      0.0022,
      "stitch",
      { sides: 4 },
    ),
    tube(
      line(12, (t) => on(0.928, mix(-0.55, 0.64, t), 0.004)),
      [0.004, 0.004],
      "glow",
      { sides: 4 },
    ),
    // The rest for the arm, with the switches for the panes.
    block([0.085, 0.05, 0.62], 0.02, "soft", {
      parts: [1, 1, 6],
      bend: ([x, y, z]) => [
        inner(0.68) + x - 0.035 + 0.012 * soft(0.1, 0.32, z),
        y + 0.675 + 0.035 * soft(0, 0.32, z),
        z - 0.02,
      ],
      without: ["left"],
    }),
    block([0.045, 0.01, 0.13], 0.004, "gloss", {
      bend: ([x, y, z]) => [inner(0.68) + x - 0.035, y + 0.716 + z * 0.1, z + 0.17],
    }),
    ...[0.13, 0.165, 0.2].map((z) =>
      moved(block([0.022, 0.008, 0.02], 0.003, "button"), [
        inner(0.68) - 0.035,
        0.7235 + (z - 0.17) * 0.1,
        z,
      ]),
    ),
    // To pull it shut, and to open it.
    tube(
      [
        on(0.705, 0.3, 0.03),
        on(0.74, 0.33, 0.058),
        on(0.8, 0.375, 0.062),
        on(0.85, 0.41, 0.05),
        on(0.875, 0.425, 0.012),
      ],
      [0.011, 0.014],
      "steel",
      { sides: 8, up: [1, 0, 0] },
    ),
    moved(
      block([0.012, 0.045, 0.12], 0.005, "gloss", { without: ["left"] }),
      on(0.83, 0.52, 0.022),
    ),
    moved(block([0.01, 0.02, 0.085], 0.0045, "steel"), on(0.832, 0.515, 0.034), [0, 0.12, 0]),
    // The loudspeaker, and a pocket for a map.
    moved(disc(0.082, "speaker", 28), on(0.47, 0.5, 0.012), [0, Math.PI / 2, 0]),
    moved(ring(0.085, 0.005, "steel", 32), on(0.47, 0.5, 0.012), [0, Math.PI / 2, 0]),
    block([0.05, 0.13, 0.62], 0.018, "trim", {
      parts: [1, 1, 4],
      bend: ([x, y, z]) => [
        inner(0.42) + x - 0.012 - 0.012 * soft(-0.05, 0.06, y),
        y + 0.41,
        z - 0.1,
      ],
      without: ["left"],
    }),
  ]);
}

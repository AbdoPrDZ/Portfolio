import { placed, type Shape } from "@/scene/paint";
import { place, vec } from "@/sim/space";

// The car from 2019, built from the list of parts and the wiring in its guide: `.agents/knowledge/projects/
// autonomous-car.md`. All sizes are millimetres of the real parts. It drives toward +z, and stands on 0.

type Size = [number, number, number];
const box = (size: Size, at: Size, colour: string, turn?: Size): Shape => ({
  at,
  size,
  colour,
  ...(turn && { turn }),
});
/** Upright, or lying along x or z. */
const tube = (
  wide: number,
  long: number,
  at: Size,
  colour: string,
  along: "x" | "y" | "z" = "y",
  round = 20,
): Shape => ({
  is: "cylinder",
  at,
  size: [wide, long, wide],
  colour,
  round,
  turn: along === "x" ? [0, 0, Math.PI / 2] : along === "z" ? [Math.PI / 2, 0, 0] : [0, 0, 0],
});
const range = (count: number) => Array.from({ length: count }, (_, i) => i);
/** A row of small dark holes for wires. */
const holes = (count: number, [x, y, z]: Size, step: number, along: "x" | "z") =>
  range(count).map((i): Shape =>
    box([1.4, 0.4, 1.4], along === "x" ? [x + i * step, y, z] : [x, y, z + i * step], "#0c0d10"),
  );

const BLACK = "#1d2026";
const SILVER = "#c3c9d2";
const GOLD = "#d9b45a";
const PLASTIC = "#9b98c6";
const YELLOW = "#ece01c";

/** Where the plate of the chassis is. The wheels are the zero of the car, from the front to the back. */
const PLATE = { y: 47, thick: 3, width: 104, front: 40, back: -125 };
const TOP = PLATE.y + PLATE.thick / 2;
/** The boards stand on the breadboard. */
const BREAD = TOP + 8.5;
/** The pin on which the sensor turns, and how far before it the eyes are. */
const PIN = { y: BREAD + 28, z: 68 };
const ARM = 56;
export const WHEEL = { radius: 32.5, x: 70 };

export const CAR_PARTS = [
  "chassis",
  "motors",
  "wheels",
  "caster",
  "arduino",
  "driver",
  "breadboard",
  "potentiometer",
  "battery",
  "servo",
  "sensor",
] as const;
export type CarPart = (typeof CAR_PARTS)[number];

const wheel = (): Shape[] => [
  tube(65, 24, [0, 0, 0], BLACK, "x", 36),
  tube(49, 24.6, [0, 0, 0], "#a89f0e", "x", 28),
  // Five spokes, a ring and a hub.
  ...range(5).map((i): Shape => {
    const angle = (i / 5) * Math.PI * 2;
    return box([26, 19, 9], [0, Math.cos(angle) * 14, Math.sin(angle) * 14], YELLOW, [angle, 0, 0]);
  }),
  ...range(20).map((i): Shape => {
    const angle = (i / 20) * Math.PI * 2;
    return box([26, 3, 8], [0, Math.cos(angle) * 23, Math.sin(angle) * 23], YELLOW, [angle, 0, 0]);
  }),
  tube(15, 27, [0, 0, 0], YELLOW, "x", 16),
  // The profile of the tyre.
  ...range(22).map((i): Shape => {
    const angle = (i / 22) * Math.PI * 2;
    return box([24.4, 2.2, 4.4], [0, Math.cos(angle) * 32.2, Math.sin(angle) * 32.2], "#2d3138", [
      angle,
      0,
      0,
    ]);
  }),
];

/** The front of the plate is round, and wide enough to cover the wheels. */
const nose = range(16).map((i): Shape => {
  const [step, z] = [1.6, i * 1.6];
  const wide = 153 * Math.sqrt(1 - (z / 26) ** 2);
  return box([wide, PLATE.thick, step], [0, 0, PLATE.front + z + step / 2], PLASTIC);
});

/** Each part around its own place in the car, and that place. */
const parts: Record<CarPart, { at: Size; shapes: Shape[] }> = {
  chassis: {
    at: [0, PLATE.y, 0],
    shapes: [
      box(
        [PLATE.width, PLATE.thick, PLATE.front - PLATE.back - 8],
        [0, 0, (PLATE.front + PLATE.back) / 2 + 4],
        PLASTIC,
      ),
      box([PLATE.width - 12, PLATE.thick, 8], [0, 0, PLATE.back + 4], PLASTIC),
      ...nose,
      // The holes for screws, and what holds the motors.
      ...[-1, 1].flatMap((side): Shape[] => [
        box([4, PLATE.thick + 0.6, 10], [side * 42, 0, 43], "#56547e"),
        box([4, 6, 11], [side * 50, 3, -20], "#4b4a72"),
        box([4, 6, 11], [side * 50, 3, 8], "#4b4a72"),
      ]),
    ],
  },
  motors: {
    at: [0, WHEEL.radius, 0],
    shapes: [-1, 1].flatMap((side): Shape[] => [
      box([19, 22, 48], [side * 40, 0, -13], YELLOW),
      box([20, 23, 5], [side * 40, 0, -36], BLACK),
      tube(19, 17, [side * 40, 0, -45], SILVER, "z"),
      box([4, 6, 3], [side * 40, 0, -54.5], "#f4f4f4"),
      tube(5.5, 22, [side * 58, 0, 0], "#fafafa", "x", 10),
    ]),
  },
  wheels: { at: [0, 0, 0], shapes: [] },
  caster: {
    at: [0, 0, -104],
    shapes: [
      tube(28, 3, [0, 44, 0], SILVER),
      box([2.4, 28, 16], [-10, 30, -4], SILVER, [0.3, 0, 0]),
      box([2.4, 28, 16], [10, 30, -4], SILVER, [0.3, 0, 0]),
      tube(32, 13, [0, 16, -7], BLACK, "x", 24),
      tube(23, 13.8, [0, 16, -7], YELLOW, "x", 20),
      tube(7, 24, [0, 16, -7], SILVER, "x", 12),
    ],
  },
  // Its long side lies along the car, and the plug for the computer looks back.
  arduino: {
    at: [0, TOP + 5, -51],
    shapes: placed(
      [
        box([68.6, 1.8, 53.4], [0, 0, 0], "#0a7c93"),
        box([18, 11, 12], [-32, 6, -14], SILVER),
        box([14, 11, 9], [-31, 6, 18], BLACK),
        box([36, 4, 8.5], [10, 3, 11], "#22252c"),
        tube(4, 0.6, [-6, 5.1, 11], "#4a4f58"),
        box([46, 8.5, 2.6], [11, 5, -24.5], BLACK),
        box([38, 8.5, 2.6], [15, 5, 24.5], BLACK),
        ...holes(16, [-10.5, 9.3, -24.5], 2.8, "x"),
        ...holes(13, [-2, 9.3, 24.5], 2.8, "x"),
        box([6, 3, 6], [22, 2, -1], SILVER),
        tube(3.4, 2, [22, 4, -1], "#d8442f"),
        tube(6.4, 6, [-16, 4, 19], SILVER),
        tube(6.4, 6, [-8, 4, 19], SILVER),
        box([8, 3, 3.4], [-14, 2, -2], SILVER),
        box([2.6, 1.4, 1.6], [-6, 1.6, -13], "#ffc940"),
        box([2.6, 1.4, 1.6], [26, 1.6, -11], "#54e07c"),
        // Where its name is.
        box([13, 0.3, 6], [4, 1, -11], "#e9fbfb"),
        box([10, 0.3, 6], [17, 1, -11], "#bfe4ea"),
      ],
      { x: 0, y: 0, z: 0 },
      -Math.PI / 2,
    ),
  },
  driver: {
    at: [0, BREAD + 3, 13],
    shapes: [
      box([43, 1.8, 43], [0, 0, 0], "#c1201c"),
      box([24, 23, 3], [0, 12.5, 7], BLACK),
      ...range(5).map((i): Shape => box([2, 23, 11], [-10 + i * 5, 12.5, 13], "#2c3038")),
      box([17, 15, 5], [0, 8.5, 1], "#15171b"),
      box([15, 10, 8], [8, 6, -17], "#2163cf"),
      box([8, 10, 10], [-17, 6, -8], "#2163cf"),
      box([8, 10, 10], [17, 6, -8], "#2163cf"),
      ...[-6, 5].map((x): Shape => tube(8, 11, [x, 6.4, -7], "#eef0f3")),
      ...[-6, 5].map((x): Shape => box([7, 0.4, 3], [x, 12, -8], BLACK)),
      box([12, 7, 2.6], [-9, 4, -19], BLACK),
      ...range(4).map((i): Shape => box([1, 5, 1], [-13 + i * 2.6, 8, -19], GOLD)),
    ],
  },
  breadboard: {
    at: [0, TOP + 4.3, 30],
    shapes: [
      box([55, 8.5, 83], [0, 0, 0], "#f1f0ec"),
      box([2.6, 1, 83.2], [0, 4, 0], "#b9b7ad"),
      ...[22.4, 16.6].flatMap((x): Shape[] => [
        box([0.9, 0.3, 78], [x, 4.35, 0], x > 20 ? "#d5352c" : "#2c5fd5"),
        box([0.9, 0.3, 78], [-x, 4.35, 0], x > 20 ? "#2c5fd5" : "#d5352c"),
      ]),
      ...[-19.6, -12.4, -8.6, -4.8, 4.8, 8.6, 12.4, 19.6].flatMap((x) =>
        holes(14, [x, 4.2, -37], 5.7, "z"),
      ),
    ],
  },
  potentiometer: {
    at: [24, BREAD, 46],
    shapes: [
      tube(17, 8, [2, 5, 0], SILVER),
      box([14, 2, 18], [-4, 1.6, 0], "#c9731f"),
      ...[-5, 0, 5].map((z): Shape => box([4, 0.8, 1.6], [-9, 3, z], SILVER)),
      tube(7, 6, [2, 12, 0], SILVER, "y", 12),
      tube(6, 14, [2, 20, 0], "#eceff3", "y", 14),
      box([6.4, 6, 1], [2, 24.4, 0], "#8d949f"),
    ],
  },
  battery: {
    at: [8, TOP + 9.4, -111],
    shapes: [
      box([33, 17.5, 26], [-7.5, 0, 0], "#23262d"),
      box([14, 17.5, 26], [16, 0, 0], "#c0702f"),
      tube(8, 3, [24.5, 0, -6.5], SILVER, "x", 12),
      tube(6, 3, [24.5, 0, 6.5], SILVER, "x", 6),
    ],
  },
  servo: {
    at: [0, BREAD, PIN.z],
    shapes: [
      box([23, 22, 12], [-5, 11, 0], "#1f49d6"),
      box([32, 2.4, 12], [-5, 16.6, 0], "#1f49d6"),
      tube(11.8, 4, [0, 23.6, 0], "#1f49d6"),
      tube(4.6, 4, [0, 26.6, 0], "#f6f6f6", "y", 12),
      box([14, 5, 0.4], [-5, 10, 6.1], "#dfe8ff"),
    ],
  },
  // It turns around its pin: a black horn, a blue arm that becomes wide, and the board with its two eyes.
  sensor: {
    at: [0, PIN.y, PIN.z],
    shapes: [
      tube(9, 3, [0, 1, 0], "#f6f6f6", "y", 14),
      box([5, 2, 26], [0, 1, 12], BLACK),
      box([7, 2.6, 24], [0, -1, 20], "#86bede"),
      ...range(4).map((i): Shape => box([12 + i * 10, 2.6, 5], [0, -1, 33 + i * 4.6], "#86bede")),
      box([47, 23, 2.4], [0, 9, ARM - 7], "#86bede"),
      box([45, 20, 1.8], [0, 9, ARM - 4.5], "#1a67a8"),
      ...[-13, 13].flatMap((x): Shape[] => [
        tube(16.4, 12, [x, 9, ARM + 2], "#eef0f2", "z", 28),
        tube(13, 0.6, [x, 9, ARM + 8.1], "#8f959e", "z", 24),
        tube(18, 2.4, [x, 9, ARM - 3], "#d4d9df", "z", 28),
      ]),
      box([10, 3.6, 3], [0, 15.5, ARM - 2.5], SILVER),
      ...range(4).map((i): Shape => box([1, 1, 9], [-3.8 + i * 2.54, 3, ARM - 11], GOLD)),
    ],
  },
};

const move = (shapes: Shape[], [x, y, z]: Size) => placed(shapes, { x, y, z }, 0);
const scaled = (shapes: Shape[], by: number): Shape[] =>
  shapes.map((shape) => ({
    ...shape,
    at: shape.at.map((n) => n * by) as Size,
    size: shape.size.map((n) => n * by) as Size,
  }));

/** A wire that leaves a board upward, and comes down at another one. */
function wire(from: Size, to: Size, high: number, colour: string): Shape[] {
  const count = 7;
  const at = (i: number): Size => {
    const part = i / count;
    const lift = Math.sin(part * Math.PI) ** 0.7 * high;
    return [
      from[0] + (to[0] - from[0]) * part,
      from[1] + (to[1] - from[1]) * part + lift,
      from[2] + (to[2] - from[2]) * part,
    ];
  };
  return range(count).map((i): Shape => {
    const [a, b] = [at(i), at(i + 1)];
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const flat = Math.hypot(dx, dz);
    const long = Math.hypot(flat, dy);
    return {
      is: "cylinder",
      at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      size: [1.7, long + 1, 1.7],
      round: 6,
      colour,
      turn: [Math.atan2(flat, dy), Math.atan2(dx, dz), 0],
    };
  });
}
/** Which board is joined with which: the pins are those of the guide. */
const wires = (): Shape[] => {
  const digital = (pin: number): Size => [24.5, TOP + 14, -19.5 - pin * 2.6];
  const board = (x: number, z: number): Size => [x, BREAD, z];
  const input = (i: number): Size => [-13 + i * 2.6, BREAD + 12, -6];
  return [
    // The pins 13 and 12 for the sensor, 9 for the servo: along the left side to the front.
    ...wire(digital(13), board(19.6, 60), 9, "#f0c419"),
    ...wire(digital(12), board(19.6, 66), 12, "#3d9be0"),
    ...wire(digital(9), board(12.4, 60), 15, "#f08a24"),
    ...wire(board(16, 66), [1.5, PIN.y + 5, PIN.z + 40], 12, "#f0c419"),
    ...wire(board(12.4, 69), [-1.5, PIN.y + 5, PIN.z + 40], 16, "#3d9be0"),
    // The motor driver, on 2 to 5, and its power.
    ...range(4).flatMap((i) => wire(digital(2 + i), input(i), 10 + i * 3, "#3fae5a")),
    ...wire([33, TOP + 9, -117], [12, BREAD + 12, -7], 22, "#d5352c"),
    ...wire([33, TOP + 9, -105], [8, BREAD + 12, -7], 18, "#17191d"),
    // The knob is read on A0.
    ...wire([-24.5, TOP + 14, -33], board(15, 46), 26, "#46b4c8"),
    // The motors.
    ...[-1, 1].flatMap((side) =>
      wire([side * 21, BREAD + 10, 3], [side * 53, WHEEL.radius + 12, -50], 12, "#3fae5a"),
    ),
  ];
};

/** The whole car in metres. The parts that move are apart: the two wheels, and the sensor on its servo. */
export function drivingCar(millimetre: number) {
  const still = CAR_PARTS.filter((name) => name !== "sensor" && name !== "wheels");
  return {
    body: scaled(
      [...still.flatMap((name) => move(parts[name].shapes, parts[name].at)), ...wires()],
      millimetre,
    ),
    wheel: scaled(wheel(), millimetre),
    wheelAt: [WHEEL.x * millimetre, WHEEL.radius * millimetre, 0] as Size,
    head: scaled(parts.sensor.shapes, millimetre),
    headAt: parts.sensor.at.map((n) => n * millimetre) as Size,
  };
}

/** How far each part floats from its place, in millimetres. */
const APART: Record<CarPart, Size> = {
  chassis: [0, 0, 0],
  motors: [0, -14, 0],
  wheels: [58, -8, 0],
  caster: [0, 0, -40],
  arduino: [0, 60, -8],
  driver: [0, 92, 4],
  breadboard: [0, 40, 4],
  potentiometer: [34, 66, 0],
  battery: [0, 34, -36],
  servo: [0, 52, 22],
  sensor: [0, 72, 46],
};
const APART_SCALE = 0.0104;
/** It stands across, so a visitor who comes in sees its side and its eyes. */
const TURNED = 0.62;
/** The middle of a part that floats, in metres from the middle of its stand: there its name can be. */
export const floats = (name: CarPart): Size => {
  const [x, y, z] = parts[name].at;
  const [dx, dy, dz] = APART[name];
  const ahead = name === "sensor" ? ARM : 0;
  const at = place(vec(x + dx, y + dy + 6, z + dz + ahead), vec(), TURNED);
  return [at.x * APART_SCALE, at.y * APART_SCALE, at.z * APART_SCALE];
};

/** The car taken apart in the air: thin lines lead from each part to its place. */
export function floatingCar(line: string): Shape[] {
  const shapes = CAR_PARTS.flatMap((name): Shape[] => {
    const { at } = parts[name];
    const [dx, dy, dz] = APART[name];
    const there: Size = [at[0] + dx, at[1] + dy, at[2] + dz];
    if (name === "wheels") {
      return [-1, 1].flatMap((side) => {
        const x = side * (WHEEL.x + dx);
        return [
          ...move(wheel(), [x, WHEEL.radius + dy, 0]),
          tube(1.2, dx - 10, [side * (WHEEL.x + dx / 2 - 6), WHEEL.radius + dy, 0], line, "x", 6),
        ];
      });
    }
    const threads: Shape[] =
      dy > 20
        ? [
            // One upright line, and where the part also moved aside, one along the plate.
            tube(1.2, dy, [there[0], at[1] + dy / 2, there[2]], line, "y", 6),
          ]
        : [];
    return [...move(parts[name].shapes, there), ...threads];
  });
  // A pin carries it.
  shapes.push(tube(6, PLATE.y, [0, PLATE.y / 2, 0], SILVER, "y", 12));
  return scaled(placed(shapes, vec(0, 6, 0), TURNED), APART_SCALE);
}

import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from "three";
import { PAD, STAND } from "@/city/kit/airways";
import { soft } from "@/scene/car/shapes";
import { CORNER, PART } from "@/scene/car/surface";
import {
  createMaker,
  loft,
  patch,
  toward,
  tube,
  turned,
  type Maker,
  type Ring,
  type Stuff,
} from "@/scene/model/maker";
import type { Skin } from "@/scene/skins/base";

// The drones and what a pilot needs, made in code. Their front looks along +z. They share the paint and the glass of the
// cars, so four numbers say of each piece: its own paint, how much it mirrors, a white light, and a red one.

export const SOLID = [
  "drone",
  "drone-far",
  "blades",
  "parcel",
  "goggles",
  "remote",
  "pad",
  "stand",
] as const;
export const CLEAR = ["whirl"] as const;
export type DroneShape = (typeof SOLID)[number] | (typeof CLEAR)[number];

/** The middle of each propeller, and which way it turns. */
export const HUBS = [
  { x: 0.25, z: 0.215, way: 1 },
  { x: -0.25, z: 0.215, way: -1 },
  { x: 0.25, z: -0.215, way: -1 },
  { x: -0.25, z: -0.215, way: 1 },
].map((one) => ({ ...one, y: 0.034 }));

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const at = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);

/** A body along z, of which each ring says how far it reaches: to the sides, down and up. */
const alongZ = (
  rings: [z: number, half: number, low: number, high: number, round: number][],
): Ring[] =>
  rings.map(([z, half, low, high, round]) => ({
    at: v(0, (low + high) / 2, z),
    across: v(half, 0, 0),
    along: v(0, (high - low) / 2, 0),
    round,
  }));
/** The same for a body that stands. */
const upright = (
  rings: [y: number, wide: number, deep: number, round: number, x?: number, z?: number][],
): Ring[] =>
  rings.map(([y, wide, deep, round, x = 0, z = 0]) => ({
    at: v(x, y, z),
    across: v(wide, 0, 0),
    along: v(0, 0, -deep),
    round,
  }));

type Tones = Record<keyof Skin["drone"]["parts"], Stuff>;
const KINDS: Record<keyof Skin["drone"]["parts"], Stuff["part"]> = {
  shell: [1, 0.34, 0, 0],
  dark: [0, 0.24, 0, 0],
  matte: [0, 0.05, 0, 0],
  metal: [0, 0.9, 0, 0],
  brass: [0, 0.7, 0, 0],
  lens: [0, 1.7, 0, 0],
  visor: [0, 1.35, 0, 0],
  button: [0, 0.4, 0, 0],
  card: [0, 0.02, 0, 0],
  tape: [0, 0.3, 0, 0],
  table: [0, 0.12, 0, 0],
  edge: [0, 0.3, 0, 0],
  lamp: [0, 0.4, 0.9, 0],
  tail: [0, 0.4, 0, 1],
};

function drone(make: Maker, tone: Tones, isFar: boolean) {
  const around = isFar ? 10 : 22;
  // The long body with its battery, a little higher at the front.
  make.add(
    loft(
      alongZ([
        [-0.318, 0.05, 0.005, 0.052, 0.7],
        [-0.31, 0.074, -0.014, 0.068, 0.62],
        [-0.24, 0.088, -0.03, 0.084, 0.6],
        [-0.05, 0.095, -0.038, 0.1, 0.62],
        [0.12, 0.09, -0.04, 0.108, 0.64],
        [0.205, 0.078, -0.036, 0.104, 0.68],
        [0.232, 0.055, -0.016, 0.084, 0.7],
      ]),
      isFar ? 10 : 24,
    ),
    null,
    tone.shell,
  );
  // The camera: a black housing that hangs at the front, with one large lens.
  make.add(
    loft(
      alongZ([
        [0.19, 0.05, -0.052, 0.086, 0.6],
        [0.25, 0.058, -0.066, 0.092, 0.56],
        [0.29, 0.056, -0.064, 0.084, 0.56],
        [0.302, 0.044, -0.054, 0.068, 0.6],
      ]),
      isFar ? 8 : 20,
    ),
    null,
    tone.dark,
  );
  const front = toward(v(0, -0.008, 0.296), v(0, -0.008, 1));
  make.add(turned([0.044, 0, 0.046, 0.014, 0.04, 0.02, 0.035, 0.014], around), front, tone.metal);
  make.add(
    turned([0.036, 0.008, 0.034, 0.014, 0.024, 0.021, 0.012, 0.025, 0, 0.026], around),
    front,
    tone.lens,
  );

  for (const { x, z } of HUBS) {
    // A guard goes around each propeller: thick, with a soft edge.
    make.add(
      turned(
        isFar
          ? [0.18, -0.028, 0.202, -0.01, 0.196, 0.034, 0.178, 0.026, 0.18, -0.028]
          : [
              ...[0.182, -0.03, 0.194, -0.032, 0.202, -0.02, 0.204, 0.006, 0.2, 0.028],
              ...[0.191, 0.036, 0.182, 0.032, 0.178, 0.01, 0.182, -0.03],
            ],
        isFar ? 14 : 40,
      ),
      at(x, 0, z),
      tone.shell,
    );
    if (isFar) continue;
    make.add(
      turned([0.03, -0.028, 0.032, -0.006, 0.026, 0.006, 0, 0.008], 16),
      at(x, 0, z),
      tone.dark,
    );
    make.add(
      turned([0.02, 0.004, 0.021, 0.02, 0.012, 0.024, 0, 0.025], 14),
      at(x, 0, z),
      tone.brass,
    );
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2 + (x > 0 ? 0.5 : -0.5) + (z > 0 ? 0 : Math.PI);
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      make.add(
        loft(
          [0.02, 0.184].map((far, k) => ({
            at: v(0, far, 0),
            across: v(k ? 0.007 : 0.011, 0, 0),
            along: v(0, 0, -0.0055),
            round: 0.8,
          })),
          6,
        ),
        toward(v(x, -0.018, z), v(x + cos, -0.018, z + sin)),
        tone.shell,
      );
    }
    // Its feet, with a soft end.
    make.add(
      turned([0, -0.085, 0.01, -0.084, 0.013, -0.076, 0.016, -0.028], 9),
      at(x + Math.sign(x) * 0.13, 0, z + Math.sign(z) * 0.13),
      tone.matte,
    );
  }
  if (isFar) {
    make.add(turned([0, -0.085, 0.2, -0.04, 0, -0.03], 4), at(0, 0, 0), tone.dark);
  } else {
    // What joins the guards of one side.
    for (const side of [1, -1]) {
      make.add(
        loft(
          alongZ(
            [-0.05, -0.02, 0.02, 0.05].map((z) => [
              z,
              Math.abs(z) > 0.03 ? 0.05 : 0.036,
              -0.024,
              0.026,
              0.6,
            ]),
          ),
          10,
        ),
        at(side * 0.25, 0, 0),
        tone.shell,
      );
      // Two eyes that look where it flies, and two under it.
      make.add(
        turned([0.017, 0, 0.018, 0.006, 0.012, 0.009, 0, 0.01], 12),
        toward(v(side * 0.092, 0.012, 0.196), v(side * 0.2, 0.012, 0.6)),
        tone.lens,
      );
      make.add(
        turned([0.02, 0, 0.019, 0.006, 0, 0.008], 10),
        toward(v(side * 0.04, -0.036, 0.02), v(side * 0.04, -1, 0.02)),
        tone.lens,
      );
      // The slots through which the body breathes.
      for (let i = 0; i < 4; i++) {
        make.add(
          tube(
            [v(side * 0.05, 0.0905, -0.2 + i * 0.022), v(side * 0.022, 0.093, -0.2 + i * 0.022)],
            0.003,
            {
              pieces: 1,
              sides: 4,
            },
          ),
          null,
          tone.matte,
        );
      }
    }
    // The seam of the battery goes around the body.
    make.add(
      loft(
        alongZ([
          [-0.132, 0.0935, -0.0355, 0.0945, 0.61],
          [-0.127, 0.094, -0.036, 0.095, 0.61],
        ]),
        24,
        "open",
      ),
      null,
      tone.matte,
    );
    make.add(
      tube([v(-0.02, 0.1085, 0.1), v(0, 0.1095, 0.115), v(0.02, 0.1085, 0.1)], 0.0035, {
        pieces: 4,
        sides: 5,
      }),
      null,
      tone.lamp,
    );
  }
  // White lights at the front and red ones behind, so everybody sees at night where it goes.
  for (const side of [1, -1]) {
    const lamp = (z: number, tall: number) =>
      loft(
        alongZ([
          [z - 0.004, 0.016, -tall, tall, 0.7],
          [z + 0.004, 0.013, -tall * 0.8, tall * 0.8, 0.7],
        ]),
        8,
      );
    make.add(lamp(0, 0.006), at(side * 0.25, 0.002, 0.42), tone.lamp);
    make.add(lamp(0, 0.007), at(side * 0.25, 0.002, -0.419), tone.tail);
  }
}

/** One propeller with three blades, around its own middle. */
function blades(make: Maker, tone: Tones) {
  make.add(turned([0.017, -0.006, 0.018, 0.004, 0.01, 0.012, 0, 0.013], 12), null, tone.dark);
  for (let i = 0; i < 3; i++) {
    const turn = new Matrix4().makeRotationY((i / 3) * Math.PI * 2);
    for (const under of [0, 1]) {
      make.add(
        patch(
          (a, b) => {
            const far = 0.012 + a * 0.158;
            const wide = 0.011 + 0.02 * Math.sin(Math.min(1, a * 1.15 + 0.12) * Math.PI) ** 0.8;
            const tilt = 0.55 - a * 0.38;
            const across = (under ? b - 0.5 : 0.5 - b) * 2 * wide;
            return v(far, across * Math.sin(tilt) + 0.002, across * Math.cos(tilt) + a * a * 0.012);
          },
          7,
          2,
        ),
        turn,
        tone.dark,
      );
    }
  }
}

function parcel(make: Maker, tone: Tones) {
  const box = (half: number, long: number, low: number, high: number) =>
    loft(
      alongZ([
        [-long, half * 0.95, low + 0.006, high - 0.006, 0.12],
        [-long + 0.008, half, low, high, 0.12],
        [long - 0.008, half, low, high, 0.12],
        [long, half * 0.95, low + 0.006, high - 0.006, 0.12],
      ]),
      20,
    );
  make.add(box(0.15, 0.17, -0.27, -0.075), null, tone.card);
  make.add(box(0.03, 0.1715, -0.2715, -0.0735), null, tone.tape);
  // Two bars hold it.
  for (const z of [-0.09, 0.09])
    make.add(
      tube(
        [
          v(-0.156, -0.05, z),
          v(-0.158, -0.2, z),
          v(-0.15, -0.276, z),
          v(0.15, -0.276, z),
          v(0.158, -0.2, z),
          v(0.156, -0.05, z),
        ],
        0.006,
        { pieces: 20, sides: 5 },
      ),
      null,
      tone.dark,
    );
}

/**
 * The goggles, from the place between the eyes: the face is behind them. A dark visor in a frame, an antenna at each
 * side, and a band around the head.
 */
function goggles(make: Maker, tone: Tones) {
  make.add(
    loft(
      alongZ([
        [-0.05, 0.09, -0.044, 0.045, 0.72],
        [-0.012, 0.1, -0.056, 0.055, 0.7],
        [0.035, 0.103, -0.059, 0.056, 0.68],
        [0.056, 0.097, -0.054, 0.051, 0.68],
      ]),
      30,
    ),
    null,
    tone.shell,
  );
  // The visor bends around the face, higher in the middle than at the nose.
  make.add(
    patch(
      (a, b) => {
        const side = (a - 0.5) * 2;
        const x = side * 0.093;
        const nose = 0.014 * Math.exp(-((side / 0.24) ** 2));
        const round = 1 - Math.abs(side) ** 5 * 0.42;
        const [low, high] = [(-0.047 + nose) * round, 0.044 * round];
        const bulge =
          0.026 *
          Math.sqrt(Math.max(0, 1 - side * side * 0.94)) *
          (0.72 + 0.28 * Math.sin(b * Math.PI));
        return v(x, low + (high - low) * b, 0.053 + bulge);
      },
      22,
      7,
    ),
    null,
    tone.visor,
  );
  // The dark frame between the visor and the case, and the air that comes in at its top.
  make.add(
    loft(
      alongZ([
        [0.047, 0.1015, -0.0575, 0.055, 0.68],
        [0.06, 0.0965, -0.052, 0.0485, 0.68],
        [0.062, 0.09, -0.046, 0.043, 0.7],
      ]),
      30,
      "open",
    ),
    null,
    tone.dark,
  );
  make.add(
    tube([v(-0.03, 0.0565, 0.02), v(0, 0.058, 0.02), v(0.03, 0.0565, 0.02)], 0.006, {
      pieces: 4,
      sides: 6,
    }),
    null,
    tone.matte,
  );
  for (const side of [1, -1]) {
    make.add(
      loft(
        [
          [0, 0.017, 0.008],
          [0.012, 0.019, 0.009],
          [0.1, 0.0165, 0.007],
          [0.112, 0.012, 0.005],
        ].map(([y, wide, deep]) => ({
          at: v(0, y!, 0),
          across: v(wide!, 0, 0),
          along: v(0, 0, -deep!),
          round: 0.55,
        })),
        12,
      ),
      toward(v(side * 0.098, 0.018, -0.002), v(side * 0.17, 0.13, -0.03)),
      tone.dark,
    );
    make.add(
      turned([0.014, 0, 0.014, 0.01, 0, 0.012], 12),
      toward(v(side * 0.098, 0.004, 0.002), v(side, 0.004, 0.002)),
      tone.matte,
    );
  }
  const middle = -0.103;
  make.add(
    patch(
      (a, b) => {
        // From the left side of the case around the back of the head to the right one.
        const angle = -0.35 + a * (Math.PI + 0.7);
        const high = 0.018 + b * 0.036 + Math.sin(a * Math.PI) * 0.022;
        return v(-Math.cos(angle) * 0.0935, high - 0.03, middle - Math.sin(angle) * 0.1165);
      },
      26,
      2,
    ),
    null,
    tone.matte,
  );
}

/** The remote: a stick for one hand, with a small lever and an orange button on its head. Its middle is in the fist. */
function remote(make: Maker, tone: Tones) {
  make.add(
    loft(
      upright([
        [-0.105, 0.014, 0.016, 0.8],
        [-0.1, 0.02, 0.024, 0.8],
        [-0.03, 0.0185, 0.023, 0.85],
        [0.03, 0.019, 0.024, 0.85, 0, 0.003],
        [0.062, 0.024, 0.03, 0.75, 0, 0.008],
        [0.09, 0.027, 0.034, 0.7, 0, 0.012],
        [0.103, 0.022, 0.029, 0.72, 0, 0.012],
      ]),
      18,
    ),
    null,
    tone.shell,
  );
  make.add(
    loft(
      upright([
        [0.1, 0.022, 0.029, 0.72, 0, 0.012],
        [0.107, 0.019, 0.026, 0.74, 0, 0.012],
      ]),
      16,
    ),
    null,
    tone.dark,
  );
  make.add(
    turned([0.0075, 0, 0.004, 0.006, 0.0035, 0.013, 0.0085, 0.016, 0.0085, 0.02, 0, 0.0215], 12),
    at(-0.006, 0.106, 0.006),
    tone.matte,
  );
  make.add(
    turned([0.0095, 0, 0.0095, 0.004, 0.006, 0.006, 0, 0.0065], 12),
    at(0.008, 0.106, 0.026),
    tone.button,
  );
  // The finger pulls here to fly.
  make.add(
    loft(
      upright([
        [0.03, 0.007, 0.006, 0.8, 0, 0.03],
        [0.05, 0.009, 0.01, 0.8, 0, 0.04],
        [0.072, 0.008, 0.008, 0.8, 0, 0.044],
      ]),
      10,
    ),
    null,
    tone.dark,
  );
}

/** The round table on which a drone waits. A line of light goes around it. */
function pad(make: Maker, tone: Tones) {
  const { radius: r, high } = PAD;
  const ROUND = 72;
  make.add(
    turned(
      [r - 0.1, -0.12, r - 0.1, 0.05, r - 0.02, 0.08, r, 0.1, r, high - 0.025, r - 0.02, high],
      ROUND,
    ),
    null,
    tone.edge,
  );
  make.add(turned([r - 0.02, high, r - 0.055, high + 0.003], ROUND), null, tone.edge);
  make.add(turned([r - 0.055, high + 0.003, r - 0.069, high + 0.003], ROUND), null, tone.lamp);
  make.add(turned([r - 0.069, high + 0.003, r - 0.08, high, 0, high], ROUND), null, tone.table);
  // The mark in its middle, which a drone finds with its camera.
  make.add(
    turned([0.62, high + 0.002, 0.608, high + 0.003, 0.596, high + 0.002], ROUND),
    null,
    tone.edge,
  );
  for (const [x, z, wide, deep] of [
    [-0.11, 0, 0.022, 0.17],
    [0.11, 0, 0.022, 0.17],
    [0, 0, 0.09, 0.022],
  ] as const)
    make.add(
      patch((a, b) => v(x + (a - 0.5) * 2 * wide, high + 0.003, z + (0.5 - b) * 2 * deep), 1, 1),
      null,
      tone.edge,
    );
}

/** Where the goggles and the remote lie. Its front looks along +z. */
function stand(make: Maker, tone: Tones) {
  const { width, depth, high } = STAND;
  const [w, d] = [width / 2, depth / 2];
  make.add(
    loft(
      upright([
        [-0.12, w * 0.8, d * 0.85, 0.3],
        [0.025, w * 0.8, d * 0.85, 0.3],
        [0.035, w * 0.76, d * 0.8, 0.3],
      ]),
      24,
    ),
    null,
    tone.edge,
  );
  make.add(
    loft(
      upright([
        [0.03, 0.1, 0.075, 0.35],
        [0.5, 0.085, 0.065, 0.35],
        [high - 0.1, 0.1, 0.08, 0.35],
      ]),
      20,
      "open",
    ),
    null,
    tone.table,
  );
  make.add(
    loft(
      upright([
        [high - 0.11, w * 0.6, d * 0.6, 0.35],
        [high - 0.05, w * 0.98, d * 0.98, 0.3],
        [high - 0.02, w, d, 0.3],
        [high - 0.006, w, d, 0.3],
        [high, w * 0.97, d * 0.96, 0.3],
      ]),
      28,
    ),
    null,
    tone.table,
  );
  make.add(
    loft(
      upright([
        [high, w * 0.88, d * 0.84, 0.32],
        [high + 0.003, w * 0.87, d * 0.83, 0.32],
      ]),
      24,
    ),
    null,
    tone.matte,
  );
  make.add(
    tube(
      [
        v(-w * 0.8, high - 0.03, d + 0.001),
        v(0, high - 0.03, d + 0.002),
        v(w * 0.8, high - 0.03, d + 0.001),
      ],
      0.006,
      { pieces: 2, sides: 6 },
    ),
    null,
    tone.lamp,
  );
}

/** Four propellers that turn fast: each one becomes a veil. */
function whirl() {
  const rings = [
    [0.012, 0.5],
    [0.05, 0.3],
    [0.12, 0.2],
    [0.165, 0.34],
    [0.174, 0],
  ] as const;
  const parts = 20;
  const points = HUBS.flatMap(({ x, y, z }) =>
    rings.flatMap(([r, strong]) =>
      Array.from({ length: parts + 1 }, (_, k) => {
        const angle = (k / parts) * Math.PI * 2;
        return {
          at: [x + Math.cos(angle) * r, y + 0.004, z - Math.sin(angle) * r] as [
            number,
            number,
            number,
          ],
          light: [0, 1, 0] as [number, number, number],
          strong,
        };
      }),
    ),
  );
  const one = rings.length * (parts + 1);
  const index = HUBS.flatMap((_, hub) =>
    rings.slice(1).flatMap((_, i) =>
      Array.from({ length: parts }, (_, k) => {
        const [a, b] = [hub * one + i * (parts + 1) + k, hub * one + (i + 1) * (parts + 1) + k];
        // From above and from below.
        return [a, b, a + 1, a + 1, b, b + 1, a, a + 1, b, a + 1, b + 1, b];
      }).flat(),
    ),
  );
  return soft(points, index, "#1b1d21");
}

export function droneShapes({ drone: look }: Skin): Record<DroneShape, BufferGeometry> {
  const tone = Object.fromEntries(
    Object.entries(look.parts).map(([name, colour]) => [
      name,
      { colour, part: KINDS[name as keyof Tones] },
    ]),
  ) as Tones;
  const made = (build: (make: Maker) => void) => {
    const make = createMaker();
    build(make);
    const shape = make.build(PART);
    const count = shape.getAttribute("position").count;
    const open = new Float32Array(count * 2).map((_, i) => Number(i % 2 === 0));
    shape.setAttribute(CORNER, new BufferAttribute(open, 2));
    return shape;
  };
  return {
    drone: made((make) => drone(make, tone, false)),
    "drone-far": made((make) => drone(make, tone, true)),
    blades: made((make) => blades(make, tone)),
    parcel: made((make) => parcel(make, tone)),
    goggles: made((make) => goggles(make, tone)),
    remote: made((make) => remote(make, tone)),
    pad: made((make) => pad(make, tone)),
    stand: made((make) => stand(make, tone)),
    whirl: whirl(),
  };
}

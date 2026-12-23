import { CapsuleGeometry, Matrix4, SphereGeometry, Vector3, type BufferGeometry } from "three";
import { toward, tube, turned } from "../model/maker.ts";
import { fieldOf, plate, solid, type Field, type Limb, type Plate } from "../model/plates.ts";

// The bodies of the people of the city: robots with light armour over dark mechanics. There are two of them, designed
// after two pictures that the owner sent. The skeleton and its movements come from a file, and everything that can be
// seen is made here, on the bones of that file, as they stand there: upright, with the arms to the sides.
// `scripts/lib/people.ts` uses it too, so it needs nothing of the site.

/** `bright` has eyes and many lights. `clear` has an empty visor, a large light in its chest and plates down to its hips. */
export type Kind = "bright" | "clear";
/** Nobody here breathes as fast as in the library: the movement of somebody who only stands lasts so much longer. */
export const CALM = 1.65;

export const KINDS = ["bright", "clear"] as const;
/** For the visitor, for somebody near, and for somebody some metres away. */
export type Detail = "full" | "near" | "far";
export type Tone = "shell" | "second" | "dark" | "metal" | "face" | "light";
/** The bone that carries a piece, or for each point two bones and how much belongs to the first one. */
export type Hold = string | ((at: Vector3) => readonly [one: string, other: string, share: number]);
export type Put = (hold: Hold, tone: Tone, piece: BufferGeometry, place?: Matrix4 | null) => void;
/** Where a bone stands. The names are those of the file, without `DEF-` and without dots. */
export type Rig = (bone: string) => Vector3;

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const [UP, DOWN, AHEAD] = [v(0, 1, 0), v(0, -1, 0), v(0, 0, 1)];
const DEGREE = Math.PI / 180;
const power = (value: number, by: number) => Math.sign(value) * Math.abs(value) ** by;
const mix = (a: number, b: number, part: number) => a + (b - a) * part;
const soft = (t: number) => {
  const s = Math.min(1, Math.max(0, t));
  return s * s * (3 - 2 * s);
};
/** How far from the middle of an edge, from 0 to 1. */
const side = (u: number) => Math.abs(u * 2 - 1);

const SPINE = ["hips", "spine001", "spine002", "spine003", "neck", "head"];

/** Upright parts of the body: height, front, back, and both sides. */
const upright = (rows: [number, number, number, number][], z: number, round: number): Limb => ({
  from: v(0, 0, z),
  along: UP,
  front: AHEAD,
  side: v(1, 0, 0),
  sections: rows.map(([at, front, back, wide]) => [at, front, back, wide, wide]),
  round,
});
const CHEST = upright(
  [
    [1.17, 0.09, 0.076, 0.1],
    [1.22, 0.112, 0.092, 0.12],
    [1.28, 0.131, 0.116, 0.143],
    [1.34, 0.139, 0.136, 0.158],
    [1.39, 0.132, 0.144, 0.163],
    [1.43, 0.112, 0.138, 0.15],
    [1.465, 0.084, 0.114, 0.116],
    [1.49, 0.058, 0.076, 0.07],
  ],
  -0.012,
  0.86,
);
const WAIST = upright(
  [
    [0.96, 0.098, 0.098, 0.126],
    [1.01, 0.092, 0.092, 0.11],
    [1.07, 0.085, 0.082, 0.096],
    [1.13, 0.083, 0.078, 0.091],
    [1.19, 0.09, 0.082, 0.099],
    [1.25, 0.102, 0.092, 0.114],
  ],
  -0.006,
  0.9,
);
const PELVIS = upright(
  [
    [0.8, 0.045, 0.05, 0.03],
    [0.84, 0.07, 0.078, 0.058],
    [0.88, 0.087, 0.1, 0.096],
    [0.92, 0.097, 0.112, 0.128],
    [0.96, 0.103, 0.114, 0.14],
    [1, 0.101, 0.108, 0.133],
    [1.035, 0.095, 0.1, 0.118],
  ],
  -0.008,
  0.88,
);
const NECK = upright(
  [
    [1.45, 0.064, 0.07, 0.078],
    [1.5, 0.05, 0.056, 0.056],
    [1.55, 0.044, 0.05, 0.046],
    [1.64, 0.046, 0.054, 0.048],
  ],
  -0.012,
  1,
);

/** The helmet. Around it goes an angle from its front, and along it one from below to above. */
const HELMET = { up: 0.135, wide: 0.094, high: 0.131, deep: 0.121 };
const helmetOf =
  (head: Vector3): Field =>
  (around, along, out) => {
    const [y, p] = [around * DEGREE, along * DEGREE];
    const low = Math.max(0, -Math.sin(p));
    const isFront = Math.cos(y) > 0;
    // The jaw is narrower than the head and comes forward, and the neck has its place behind it.
    const wide = HELMET.wide * (1 - 0.4 * low ** 1.7);
    const deep = HELMET.deep * (1 - (isFront ? 0.1 : 0.42) * low ** 1.5);
    const level = power(Math.cos(p), isFront ? mix(0.86, 0.62, low) : 0.86);
    return v(
      (wide + out) * level * power(Math.sin(y), 0.94),
      HELMET.up + (HELMET.high + out) * power(Math.sin(p), 0.95),
      (deep + out) * level * power(Math.cos(y), 0.94) - 0.001,
    ).add(head);
  };
/** The same helmet, over its top: along it goes an angle from the front over the top to the back. */
const crestOf =
  (head: Vector3): Field =>
  (around, along, out) => {
    const [x, p] = [around * DEGREE, along * DEGREE];
    return v(
      (HELMET.wide + out) * Math.sin(x),
      HELMET.up + (HELMET.high + out) * power(Math.sin(p), 0.95) * Math.cos(x) ** 0.6,
      (HELMET.deep + out) * power(Math.cos(p), 0.88) * Math.cos(x) ** 0.6 - 0.001,
    ).add(head);
  };

export function personBody(kind: Kind, rig: Rig, detail: Detail, put: Put) {
  const isBright = kind === "bright";
  const [isFull, isFar] = [detail === "full", detail === "far"];
  const finer = { full: 0.56, near: 0.28, far: 0.2 }[detail];
  const less = (many: number, least: number) => Math.max(least, Math.round(many * finer));

  /* What all pieces are made with. */
  const armour = (
    hold: Hold,
    tone: Tone,
    field: Field,
    { steps, ...about }: Omit<Plate, "rolls">,
  ) =>
    put(
      hold,
      tone,
      plate(field, {
        ...about,
        steps: [less(steps[0], about.isRound ? 6 : 2), less(steps[1], steps[1] > 6 ? 2 : 1)],
        rolls: isFull ? 2 : isFar ? 0 : 1,
      }),
    );
  const inner = (hold: Hold, field: Field, at: number[], out = 0, tone: Tone = "dark") =>
    put(
      hold,
      tone,
      solid(field, {
        at: isFar
          ? [at[0]!, at[at.length >> 1]!, at.at(-1)!]
          : at.filter((_, i) => isFull || i % 2 === 0 || i === at.length - 1),
        around: less(18, isFar ? 4 : 6),
        out,
      }),
    );
  /** A light that lies on the body, in a dark bed. */
  const strip = (
    hold: Hold,
    field: Field,
    around: number,
    [from, to]: readonly [number, number],
    wide: number,
    out: number,
  ) => {
    if (isFar) return;
    const lens = (by: number) => (t: number) => by * Math.max(0.12, (4 * t * (1 - t)) ** 0.4);
    const bed = lens(wide * 1.7);
    const light = lens(wide);
    const more = (to - from) * 0.06;
    if (isFull)
      put(
        hold,
        "dark",
        plate(field, {
          around: [(t) => around - bed(t), (t) => around + bed(t)],
          along: [from - more, to + more],
          out,
          thick: 0.0012,
          steps: [2, 5],
          rolls: 1,
        }),
      );
    put(
      hold,
      "light",
      plate(field, {
        around: [(t) => around - light(t), (t) => around + light(t)],
        along: [from, to],
        out,
        thick: 0.0044,
        steps: [isFull ? 2 : 1, isFull ? 5 : 2],
        rolls: isFull ? 1 : 0,
      }),
    );
  };
  const line = (hold: Hold, tone: Tone, points: Vector3[], radius: number, sides = 6) =>
    put(
      hold,
      tone,
      tube(points, radius, {
        pieces: isFull ? Math.max(points.length - 1, Math.round(points.length * 1.6)) : 2,
        sides: isFull ? sides : 3,
      }),
    );
  /** A thin joint between two plates. */
  const seam = (hold: Hold, field: Field, points: [number, number][], out: number) => {
    if (isFull)
      line(
        hold,
        "dark",
        points.map(([a, b]) => field(a, b, out)),
        0.0014,
        4,
      );
  };
  /** Where something round stands on the body. */
  const on = (field: Field, around: number, along: number, out: number) => {
    const at = field(around, along, out);
    return toward(at, field(around, along, out + 0.02));
  };
  const outward = (at: Vector3, by: number) => toward(at, at.clone().add(v(by, 0, 0)));
  const round = (hold: Hold, tone: Tone, place: Matrix4, profile: number[], many = 22) =>
    put(hold, tone, turned(profile, less(many, 6)), place);
  /** A round joint seen from its end: a dark ring, a ring of light or metal, and a hub. */
  const dial = (hold: Hold, place: Matrix4, r: number, isLit: boolean, high = 0.012) => {
    if (isFar) {
      if (isLit) round(hold, "light", place, [r * 0.8, high, 0, high], 20);
      return;
    }
    if (!isFull) {
      round(hold, "dark", place, [r, -0.008, r * 0.95, high, r * 0.76, high]);
      round(hold, isLit ? "light" : "metal", place, [r * 0.76, high, r * 0.5, high]);
      return round(hold, "dark", place, [r * 0.5, high, 0, high]);
    }
    round(hold, "dark", place, [r, -0.02, r, high * 0.6, r * 0.9, high, r * 0.76, high]);
    round(hold, isLit ? "light" : "metal", place, [
      ...[r * 0.76, high, r * 0.7, high * 1.16, r * 0.58, high * 1.16, r * 0.54, high * 0.8],
    ]);
    round(hold, "dark", place, [r * 0.54, high * 0.8, r * 0.34, high * 0.95, 0, high]);
    round(hold, "metal", place, [r * 0.26, high * 0.9, r * 0.2, high * 1.3, 0, high * 1.35], 12);
  };
  const ball = (hold: Hold, at: Vector3, radius: number) => {
    if (isFar) return;
    put(
      hold,
      "dark",
      new SphereGeometry(radius, less(15, 6), less(9, 4)),
      new Matrix4().makeTranslation(at),
    );
  };

  /* The spine bends softly: near a joint each point belongs to both of its bones. */
  const joints = SPINE.map((name) => rig(name).y);
  const bends: Hold = (at) => {
    for (let i = 1; i < SPINE.length; i++) {
      const wide = i > 3 ? 0.035 : 0.05;
      const part = (at.y - joints[i]!) / wide;
      if (part < 1) return [SPINE[i]!, SPINE[i - 1]!, soft(part * 0.5 + 0.5)];
    }
    return ["head", "head", 1];
  };

  head();
  chest();
  waist();
  hips();
  for (const by of [1, -1] as const) {
    leg(by);
    arm(by);
  }

  function head() {
    const at = rig("head");
    const [helmet, crest] = [helmetOf(at), crestOf(at)];
    put(
      "head",
      "shell",
      solid(helmet, {
        at: isFar
          ? [-86, -45, 0, 45, 86]
          : isFull
            ? [-89, -80, -68, -54, -40, -26, -12, 2, 16, 30, 44, 58, 70, 80, 89]
            : [-88, -66, -42, -18, 6, 30, 54, 74, 88],
        around: less(32, 8),
      }),
    );
    // The visor: as wide as the eyes above, and narrow at the chin.
    const wide = (t: number) => mix(isBright ? 25 : 20, isBright ? 63 : 60, soft(t * 1.25) ** 0.8);
    armour("head", "face", helmet, {
      around: [(t) => -wide(t), wide],
      along: [
        (u) => (isBright ? -50 : -56) + 9 * side(u) ** 2,
        (u) => (isBright ? 21 : 15) + (isBright ? 4 : 7) * (1 - side(u) ** 2),
      ],
      out: isFar ? 0.004 : 0.0008,
      thick: 0.0042,
      steps: [14, 9],
    });
    if (isBright)
      for (const by of [1, -1])
        line(
          "head",
          "light",
          (isFar
            ? [
                [15, -4],
                [44, 8],
              ]
            : [
                [13, -8],
                [20, 0],
                [30, 6],
                [41, 7],
                [48, 1],
                [51, -9],
              ]
          ).map(([a, b]) => helmet(a! * by, b!, isFar ? 0.012 : 0.006)),
          isFar ? 0.005 : 0.0032,
        );
    if (!isFar) {
      // A ridge over the top, down to the neck.
      const ridge = (wide: number, tone: Tone, out: number, thick: number) =>
        armour("head", tone, crest, {
          around: [(t) => -wide * (1 - 0.35 * t), (t) => wide * (1 - 0.35 * t)],
          along: [38, 172],
          out,
          thick,
          steps: [4, 14],
        });
      if (isFull) ridge(17, "dark", 0.0005, 0.0015);
      ridge(13.5, "shell", 0.002, 0.004);
      strip("head", crest, 0, isBright ? [44, 60] : [150, 166], isBright ? 5 : 3, 0.005);
      for (const by of [1, -1]) {
        seam(
          "head",
          helmet,
          [
            [66 * by, 22],
            [92 * by, 30],
            [128 * by, 26],
            [150 * by, 4],
            [156 * by, -30],
          ],
          0.0006,
        );
        seam(
          "head",
          helmet,
          [
            [34 * by, -52],
            [62 * by, -30],
            [76 * by, -14],
          ],
          0.0006,
        );
      }
    }
    for (const by of [1, -1]) {
      const ear = at.clone().add(v((HELMET.wide - 0.007) * by, HELMET.up - 0.012, -0.006));
      const place = outward(ear, by);
      if (!isFar)
        round("head", "shell", place, [0.037, -0.01, 0.038, 0.008, 0.034, 0.014, 0.027, 0.0145]);
      dial(
        "head",
        isFar ? place : outward(ear.clone().add(v(0.008 * by, 0, 0)), by),
        isFar ? 0.036 : 0.028,
        true,
        0.009,
      );
      if (isBright && isFull)
        round(
          "head",
          "second",
          toward(
            ear.clone().add(v(0.006 * by, 0.02, -0.022)),
            ear.clone().add(v(0.02 * by, 0.4, -0.2)),
          ),
          [0.007, 0, 0.0065, 0.03, 0.003, 0.05, 0, 0.051],
          10,
        );
    }

    const neck = fieldOf(NECK);
    inner(bends, neck, [1.45, 1.475, 1.5, 1.525, 1.55, 1.575, 1.6, 1.63], -0.003);
    if (!isFar)
      for (const by of [1, -1])
        for (const [k, a] of [28, 74, 118, 158].entries())
          if (isFull || k % 2)
            line(
              bends,
              k % 2 ? "metal" : "dark",
              [0, 0.35, 0.7, 1].map((t) =>
                neck((a + 14 * t) * by, 1.455 + 0.155 * t, 0.003 + 0.004 * Math.sin(t * Math.PI)),
              ),
              0.0068,
            );
  }

  function chest() {
    const body = fieldOf(CHEST);
    inner("spine003", body, [1.17, 1.21, 1.27, 1.33, 1.38, 1.42, 1.45, 1.475, 1.49], -0.006);
    const thick = 0.009;
    armour("spine003", "shell", body, {
      around: [-80, 80],
      along: [
        (u) => (isBright ? 1.262 : 1.272) - (isBright ? 0.05 : 0.066) * soft(side(u)),
        (u) => 1.464 + 0.02 * soft(side(u) * 2) - 0.085 * Math.max(0, side(u) * 2 - 1) ** 2.4,
      ],
      thick,
      steps: [18, 9],
    });
    for (const by of [1, -1]) {
      armour("spine003", "shell", body, {
        around: by > 0 ? [128, 170] : [-170, -128],
        along: [
          (u) => 1.222 + 0.05 * (by > 0 ? 1 - u : u),
          (u) => 1.482 - 0.07 * (by > 0 ? 1 - u : u) ** 2,
        ],
        thick,
        steps: [7, 9],
      });
      armour("spine003", isBright ? "shell" : "second", body, {
        around: by > 0 ? [87, 122] : [-122, -87],
        along: [(u) => 1.195 + 0.02 * u, 1.335],
        thick: 0.006,
        steps: [5, 5],
      });
      seam(
        "spine003",
        body,
        isBright
          ? [
              [14 * by, 1.45],
              [24 * by, 1.4],
              [44 * by, 1.36],
              [70 * by, 1.345],
            ]
          : [
              [10 * by, 1.33],
              [24 * by, 1.31],
              [44 * by, 1.27],
              [58 * by, 1.225],
            ],
        thick + 0.0004,
      );
      seam(
        "spine003",
        body,
        [
          [132 * by, 1.36],
          [148 * by, 1.345],
          [168 * by, 1.355],
        ],
        thick + 0.0004,
      );
      strip(
        "spine003",
        body,
        60 * by,
        isBright ? [1.246, 1.288] : [1.262, 1.282],
        2.6,
        thick - 0.001,
      );
      if (isBright) strip("spine003", body, 150 * by, [1.262, 1.33], 1.7, thick - 0.001);
    }
    // The light in the chest, and that between the shoulders: the visitor is mostly seen from behind.
    const [core, r] = isBright ? [1.415, 0.02] : [1.372, 0.03];
    const front = on(body, 0, core, thick - 0.002);
    if (isBright) {
      dial("spine003", front, r, true, 0.007);
      strip("spine003", body, 0, [1.335, 1.388], 1.1, thick - 0.001);
    } else {
      round("spine003", "dark", front, [r, -0.01, r, 0.005, r * 0.92, 0.007, r * 0.8, 0.006]);
      round("spine003", "light", front, [
        r * 0.8,
        0.005,
        r * 0.62,
        0.0085,
        r * 0.2,
        0.0095,
        0,
        0.0095,
      ]);
    }
    const back = on(body, 180, 1.405, 0.001);
    round("spine003", "metal", back, [0.034, -0.012, 0.035, 0.009, 0.031, 0.013, 0.026, 0.013]);
    dial("spine003", back, 0.027, true, 0.014);
  }

  function waist() {
    const body = fieldOf(WAIST);
    inner(bends, body, [0.97, 1, 1.03, 1.06, 1.09, 1.12, 1.15, 1.18, 1.21, 1.25], -0.004);
    if (isFar) {
      if (!isBright)
        armour(bends, "shell", body, { around: [-30, 30], along: [1.02, 1.26], steps: [2, 3] });
      return;
    }
    if (isBright) {
      for (let i = 0; i < 5; i++)
        armour(bends, "metal", body, {
          around: [-33 + i, 33 - i],
          along: [1.036 + i * 0.044, 1.074 + i * 0.044],
          thick: 0.007,
          steps: [6, 2],
        });
      put(
        "spine003",
        "light",
        plate(body, {
          around: [-11, 11],
          along: [1.25, 1.258],
          out: 0.004,
          thick: 0.004,
          steps: [3, 1],
          rolls: 1,
        }),
      );
    } else {
      for (let i = 0; i < 4; i++) {
        const wide = 34 - i * 5;
        const top = 1.262 - i * 0.056;
        armour(bends, "shell", body, {
          around: [(t) => -wide * mix(0.72, 1, t), (t) => wide * mix(0.72, 1, t)],
          along: [(u) => top - 0.066 + 0.026 * side(u), (u) => top - 0.026 + 0.022 * side(u)],
          thick: 0.0065,
          steps: [8, 3],
        });
      }
    }
    for (const by of [1, -1])
      for (let k = 0; k < (isFull ? 5 : 2); k++) {
        const a = (isFull ? 46 : 56) + k * (isFull ? 17 : 38);
        line(
          bends,
          k % 2 ? "metal" : "dark",
          [0, 0.25, 0.5, 0.75, 1].map((t) =>
            body((a - 9 * Math.sin(t * Math.PI) + 5 * t) * by, 1.245 - 0.25 * t, 0.003),
          ),
          0.0085,
        );
      }
    // The spine: blocks with a light between some of them, and a plate over the hips.
    for (let i = 0; i < (isFull ? 5 : 3); i++) {
      const low = isFull ? 1.152 + i * 0.041 : 1.155 + i * 0.066;
      const spine = low > 1.23 ? fieldOf(CHEST) : body;
      const hold = low > 1.23 ? "spine003" : bends;
      armour(hold, "metal", spine, {
        around: [169, 191],
        along: [low, low + (isFull ? 0.028 : 0.044)],
        thick: 0.011,
        steps: [3, 2],
      });
      if (isFull && i < 4 && (isBright || i % 2 === 0))
        put(
          hold,
          "light",
          plate(spine, {
            around: [175, 185],
            along: [low + 0.031, low + 0.037],
            out: 0.004,
            thick: 0.003,
            steps: [2, 1],
            rolls: 1,
          }),
        );
    }
    armour(bends, "shell", body, {
      around: [(t) => 180 - mix(20, 38, t), (t) => 180 + mix(20, 38, t)],
      along: [1.045, (u) => 1.13 - 0.016 * side(u)],
      thick: 0.009,
      steps: [7, 4],
    });
  }

  function hips() {
    const body = fieldOf(PELVIS);
    inner("hips", body, [0.8, 0.83, 0.87, 0.91, 0.95, 0.99, 1.03], -0.006);
    if (isBright) {
      armour("hips", "shell", body, {
        around: [-80, 80],
        along: [(u) => 0.828 + 0.13 * soft(side(u) * 1.15), (u) => 1.018 + 0.016 * side(u)],
        thick: 0.008,
        steps: [16, 7],
      });
      for (const by of [1, -1]) {
        strip("hips", body, 52 * by, [0.99, 1.012], 4, 0.007);
        seam(
          "hips",
          body,
          [
            [30 * by, 1.02],
            [22 * by, 0.96],
            [14 * by, 0.86],
          ],
          0.0084,
        );
      }
    } else {
      armour("hips", "shell", body, {
        around: [(t) => -mix(24, 31, t), (t) => mix(24, 31, t)],
        along: [0.822, (u) => 1.006 + 0.012 * side(u)],
        thick: 0.0085,
        steps: [8, 7],
      });
      seam(
        "hips",
        body,
        [
          [-24, 0.96],
          [-8, 0.932],
          [8, 0.932],
          [24, 0.96],
        ],
        0.009,
      );
      for (const by of [1, -1])
        armour("hips", "shell", body, {
          around: by > 0 ? [42, 108] : [-108, -42],
          along: [(u) => 0.928 + 0.028 * (by > 0 ? 1 - u : u), 1.036],
          thick: 0.009,
          steps: [8, 4],
        });
    }
    armour("hips", "shell", body, {
      around: isBright ? [98, 262] : [116, 244],
      along: [(u) => 0.848 + 0.095 * soft(side(u) * 1.1), (u) => 1.034 - 0.02 * (1 - side(u) ** 2)],
      thick: 0.008,
      steps: [16, 7],
    });
    if (isFull) {
      seam(
        "hips",
        body,
        [
          [180, 1.01],
          [180, 0.95],
          [180, 0.86],
        ],
        0.0084,
      );
      for (const by of [1, -1]) strip("hips", body, 180 + 34 * by, [0.985, 1.005], 6, 0.007);
    }
  }

  function leg(by: 1 | -1) {
    const s = by > 0 ? "L" : "R";
    const [thigh, shin, foot, toe] = [`thigh${s}`, `shin${s}`, `foot${s}`, `toe${s}`];
    const [hip, knee, ankle] = [rig(thigh), rig(shin), rig(foot)];
    const out = v(by, 0, 0);
    const upper = fieldOf({
      from: hip,
      along: DOWN,
      front: AHEAD,
      side: out,
      round: 0.94,
      sections: [
        [0, 0.078, 0.085, 0.068, 0.05],
        [0.06, 0.086, 0.09, 0.075, 0.058],
        [0.14, 0.086, 0.085, 0.075, 0.061],
        [0.22, 0.079, 0.075, 0.068, 0.055],
        [0.3, 0.067, 0.064, 0.058, 0.048],
        [0.36, 0.058, 0.055, 0.051, 0.044],
        [0.4, 0.052, 0.05, 0.047, 0.043],
      ],
    });
    inner(thigh, upper, [0.01, 0.06, 0.14, 0.22, 0.3, 0.38], -0.01);
    ball(thigh, hip.clone().add(v(0.008 * by, -0.005, 0)), 0.068);
    // Its upper edge leaves room for the hips, and its lower one for the bent knee.
    armour(thigh, "shell", upper, {
      around: [0, 360],
      along: [
        (u) => {
          const [sin, cos] = [Math.sin(u * 2 * Math.PI), Math.cos(u * 2 * Math.PI)];
          return 0.092 - 0.052 * sin + (cos > 0 ? 0.012 : 0.02) * cos;
        },
        (u) => 0.338 + (isBright ? 0.012 : 0.02) * Math.cos(u * 2 * Math.PI),
      ],
      thick: 0.007,
      steps: [26, 9],
      isRound: true,
    });
    dial(
      thigh,
      outward(hip.clone().add(v(0.066 * by, -0.012, 0.002)), by),
      isBright ? 0.041 : 0.032,
      isBright,
    );
    strip(
      thigh,
      upper,
      isBright ? 74 : 96,
      isBright ? [0.13, 0.285] : [0.2, 0.29],
      isBright ? 5 : 3,
      0.006,
    );
    if (isBright) strip(thigh, upper, 138, [0.15, 0.25], 3.4, 0.006);
    seam(
      thigh,
      upper,
      isBright
        ? [
            [40, 0.09],
            [34, 0.2],
            [30, 0.34],
          ]
        : [
            [-50, 0.17],
            [-14, 0.23],
            [30, 0.26],
            [60, 0.35],
          ],
      0.0074,
    );
    seam(
      thigh,
      upper,
      [
        [180, 0.08],
        [180, 0.2],
        [180, 0.31],
      ],
      0.0074,
    );
    if (!isBright && isFull)
      put(
        thigh,
        "dark",
        plate(upper, {
          around: [-74, -46],
          along: [0.24, 0.3],
          out: 0.005,
          thick: 0.003,
          steps: [3, 3],
        }),
      );

    /* The knee: a drum with a dial at each end, and a cap that turns half as far as the shin. */
    const drum = isFar
      ? [0.042, -0.044, 0.042, 0.044]
      : [0.026, -0.046, 0.042, -0.04, 0.042, 0.04, 0.026, 0.046];
    round(shin, "dark", outward(knee, by), drum, 18);
    dial(shin, outward(knee.clone().add(v(0.043 * by, 0, 0)), by), 0.03, isBright);
    if (isFull)
      dial(shin, outward(knee.clone().add(v(-0.043 * by, 0, 0)), -by), 0.027, false, 0.006);
    const cap = fieldOf({
      from: knee,
      along: DOWN,
      front: AHEAD,
      side: out,
      round: 0.8,
      sections: [
        [-0.08, 0.052, 0.05, 0.042, 0.042],
        [-0.02, 0.066, 0.05, 0.046, 0.046],
        [0.03, 0.068, 0.05, 0.046, 0.046],
        [0.09, 0.058, 0.05, 0.042, 0.042],
      ],
    });
    armour(() => [shin, thigh, 0.5], "shell", cap, {
      around: [
        (t) => -mix(34, 50, Math.sin(t * Math.PI)),
        (t) => mix(34, 50, Math.sin(t * Math.PI)),
      ],
      along: [(u) => -0.062 + 0.012 * side(u), (u) => 0.074 - 0.018 * side(u) ** 2],
      thick: 0.01,
      steps: [6, 6],
    });
    if (isFull)
      put(
        () => [shin, thigh, 0.5],
        "second",
        plate(cap, {
          around: [-20, 20],
          along: [-0.035, (u) => 0.04 - 0.012 * side(u)],
          out: 0.008,
          thick: 0.0045,
          steps: [4, 4],
        }),
      );

    /* The shin. */
    const long = knee.distanceTo(ankle);
    const down = ankle.clone().sub(knee).normalize();
    const lower = fieldOf({
      from: knee,
      along: down,
      front: AHEAD.clone().addScaledVector(down, -AHEAD.dot(down)).normalize(),
      side: out,
      round: 0.94,
      sections: [
        [0.02, 0.046, 0.046, 0.046, 0.042],
        [0.08, 0.055, 0.068, 0.056, 0.048],
        [0.14, 0.054, 0.08, 0.058, 0.049],
        [0.2, 0.05, 0.076, 0.053, 0.045],
        [0.27, 0.045, 0.059, 0.045, 0.039],
        [0.34, 0.041, 0.046, 0.038, 0.035],
        [long, 0.038, 0.04, 0.034, 0.032],
      ],
    });
    inner(shin, lower, [0.02, 0.08, 0.14, 0.2, 0.27, 0.34, long - 0.01], -0.008);
    const reach = 158;
    const facing = (u: number) => (u * 2 - 1) * reach;
    armour(shin, "shell", lower, {
      around: [-reach, reach],
      along: [
        (u) => {
          const c = Math.cos(facing(u) * DEGREE);
          return 0.05 + (c > 0 ? 0.032 : 0.036) * Math.abs(c) ** 1.5;
        },
        (u) => 0.352 + 0.026 * Math.cos(facing(u) * DEGREE),
      ],
      thick: 0.007,
      steps: [24, 10],
    });
    strip(
      shin,
      lower,
      isBright ? 88 : 100,
      isBright ? [0.095, 0.26] : [0.1, 0.17],
      isBright ? 7 : 4,
      0.006,
    );
    if (isBright) strip(shin, lower, 180, [0.12, 0.29], 6, -0.007);
    else if (!isFar)
      line(
        shin,
        "metal",
        [0.08, 0.16, 0.26, 0.36].map((at) => lower(180, at, 0)),
        0.009,
      );
    for (const at of [18, -18])
      seam(
        shin,
        lower,
        [
          [at * 1.6, 0.085],
          [at, 0.2],
          [at * 1.2, 0.37],
        ],
        0.0074,
      );

    /* The foot, from the heel to the toes. */
    const heel = v(ankle.x + 0.004 * by, 0.03, ankle.z - 0.062);
    const shoe = fieldOf({
      from: heel,
      along: AHEAD,
      front: UP,
      side: out,
      round: 0.72,
      sections: [
        [0, 0.022, 0.026, 0.022, 0.022],
        [0.02, 0.05, 0.03, 0.036, 0.034],
        [0.07, 0.068, 0.03, 0.043, 0.04],
        [0.12, 0.056, 0.03, 0.047, 0.043],
        [0.17, 0.038, 0.03, 0.051, 0.046],
        [0.21, 0.028, 0.03, 0.05, 0.046],
        [0.245, 0.017, 0.028, 0.042, 0.038],
        [0.268, 0.002, 0.022, 0.026, 0.024],
      ],
    });
    inner(foot, shoe, [0, 0.02, 0.07, 0.12, 0.17, 0.2], -0.003);
    inner(toe, shoe, [0.2, 0.215, 0.245, 0.268], -0.003);
    ball(foot, ankle.clone().add(v(0, 0.012, 0)), 0.037);
    armour(foot, "shell", shoe, {
      around: [-88, 88],
      along: [(u) => 0.1 - 0.04 * side(u), 0.192],
      thick: 0.007,
      steps: [10, 5],
    });
    armour(foot, "shell", shoe, {
      around: [-88, 88],
      along: [0.004, (u) => 0.03 + 0.012 * side(u)],
      thick: 0.007,
      steps: [10, 2],
    });
    armour(toe, "shell", shoe, {
      around: [-84, 84],
      along: [0.206, 0.262],
      thick: 0.006,
      steps: [10, 4],
    });
    if (!isFar) {
      dial(foot, outward(ankle.clone().add(v(0.031 * by, 0.01, 0)), by), 0.021, isBright, 0.01);
      // A shield before the ankle.
      armour(shin, "shell", lower, {
        around: [-62, 62],
        along: [(u) => 0.386 - 0.01 * side(u), (u) => long + 0.012 - 0.03 * side(u) ** 2],
        out: 0.004,
        thick: 0.008,
        steps: [7, 3],
      });
      seam(
        toe,
        shoe,
        [
          [0, 0.208],
          [0, 0.235],
          [0, 0.26],
        ],
        0.0064,
      );
    }
  }

  function arm(by: 1 | -1) {
    const s = by > 0 ? "L" : "R";
    const [upperName, foreName, handName] = [`upper_arm${s}`, `forearm${s}`, `hand${s}`];
    const [shoulder, elbow, wrist] = [rig(upperName), rig(foreName), rig(handName)];
    const out = v(by, 0, 0);
    // With the arms to the sides, the outer side of an arm looks up.
    const limb = (from: Vector3, sections: Limb["sections"], round = 0.95) =>
      fieldOf({ from, along: out, front: AHEAD, side: UP, sections, round });
    const upper = limb(shoulder, [
      [0, 0.05, 0.05, 0.05, 0.05],
      [0.07, 0.053, 0.055, 0.051, 0.049],
      [0.13, 0.052, 0.054, 0.05, 0.048],
      [0.2, 0.045, 0.046, 0.043, 0.042],
      [0.27, 0.038, 0.038, 0.037, 0.036],
    ]);
    inner(upperName, upper, [0.02, 0.08, 0.14, 0.2, 0.262], -0.008);
    ball(upperName, shoulder, 0.057);
    if (!isFar)
      round(`shoulder${s}`, "dark", outward(shoulder.clone().add(v(-0.05 * by, 0, 0)), by), [
        ...[0.03, -0.02, 0.056, -0.012, 0.06, 0.004, 0.05, 0.016, 0.03, 0.018],
      ]);
    armour(upperName, "shell", upper, {
      around: [0, 360],
      along: [0.082, (u) => 0.216 - 0.012 * Math.cos(u * 2 * Math.PI)],
      thick: 0.006,
      steps: [20, 6],
      isRound: true,
    });
    seam(
      upperName,
      upper,
      [
        [20, 0.09],
        [26, 0.15],
        [20, 0.2],
      ],
      0.0064,
    );
    strip(upperName, upper, isBright ? 150 : 90, [0.12, 0.19], isBright ? 5 : 3.5, 0.005);

    /* The plate over the shoulder. When the arm hangs down, its middle looks up and out. */
    const top = v(-0.3 * by, 0.95, 0).normalize();
    const downArm = out.clone().addScaledVector(top, -out.dot(top)).normalize();
    const cover: Field = (around, along, high) => {
      const [a, p] = [around * DEGREE, along * DEGREE];
      const point = shoulder.clone().add(v(0.006 * by, 0, 0));
      const level = Math.sin(p);
      return point
        .addScaledVector(top, Math.cos(p) * (0.072 + high))
        .addScaledVector(downArm, level * Math.cos(a) * ((Math.cos(a) > 0 ? 0.088 : 0.066) + high))
        .addScaledVector(AHEAD, level * Math.sin(a) * (0.074 + high));
    };
    armour(upperName, "shell", cover, {
      around: [0, 360],
      along: [2, (u) => (isBright ? 84 : 78) + (isBright ? 16 : 24) * Math.cos(u * 2 * Math.PI)],
      thick: 0.007,
      steps: [24, 7],
      isRound: true,
    });
    const spot = isBright ? on(cover, 24 * by, 52, 0.003) : on(cover, 0, 62, 0.003);
    dial(upperName, spot, isBright ? 0.03 : 0.024, true, 0.009);
    if (isFull)
      seam(
        upperName,
        cover,
        Array.from({ length: 9 }, (_, i): [number, number] => [70 + i * 27.5, 62]),
        0.0074,
      );

    /* The elbow and the forearm. */
    ball(foreName, elbow, 0.041);
    const upward = toward(elbow.clone().add(v(0, 0.03, 0)), elbow.clone().add(v(0, 1, 0)));
    dial(foreName, upward, 0.025, isBright, 0.012);
    const long = elbow.distanceTo(wrist);
    const fore = limb(elbow, [
      [0.01, 0.036, 0.038, 0.037, 0.036],
      [0.06, 0.05, 0.053, 0.051, 0.044],
      [0.11, 0.053, 0.056, 0.055, 0.046],
      [0.17, 0.047, 0.05, 0.048, 0.041],
      [0.23, 0.038, 0.04, 0.038, 0.034],
      [long, 0.03, 0.032, 0.029, 0.028],
    ]);
    inner(foreName, fore, [0.015, 0.06, 0.11, 0.17, 0.23, long], -0.007);
    // It leaves room before the elbow, where the arm bends.
    armour(foreName, "shell", fore, {
      around: [0, 360],
      along: [
        (u) => 0.05 + 0.026 * Math.cos(u * 2 * Math.PI) - 0.022 * Math.sin(u * 2 * Math.PI),
        (u) => 0.232 + 0.012 * Math.sin(u * 2 * Math.PI),
      ],
      thick: 0.007,
      steps: [20, 8],
      isRound: true,
    });
    strip(
      foreName,
      fore,
      isBright ? 78 : 90,
      isBright ? [0.075, 0.2] : [0.06, 0.11],
      isBright ? 7 : 6,
      0.006,
    );
    if (isBright) strip(foreName, fore, 168, [0.1, 0.19], 5, 0.006);
    seam(
      foreName,
      fore,
      [
        [24, 0.085],
        [34, 0.15],
        [24, 0.225],
      ],
      0.0074,
    );
    if (!isFar)
      round(
        foreName,
        isBright ? "metal" : "shell",
        toward(wrist.clone().add(v(-0.02 * by, 0, 0)), wrist),
        [0.03, 0, 0.034, 0.002, 0.034, 0.013, 0.03, 0.015],
        18,
      );

    /* The hand: a plate on its back, and dark fingers. */
    const palm = limb(
      wrist.clone().add(v(0, 0, -0.003)),
      [
        [-0.008, 0.024, 0.024, 0.022, 0.022],
        [0.02, 0.03, 0.028, 0.02, 0.02],
        [0.06, 0.042, 0.042, 0.018, 0.02],
        [0.1, 0.044, 0.047, 0.016, 0.018],
        [0.125, 0.04, 0.045, 0.011, 0.011],
      ],
      0.72,
    );
    inner(handName, palm, [-0.008, 0.02, 0.06, 0.1, 0.125], 0);
    armour(handName, "shell", palm, {
      around: [18, 162],
      along: [0.012, (u) => 0.108 + 0.008 * (1 - side(u) ** 2)],
      out: 0.001,
      thick: 0.005,
      steps: [7, 4],
    });
    if (isFull) strip(handName, palm, 90, [0.035, 0.075], 9, 0.005);
    if (isFar) return;
    for (const [name, r] of [
      ["thumb", 0.0125],
      ["f_index", 0.0108],
      ["f_middle", 0.0112],
      ["f_ring", 0.0106],
      ["f_pinky", 0.0094],
    ] as const) {
      const bones = [1, 2, 3].map((i) => `${name}0${i}${s}`);
      const at = bones.map((bone) => rig(bone));
      at.push(at[2]!.clone().addScaledVector(at[2]!.clone().sub(at[1]!), 0.92));
      if (name === "thumb") at[0]!.lerp(wrist, 0.12);
      for (let i = 0; i < 3; i++) {
        if (!isFull && i === 1) continue;
        const [from, to] = [at[i]!, at[!isFull && i === 0 ? 2 : i + 1]!];
        const thick = r * (1 - i * 0.07);
        const reach = from.distanceTo(to);
        if (!isFull) {
          const bar = [thick, 0, thick * 0.9, reach * 0.85, 0, reach * 1.04];
          put(bones[i]!, "dark", turned(bar, 4), toward(from, to));
          continue;
        }
        const place = toward(from.clone().lerp(to, 0.5), to);
        put(
          bones[i]!,
          i === 1 ? "metal" : "dark",
          new CapsuleGeometry(thick, reach - thick * 0.5, 1, 6),
          place,
        );
      }
    }
  }
}

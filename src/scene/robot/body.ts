import {
  CapsuleGeometry,
  Matrix4,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
} from "three";
import {
  createMaker,
  loft,
  patch,
  toward,
  tube,
  turned,
  type Ring,
  type Stuff,
} from "@/scene/model/maker";
import type { Skin } from "@/scene/skins/base";
import { MADE } from "./surface";

// The body of a guide robot: a large round head with a dark face and two round eyes, a small body, strong arms and boots.
// The skeleton and its movements come from a file. Everything that can be seen is made here, on the bones of that file.
// All sizes are those of the file, in which the robot is 4.6 high.

/** The bones that carry something, by their names in the file. The eyes have a bone of their own, so they can close. */
export const CARRIES = [
  ...["Head", "Eyes", "Neck", "Torso", "Abdomen", "Hips"],
  ...["L", "R"].flatMap((side) =>
    [
      ...["UpperArm", "LowerArm", "Palm2", "Thumb", "Thumb2", "Index", "Index2"],
      ...["Middle1", "Middle2", "Ring1", "Ring2", "UpperLeg", "LowerLeg", "Foot"],
    ].map((bone) => `${bone}${side}`),
  ),
] as const;
/** Where the bone of the eyes is, between them. */
export const EYES = new Vector3(0, 3.55, 0.8);

/** What the pieces are made of. The colours belong to the skin, apart from `own`: that is the colour of the building. */
type Tone =
  | "shell"
  | "cap"
  | "chrome"
  | "joint"
  | "hollow"
  | "face"
  | "line"
  | "eye"
  | "own"
  | "led"
  | "mark";
const MADE_OF: Record<Tone, Stuff["part"]> = {
  shell: [0.92, 0.32, 0, 1],
  cap: [0.85, 0.16, 0, 1],
  chrome: [1, 0.14, 0, 1],
  joint: [0.75, 0.42, 0, 0.75],
  hollow: [0.2, 0.6, 0, 0.3],
  face: [0, 0.03, 0, 1],
  line: [0, 0.3, 1, 1],
  eye: [0, 0.3, 1, 1],
  own: [0, 0.3, 1, 1],
  led: [0, 0.3, 1, 1],
  mark: [0, 0.4, 0.45, 1],
};

/** Nobody sees these from some metres away. */
const FINE = new Set<Tone>(["hollow", "led", "mark"]);

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const DEGREE = Math.PI / 180;
const power = (value: number, by: number) => Math.sign(value) * Math.abs(value) ** by;

/** The head: a wide egg with slightly flat sides. Angles in degrees: to the left of the robot, and up. */
const HEAD = { middle: v(0, 3.6, 0), wide: 1.2, high: 0.93, deep: 1.04, up: 0.88, round: 0.92 };
function head(yaw: number, pitch: number, out = 0) {
  const { middle, wide, high, deep, up, round } = HEAD;
  const [y, p] = [yaw * DEGREE, pitch * DEGREE];
  const [cp, sp] = [power(Math.cos(p), up), power(Math.sin(p), up)];
  const [sy, cy] = [power(Math.sin(y), round), power(Math.cos(y), round)];
  const at = v(wide * cp * sy, high * sp, deep * cp * cy);
  return at.addScaledVector(headFaces(yaw, pitch), out).add(middle);
}
function headFaces(yaw: number, pitch: number) {
  const { wide, high, deep, up, round } = HEAD;
  const [y, p] = [yaw * DEGREE, pitch * DEGREE];
  const c = power(Math.cos(p), 2 - up);
  return v(
    (c * power(Math.sin(y), 2 - round)) / wide,
    power(Math.sin(p), 2 - up) / high,
    (c * power(Math.cos(y), 2 - round)) / deep,
  ).normalize();
}

/** The dark face: a wide field with round corners. Both numbers go from -1 to 1. */
const FACE = { wide: 66, high: 33, middle: -5, round: 0.52 };
function face(x: number, y: number, out: number) {
  const { wide, high, middle, round } = FACE;
  return head(
    wide * x * Math.sqrt(1 - (round * y * y) / 2),
    middle + high * y * Math.sqrt(1 - (round * x * x) / 2),
    out,
  );
}
function faceEdge(out: number, steps: number) {
  const sides = [
    (t: number) => face(t, -1, out),
    (t: number) => face(1, t, out),
    (t: number) => face(-t, 1, out),
    (t: number) => face(-1, -t, out),
  ];
  return sides.flatMap((side) =>
    Array.from({ length: steps }, (_, i) => side((i / steps) * 2 - 1)),
  );
}

/** The chest and the hips: how far they reach to the side and to the front at some heights. */
type Slice = [high: number, wide: number, deep: number];
const CHEST: Slice[] = [
  [1.62, 0.28, 0.24],
  [1.7, 0.4, 0.34],
  [1.85, 0.5, 0.43],
  [2.05, 0.565, 0.485],
  [2.25, 0.555, 0.48],
  [2.4, 0.47, 0.415],
  [2.52, 0.33, 0.3],
  [2.58, 0.17, 0.16],
];
const HIPS: Slice[] = [
  [1.1, 0.1, 0.09],
  [1.15, 0.26, 0.22],
  [1.26, 0.38, 0.32],
  [1.4, 0.425, 0.36],
  [1.52, 0.38, 0.33],
  [1.58, 0.27, 0.24],
];
const slices = (list: Slice[], round = 0.86): Ring[] =>
  list.map(([high, wide, deep]) => ({
    at: v(0, high, 0),
    across: v(wide, 0, 0),
    along: v(0, 0, -deep),
    round,
  }));
/** A place on such a body, by its angle from the front in degrees and its height. */
function on(list: Slice[], yaw: number, high: number, out: number, round = 0.86) {
  const i = Math.min(
    list.length - 2,
    Math.max(
      0,
      list.findLastIndex(([low]) => low <= high),
    ),
  );
  const [low, next] = [list[i]!, list[i + 1]!];
  const part = (high - low[0]) / (next[0] - low[0]);
  const [wide, deep] = [low[1] + (next[1] - low[1]) * part, low[2] + (next[2] - low[2]) * part];
  const [s, c] = [Math.sin(yaw * DEGREE), Math.cos(yaw * DEGREE)];
  return v((wide + out) * power(s, round), high, (deep + out) * power(c, round));
}

export type Rig = (bone: string) => Vector3;

/**
 * The shape of all guide robots, and for each point whether it has the colour of the building. `rig` says where the bones
 * stand. With `isFar` it has about a third of the triangles.
 */
export function robotBody(rig: Rig, look: Skin["robot"], isFar = false) {
  const maker = createMaker();
  const less = (many: number, least = 3) =>
    Math.max(least, Math.round(many * (isFar ? 0.36 : 0.68)));
  const colours: Record<Tone, string> = {
    shell: look.shell,
    cap: look.cap,
    chrome: look.chrome,
    joint: look.joints,
    hollow: look.joints,
    face: look.face,
    line: look.lines,
    eye: look.eyes,
    own: "#ffffff",
    led: look.led,
    mark: "#ffffff",
  };
  const owned: [number, number][] = [];
  let count = 0;
  const put = (
    bone: (typeof CARRIES)[number] | string,
    tone: Tone,
    piece: BufferGeometry,
    place: Matrix4 | null = null,
  ) => {
    if (isFar && FINE.has(tone)) return piece.dispose();
    const points = piece.getAttribute("position").count;
    if (tone === "own") owned.push([count, count + points]);
    count += points;
    const at = (CARRIES as readonly string[]).indexOf(bone);
    if (at < 0) throw new Error(`Nothing can be put on the bone "${bone}"`);
    maker.add(piece, place, { colour: colours[tone], part: MADE_OF[tone] }, at);
  };
  const ring = (radius: number, thick: number, sides = 5, around = 28) =>
    new TorusGeometry(radius, thick, less(sides), less(around, 8)).rotateX(Math.PI / 2);
  /** A thin line. Short straight ones need no more pieces than they have points. */
  const line = (points: Vector3[], radius = 0.016, closed = false) =>
    tube(points, radius, {
      closed,
      pieces: points.length < 4 ? points.length - 1 : Math.round(points.length * (isFar ? 1 : 1.9)),
      sides: isFar || radius < 0.015 ? 3 : 4,
    });

  /* The head. */
  const CAP = 31;
  // Under the cap nobody sees the shell.
  put(
    "Head",
    "shell",
    patch((u, w) => head(u * 360, -90 + w * (CAP + 94), 0), less(40, 12), less(16, 8)),
  );
  put(
    "Head",
    "cap",
    patch((u, w) => head(u * 360, CAP + w * w * (90 - CAP), 0.022), less(40, 12), less(6, 3)),
  );
  put(
    "Head",
    "chrome",
    line(
      Array.from({ length: 24 }, (_, i) => head(i * 15, CAP, 0.012)),
      0.026,
      true,
    ),
  );
  put(
    "Head",
    "face",
    patch((u, w) => face(u * 2 - 1, w * 2 - 1, 0.014), less(20, 8), less(10, 5)),
  );
  put("Head", "chrome", line(faceEdge(0.01, 7), 0.034, true));
  if (!isFar) {
    put("Head", "line", line(faceEdge(0.028, 7).slice(8, 20), 0.008));
    for (let i = 0; i < 4; i++) {
      const [from, to] = [
        face(-0.72, 0.78 - i * 0.075, 0.017),
        face(-0.6, 0.78 - i * 0.075, 0.017),
      ];
      put("Head", "mark", line([from, from.clone().lerp(to, 0.5), to], i ? 0.005 : 0.013));
    }
    const led = toward(face(-0.79, 0.42, 0.012), face(-0.79, 0.42, 1));
    put("Head", "led", turned([0.034, 0, 0.03, 0.012, 0, 0.018], 10), led);
  }

  const around = less(34, 12);
  for (const side of [1, -1]) {
    // The eyes look a little more ahead than the face does.
    const spot = face(0.46 * side, -0.1, 0.075);
    const looks = headFaces(FACE.wide * 0.45 * side, FACE.middle)
      .multiplyScalar(0.62)
      .add(v(0, 0.02, 0.38));
    const at = toward(spot, spot.clone().add(looks));
    const rim = [
      0.36, -0.2, 0.39, -0.05, 0.396, 0.01, 0.386, 0.055, 0.362, 0.078, 0.33, 0.068, 0.31, 0.02,
    ];
    put("Head", "chrome", turned(rim, around), at);
    put("Head", "hollow", turned([0.312, 0.022, 0.285, -0.004, 0, -0.004], around), at);
    put(
      "Head",
      "line",
      ring(0.3, 0.011, 4),
      toward(spot.clone().addScaledVector(looks, 0.012), spot.clone().add(looks)),
    );
    put(
      "Eyes",
      "eye",
      turned([0.236, 0.0, 0.225, 0.026, 0.17, 0.052, 0.09, 0.068, 0, 0.073], around),
      at,
    );

    // The ears.
    const ear = v((HEAD.wide - 0.13) * side, 3.58, -0.03);
    const out = toward(ear, ear.clone().add(v(side, -0.03, 0.02)));
    put("Head", "shell", turned([0.5, 0, 0.525, 0.1, 0.515, 0.17, 0.47, 0.215], around), out);
    put("Head", "line", turned([0.47, 0.214, 0.45, 0.226, 0.43, 0.222], around), out);
    put("Head", "chrome", turned([0.43, 0.222, 0.4, 0.232, 0.35, 0.2, 0.33, 0.16], around), out);
    put("Head", "hollow", turned([0.33, 0.16, 0.2, 0.12], around), out);
    put("Head", "chrome", turned([0.2, 0.12, 0.19, 0.17, 0.13, 0.19], less(20, 8)), out);
    put("Head", "own", turned([0.13, 0.188, 0.1, 0.2, 0, 0.205], less(20, 8)), out);
  }

  /* The neck: dark rings between two small rods. */
  for (let i = 0; i < 4; i += isFar ? 2 : 1)
    put(
      "Neck",
      "joint",
      ring(0.125 - i * 0.006, 0.036, 5, 18),
      new Matrix4().makeTranslation(0, 2.57 + i * 0.05, -0.02),
    );
  if (!isFar)
    for (const side of [1, -1])
      put(
        "Neck",
        "chrome",
        new CapsuleGeometry(0.02, 0.2, 1, 6),
        new Matrix4().makeTranslation(0.17 * side, 2.63, 0.04),
      );

  /* The chest. */
  put("Torso", "shell", loft(slices(CHEST), less(34, 12)));
  const chest = (points: [number, number][], out = 0.004) =>
    points.map(([yaw, high]) => on(CHEST, yaw, high, out));
  const collar: [number, number][] = [
    [-66, 2.47],
    [-50, 2.37],
    [-36, 2.24],
    [-22, 2.185],
    [0, 2.18],
    [22, 2.185],
    [36, 2.24],
    [50, 2.37],
    [66, 2.47],
  ];
  const belly: [number, number][] = [
    [-70, 1.66],
    [-54, 1.79],
    [-40, 1.9],
    [-24, 1.945],
    [0, 1.95],
    [24, 1.945],
    [40, 1.9],
    [54, 1.79],
    [70, 1.66],
  ];
  put(
    "Torso",
    "face",
    patch(
      (u, w) => {
        const yaw = (u * 2 - 1) * 66;
        const top = 1.945 - 0.29 * Math.max(0, (Math.abs(yaw) - 22) / 48) ** 1.15;
        return on(CHEST, yaw, 1.645 + (Math.max(top, 1.66) - 1.645) * w, 0.007);
      },
      less(16, 8),
      less(6, 3),
    ),
  );
  put("Torso", "line", line(chest(collar), 0.017));
  put("Torso", "line", line(chest(belly), 0.017));
  put(
    "Torso",
    "own",
    line(
      chest(
        [
          [-14, 2.04],
          [0, 2.04],
          [14, 2.04],
        ],
        0.006,
      ),
      0.036,
    ),
  );
  if (!isFar) {
    put(
      "Torso",
      "joint",
      line(
        chest(
          [
            [-12, 2.33],
            [0, 2.33],
            [12, 2.33],
          ],
          0.004,
        ),
        0.032,
      ),
    );
    put(
      "Torso",
      "chrome",
      line(
        chest(
          [
            [-7, 2.33],
            [0, 2.33],
            [7, 2.33],
          ],
          0.03,
        ),
        0.012,
      ),
    );
    for (let i = 0; i < 3; i++)
      put(
        "Torso",
        "mark",
        line(
          chest(
            [
              [34 + i * 3.2, 2.06],
              [34 + i * 3.2, 2.1],
              [34 + i * 3.2, 2.14],
            ],
            0.004,
          ),
          0.007,
        ),
      );
  }

  /* The waist, and the hips. */
  for (let i = 0; i < 3; i++)
    put(
      "Abdomen",
      "joint",
      loft(
        [0, 0.02, 0.075, 0.095].map((high, k) => ({
          at: v(0, 1.49 + i * 0.085 + high, 0),
          across: v((k % 3 ? 0.27 : 0.235) - i * 0.012, 0, 0),
          along: v(0, 0, -((k % 3 ? 0.24 : 0.205) - i * 0.012)),
          round: 0.7,
        })),
        less(20, 10),
        "open",
      ),
    );
  put("Hips", "shell", loft(slices(HIPS), less(30, 10)));
  const belt: [number, number][] = [
    [-74, 1.53],
    [-48, 1.5],
    [-30, 1.42],
    [-15, 1.335],
    [0, 1.32],
    [15, 1.335],
    [30, 1.42],
    [48, 1.5],
    [74, 1.53],
  ];
  put(
    "Hips",
    "line",
    line(
      belt.map(([yaw, high]) => on(HIPS, yaw, high, 0.004)),
      0.016,
    ),
  );

  for (const side of ["L", "R"] as const) limbs(side);

  function limbs(side: "L" | "R") {
    const out = side === "L" ? 1 : -1;
    const bone = (name: string) => rig(`${name}${side}`);
    const of = (name: string) => `${name}${side}`;
    const outward = (from: Vector3) => toward(from, from.clone().add(v(out, 0, 0)));

    /* The arm: a ball, a bright rod, and a strong forearm that carries the hand. */
    const [shoulder, elbow, wrist] = [bone("UpperArm"), bone("LowerArm"), bone("Palm2")];
    put(
      "Torso",
      "joint",
      turned([0.2, -0.1, 0.215, 0.02, 0.19, 0.05, 0.12, 0.04], less(22, 10)),
      outward(v(0.5 * out, shoulder.y, shoulder.z)),
    );
    put("Torso", "line", ring(0.2, 0.014, 4, 22), outward(v(0.545 * out, shoulder.y, shoulder.z)));
    const ball = shoulder.clone().add(v(0.1 * out, 0.01, 0));
    put(
      of("UpperArm"),
      "shell",
      new SphereGeometry(0.19, less(18, 8), less(12, 6)),
      new Matrix4().makeTranslation(ball),
    );
    put(
      of("UpperArm"),
      "joint",
      turned([0.11, 0, 0.105, 0.018, 0.08, 0.022, 0, 0.012], less(16, 8)),
      outward(ball.clone().add(v(0.16 * out, 0, 0))),
    );
    const rod = elbow.clone().lerp(ball, 0.08);
    put(
      of("UpperArm"),
      "chrome",
      turned([0.062, 0, 0.062, 1], less(12, 6)),
      toward(rod, ball, v(1, rod.distanceTo(ball), 1)),
    );
    put(
      of("UpperArm"),
      "joint",
      turned([0.05, 0, 0.098, 0.02, 0.098, 0.12, 0.066, 0.15], less(14, 7)),
      toward(elbow, ball),
    );
    put(
      of("LowerArm"),
      "joint",
      new SphereGeometry(0.115, less(14, 7), less(8, 5)),
      new Matrix4().makeTranslation(elbow),
    );
    const long = elbow.distanceTo(wrist);
    const arm = toward(elbow, wrist);
    const sleeve = (from: number, to: number, profile: number[], tone: Tone, by = less(22, 10)) =>
      put(
        of("LowerArm"),
        tone,
        turned(
          profile.map((value, i) => (i % 2 ? (from + (to - from) * value) * long : value)),
          by,
        ),
        arm,
      );
    sleeve(0.02, 0.13, [0.09, 0, 0.15, 0.2, 0.168, 0.7, 0.16, 1], "joint");
    sleeve(0.13, 0.21, [0.16, 0, 0.18, 0.15, 0.188, 0.85, 0.17, 1], "cap");
    sleeve(0.205, 0.235, [0.172, 0, 0.184, 0.5, 0.176, 1], "line");
    sleeve(
      0.235,
      0.9,
      [0.18, 0, 0.2, 0.05, 0.245, 0.3, 0.282, 0.62, 0.292, 0.84, 0.28, 0.96, 0.262, 1],
      "shell",
    );
    sleeve(0.8, 0.9, [0.262, 1, 0.225, 0.92, 0.12, 0.7], "hollow");
    // A dark plate on the inner side of the forearm.
    const plate = patch(
      (u, w) => {
        const part = 0.27 + w * 0.56;
        const angle = (u * 2 - 1) * (0.62 - 0.2 * w) + (out > 0 ? Math.PI : 0);
        const radius = 0.205 + 0.09 * Math.min(1, (part - 0.26) / 0.42) ** 0.75;
        return v(Math.cos(angle) * radius, part * long, Math.sin(angle) * radius);
      },
      less(8, 4),
      less(6, 4),
    );
    if (!isFar) put(of("LowerArm"), "face", plate, arm);

    /* The hand. */
    const [index, middle, last] = [bone("Index"), bone("Middle1"), bone("Ring1")];
    const across = index.clone().sub(last).normalize();
    const ahead = middle.clone().sub(wrist).normalize();
    const flat = new Vector3().crossVectors(across, ahead).normalize();
    put(
      of("Palm2"),
      "joint",
      loft(
        [-0.16, -0.08, 0.1, 0.27, 0.34].map((by, i) => ({
          at: wrist.clone().addScaledVector(ahead, by),
          across: across.clone().multiplyScalar([0.08, 0.13, 0.19, 0.18, 0.12][i]!),
          along: flat.clone().multiplyScalar(-[0.07, 0.085, 0.095, 0.08, 0.05][i]!),
          round: 0.6,
        })),
        less(14, 8),
      ),
    );
    const finger = (
      on: string,
      from: Vector3,
      to: Vector3,
      radius: number,
      tone: Tone = "joint",
    ) => {
      const reach = from.distanceTo(to);
      const middleOf = from.clone().lerp(to, 0.5);
      put(
        of(on),
        tone,
        new CapsuleGeometry(radius, reach, less(2, 1), less(8, 5)),
        toward(middleOf, to),
      );
    };
    for (const [first, second] of [
      ["Index", "Index2"],
      ["Middle1", "Middle2"],
      ["Ring1", "Ring2"],
    ] as const) {
      const [root, knuckle, tip] = [bone(first), bone(second), rig(`${second}${side}_end`)];
      finger("Palm2", root.clone().addScaledVector(ahead, -0.12), root, 0.058);
      finger(first, root, knuckle, 0.056, "face");
      finger(second, knuckle, tip, 0.05, "joint");
      if (!isFar)
        put(
          of(first),
          "line",
          ring(0.056, 0.011, 4, 12),
          toward(knuckle.clone().lerp(root, 0.22), knuckle),
        );
    }
    const [thumb, bend, end] = [bone("Thumb"), bone("Thumb2"), rig(`Thumb2${side}_end`)];
    finger("Palm2", wrist.clone().addScaledVector(ahead, 0.04), thumb, 0.06);
    finger("Thumb", thumb, bend, 0.056, "face");
    finger("Thumb2", bend, end, 0.05, "joint");

    /* The leg: a drum at the hip, a dark link, a ball for the knee, and a large boot. */
    const [hip, knee, foot] = [bone("UpperLeg"), bone("LowerLeg"), bone("Foot")];
    const drum = outward(v(hip.x - 0.06 * out, hip.y - 0.02, hip.z + 0.03));
    put(
      "Hips",
      "joint",
      turned([0.17, 0, 0.17, 0.3], less(18, 8)),
      outward(v(0.3 * out, hip.y - 0.02, hip.z + 0.03)),
    );
    put(
      of("UpperLeg"),
      "joint",
      turned([0.16, -0.17, 0.24, -0.15, 0.255, -0.1], less(26, 10)),
      drum,
    );
    put(
      of("UpperLeg"),
      "line",
      turned([0.255, -0.1, 0.268, -0.088, 0.262, -0.07], less(26, 10)),
      drum,
    );
    put(
      of("UpperLeg"),
      "shell",
      turned([0.262, -0.07, 0.285, 0, 0.28, 0.1, 0.24, 0.16, 0.2, 0.17], less(26, 10)),
      drum,
    );
    put(of("UpperLeg"), "hollow", turned([0.2, 0.17, 0.17, 0.145, 0.1, 0.14], less(20, 8)), drum);
    put(of("UpperLeg"), "chrome", turned([0.1, 0.14, 0.09, 0.165, 0, 0.17], less(16, 8)), drum);
    const [top, under] = [hip.clone().add(v(0, -0.18, 0.04)), knee.clone().add(v(0, 0.1, 0))];
    put(
      of("UpperLeg"),
      "joint",
      loft(
        [0, 0.18, 0.2, 0.4, 0.42, 0.62, 0.64, 1].map((part, i) => ({
          at: top.clone().lerp(under, part),
          across: v(0.125 - (i % 4 > 1 ? 0.022 : 0), 0, 0),
          along: v(0, 0, -(0.125 - (i % 4 > 1 ? 0.022 : 0))),
          round: 0.7,
        })),
        less(14, 8),
        "open",
      ),
    );
    const cap = knee.clone().add(v(0, -0.02, 0));
    put(
      of("LowerLeg"),
      "shell",
      new SphereGeometry(0.265, less(22, 10), less(14, 7)),
      new Matrix4().makeTranslation(cap),
    );
    const lamp = outward(cap.clone().add(v(0.225 * out, 0, 0)));
    put(
      of("LowerLeg"),
      "joint",
      turned([0.17, 0, 0.165, 0.045, 0.12, 0.055, 0.1, 0.045], less(20, 8)),
      lamp,
    );
    put(of("LowerLeg"), "own", turned([0.1, 0.044, 0.08, 0.06, 0, 0.064], less(16, 8)), lamp);
    put(
      of("LowerLeg"),
      "line",
      ring(0.262, 0.012, 4),
      new Matrix4().makeRotationX(0.55).setPosition(cap),
    );
    const ankle = v(foot.x, 0.44, foot.z + 0.15);
    put(
      of("LowerLeg"),
      "joint",
      loft(
        [0, 0.35, 0.4, 0.75, 0.8, 1].map((part, i) => ({
          at: cap
            .clone()
            .add(v(0, -0.18, -0.03))
            .lerp(ankle, part),
          across: v(0.14 - (i % 2 ? 0 : 0.02), 0, 0),
          along: v(0, 0, -(0.14 - (i % 2 ? 0 : 0.02))),
        })),
        less(14, 8),
        "open",
      ),
    );
    const boot = (
      list: [high: number, wide: number, long: number, ahead: number][],
      tone: Tone,
      round = 0.72,
    ) =>
      put(
        of("Foot"),
        tone,
        loft(
          list.map(([high, wide, deep, by]) => ({
            at: v(foot.x, high, foot.z + 0.2 + by),
            across: v(wide, 0, 0),
            along: v(0, 0, -deep),
            round,
          })),
          less(30, 10),
        ),
      );
    boot(
      [
        [0, 0.3, 0.47, 0.13],
        [0.015, 0.33, 0.5, 0.13],
        [0.07, 0.335, 0.505, 0.13],
        [0.085, 0.31, 0.48, 0.13],
      ],
      "joint",
    );
    boot(
      [
        [0.08, 0.315, 0.485, 0.13],
        [0.1, 0.345, 0.515, 0.13],
        [0.135, 0.345, 0.515, 0.13],
        [0.155, 0.32, 0.49, 0.12],
      ],
      "chrome",
    );
    boot(
      [
        [0.15, 0.318, 0.488, 0.12],
        [0.22, 0.31, 0.46, 0.1],
        [0.32, 0.28, 0.385, 0.055],
        [0.42, 0.235, 0.3, 0.015],
        [0.5, 0.185, 0.225, -0.01],
        [0.55, 0.14, 0.17, -0.02],
        [0.565, 0.11, 0.14, -0.02],
      ],
      "shell",
      0.78,
    );
    if (!isFar) {
      const nose = (x: number, high: number, by: number) => v(foot.x + x, high, foot.z + 0.2 + by);
      put(
        of("Foot"),
        "joint",
        loft(
          [0.03, 0.05, 0.12, 0.14].map((high, i) => ({
            at: nose(0, high, 0.6),
            across: v([0.13, 0.15, 0.15, 0.12][i]!, 0, 0),
            along: v(0, 0, -[0.07, 0.09, 0.09, 0.06][i]!),
            round: 0.5,
          })),
          14,
        ),
      );
      put(
        of("Foot"),
        "line",
        line(
          [
            nose(-0.2, 0.165, 0.55),
            nose(-0.1, 0.17, 0.598),
            nose(0, 0.17, 0.606),
            nose(0.1, 0.17, 0.598),
            nose(0.2, 0.165, 0.55),
          ],
          0.012,
        ),
      );
    }
  }

  const shape = maker.build(MADE, true);
  return { shape, owned };
}

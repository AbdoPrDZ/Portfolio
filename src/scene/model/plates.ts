import { BufferAttribute, BufferGeometry, Vector3 } from "three";

// Armour for figures that are made in code. A field says where the points of a body part are, and plates, bands and
// solids lie on it. Each piece finds out by itself which of its sides is the outer one, so left and right are the same.

/** A place on a body: how far around it, how far along it, and how high over it. */
export type Field = (around: number, along: number, out: number) => Vector3;

/** How far a body part reaches to its front, its back, its outer and its inner side, at a place along it. */
export type Section = readonly [
  at: number,
  front: number,
  back: number,
  out: number,
  inner: number,
];

export type Limb = {
  from: Vector3;
  /** Three directions that stand upright on each other: along it, to its front, and to its outer side. */
  along: Vector3;
  front: Vector3;
  side: Vector3;
  sections: readonly Section[];
  /** 1 for an oval, and smaller for a box with round corners. */
  round?: number;
};

const DEGREE = Math.PI / 180;
const power = (value: number, by: number) => Math.sign(value) * Math.abs(value) ** by;
const mix = (a: number, b: number, part: number) => a + (b - a) * part;

/** A soft line through the sections, without waves between them. */
function sectionAt(sections: readonly Section[], at: number): Section {
  const last = sections.length - 1;
  if (at <= sections[0]![0]) return sections[0]!;
  if (at >= sections[last]![0]) return sections[last]!;
  let i = 0;
  while (sections[i + 1]![0] < at) i++;
  const long = sections[i + 1]![0] - sections[i]![0];
  const t = (at - sections[i]![0]) / long;
  const rise = (k: number, c: number) => {
    const [a, b] = [sections[Math.max(k - 1, 0)]!, sections[Math.min(k + 1, last)]!];
    return ((b[c]! - a[c]!) / (b[0] - a[0])) * long;
  };
  const reach = (c: number) => {
    const [a, b] = [sections[i]![c]!, sections[i + 1]![c]!];
    const [t2, t3] = [t * t, t * t * t];
    return (
      a * (2 * t3 - 3 * t2 + 1) +
      rise(i, c) * (t3 - 2 * t2 + t) +
      b * (3 * t2 - 2 * t3) +
      rise(i + 1, c) * (t3 - t2)
    );
  };
  return [at, reach(1), reach(2), reach(3), reach(4)];
}

/** The field of a limb. Around it goes an angle in degrees: 0 is its front, and 90 its outer side. */
export function fieldOf({ from, along, front, side, sections, round = 1 }: Limb): Field {
  return (angle, at, out) => {
    const [, ahead, behind, outer, inner] = sectionAt(sections, at);
    const [s, c] = [Math.sin(angle * DEGREE), Math.cos(angle * DEGREE)];
    return from
      .clone()
      .addScaledVector(along, at)
      .addScaledVector(side, power(s, round) * ((s < 0 ? inner : outer) + out))
      .addScaledVector(front, power(c, round) * ((c < 0 ? behind : ahead) + out));
  };
}

/** An edge of a plate: straight, or a line that depends on how far along this edge one is, from 0 to 1. */
export type Edge = number | ((part: number) => number);
const edge = (one: Edge, part: number) => (typeof one === "number" ? one : one(part));

export type Plate = {
  around: readonly [Edge, Edge];
  along: readonly [Edge, Edge];
  /** How high it lies over the body, and how thick it is. */
  out?: number;
  thick?: number;
  /** In how many pieces it is divided, around and along. */
  steps: readonly [number, number];
  /** 2 for a round edge, 1 for a simple one, and 0 for a plate that ends as it is. */
  rolls?: 0 | 1 | 2;
  /** It goes all the way round: its two sides meet. */
  isRound?: boolean;
};

/** How far below the body the edge of a plate ends, so no light comes in under it. */
const SINKS = 0.006;

/** The lines of a plate in one direction: where each one is, and how high. */
function linesOf(steps: number, rolls: 0 | 1 | 2, thick: number, isRound = false) {
  const inner = (from: number, to: number) =>
    Array.from({ length: steps + 1 }, (_, i) => ({ t: mix(from, to, i / steps), high: thick }));
  if (isRound) return inner(0, 1).slice(0, -1);
  if (rolls === 0) return inner(0, 1);
  const sunk = (t: number) => ({ t, high: -SINKS });
  if (rolls === 1) return [sunk(0), ...inner(0.02, 0.98), sunk(1)];
  const half = (t: number) => ({ t, high: thick * 0.55 });
  return [sunk(0), half(0), ...inner(0.055, 0.945), half(1), sunk(1)];
}

export function plate(
  field: Field,
  { around, along, out = 0, thick = 0.006, steps, rolls = 2, isRound = false }: Plate,
) {
  const us = linesOf(steps[0], rolls, thick, isRound);
  const vs = linesOf(steps[1], rolls, thick);
  const at: number[] = [];
  for (const v of vs) {
    for (const u of us) {
      const angle = mix(edge(around[0], v.t), edge(around[1], v.t), u.t);
      const far = mix(edge(along[0], u.t), edge(along[1], u.t), v.t);
      at.push(...field(angle, far, out + Math.min(u.high, v.high)).toArray());
    }
  }
  const [wide, high] = [us.length, vs.length];
  const index: number[] = [];
  for (let v = 0; v + 1 < high; v++) {
    for (let u = 0; u < (isRound ? wide : wide - 1); u++) {
      const [a, b] = [v * wide + u, v * wide + ((u + 1) % wide)];
      index.push(a, b, a + wide, b, b + wide, a + wide);
    }
  }
  const middle = [
    mix(edge(around[0], 0.5), edge(around[1], 0.5), 0.5),
    mix(edge(along[0], 0.5), edge(along[1], 0.5), 0.5),
  ] as const;
  return outside(at, index, field, middle, out + thick);
}

/** The body itself between two places along it, with closed ends. */
export function solid(
  field: Field,
  { at: places, around, out = 0 }: { at: readonly number[]; around: number; out?: number },
) {
  const at: number[] = [];
  const index: number[] = [];
  const count = places.length;
  for (const far of places)
    for (let i = 0; i < around; i++) at.push(...field((i / around) * 360, far, out).toArray());
  for (let r = 0; r + 1 < count; r++) {
    for (let i = 0; i < around; i++) {
      const [a, b] = [r * around + i, r * around + ((i + 1) % around)];
      index.push(a, b, a + around, b, b + around, a + around);
    }
  }
  for (const [r, isFirst] of [
    [0, true],
    [count - 1, false],
  ] as const) {
    const middle = at.length / 3;
    const [one, other] = [field(0, places[r]!, out), field(180, places[r]!, out)];
    at.push(...one.add(other).multiplyScalar(0.5).toArray());
    for (let i = 0; i < around; i++) {
      const [a, b] = [r * around + i, r * around + ((i + 1) % around)];
      index.push(middle, isFirst ? b : a, isFirst ? a : b);
    }
  }
  return outside(at, index, field, [0, (places[0]! + places[count - 1]!) / 2], out);
}

/** A shape whose faces look away from the body. */
function outside(
  at: number[],
  index: number[],
  field: Field,
  middle: readonly [number, number],
  high: number,
) {
  const here = field(...middle, high);
  const wanted = field(...middle, high + 0.01).sub(here);
  // The triangle next to the middle says whether all of them have to be turned.
  let [best, near] = [0, Infinity];
  const point = (i: number) => new Vector3().fromArray(at, index[i]! * 3);
  for (let i = 0; i < index.length; i += 3) {
    const far = point(i)
      .add(point(i + 1))
      .add(point(i + 2))
      .multiplyScalar(1 / 3)
      .distanceTo(here);
    if (far < near) [best, near] = [i, far];
  }
  const [a, b, c] = [point(best), point(best + 1), point(best + 2)];
  if (b.sub(a).cross(c.sub(a)).dot(wanted) < 0)
    for (let i = 0; i < index.length; i += 3)
      [index[i + 1], index[i + 2]] = [index[i + 2]!, index[i + 1]!];
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

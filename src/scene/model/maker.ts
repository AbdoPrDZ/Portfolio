import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  LatheGeometry,
  Matrix3,
  Matrix4,
  Quaternion,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";

// Small tools for figures that are made in code: robots, drones and what belongs to them. Every piece says what it is
// made of, and all pieces become one shape, so a figure costs one draw call.

/** The colour of a piece, and four numbers that only its surface understands. */
export type Stuff = { colour: string; part: readonly [number, number, number, number] };

/** The bone that moves a piece, or for each point two of them and how much belongs to the first one. */
export type Bones =
  number | ((at: Vector3) => readonly [one: number, other: number, share: number]);

const Y = new Vector3(0, 1, 0);

/** Collects pieces. A bone is its place in the skeleton of the figure, if it has one. */
export function createMaker() {
  const at: number[] = [];
  const faces: number[] = [];
  const colours: number[] = [];
  const parts: number[] = [];
  const bones: [one: number, other: number, share: number][] = [];
  const index: number[] = [];
  const [point, tint, turn] = [new Vector3(), new Color(), new Matrix3()];
  return {
    get triangles() {
      return index.length / 3;
    },
    add(piece: BufferGeometry, place: Matrix4 | null, { colour, part }: Stuff, bone: Bones = 0) {
      const { position, normal } = piece.attributes;
      const first = at.length / 3;
      tint.set(colour);
      if (place) turn.getNormalMatrix(place);
      for (let i = 0; i < position!.count; i++) {
        point.fromBufferAttribute(position!, i);
        if (place) point.applyMatrix4(place);
        at.push(point.x, point.y, point.z);
        bones.push(typeof bone === "number" ? [bone, bone, 1] : [...bone(point)]);
        point.fromBufferAttribute(normal!, i);
        if (place) point.applyMatrix3(turn).normalize();
        faces.push(point.x, point.y, point.z);
        colours.push(tint.r, tint.g, tint.b);
        parts.push(...part);
      }
      const order = piece.index?.array ?? Array.from({ length: position!.count }, (_, i) => i);
      // A mirrored piece has its front on the other side.
      const isTurned = place !== null && place.determinant() < 0;
      for (let i = 0; i < order.length; i += 3) {
        const [a, b, c] = [order[i]!, order[i + 1]!, order[i + 2]!];
        index.push(first + a, first + (isTurned ? c : b), first + (isTurned ? b : c));
      }
      piece.dispose();
    },
    /** `name` is how the surface calls the four numbers. With `isMoved` the bones move it. */
    build(name: string, isMoved = false) {
      const shape = new BufferGeometry();
      const numbers = (list: number[], size: number) =>
        new BufferAttribute(new Float32Array(list), size);
      shape.setAttribute("position", numbers(at, 3));
      shape.setAttribute("normal", numbers(faces, 3));
      shape.setAttribute("color", numbers(colours, 3));
      shape.setAttribute(name, numbers(parts, 4));
      if (isMoved) {
        const [joints, weights] = [
          new Uint8Array(bones.length * 4),
          new Uint8Array(bones.length * 4),
        ];
        bones.forEach(([one, other, share], i) => {
          joints.set([one, other], i * 4);
          const own = Math.round(share * 255);
          weights.set([own, 255 - own], i * 4);
        });
        shape.setAttribute("skinIndex", new BufferAttribute(joints, 4));
        shape.setAttribute("skinWeight", new BufferAttribute(weights, 4, true));
      }
      shape.setIndex(index);
      return shape;
    },
  };
}
export type Maker = ReturnType<typeof createMaker>;

/**
 * One round of points of a body, seen along the body: its middle, and how far it reaches to both sides. With the body upright
 * and `across` to the right, `along` looks away from whoever looks at it.
 */
export type Ring = { at: Vector3; across: Vector3; along: Vector3; round?: number };

const power = (value: number, by: number) => Math.sign(value) * Math.abs(value) ** by;

/** A smooth body through rings. `round` is 1 for an oval, and smaller for a box with round corners. */
export function loft(rings: Ring[], around: number, ends: "closed" | "open" = "closed") {
  const at: number[] = [];
  const index: number[] = [];
  const point = new Vector3();
  for (const { at: middle, across, along, round = 1 } of rings) {
    for (let i = 0; i < around; i++) {
      const angle = (i / around) * Math.PI * 2;
      point
        .copy(middle)
        .addScaledVector(across, power(Math.cos(angle), round))
        .addScaledVector(along, power(Math.sin(angle), round));
      at.push(point.x, point.y, point.z);
    }
  }
  for (let r = 0; r + 1 < rings.length; r++) {
    for (let i = 0; i < around; i++) {
      const [a, b] = [r * around + i, r * around + ((i + 1) % around)];
      index.push(a, b, a + around, b, b + around, a + around);
    }
  }
  if (ends === "closed") {
    for (const [r, isFirst] of [
      [0, true],
      [rings.length - 1, false],
    ] as const) {
      const first = at.length / 3;
      at.push(...rings[r]!.at.toArray());
      for (let i = 0; i < around; i++) {
        const [a, b] = [r * around + i, r * around + ((i + 1) % around)];
        index.push(first, isFirst ? b : a, isFirst ? a : b);
      }
    }
  }
  return smooth(at, index);
}

/** A piece of a surface: `where` gives a point for two numbers from 0 to 1. */
export function patch(where: (u: number, v: number) => Vector3, wide: number, high: number) {
  const at: number[] = [];
  const index: number[] = [];
  for (let v = 0; v <= high; v++)
    for (let u = 0; u <= wide; u++) at.push(...where(u / wide, v / high).toArray());
  for (let v = 0; v < high; v++) {
    for (let u = 0; u < wide; u++) {
      const a = v * (wide + 1) + u;
      const b = a + wide + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return smooth(at, index);
}

function smooth(at: number[], index: number[]) {
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

/** A line with a thickness. */
export const tube = (
  points: Vector3[],
  radius: number,
  { closed = false, pieces = points.length * 3, sides = 5 } = {},
) => new TubeGeometry(new CatmullRomCurve3(points, closed), pieces, radius, sides, closed);

/** A round body, from its lower end to its upper one: how far from the middle and how high, in turns. */
export function turned(profile: readonly number[], around: number) {
  const points = Array.from(
    { length: profile.length / 2 },
    (_, i) => new Vector2(Math.max(profile[i * 2]!, 0), profile[i * 2 + 1]!),
  );
  return new LatheGeometry(points, around);
}

/** Puts something that stands upright on a place, so that it looks to another one. */
export function toward(from: Vector3, to: Vector3, size = new Vector3(1, 1, 1)) {
  const up = to.clone().sub(from).normalize();
  return new Matrix4().compose(from, new Quaternion().setFromUnitVectors(Y, up), size);
}

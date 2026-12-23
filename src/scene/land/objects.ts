import {
  Color,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Object3D,
} from "three";
import { plaza } from "@/city/data/plaza";
import { scatter } from "@/city/kit/flat";
import { STREET_SIZES, type StreetObject, type StreetRole } from "@/city/kit/land";
import { modelOf } from "@/scene/building/models";
import { joined, painted, shapesGeometry, type Shape } from "@/scene/paint";
import type { Skin } from "@/scene/skins/base";

/** So many different stones. */
const ROCKS = 4;

/** What is made in code: simple, and in the colours of the skin. The zero point is on the ground. */
function shapesOf(role: StreetRole, { land }: Skin): Shape[] {
  const { width } = STREET_SIZES[role];
  switch (role) {
    case "lamp":
      return [
        // A slim square mast with a flat head, and the light on its lower side.
        { at: [0, 0.02, 0], size: [0.34, 0.04, 0.34], colour: land.metal },
        { at: [0, 2.3, 0], size: [0.1, 4.56, 0.1], colour: land.metal },
        { at: [0, 4.6, 0], size: [1.24, 0.07, 0.24], colour: land.metal },
        { at: [0, 4.555, 0], size: [1.12, 0.02, 0.15], colour: land.light, shines: 1 },
      ];
    case "post":
      return [
        { at: [-width / 2 + 0.1, 1.2, 0], size: [0.1, 2.4, 0.1], colour: land.metal },
        { at: [width / 2 - 0.1, 1.2, 0], size: [0.1, 2.4, 0.1], colour: land.metal },
        { at: [0, 1.72, 0], size: [width, 1.4, 0.12], colour: land.metal },
      ];
    case "basin":
      return fountain(land);
    default:
      return [];
  }
}

/** The stone of the fountain, and a tower of turned slabs on it: the landmark that is seen from every street. */
function fountain(land: Skin["land"]): Shape[] {
  const { radius, wall, step, rim, bowl } = plaza.fountain;
  const turned = (profile: [number, number][], colour: string): Shape => ({
    is: "turned",
    round: 56,
    at: [0, 0, 0],
    size: [1, 1, 1],
    profile,
    colour,
  });
  const slabs = 13;
  const colours = land.landmark.map((colour) => new Color(colour));
  const tone = (i: number) => {
    const at = (i / (slabs - 1)) * (colours.length - 1);
    const from = Math.min(colours.length - 2, Math.floor(at));
    return `#${colours[from]!.clone()
      .lerp(colours[from + 1]!, at - from)
      .getHexString()}`;
  };
  const foot = bowl.level + 0.12;
  return [
    turned(
      [
        [radius + step, 0],
        [radius + step, rim / 2],
        [radius, rim / 2],
        [radius, rim],
        [radius - wall, rim],
        [radius - wall, rim / 2],
        [radius - wall - step, rim / 2],
        [radius - wall - step, 0.02],
      ],
      land.stone,
    ),
    turned(
      [
        [radius - wall - step, 0.02],
        [0, 0.05],
      ],
      land.pool,
    ),
    turned(
      [
        [bowl.foot, 0.05],
        [bowl.foot * 0.72, 0.7],
        [bowl.foot * 0.86, 1.05],
        [bowl.radius - 0.35, bowl.rim - 0.3],
        [bowl.radius, bowl.rim - 0.14],
        [bowl.radius, bowl.rim],
        [bowl.radius - 0.22, bowl.rim],
        [bowl.radius - 0.4, bowl.rim - 0.2],
      ],
      land.stone,
    ),
    turned(
      [
        [bowl.radius - 0.4, bowl.rim - 0.2],
        [0, bowl.rim - 0.26],
      ],
      land.pool,
    ),
    {
      is: "cylinder",
      round: 40,
      at: [0, foot - 0.2, 0],
      size: [3.6, 0.4, 3.6],
      colour: land.stone,
    },
    ...Array.from({ length: slabs }, (_, i): Shape => {
      const wide = 2.3 - (i / slabs) * 1.55;
      return {
        at: [0, foot + i * 0.76 + 0.33, 0],
        size: [wide, 0.66, wide],
        turn: [0, i * 0.19, 0],
        colour: tone(i),
      };
    }),
  ];
}

/** A stone that nobody has cut: a ball with dents, flat below. Its zero point is on the ground. */
function rock(kind: number, colour: string) {
  const random = scatter(71 + kind);
  const ball = new IcosahedronGeometry(1, 2);
  const points = ball.getAttribute("position");
  const dents = Array.from({ length: 9 }, () => ({
    to: new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
    at: 0.52 + random() * 0.34,
  }));
  const one = new Vector3();
  for (let i = 0; i < points.count; i++) {
    one.fromBufferAttribute(points, i);
    // Everything over a plane is pushed back to it: that is how stones break.
    for (const { to, at } of dents) {
      const over = one.dot(to) - at;
      if (over > 0) one.addScaledVector(to, -over * 0.92);
    }
    one.multiplyScalar(1 + 0.05 * Math.sin(one.x * 7 + kind) * Math.sin(one.z * 6 + one.y * 5));
    points.setXYZ(i, one.x * 1.15, one.y * 0.8 + 0.28, one.z * 0.95);
  }
  ball.computeVertexNormals();
  return painted(ball, { colour });
}

const UP = new Vector3(0, 1, 0);

/** Every object of a place where it stands, as one shape. `isFar`: as light as it can be from the end of a street. */
function placed(objects: StreetObject[], models: Object3D, skin: Skin, isFar: boolean) {
  const known = new Map<string, BufferGeometry>();
  const shapeOf = (role: StreetRole, kind: number) => {
    const look = skin.land.models[role];
    const isRock = role === "rock";
    const name = `${role}${isRock ? kind % ROCKS : ""}`;
    let shape = known.get(name);
    if (!shape) {
      const light = `${look?.model}-far`;
      const isLight = isFar && !!models.getObjectByName(light);
      shape = look
        ? modelOf(models, isLight ? { ...look, model: light } : look)
        : isRock
          ? rock(kind % ROCKS, skin.land.rock)
          : shapesGeometry(shapesOf(role, skin));
      known.set(name, shape);
    }
    return shape;
  };
  const parts = objects.map(({ role, at, heading, lean, size = 1, kind = 0 }) => {
    const turn = new Quaternion().setFromAxisAngle(UP, heading);
    if (lean) {
      const up = new Vector3(lean.x, lean.y, lean.z);
      turn.premultiply(new Quaternion().setFromUnitVectors(UP, up));
    }
    const scale = new Vector3(size, size, size);
    return shapeOf(role, kind)
      .clone()
      .applyMatrix4(new Matrix4().compose(new Vector3(at.x, at.y, at.z), turn, scale));
  });
  const whole = joined(parts);
  for (const shape of known.values()) shape.dispose();
  return whole;
}

/**
 * Everything that stands in a place, twice in one shape: first as it is seen from near, then as it is seen from far
 * away. `look` chooses which of the two is drawn.
 */
export function objectsGeometry(objects: StreetObject[], models: Object3D, skin: Skin) {
  const versions = [false, true].map((isFar) => placed(objects, models, skin, isFar));
  const [near, far] = versions.map(
    ({ index, attributes }) => (index ?? attributes.position!).count,
  );
  const shape = joined(versions);
  shape.computeBoundingBox();
  shape.computeBoundingSphere();
  const look = (isFar: boolean) =>
    isFar ? shape.setDrawRange(near!, far!) : shape.setDrawRange(0, near!);
  look(false);
  return { shape, look, box: shape.boundingBox! };
}

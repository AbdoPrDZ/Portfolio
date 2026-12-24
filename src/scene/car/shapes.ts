import { BufferAttribute, BufferGeometry, Color, type Mesh, type Object3D } from "three";
import type { Skin } from "@/scene/skins/base";
import { clamp } from "@/sim/space";
import { isInner, partAt, type CarPart } from "./parts";
import { CORNER, KIND, PART } from "./surface";

/** Paint of this car, mirror, light at the front, light at the back: from 0 to 1. */
const KINDS: Record<CarPart, [number, number, number, number]> = {
  paint: [1, 1, 0, 0],
  trim: [0, 0.4, 0, 0],
  lip: [0, 0.5, 0, 0],
  grille: [0, 0.1, 0, 0],
  window: [0, 1.25, 0, 0],
  metal: [0, 0.9, 0, 0],
  rim: [0, 0.6, 0, 0],
  tyre: [0, 0, 0, 0],
  caliper: [0, 0.4, 0, 0],
  headlight: [0, 0.5, 1, 0],
  taillight: [0, 0.5, 0, 1],
  signal: [0, 0.4, 0, 0],
  mirror: [0, 1.6, 0, 0],
  glass: [0, 1, 0, 0],
  leather: [0, 0.16, 0, 0],
  suede: [0, 0, 0, 0],
  soft: [0, 0.04, 0, 0],
  roof: [0, 0, 0, 0],
  carpet: [0, 0, 0, 0],
  gloss: [0, 0.5, 0, 0],
  steel: [0, 0.75, 0, 0],
  belt: [0, 0.06, 0, 0],
  stitch: [0, 0, 0, 0],
  speaker: [0, 0.1, 0, 0],
  glow: [0, 0, 0, 0],
  button: [0, 0, 0, 0],
};
/** What the shader does with some parts besides their colour. */
const kindOf = (part: CarPart) => {
  if (part === "grille" || part === "speaker" || part === "glow" || part === "button")
    return KIND[part];
  return isInner(part) ? KIND.inner : KIND.none;
};

const IN_THE_FILE = [
  "body",
  "body-far",
  "wheel",
  "wheel-far",
  "brake-front",
  "brake-rear",
  "glass",
  "glass-far",
  "door-left",
  "door-right",
  "door-left-far",
  "door-right-far",
  "steering",
  "core",
  "cabin",
] as const;
export type CarShape = (typeof IN_THE_FILE)[number] | "blur" | "shade";

/** Something soft and dark that is seen through: its strength is in the second number of each point. */
export function soft(
  points: { at: [number, number, number]; light: [number, number, number]; strong: number }[],
  index: number[],
  colour: string,
) {
  const shape = new BufferGeometry();
  const own = new Color(colour);
  const numbers = (all: number[], size: number) => new BufferAttribute(new Float32Array(all), size);
  shape.setAttribute(
    "position",
    numbers(
      points.flatMap(({ at }) => at),
      3,
    ),
  );
  shape.setAttribute(
    "normal",
    numbers(
      points.flatMap(({ light }) => light),
      3,
    ),
  );
  shape.setAttribute(
    "color",
    numbers(
      points.flatMap(() => own.toArray()),
      3,
    ),
  );
  shape.setAttribute(
    PART,
    numbers(
      points.flatMap(({ strong }) => [1, strong, 0, 1]),
      4,
    ),
  );
  shape.setAttribute(
    CORNER,
    numbers(
      points.flatMap(() => [1, 0]),
      2,
    ),
  );
  shape.setIndex(index);
  return shape;
}

/** A wheel that turns fast: its spokes become one veil. */
function blur() {
  const rings = [
    [0.045, 0],
    [0.08, 0.8],
    [0.2, 0.66],
    [0.262, 0.88],
    [0.276, 0],
  ] as const;
  const parts = 30;
  const points = rings.flatMap(([r, strong]) =>
    Array.from({ length: parts + 1 }, (_, k) => {
      const angle = (k / parts) * Math.PI * 2;
      return {
        at: [0.148, Math.cos(angle) * r, Math.sin(angle) * r] as [number, number, number],
        light: [1, 0, 0] as [number, number, number],
        strong,
      };
    }),
  );
  const index = rings.slice(1).flatMap((_, i) =>
    Array.from({ length: parts }, (_, k) => {
      const [a, b] = [i * (parts + 1) + k, (i + 1) * (parts + 1) + k];
      return [a, b, a + 1, a + 1, b, b + 1];
    }).flat(),
  );
  return soft(points, index, "#24272c");
}

/** The ground under a car gets no light from the sky. Without this shade every car seems to float. */
function shade() {
  const [across, along, half, long] = [10, 16, 1.3, 2.86];
  const points = Array.from({ length: (across + 1) * (along + 1) }, (_, i) => {
    const x = ((i % (across + 1)) / across) * 2 - 1;
    const z = (Math.floor(i / (across + 1)) / along) * 2 - 1;
    // As round at its corners as the car, and soft at its edge.
    const edge = clamp((1 - (x ** 4 + z ** 4) ** 0.25) / 0.3, 0, 1);
    return {
      at: [x * half, 0.03, z * long - 0.06] as [number, number, number],
      light: [0, 1, 0] as [number, number, number],
      strong: 0.78 * edge * edge * (3 - 2 * edge),
    };
  });
  const index = Array.from({ length: across * along }, (_, i) => {
    const a = Math.floor(i / across) * (across + 1) + (i % across);
    const b = a + across + 1;
    return [a, b, a + 1, a + 1, b, b + 1];
  }).flat();
  return soft(points, index, "#000000");
}

/** The shapes of the car with the colours of the skin. */
export function carShapes(scene: Object3D, { car }: Skin): Record<CarShape, BufferGeometry> {
  const colour = new Color();
  const shapeOf = (name: string) => {
    const mesh = scene.getObjectByName(name) as Mesh | undefined;
    if (!mesh) throw new Error(`The file of the car has no part "${name}"`);
    const { position, normal, uv } = mesh.geometry.attributes;
    const count = position!.count;
    const [places, lights] = [new Float32Array(count * 3), new Float32Array(count * 3)];
    const [colours, parts] = [new Float32Array(count * 3), new Float32Array(count * 4)];
    const corners = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      places.set([position!.getX(i), position!.getY(i), position!.getZ(i)], i * 3);
      lights.set([normal!.getX(i), normal!.getY(i), normal!.getZ(i)], i * 3);
      const part = partAt(uv!.getX(i));
      colour.set(car.parts[part]).toArray(colours, i * 3);
      parts.set(KINDS[part], i * 4);
      corners.set([uv!.getY(i), kindOf(part)], i * 2);
    }
    const shape = new BufferGeometry();
    shape.setAttribute("position", new BufferAttribute(places, 3));
    shape.setAttribute("normal", new BufferAttribute(lights, 3));
    shape.setAttribute("color", new BufferAttribute(colours, 3));
    shape.setAttribute(PART, new BufferAttribute(parts, 4));
    shape.setAttribute(CORNER, new BufferAttribute(corners, 2));
    shape.setIndex([...mesh.geometry.index!.array]);
    return shape;
  };
  const own = Object.fromEntries(IN_THE_FILE.map((name) => [name, shapeOf(name)])) as Record<
    (typeof IN_THE_FILE)[number],
    BufferGeometry
  >;
  return { ...own, blur: blur(), shade: shade() };
}

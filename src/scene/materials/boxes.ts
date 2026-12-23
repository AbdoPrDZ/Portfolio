import { BoxGeometry, Euler, Matrix4, Vector3 } from "three";
import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute } from "three";
import type { PaintedBox } from "@/scene/paint";
import { GRAIN_NAMES, GRAINS, type Grain } from "./sheet";

/** What a box is made of. */
export type Made = {
  /** A grain, or a window with a room behind it, or something that gives light. */
  grain?: Grain | "window" | "light";
  /** Added to the roughness of the grain, from -1 to 1. */
  rough?: number;
  /** 1 for metal. */
  metal?: number;
  /** How much of the relief of the grain is left: 1 is all of it. */
  relief?: number;
  /** A quarter turn: wood that stands. */
  turned?: boolean;
};
export type MadeBox = PaintedBox & Made;

/** The layers that are not in the picture. */
export const SPECIAL = { window: 254, light: 255 } as const;

const unit = new BoxGeometry(1, 1, 1);
const POINTS = unit.getAttribute("position").count;
const [AT, FACING, CORNER] = (["position", "normal", "uv"] as const).map((name) =>
  Array.from(unit.getAttribute(name).array),
) as [number[], number[], number[]];
const INDEX = Array.from(unit.getIndex()!.array);

const layerOf = (grain: NonNullable<Made["grain"]>) =>
  grain === "window" || grain === "light" ? SPECIAL[grain] : GRAIN_NAMES.indexOf(grain);

/**
 * One shape for many boxes, with everything that the fine surfaces want to know: the grain, laid in metres and going
 * on from box to box, and how far each point is from the edges of its side.
 */
export function madeBoxes(boxes: MadeBox[]) {
  const count = boxes.length * POINTS;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const rims = new Float32Array(count * 4);
  const makes = new Uint8Array(count * 4);
  const colours = new Uint16Array(count * 4);
  const alongs = new Int8Array(count * 4);
  const index = new Uint32Array(boxes.length * INDEX.length);
  const turn = new Matrix4();
  const back = new Matrix4();
  const euler = new Euler(0, 0, 0, "YXZ");
  const point = new Vector3();
  const middle = new Vector3();
  const colour = new Color();
  boxes.forEach((box, k) => {
    const { at, size, heading = 0, slope = 0, opacity = 1, shines = 0 } = box;
    const { grain = "paint", rough = 0, metal = 0, relief = 1, turned = false } = box;
    turn.makeRotationFromEuler(euler.set(slope, heading, 0));
    back.copy(turn).invert();
    // Where the middle is for somebody who looks along the box: so a wall in pieces has one grain.
    middle.set(at.x, at.y, at.z).applyMatrix4(back);
    const layer = layerOf(grain);
    const metres = grain === "window" || grain === "light" ? 1 : GRAINS[grain].metres;
    const make = [
      layer,
      (rough * 0.5 + 0.5) * 255,
      metal * 255,
      (turned ? 128 : 0) + Math.min(relief, 1.27) * 100,
    ];
    colour.set(box.colour);
    const paint = [colour.r, colour.g, colour.b, opacity - shines].map((part) => part * 65535);
    const sides = [
      [size.z, size.y],
      [size.x, size.z],
      [size.x, size.y],
    ] as const;
    const first = k * POINTS;
    for (let i = 0; i < POINTS; i++) {
      const to = first + i;
      const [x, y, z] = [AT[i * 3]! * size.x, AT[i * 3 + 1]! * size.y, AT[i * 3 + 2]! * size.z];
      point.set(x, y, z).applyMatrix4(turn);
      positions.set([point.x + at.x, point.y + at.y, point.z + at.z], to * 3);
      const [fx, fy, fz] = [FACING[i * 3]!, FACING[i * 3 + 1]!, FACING[i * 3 + 2]!];
      point.set(fx, fy, fz).applyMatrix4(turn);
      normals.set([point.x, point.y, point.z], to * 3);
      const [gx, gy, gz] = [x + middle.x, y + middle.y, z + middle.z];
      const [u, v] = fx ? [-fx * gz, gy] : fy ? [gx, -fy * gz] : [fz * gx, gy];
      uvs.set(turned ? [v / metres, -u / metres] : [u / metres, v / metres], to * 2);
      const [wide, high] = sides[Math.floor(i / 8)]!;
      const [a, b] = [CORNER[i * 2]!, CORNER[i * 2 + 1]!];
      rims.set([a * wide, b * high, (1 - a) * wide, (1 - b) * high], to * 4);
      makes.set(make, to * 4);
      // The direction in which the first number of its place on the side grows.
      point
        .set(fz + Math.abs(fy), 0, -fx)
        .applyMatrix4(turn)
        .multiplyScalar(127);
      alongs.set([point.x, point.y, point.z], to * 4);
      colours.set(paint, to * 4);
    }
    INDEX.forEach((corner, i) => (index[k * INDEX.length + i] = first + corner));
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("rim", new Float32BufferAttribute(rims, 4));
  geometry.setAttribute("along", new BufferAttribute(alongs, 4, true));
  geometry.setAttribute("make", new BufferAttribute(makes, 4, true));
  geometry.setAttribute("color", new BufferAttribute(colours, 4, true));
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

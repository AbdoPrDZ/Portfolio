import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  Vector3,
} from "three";
import type { Solid } from "@/sim/world";

/** A box of one metre: 24 points, because each side has its own. */
const unit = new BoxGeometry(1, 1, 1);
const POINTS = unit.getAttribute("position").count;
const [at, facing, onPicture] = (["position", "normal", "uv"] as const).map((name) =>
  Array.from(unit.getAttribute(name).array),
) as [number[], number[], number[]];
const corners = Array.from(unit.getIndex()!.array);
/** How many numbers of the index belong to one box: for drawing only the first boxes of a shape. */
export const PER_BOX = corners.length;

/**
 * One shape for many boxes, so they cost one draw call. The texture is laid in metres: one picture covers
 * one metre, whatever the size of the box. A building has more than a thousand boxes and is made while people
 * walk, so everything is written straight to its place.
 */
export function boxesGeometry(boxes: Pick<Solid, "at" | "size" | "heading" | "slope">[]) {
  const positions = new Float32Array(boxes.length * POINTS * 3);
  const normals = new Float32Array(boxes.length * POINTS * 3);
  const uvs = new Float32Array(boxes.length * POINTS * 2);
  const index = new Uint32Array(boxes.length * PER_BOX);
  const turn = new Matrix4();
  const euler = new Euler(0, 0, 0, "YXZ");
  const point = new Vector3();
  boxes.forEach(({ at: middle, size, heading = 0, slope = 0 }, box) => {
    turn.makeRotationFromEuler(euler.set(slope, heading, 0));
    const first = box * POINTS;
    // The six sides in the order of Three.js: two along x, two along y, two along z.
    const sides = [
      [size.z, size.y],
      [size.x, size.z],
      [size.x, size.y],
    ] as const;
    for (let i = 0; i < POINTS; i++) {
      const [x, y, z] = [i * 3, i * 3 + 1, i * 3 + 2];
      point.set(at[x]! * size.x, at[y]! * size.y, at[z]! * size.z).applyMatrix4(turn);
      positions[(first + i) * 3] = point.x + middle.x;
      positions[(first + i) * 3 + 1] = point.y + middle.y;
      positions[(first + i) * 3 + 2] = point.z + middle.z;
      point.set(facing[x]!, facing[y]!, facing[z]!).applyMatrix4(turn);
      normals[(first + i) * 3] = point.x;
      normals[(first + i) * 3 + 1] = point.y;
      normals[(first + i) * 3 + 2] = point.z;
      const [u, v] = sides[Math.floor(i / 8)]!;
      uvs[(first + i) * 2] = onPicture[i * 2]! * u;
      uvs[(first + i) * 2 + 1] = onPicture[i * 2 + 1]! * v;
    }
    corners.forEach((corner, i) => (index[box * PER_BOX + i] = first + corner));
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

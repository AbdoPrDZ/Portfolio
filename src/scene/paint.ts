import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  SphereGeometry,
  Uint16BufferAttribute,
  Vector2,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Solid } from "@/sim/world";
import { place } from "@/sim/space";
import { boxesGeometry } from "./boxes";

// Things that never move apart are one shape with the colours in its points. So a whole floor costs one draw
// call, whatever stands on it.

export type Paint = {
  colour: string;
  /** Below 1 it can be seen through. Only the surface `clear` shows it. */
  opacity?: number;
  /** How much it shines at night, from 0 to 1. Every other surface shows it. */
  shines?: number;
};

const FULL = 65535;

function paintOf({ colour, opacity = 1, shines = 0 }: Paint) {
  const { r, g, b } = new Color(colour);
  return [r, g, b, opacity - shines].map((part) => Math.round(part * FULL));
}

/** One colour for each group of points, one group after another. */
function fill(geometry: BufferGeometry, paints: Paint[]) {
  const { count } = geometry.getAttribute("position");
  const each = count / paints.length;
  const colours = new Uint16Array(count * 4);
  paints.forEach((paint, k) => {
    const colour = paintOf(paint);
    for (let i = k * each; i < (k + 1) * each; i++) colours.set(colour, i * 4);
  });
  geometry.setAttribute("color", new Uint16BufferAttribute(colours, 4, true));
}

/** A shape in one colour, ready to be joined with others. */
export function painted(geometry: BufferGeometry, paint: Paint) {
  geometry.deleteAttribute("uv");
  fill(geometry, [paint]);
  return geometry;
}

/**
 * The same shape with plain numbers, whatever the file it comes from used, and with its places in the picture. The
 * colours it had stay, or it gets one.
 */
export function plain(geometry: BufferGeometry, paint?: Paint) {
  const made = new BufferGeometry();
  const { position, normal, color, uv } = geometry.attributes;
  const numbers = (from: typeof position) =>
    Array.from({ length: from!.count }, (_, i) => [
      from!.getX(i),
      from!.getY(i),
      from!.getZ(i),
    ]).flat();
  made.setAttribute("position", new Float32BufferAttribute(numbers(position), 3));
  made.setAttribute("normal", new Float32BufferAttribute(numbers(normal), 3));
  const colours = new Uint16Array(position!.count * 4).fill(FULL);
  if (color) {
    for (let i = 0; i < color.count; i++) {
      const rgb = [color.getX(i), color.getY(i), color.getZ(i)];
      colours.set(
        rgb.map((part) => Math.round(part * FULL)),
        i * 4,
      );
    }
  }
  made.setAttribute("color", new Uint16BufferAttribute(colours, 4, true));
  if (paint) fill(made, [paint]);
  if (uv) {
    const pairs = Array.from({ length: uv.count }, (_, i) => [uv.getX(i), uv.getY(i)]).flat();
    made.setAttribute("uv", new Float32BufferAttribute(pairs, 2));
  }
  made.setIndex(geometry.index ? [...geometry.index.array] : null);
  return made;
}

/** One shape out of many. The parts are not needed any more after it. */
export function joined(parts: BufferGeometry[]) {
  if (!parts.length) return new BufferGeometry();
  // What has no place in a picture looks at its corner, which is white.
  if (parts.some((part) => part.hasAttribute("uv"))) {
    for (const part of parts) {
      if (part.hasAttribute("uv")) continue;
      const count = part.getAttribute("position").count;
      part.setAttribute("uv", new Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
  }
  for (const part of parts) {
    if (part.index) continue;
    part.setIndex(Array.from({ length: part.getAttribute("position").count }, (_, i) => i));
  }
  const whole = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return whole;
}

export type PaintedBox = Pick<Solid, "at" | "size" | "heading" | "slope"> & Paint;

export function paintedBoxes(boxes: PaintedBox[]) {
  const geometry = boxesGeometry(boxes);
  geometry.deleteAttribute("uv");
  if (boxes.length) fill(geometry, boxes);
  return geometry;
}

/** A simple shape around its middle. `turn` is around x, then z, then y. */
export type Shape = {
  is?: "box" | "cylinder" | "ball" | "turned";
  at: [number, number, number];
  /** Of a cylinder: width, height and depth. */
  size: [number, number, number];
  turn?: [number, number, number];
  /** Points around a cylinder or a ball. */
  round?: number;
  /** Of something turned: how far from the middle and how high, from its foot on. Its edges are sharp. */
  profile?: [number, number][];
} & Paint;

export function shapesGeometry(shapes: Shape[]) {
  return joined(
    shapes.map(({ is = "box", at, size, turn, round = 24, profile = [], ...paint }) => {
      const part =
        is === "box"
          ? new BoxGeometry(...size)
          : is === "ball"
            ? new SphereGeometry(0.5, round, Math.round(round * 0.7)).scale(...size)
            : is === "turned"
              ? joined(
                  profile.slice(1).map(([r, y], i) => {
                    const [r0, y0] = profile[i]!;
                    return new LatheGeometry([new Vector2(r0, y0), new Vector2(r, y)], round);
                  }),
                )
              : new CylinderGeometry(0.5, 0.5, 1, round).scale(...size);
      if (turn) part.rotateX(turn[0]).rotateZ(turn[2]).rotateY(turn[1]);
      return painted(part.translate(...at), paint);
    }),
  );
}

/** Shapes that belong to something else, where that stands. */
export function placed(
  shapes: Shape[],
  origin: { x: number; y: number; z: number },
  heading: number,
): Shape[] {
  return shapes.map((shape) => {
    const [x, y, z] = shape.at;
    const at = place({ x, y, z }, origin, heading);
    const [a, b, c] = shape.turn ?? [0, 0, 0];
    return { ...shape, at: [at.x, at.y, at.z], turn: [a, b + heading, c] };
  });
}

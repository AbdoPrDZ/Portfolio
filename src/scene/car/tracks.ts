import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DynamicDrawUsage,
  Mesh,
  OneFactor,
  ShaderMaterial,
  SrcColorFactor,
  ZeroFactor,
} from "three";
import { clamp, type Vec3 } from "@/sim/space";

/** So many pieces are on the ground at most. A new one takes the place of the oldest. */
const PIECES = 2400;
/** Seconds until a mark is gone. */
const LASTS = 26;
/** Metres over the ground. */
const LIFT = 0.018;

/**
 * They only make the ground darker, so they are right in the sun, in the shadow and at night. What rubber does to a
 * street, and what a wheel does to grass, are two colours.
 */
export const trackSurface = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -2,
  blending: CustomBlending,
  blendSrc: ZeroFactor,
  blendDst: SrcColorFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
  uniforms: { uNow: { value: 0 }, uLast: { value: 0 } },
  vertexShader: /* glsl */ `
    /** When it was made, how strong it is, from -1 to 1 where it is across the wheel, and 1 on grass. */
    attribute vec4 mark;
    /** Its number, and the metres since the wheel began. */
    attribute vec2 made;
    uniform float uNow; uniform float uLast;
    varying vec3 vMark; varying float vStrong; varying float vAway;
    void main() {
      vec4 seen = viewMatrix * vec4(position, 1.0);
      vAway = -seen.z;
      vMark = vec3(mark.z, made.y, mark.w);
      float age = uNow - mark.x;
      vStrong = mark.y * (1.0 - smoothstep(${(LASTS * 0.45).toFixed(1)}, ${LASTS.toFixed(1)}, age))
        * (1.0 - smoothstep(${(PIECES * 0.75).toFixed(1)}, ${PIECES.toFixed(1)}, uLast - made.x));
      gl_Position = projectionMatrix * seen;
      // What is gone costs nothing.
      if (vStrong <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vMark; varying float vStrong; varying float vAway;
    float random(vec2 at) { return fract(sin(dot(at, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      float across = abs(vMark.x);
      // The shoulders of a tyre press more, and rubber stays in thin threads.
      float strong = vStrong * smoothstep(1.0, 0.72, across) * (0.7 + 0.3 * smoothstep(0.1, 0.7, across));
      float thread = random(vec2(floor(vMark.x * 9.0), floor(vMark.y * 1.3)));
      float grain = random(floor(vec2(vMark.x * 16.0, vMark.y * 22.0)));
      float close = 1.0 - smoothstep(12.0, 34.0, vAway);
      strong *= 1.0 - close * (thread * 0.28 + grain * 0.16);
      strong *= 1.0 - smoothstep(70.0, 130.0, vAway);
      vec3 colour = mix(vec3(0.17, 0.17, 0.19), vec3(0.5, 0.36, 0.24), vMark.z);
      gl_FragColor = vec4(mix(vec3(1.0), colour, clamp(strong, 0.0, 1.0)), 1.0);
    }`,
});

type Edge = { left: Vec3; right: Vec3; strong: number; run: number; grass: number };

/** The way of every wheel, in one draw call. */
export function createTracks(heightAt: (x: number, z: number) => number) {
  const shape = new BufferGeometry();
  const dynamic = (size: number) => {
    const numbers = new BufferAttribute(new Float32Array(PIECES * 4 * size), size);
    return numbers.setUsage(DynamicDrawUsage);
  };
  const [position, mark, made] = [dynamic(3), dynamic(4), dynamic(2)];
  shape.setAttribute("position", position);
  shape.setAttribute("mark", mark);
  shape.setAttribute("made", made);
  const index = new Uint16Array(PIECES * 6);
  for (let i = 0; i < PIECES; i++) {
    const at = i * 4;
    index.set([at, at + 1, at + 2, at + 2, at + 1, at + 3], i * 6);
  }
  shape.setIndex(new BufferAttribute(index, 1));
  const mesh = new Mesh(shape, trackSurface);
  mesh.name = "tracks";
  mesh.frustumCulled = false;
  // Under the glass and the shade of the cars.
  mesh.renderOrder = -1;
  const { uNow, uLast } = trackSurface.uniforms as Record<"uNow" | "uLast", { value: number }>;
  let count = 0;
  let latest = -LASTS;

  function put(from: Edge, to: Edge) {
    const at = (count % PIECES) * 4;
    count += 1;
    for (const [i, { edge, side }] of [
      { edge: from, side: 1 },
      { edge: from, side: -1 },
      { edge: to, side: 1 },
      { edge: to, side: -1 },
    ].entries()) {
      const { x, y, z } = side > 0 ? edge.left : edge.right;
      position.setXYZ(at + i, x, y, z);
      mark.setXYZW(at + i, uNow.value, edge.strong, side, edge.grass);
      made.setXY(at + i, count, edge.run);
    }
    for (const attribute of [position, mark, made]) {
      attribute.addUpdateRange(at * attribute.itemSize, 4 * attribute.itemSize);
      attribute.needsUpdate = true;
    }
    uLast.value = count;
    latest = uNow.value;
  }

  /** One wheel. It draws a new piece when it has rolled far enough. */
  function wheel(width: number) {
    let last: (Edge & { at: Vec3 }) | null = null;
    return (at: Vec3, strong: number, isPaved: boolean) => {
      if (strong < 0.04 && !last) return;
      const [dx, dz] = [at.x - (last?.at.x ?? at.x), at.z - (last?.at.z ?? at.z)];
      const far = Math.hypot(dx, dz);
      if (last && far < (isPaved ? 0.3 : 0.55)) return;
      // Far away at once: somebody put the car there.
      if (far > 3) last = null;
      const along = last ? { x: dx / far, z: dz / far } : { x: 0, z: 0 };
      const edge = (side: number) => {
        const [x, z] = [at.x + along.z * width * side, at.z - along.x * width * side];
        return { x, y: heightAt(x, z) + LIFT, z };
      };
      const now = {
        at,
        left: edge(1),
        right: edge(-1),
        strong: last ? clamp(strong, 0, 1) : 0,
        run: (last?.run ?? 0) + far,
        grass: isPaved ? 0 : 1,
      };
      if (last) {
        // The first piece knows only now in which direction the wheel goes.
        if (last.left.x === last.right.x && last.left.z === last.right.z) {
          const { x, y, z } = last.at;
          const [ax, az] = [along.z * width, -along.x * width];
          last.left = { x: x + ax, y, z: z + az };
          last.right = { x: x - ax, y, z: z - az };
        }
        put(last, now);
      }
      last = strong < 0.04 ? null : now;
    };
  }

  return {
    mesh,
    wheel,
    /** Before the wheels of each picture. */
    frame(seconds: number) {
      uNow.value += seconds;
    },
    /** Whether any mark is still to be seen. */
    get isEmpty() {
      return uNow.value > latest + LASTS;
    },
    dispose() {
      shape.dispose();
    },
  };
}

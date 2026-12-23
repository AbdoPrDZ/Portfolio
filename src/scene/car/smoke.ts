import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DynamicDrawUsage,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Points,
  ShaderMaterial,
} from "three";
import { air, OPEN_LIGHT } from "@/scene/sky/air";
import type { Vec3 } from "@/sim/space";

/** The first ones belong to the flames, and stay at the car. All others fly for a while. */
export const FLAMES = 14;
const PUFFS = 84;

/** The middle of a new cloud is so high over the ground, in metres. */
export const STARTS = 0.22;

export type Puff = {
  at: Vec3;
  /** Metres per second at the start. The air stops it soon. */
  flight: Vec3;
  seconds: number;
  /** In metres. It grows. */
  size: number;
  thick: number;
  colour: readonly [number, number, number];
};

/** Smoke and dust have the light of the day. Flames give light themselves: they add to what is behind them. */
export const smokeSurface = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
  uniforms: { ...air.uniforms, uNow: { value: 0 }, uHalf: { value: 400 } },
  vertexShader: /* glsl */ `
    attribute vec3 flight;
    /** When it began, the seconds that it lasts, its size in metres, and how thick it is. */
    attribute vec4 puff;
    /** Its colour, and 1 for a flame. */
    attribute vec4 tint;
    uniform float uNow; uniform float uHalf; uniform mat4 uFarMatrix;
    varying float vThick; varying vec4 vTint; varying vec3 vShade; varying float vSeed;
    /** How high its middle is, and how large it is, in metres. */
    varying vec2 vHigh;
    void main() {
      float age = uNow - puff.x;
      float part = age / max(puff.y, 0.001);
      vTint = tint;
      vSeed = fract(puff.x * 7.31 + position.x * 0.37) * 6.28;
      if (puff.w <= 0.0 || part < 0.0 || part >= 1.0) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = 0.0;
        return;
      }
      float isSmoke = 1.0 - tint.a;
      float size = puff.z * mix(1.0, 0.62 + 1.2 * sqrt(part), isSmoke);
      vec3 at = position + isSmoke * (flight * (1.0 - exp(-age * 2.4)) / 2.4 + vec3(0.0, age * 0.3 + size * part * 0.2, 0.0));
      vHigh = vec2(at.y - position.y + ${STARTS.toFixed(2)}, size);
      vThick = puff.w * mix(1.0, smoothstep(0.0, 0.1, part) * pow(1.0 - part, 1.25), isSmoke);
      vShade = (uFarMatrix * vec4(at, 1.0)).xyz;
      vec4 seen = viewMatrix * vec4(at, 1.0);
      // Close to the eye it would only be a grey curtain.
      vThick *= smoothstep(1.0, 3.6, -seen.z);
      gl_Position = projectionMatrix * seen;
      gl_PointSize = min(320.0, size * projectionMatrix[1][1] * uHalf / gl_Position.w);
    }`,
  fragmentShader: /* glsl */ `
    ${OPEN_LIGHT}
    varying float vThick; varying vec4 vTint; varying vec3 vShade; varying float vSeed; varying vec2 vHigh;
    void main() {
      vec2 at = gl_PointCoord - 0.5;
      float from = length(at) * 2.0;
      if (from >= 1.0) discard;
      if (vTint.a > 0.5) {
        float heart = pow(1.0 - from, 2.2);
        gl_FragColor = vec4(mix(vTint.rgb, vec3(0.9, 0.98, 1.0), heart * 0.75) * heart * vThick, 0.0);
        return;
      }
      // No cloud is round.
      float curls = sin(at.x * 9.0 + vSeed) * sin(at.y * 8.0 - vSeed * 1.7) + 0.5 * sin(at.x * 19.0 - at.y * 15.0 + vSeed * 3.0);
      float thick = smoothstep(1.0, 0.1, from + curls * 0.17) * smoothstep(1.0, 0.75, from) * vThick;
      // It gets thin toward the ground: otherwise the ground would cut it off in a straight line.
      thick *= smoothstep(-0.02, 0.42, vHigh.x - at.y * vHigh.y);
      if (thick < 0.004) discard;
      vec3 colour = lit(vTint.rgb * 1.25, 0.9, sunAt(vShade));
      gl_FragColor = vec4(colour * thick, thick);
    }`,
});

/** What the wheels blow into the air, and the flames of a boost: all in one draw call. */
export function createSmoke() {
  const count = FLAMES + PUFFS;
  const shape = new BufferGeometry();
  const dynamic = (size: number) =>
    new BufferAttribute(new Float32Array(count * size), size).setUsage(DynamicDrawUsage);
  const all = { position: dynamic(3), flight: dynamic(3), puff: dynamic(4), tint: dynamic(4) };
  for (const [name, attribute] of Object.entries(all)) shape.setAttribute(name, attribute);
  const points = new Points(shape, smokeSurface);
  points.name = "smoke";
  points.frustumCulled = false;
  points.renderOrder = 4;
  const { uNow, uHalf } = smokeSurface.uniforms as Record<"uNow" | "uHalf", { value: number }>;
  let next = 0;
  /** When the last one is gone. */
  let until = 0;

  function put(i: number, { at, flight, seconds, size, thick, colour }: Puff, isFlame: boolean) {
    all.position.setXYZ(i, at.x, at.y, at.z);
    all.flight.setXYZ(i, flight.x, flight.y, flight.z);
    all.puff.setXYZW(i, uNow.value, seconds, size, thick);
    all.tint.setXYZW(i, colour[0], colour[1], colour[2], isFlame ? 1 : 0);
    for (const attribute of Object.values(all)) attribute.needsUpdate = true;
    until = Math.max(until, uNow.value + seconds);
  }

  return {
    points,
    frame(seconds: number, half: number) {
      uNow.value += seconds;
      uHalf.value = half;
    },
    blow(puff: Puff) {
      put(FLAMES + (next++ % PUFFS), puff, false);
    },
    /** A flame lasts for this one picture. */
    burn(i: number, flame: Pick<Puff, "at" | "size" | "thick" | "colour">) {
      put(i, { ...flame, flight: { x: 0, y: 0, z: 0 }, seconds: 1 }, true);
    },
    get isEmpty() {
      return uNow.value > until;
    },
    /** All flames are out. */
    quench() {
      for (let i = 0; i < FLAMES; i++) all.puff.setW(i, 0);
      all.puff.needsUpdate = true;
    },
    dispose() {
      shape.dispose();
    },
  };
}

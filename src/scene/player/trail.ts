import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  OneFactor,
  ShaderMaterial,
  Vector3,
  type Object3D,
} from "three";
import { isCalm } from "@/scene/motion";
import { air, SKY } from "@/scene/sky/air";
import { PEOPLE } from "@/sim/people";
import { clamp, type Vec3 } from "@/sim/space";
import { finder } from "./bones";

// The light that stays behind somebody at the second speed: thin ribbons from their shoulders, hips and feet, and their
// reflection on the ground. All of it is one draw call.

/** A ribbon from a bone: how wide it is, how much it shines, and how far behind them it ends, in metres. */
const RIBBONS = [
  { bone: "spine003", side: 0, wide: 0.3, bright: 0.34, long: 5.2 },
  { bone: "upper_armL", side: 0, wide: 0.075, bright: 0.85, long: 4.6 },
  { bone: "upper_armR", side: 0, wide: 0.075, bright: 0.85, long: 4.6 },
  { bone: "hips", side: 0.16, wide: 0.1, bright: 0.6, long: 4 },
  { bone: "hips", side: -0.16, wide: 0.1, bright: 0.6, long: 4 },
  { bone: "footL", side: 0, wide: 0.12, bright: 1.15, long: 5.6 },
  { bone: "footR", side: 0, wide: 0.12, bright: 1.15, long: 5.6 },
] as const;
/** What the ribbons give to the ground, and how high over it that lies so that the two never meet. */
const FLOOR = { wide: 1.25, long: 9, high: 0.035 };
/** Metres between two places that are remembered, and how many of them. */
const EVERY = 0.42;
const KEEPS = 24;
/** A longer way than this between two pictures is a teleport. */
const JUMP = 4;
/** Pictures at the start in which it is drawn without any light, so its program is ready. */
const FIRST = 4;

const LANES = RIBBONS.length + 1;

export const trailSurface = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: DoubleSide,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneFactor,
  uniforms: { ...air.uniforms, uShines: { value: 0 }, uRan: { value: 0 } },
  vertexShader: /* glsl */ `
    /** The direction of the ribbon at this place. */
    attribute vec3 goes;
    /** To which side of the middle, half its width, how much of its length is behind it, and how bright it is. */
    attribute vec4 lane;
    /** 1 for the light on the ground, and metres on the way. */
    attribute vec2 kind;
    varying vec4 vLane; varying vec2 vKind; varying float vNear;
    void main() {
      vLane = lane; vKind = kind;
      vec3 toEye = cameraPosition - position;
      vNear = length(toEye);
      vec3 across = kind.x > 0.5 ? cross(vec3(0.0, 1.0, 0.0), goes) : cross(goes, toEye);
      // Who looks along a ribbon still sees how wide it is.
      float wide = length(across);
      across = wide > 0.001 ? across / wide : vec3(1.0, 0.0, 0.0);
      vec3 at = position + across * lane.x * lane.y * mix(1.0, 0.35, kind.x > 0.5 ? 0.0 : lane.z);
      gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    ${SKY}
    uniform float uShines; uniform float uRan; uniform float uNight;
    varying vec4 vLane; varying vec2 vKind; varying float vNear;
    float random(float at) { return fract(sin(at * 91.345) * 47453.5453); }
    void main() {
      float from = abs(vLane.x);
      float left = 1.0 - vLane.z;
      float bright = left * left * vLane.w * uShines;
      // Close to the eye it would only be a blue curtain.
      bright *= smoothstep(0.9, 3.4, vNear);
      vec3 colour;
      if (vKind.x > 0.5) {
        // On the ground: wide and soft, with a brighter line under each foot.
        float soft = (1.0 - from) * (1.0 - from);
        float lines = exp(-pow((from - 0.16) * 13.0, 2.0));
        colour = vec3(0.03, 0.26, 1.0) * soft * 0.62 + vec3(0.2, 0.75, 1.0) * lines * 0.42;
        // It begins softly: under somebody in the air one sees its end.
        colour *= mix(1.0, 0.72, uNight) * smoothstep(0.0, 0.07, vLane.z);
      } else {
        // Threads of light that stay where they are, while somebody runs away from them.
        float thread = random(floor((vLane.x + 1.0) * 3.5) + floor(vKind.y * 1.7) * 7.0);
        float heart = pow(1.0 - from, 2.6);
        float edge = 1.0 - smoothstep(0.55, 1.0, from);
        colour = mix(vec3(0.02, 0.22, 1.0), vec3(0.45, 0.95, 1.0), heart) * (edge * (0.45 + 0.55 * thread) + heart * 0.8);
      }
      gl_FragColor = vec4(colour * bright, 0.0);
    }`,
});

/** One place on the way: where each ribbon was, and the ground under it. */
type Place = { spots: Float32Array; run: number };

export function createTrail(figure: Object3D) {
  const find = finder(figure);
  const bones = RIBBONS.map(({ bone }) => find(bone));
  const shape = new BufferGeometry();
  const corners = LANES * KEEPS * 2;
  const dynamic = (size: number) =>
    new BufferAttribute(new Float32Array(corners * size), size).setUsage(DynamicDrawUsage);
  const all = { position: dynamic(3), goes: dynamic(3), lane: dynamic(4), kind: dynamic(2) };
  for (const [name, attribute] of Object.entries(all)) shape.setAttribute(name, attribute);
  const index: number[] = [];
  for (let lane = 0; lane < LANES; lane++)
    for (let i = 0; i < KEEPS - 1; i++) {
      const at = (lane * KEEPS + i) * 2;
      index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
    }
  shape.setIndex(index);
  const mesh = new Mesh(shape, trailSurface);
  mesh.name = "trail";
  mesh.frustumCulled = false;
  // After the water and before the smoke.
  mesh.renderOrder = 4;

  const { uShines, uRan } = trailSurface.uniforms as Record<"uShines" | "uRan", { value: number }>;
  /** The newest first. The first one is where they are now. */
  let places: Place[] = [];
  let run = 0;
  let drawn = 0;
  const last = new Vector3();
  const spot = new Vector3();

  function now(at: Vec3, side: Vec3, ground: (x: number, z: number) => number): Place {
    const spots = new Float32Array(LANES * 3);
    RIBBONS.forEach((ribbon, i) => {
      bones[i]!.getWorldPosition(spot);
      const by = ribbon.side * PEOPLE;
      spots.set([spot.x + side.x * by, spot.y, spot.z + side.z * by], i * 3);
    });
    spots.set([at.x, ground(at.x, at.z) + FLOOR.high, at.z], RIBBONS.length * 3);
    return { spots, run };
  }

  function draw() {
    for (let lane = 0; lane < LANES; lane++) {
      const own = RIBBONS[lane];
      const { wide, long } = own ?? FLOOR;
      const bright = own?.bright ?? 1;
      for (let i = 0; i < KEEPS; i++) {
        const here = places[Math.min(i, places.length - 1)]!;
        const [a, b] = [
          places[Math.min(Math.max(0, i - 1), places.length - 1)]!,
          places[Math.min(i + 1, places.length - 1)]!,
        ];
        const at = lane * 3;
        const goes = [0, 1, 2].map((k) => a.spots[at + k]! - b.spots[at + k]!);
        const size = Math.hypot(...goes) || 1;
        const behind = clamp((run - here.run) / long, 0, 1);
        for (const side of [0, 1]) {
          const corner = (lane * KEEPS + i) * 2 + side;
          all.position.setXYZ(corner, here.spots[at]!, here.spots[at + 1]!, here.spots[at + 2]!);
          all.goes.setXYZ(corner, goes[0]! / size, goes[1]! / size, goes[2]! / size);
          all.lane.setXYZW(corner, side ? 1 : -1, wide * PEOPLE, behind, bright);
          all.kind.setXY(corner, own ? 0 : 1, here.run);
        }
      }
    }
    for (const attribute of Object.values(all)) attribute.needsUpdate = true;
  }

  return {
    mesh,
    /** `shines` is how much light there is, from 0 to 1, and `side` the direction to their left. */
    frame(
      at: Vec3,
      side: Vec3,
      shines: number,
      ground: (x: number, z: number) => number,
      isSeen: boolean,
    ) {
      drawn += 1;
      const is = shines > 0.01;
      mesh.visible = drawn <= FIRST || is;
      uShines.value = is ? shines * (isCalm() ? 0.45 : 1) : 0;
      if (!is) {
        places = [];
        return;
      }
      if (!isSeen) figure.parent?.updateWorldMatrix(true, true);
      const far = places.length ? Math.hypot(at.x - last.x, at.y - last.y, at.z - last.z) : 0;
      if (far > JUMP) places = [];
      run += far;
      uRan.value = run;
      last.set(at.x, at.y, at.z);
      const here = now(at, side, ground);
      const before = places[1];
      // The first place goes with them, until it is far enough from the second one to stay.
      if (before && run - before.run < EVERY) places[0] = here;
      else places = [here, ...places].slice(0, KEEPS);
      draw();
    },
    /** Nothing of it stays, for example when they got into a car. */
    hide() {
      mesh.visible = false;
      places = [];
    },
    dispose() {
      shape.dispose();
    },
  };
}

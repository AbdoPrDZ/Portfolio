import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector3,
} from "three";
import { hasEffects, isCalm } from "@/scene/motion";
import { air, SKY } from "@/scene/sky/air";
import { clamp, type Vec3 } from "@/sim/space";

// The light that stays behind something fast: thin ribbons from some of its places, and their reflection on the ground.
// All of one thing is one draw call. The visitor has one, and so have the car and the drone that they drive. It is blue,
// and orange at the highest speed.

/** How wide a ribbon is, how much it shines, and how far behind it ends, in metres. `red` is 0 for blue and 1 for red. */
export type Ribbon = { wide: number; bright: number; long: number; red?: number };
/** What the ribbons give to the ground. Two brighter lines lie at `lines` of its half width, from 0 to 1. */
export type Floor = { wide: number; long: number; lines: number };
/** `hot` is 0 for blue and 1 for orange, `stretch` how much longer everything is, and `floor` what the ground gets. */
export type Look = { hot?: number; stretch?: number; floor?: number };

/** So high over the ground the reflection lies, so that the two never meet. */
const HIGH = 0.035;
/** So many places are remembered. */
const KEEPS = 24;
/** A longer way than this between two pictures is a teleport. */
const JUMP = 10;
/** Pictures at the start in which it is drawn without any light, so its program is ready. */
const FIRST = 4;

export const trailSurface = (lines: number) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    uniforms: { ...air.uniforms, uShines: { value: 0 }, uLines: { value: lines } },
    vertexShader: /* glsl */ `
    /** The direction of the ribbon at this place. */
    attribute vec3 goes;
    /** To which side of the middle, half its width, how much of its length is behind it, and how bright it is. */
    attribute vec4 lane;
    /** 1 for the light on the ground, metres on the way, how red it is, and how orange. */
    attribute vec4 kind;
    varying vec4 vLane; varying vec4 vKind; varying float vNear;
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
    uniform float uShines; uniform float uLines; uniform float uNight;
    varying vec4 vLane; varying vec4 vKind; varying float vNear;
    float random(float at) { return fract(sin(at * 91.345) * 47453.5453); }
    void main() {
      float from = abs(vLane.x);
      float left = 1.0 - vLane.z;
      float bright = left * left * vLane.w * uShines;
      // Close to the eye it would only be a blue curtain.
      bright *= smoothstep(0.9, 3.4, vNear);
      vec3 colour;
      if (vKind.x > 0.5) {
        // On the ground: wide and soft, with a brighter line under each foot or wheel.
        float soft = (1.0 - from) * (1.0 - from);
        float lines = exp(-pow((from - uLines) * 13.0, 2.0));
        colour = mix(vec3(0.03, 0.26, 1.0), vec3(1.0, 0.2, 0.0), vKind.w) * soft * 0.62
          + mix(vec3(0.2, 0.75, 1.0), vec3(1.0, 0.42, 0.08), vKind.w) * lines * 0.42;
        // It begins softly: under somebody in the air one sees its end.
        colour *= mix(1.0, 0.72, uNight) * smoothstep(0.0, 0.07, vLane.z);
      } else {
        // Threads of light that stay where they are, while somebody runs away from them.
        float thread = random(floor((vLane.x + 1.0) * 3.5) + floor(vKind.y * 1.7) * 7.0);
        float heart = pow(1.0 - from, 2.6);
        float edge = 1.0 - smoothstep(0.55, 1.0, from);
        vec3 glow = mix(mix(vec3(0.02, 0.22, 1.0), vec3(1.0, 0.16, 0.0), vKind.w), vec3(1.0, 0.03, 0.02), vKind.z);
        vec3 core = mix(mix(vec3(0.45, 0.95, 1.0), vec3(1.0, 0.46, 0.1), vKind.w), vec3(1.0, 0.3, 0.16), vKind.z);
        colour = mix(glow, core, heart) * (edge * (0.45 + 0.55 * thread) + heart * 0.8);
      }
      colour *= bright;
      // It covers a little of what is behind it: only added to a bright street, all of it would be white.
      gl_FragColor = vec4(colour, min(0.7, max(colour.r, colour.b) * 0.5));
    }`,
  });

/** The strips of some ribbons, each with so many places. Two corners lie at each place. */
export function ribbonStrips(lanes: number, places: number) {
  const shape = new BufferGeometry();
  const corners = lanes * places * 2;
  const dynamic = (size: number) =>
    new BufferAttribute(new Float32Array(corners * size), size).setUsage(DynamicDrawUsage);
  const all = { position: dynamic(3), goes: dynamic(3), lane: dynamic(4), kind: dynamic(4) };
  for (const [name, attribute] of Object.entries(all)) shape.setAttribute(name, attribute);
  const index: number[] = [];
  for (let lane = 0; lane < lanes; lane++)
    for (let i = 0; i < places - 1; i++) {
      const at = (lane * places + i) * 2;
      index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
    }
  shape.setIndex(index);
  return { shape, all };
}

/** One place on the way: where each ribbon was, the ground under it, and how orange it was there. */
type Place = { spots: Float32Array; run: number; hot: number };

/** `every` is the distance between two places that are remembered: 24 of them have to reach as far as the ribbons. */
export function createTrail(ribbons: readonly Ribbon[], floor: Floor, every: number) {
  const lanes = ribbons.length + 1;
  const material = trailSurface(floor.lines);
  const { shape, all } = ribbonStrips(lanes, KEEPS);
  const mesh = new Mesh(shape, material);
  mesh.name = "trail";
  mesh.frustumCulled = false;
  // After the water and before the smoke.
  mesh.renderOrder = 4;

  const uShines = material.uniforms.uShines as { value: number };
  /** The newest first. The first one is where they are now. */
  let places: Place[] = [];
  let run = 0;
  let drawn = 0;
  const last = new Vector3();
  const spot = new Vector3();

  function draw(stretch: number, onFloor: number) {
    for (let lane = 0; lane < lanes; lane++) {
      const own = ribbons[lane];
      const { wide, long } = own ?? floor;
      const [bright, red] = [own?.bright ?? onFloor, own?.red ?? 0];
      for (let i = 0; i < KEEPS; i++) {
        const here = places[Math.min(i, places.length - 1)]!;
        const [a, b] = [
          places[Math.min(Math.max(0, i - 1), places.length - 1)]!,
          places[Math.min(i + 1, places.length - 1)]!,
        ];
        const at = lane * 3;
        const goes = [0, 1, 2].map((k) => a.spots[at + k]! - b.spots[at + k]!);
        const size = Math.hypot(...goes) || 1;
        const behind = clamp((run - here.run) / (long * stretch), 0, 1);
        for (const side of [0, 1]) {
          const corner = (lane * KEEPS + i) * 2 + side;
          all.position.setXYZ(corner, here.spots[at]!, here.spots[at + 1]!, here.spots[at + 2]!);
          all.goes.setXYZ(corner, goes[0]! / size, goes[1]! / size, goes[2]! / size);
          all.lane.setXYZW(corner, side ? 1 : -1, wide, behind, bright);
          all.kind.setXYZW(corner, own ? 0 : 1, here.run, red, here.hot);
        }
      }
    }
    for (const attribute of Object.values(all)) attribute.needsUpdate = true;
  }

  return {
    mesh,
    /**
     * `at` is where it is, and `shines` how much light there is, from 0 to 1. `where` says where a ribbon begins now:
     * it is asked only when there is something to see.
     */
    frame(
      at: Vec3,
      shines: number,
      where: (ribbon: number, to: Vector3) => void,
      ground: (x: number, z: number) => number,
      { hot = 0, stretch = 1, floor: onFloor = 1 }: Look = {},
    ) {
      drawn += 1;
      const is = shines > 0.01 && hasEffects();
      mesh.visible = drawn <= FIRST || is;
      uShines.value = is ? shines * (isCalm() ? 0.45 : 1) : 0;
      if (!is) {
        places = [];
        return;
      }
      const far = places.length ? Math.hypot(at.x - last.x, at.y - last.y, at.z - last.z) : 0;
      if (far > JUMP) places = [];
      run += far;
      last.set(at.x, at.y, at.z);
      const spots = new Float32Array(lanes * 3);
      for (let i = 0; i < ribbons.length; i++) {
        where(i, spot);
        spot.toArray(spots, i * 3);
      }
      spots.set([at.x, ground(at.x, at.z) + HIGH, at.z], ribbons.length * 3);
      const here = { spots, run, hot };
      const before = places[1];
      // The first place goes with them, until it is far enough from the second one to stay.
      if (before && run - before.run < every * stretch) places[0] = here;
      else places = [here, ...places].slice(0, KEEPS);
      draw(stretch, onFloor);
    },
    /** Nothing of it stays, for example when they got into a car. */
    hide() {
      mesh.visible = false;
      places = [];
    },
    dispose() {
      shape.dispose();
      material.dispose();
    },
  };
}

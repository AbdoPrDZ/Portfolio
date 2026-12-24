import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector3,
} from "three";
import { hasEffects, isCalm } from "@/scene/motion";
import { PACE } from "@/sim/car/body";
import type { CityDrone } from "@/sim/drone/drones";
import type { Game } from "@/sim/game";
import { SPEED } from "@/sim/player/player";
import { clamp, ease, mix, type Vec3 } from "@/sim/space";

// What the air does around something very fast: thin lines of light that it goes through, and a burst with waves that
// jump away from it when it reaches its highest speed. The visitor, their car, their drone and the drones of the city
// share all of it, in one draw call.

/** How many lines there are, on how many metres of the way, and how many of these lie ahead. */
const LINES = { count: 46, cell: 30, ahead: 15 };
/** So many waves follow each other, after so many seconds, each of so many pieces and for so long. */
const WAVES = { count: 3, after: 0.11, pieces: 48, lasts: 0.62 };
/** So many bursts can be seen at once. The first one belongs to the visitor. */
const BURSTS = 4;
/** Pictures at the start in which it is drawn without any light, so its program is ready. */
const FIRST = 4;
/** A longer way than this between two pictures is a teleport. */
const JUMP = 10;
/** How large the waves of a drone of the city get, in metres. It is seen from the street, far below. */
const CITY = 7;

/** How far from the middle the lines begin and end, how large the waves get, and how high the middle is, in metres. */
type Size = { near: number; far: number; waves: number; high: number; round: number };
const SIZES = {
  foot: { near: 0.75, far: 2.6, waves: 3.6, high: 1.15, round: 0 },
  car: { near: 1.7, far: 4.2, waves: 5.6, high: 0.8, round: 0 },
  drone: { near: 0.6, far: 2.8, waves: 3, high: 0, round: 1 },
  /** Through the own eyes and through the camera of a drone. */
  eyes: { near: 0.8, far: 3.4, waves: 3.4, high: 0, round: 1 },
} satisfies Record<string, Size>;

const metres = (value: number) => value.toFixed(2);
const vectors = (count: number, value: () => Vector3) => Array.from({ length: count }, value);

const material = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    uniforms: {
      uAt: { value: new Vector3() },
      uGoes: { value: new Vector3(0, 0, 1) },
      uRun: { value: 0 },
      /** How bright the lines are, how long, and how orange. */
      uLines: { value: new Vector3() },
      /** Where they begin and end, and 1 when they are also under the middle. */
      uRound: { value: new Vector3(1, 3, 0) },
      uBurstAt: { value: vectors(BURSTS, () => new Vector3()) },
      uBurstGoes: { value: vectors(BURSTS, () => new Vector3(0, 0, 1)) },
      /** Seconds since it began, how large it gets, and how bright it is. */
      uBurst: { value: vectors(BURSTS, () => new Vector3(9, 3, 0)) },
    },
    vertexShader: /* glsl */ `
    /** To which side of the middle, from the front of a line to its end or around a wave, and 0, 1 or 2: see "kind". */
    attribute vec3 spot;
    /** Three numbers that are different for each line. For a burst: which one it is, and which of its waves. */
    attribute vec3 seed;
    uniform vec3 uAt; uniform vec3 uGoes; uniform float uRun; uniform vec3 uLines; uniform vec3 uRound;
    uniform vec3 uBurstAt[${BURSTS}]; uniform vec3 uBurstGoes[${BURSTS}]; uniform vec3 uBurst[${BURSTS}];
    varying vec3 vSpot; varying float vBright; varying float vHot;
    void frame(vec3 goes, out vec3 right, out vec3 up) {
      right = normalize(cross(abs(goes.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), goes));
      up = cross(goes, right);
    }
    void main() {
      vSpot = spot; vHot = 1.0;
      vec3 right; vec3 up; vec3 at;
      int which = int(seed.x + 0.5);
      if (spot.z > 1.5) {
        // The light in the middle of a burst: it looks at the eye, and it is over first.
        vec3 burst = uBurst[which];
        float part = clamp(burst.x / 0.34, 0.0, 1.0);
        vec3 toEye = normalize(cameraPosition - uBurstAt[which]);
        frame(toEye, right, up);
        at = uBurstAt[which] + (right * spot.x + up * spot.y) * burst.y * mix(0.35, 1.05, sqrt(part)) + toEye * 0.4;
        vBright = burst.x < 0.34 ? pow(1.0 - part, 1.7) * burst.z : 0.0;
      } else if (spot.z > 0.5) {
        vec3 burst = uBurst[which];
        vec3 goes = uBurstGoes[which];
        frame(goes, right, up);
        float part = (burst.x - seed.y * ${metres(WAVES.after)}) / ${metres(WAVES.lasts)};
        float over = clamp(part, 0.0, 1.0);
        float large = burst.y * mix(0.1, 1.0 - seed.y * 0.2, 1.0 - pow(1.0 - over, 2.4));
        float wide = burst.y * mix(0.17, 0.05, over);
        float angle = spot.y * 6.2831853;
        vec3 rim = right * cos(angle) + up * sin(angle);
        // Its rim hangs back, like the mist around a fast jet, and each wave stays a little behind the one before it.
        // One that lies over the ground is flat.
        float hangs = goes.y > 0.95 ? 0.0 : 1.0;
        at = uBurstAt[which] + rim * max(0.0, large + spot.x * wide)
          - goes * hangs * (large * 0.24 + spot.x * wide * 0.9 + seed.y * burst.y * 0.22);
        vBright = part > 0.0 && part < 1.0 ? pow(1.0 - part, 1.4) * (1.0 - seed.y * 0.26) * burst.z : 0.0;
      } else {
        frame(uGoes, right, up);
        // They stay where they are in the air: only their thing moves.
        float along = fract(seed.x - uRun / ${metres(LINES.cell)}) * ${metres(LINES.cell)} - ${metres(LINES.cell - LINES.ahead)};
        float angle = mix(mix(-0.12, 3.26, seed.y), seed.y * 6.2831853, uRound.z);
        float far = mix(uRound.x, uRound.y, sqrt(seed.z));
        vec3 middle = uAt + uGoes * along + (right * cos(angle) + up * sin(angle)) * far;
        vec3 toEye = cameraPosition - middle;
        float near = length(toEye);
        vec3 across = normalize(cross(uGoes, toEye) + vec3(0.0001, 0.0, 0.0));
        float thick = 0.007 + near * 0.0011;
        at = middle + across * spot.x * thick + uGoes * (0.5 - spot.y) * uLines.y * mix(0.5, 1.3, seed.y);
        float ends = smoothstep(0.0, 4.0, along + ${metres(LINES.cell - LINES.ahead)})
          * (1.0 - smoothstep(${metres(LINES.ahead - 6)}, ${metres(LINES.ahead)}, along));
        vBright = uLines.x * ends * smoothstep(0.5, 1.8, near) * mix(0.35, 1.0, fract(seed.x * 17.3));
        vHot = uLines.z;
      }
      gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
    }`,
    fragmentShader: /* glsl */ `
    varying vec3 vSpot; varying float vBright; varying float vHot;
    void main() {
      vec3 glow = mix(vec3(0.08, 0.36, 1.0), vec3(1.0, 0.19, 0.0), vHot);
      vec3 core = mix(vec3(0.6, 0.95, 1.0), vec3(1.0, 0.5, 0.13), vHot);
      vec3 colour;
      if (vSpot.z > 1.5) {
        float far = length(vSpot.xy);
        float angle = atan(vSpot.y, vSpot.x);
        float rays = 0.62 + 0.38 * sin(angle * 9.0 + sin(angle * 4.0) * 2.0);
        float left = max(0.0, 1.0 - far);
        colour = glow * left * left * rays * 0.9 + core * pow(left, 5.0);
      } else {
        float left = 1.0 - abs(vSpot.x);
        if (vSpot.z > 0.5) colour = glow * left * 0.85 + core * pow(left, 3.0) * 0.95;
        else colour = mix(glow, core, left * left) * left * sin(vSpot.y * 3.1415927);
      }
      colour *= vBright;
      // As with the ribbons: before a bright sky it keeps its colour.
      gl_FragColor = vec4(colour, min(0.75, max(colour.r, colour.b) * 0.55));
    }`,
  });

function shapeOf() {
  const [spots, seeds, index]: [number[], number[], number[]] = [[], [], []];
  let random = 5;
  const next = () => (random = (random * 48271) % 2147483647) / 2147483647;
  const count = () => spots.length / 3;
  for (let i = 0; i < LINES.count; i++) {
    const seed = [next(), (i + next()) / LINES.count, next()];
    const first = count();
    for (const along of [0, 0.5, 1])
      for (const side of [-1, 1]) {
        spots.push(side, along, 0);
        seeds.push(...seed);
      }
    for (const at of [first, first + 2]) index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
  }
  for (let burst = 0; burst < BURSTS; burst++) {
    for (let wave = 0; wave < WAVES.count; wave++) {
      const first = count();
      for (let i = 0; i <= WAVES.pieces; i++)
        for (const side of [-1, 0, 1]) {
          spots.push(side, i / WAVES.pieces, 1);
          seeds.push(burst, wave, 0);
        }
      for (let i = 0; i < WAVES.pieces; i++)
        for (const at of [first + i * 3, first + i * 3 + 1])
          index.push(at, at + 1, at + 3, at + 3, at + 1, at + 4);
    }
    const first = count();
    for (const y of [-1, 1])
      for (const x of [-1, 1]) {
        spots.push(x, y, 2);
        seeds.push(burst, 0, 0);
      }
    index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  }
  const shape = new BufferGeometry();
  // Three.js asks for one. The places themselves are calculated on the graphics card.
  shape.setAttribute("position", new BufferAttribute(new Float32Array(spots.length), 3));
  shape.setAttribute("spot", new BufferAttribute(new Float32Array(spots), 3));
  shape.setAttribute("seed", new BufferAttribute(new Float32Array(seeds), 3));
  shape.setIndex(index);
  return shape;
}

/** What is fast now: where it is, how many lines it makes, from 0 to 1, and how much of its highest speed it has. */
type Fast = { kind: "foot" | "car" | "drone"; at: Vec3; strong: number; top: number };

function fastest(game: Game): Fast {
  const { player, cars, drones, between } = game;
  if (drones?.mine) {
    const { flight } = drones.mine;
    const top = drones.flies ? flight.rush : 0;
    return { kind: "drone", at: flight.view(between).at, strong: top, top };
  }
  const { at } = player.view(between);
  if (cars?.mine) {
    const { speed, boost } = cars.mine.body;
    const [usual, , extra] = PACE.road;
    const strong = clamp((speed - usual) / (extra - usual), 0, 1);
    return { kind: "car", at, strong, top: boost === 2 ? 1 : 0 };
  }
  const walks = player.motion !== "swim" && player.motion !== "drive";
  const strong = walks ? clamp((player.speed - SPEED.run) / (SPEED.flash - SPEED.run), 0, 1) : 0;
  return { kind: "foot", at, strong: strong ** 1.5, top: player.flash };
}

/** From this much of the highest speed on the burst comes, and below that much it can come again. */
const TOP = { comes: 0.3, again: 0.1 };
/** It begins so many metres ahead, and goes on with this part of the speed: otherwise it would be behind at once. */
const RIDES = { ahead: 1.2, inside: 5, with: 0.82 };
/** The wave of a somersault begins so far under the middle of the body, at the feet. */
const FEET = 0.95;
/** How loud each one is, from 0 to 1. */
const LOUD = { foot: 0.75, car: 1, drone: 0.7, flip: 0.6 };

type Uniforms = Record<"uAt" | "uGoes" | "uLines" | "uRound", { value: Vector3 }> &
  Record<"uBurstAt" | "uBurstGoes" | "uBurst", { value: Vector3[] }> & { uRun: { value: number } };

export type Sonic = ReturnType<typeof createSonic>;
export function createSonic() {
  const surface = material();
  const shape = shapeOf();
  const mesh = new Mesh(shape, surface);
  mesh.name = "sonic";
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  const uniforms = surface.uniforms as unknown as Uniforms;
  const { uAt, uGoes, uRun, uLines, uRound } = uniforms;
  const bursts = uniforms.uBurst.value;
  const last = new Vector3();
  const [now, goes, spot] = [new Vector3(), new Vector3(0, 0, 1), new Vector3()];
  let kind: Fast["kind"] = "foot";
  let [drawn, strong, hot, isTop, wasFlip] = [0, 0, 0, false, false];
  /** The drones of the city that use their turbo now. */
  const flying = new Map<CityDrone, { at: Vector3; burst: number }>();
  let turn = 0;

  function begin(burst: number, at: Vector3, to: Vector3, large: number, bright: number) {
    uniforms.uBurstAt.value[burst]!.copy(at);
    uniforms.uBurstGoes.value[burst]!.copy(to);
    bursts[burst]!.set(0, large, bright);
  }

  /** The same for each drone of the city that begins to use its turbo. */
  function overhead({ drones, between, noises }: Game) {
    if (!drones || drones.calm) return;
    const bright = hasEffects() ? 1 : 0;
    for (const drone of drones.city) {
      if (!drone.turbo) continue;
      const { at, rush } = drones.pose(drone, between);
      const one = flying.get(drone);
      if (one) {
        spot.set(at.x, at.y, at.z).sub(one.at);
        if (spot.length() < JUMP)
          uniforms.uBurstAt.value[one.burst]!.addScaledVector(spot, RIDES.with);
        one.at.add(spot);
        if (rush < TOP.again) flying.delete(drone);
      } else if (rush > TOP.comes) {
        const burst = 1 + (turn++ % (BURSTS - 1));
        const here = new Vector3(at.x, at.y, at.z);
        const { x, z } = drone.way.pose(drones.pose(drone, between).metres + 1, 0).at;
        begin(burst, here, spot.set(x - at.x, 0, z - at.z).normalize(), CITY, bright);
        flying.set(drone, { at: here, burst });
        noises.make("boom", at, LOUD.drone);
      }
    }
  }

  return {
    mesh,
    /** It also makes the noise of each burst. */
    frame(game: Game, eye: Vector3, seconds: number) {
      const fast = fastest(game);
      const size = SIZES[fast.kind];
      now.set(fast.at.x, fast.at.y + size.high, fast.at.z);
      const by = now.distanceTo(last);
      const isNew = fast.kind !== kind || by > JUMP;
      if (isNew) strong = hot = 0;
      else if (by > 0.02) {
        // It follows the way and not the nose: also in a drift and in a jump.
        goes.lerp(last.sub(now).divideScalar(-by), ease(14, seconds)).normalize();
        uRun.value += by;
      }
      last.copy(now);
      kind = fast.kind;
      const { camera, drones } = game;
      const isInside = fast.kind === "drone" ? drones!.flies && camera.lens : camera.first;
      for (const burst of bursts) burst.x += seconds;
      if (!isNew) uniforms.uBurstAt.value[0]!.addScaledVector(goes, by * RIDES.with);

      const isStill = isCalm() || !hasEffects();
      const bright = isStill ? 0 : 1;
      const isFlip = fast.kind === "foot" && game.player.motion === "flip";
      if (isFlip && !wasFlip) {
        // A third jump pushes the air down.
        game.noises.make("boom", fast.at, LOUD.flip);
        spot.copy(now).y -= FEET;
        begin(0, spot, now.clone().set(0, 1, 0), size.waves * 1.25, bright);
      } else if (fast.top > TOP.comes && !isTop) {
        isTop = true;
        game.noises.make("boom", fast.at, LOUD[fast.kind]);
        spot.copy(now).addScaledVector(goes, isInside ? RIDES.inside : RIDES.ahead);
        begin(0, spot, goes, size.waves, bright);
      }
      if (fast.top < TOP.again) isTop = false;
      wasFlip = isFlip;
      overhead(game);

      const wanted = isStill || isNew ? 0 : fast.strong;
      strong = mix(strong, wanted, ease(wanted > strong ? 5 : 7, seconds));
      hot = mix(hot, fast.top, ease(6, seconds));
      const round = isInside ? SIZES.eyes : size;
      uAt.value.copy(isInside ? eye : now);
      uGoes.value.copy(goes);
      uLines.value.set(strong * (isInside ? 0.5 : 0.42), mix(1.2, 4.2, strong), hot);
      uRound.value.set(round.near, round.far, round.round);
      drawn += 1;
      const lasts = WAVES.lasts + WAVES.after * WAVES.count;
      mesh.visible =
        drawn <= FIRST || strong > 0.02 || bursts.some(({ x, z }) => x < lasts && z > 0);
    },
    dispose() {
      shape.dispose();
      surface.dispose();
    },
  };
}

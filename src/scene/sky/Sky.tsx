"use client";

import { useFrame, type RootState } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  BackSide,
  DataUtils,
  DepthTexture,
  LessEqualCompare,
  LinearFilter,
  Matrix3,
  Matrix4,
  MeshBasicMaterial,
  OrthographicCamera,
  ShaderMaterial,
  UnsignedShortType,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type DirectionalLight,
  type HemisphereLight,
  type Object3D,
  type Texture,
  type WebGLRenderer,
} from "three";
import type { Game } from "@/sim/game";
import type { Rgb } from "@/sim/sky/air";
import { PICTURE, skyOf, type Sky as SkyState } from "@/sim/sky/sky";
import type { Sun } from "@/sim/sky/sun";
import { clamp, ease, inside, mix, type Vec3 } from "@/sim/space";
import { LAMP_REACH } from "@/scene/land/LampLight";
import { lightAt } from "@/scene/materials/room-light";
import { isCalm } from "@/scene/motion";
import type { Skin } from "@/scene/skins/base";
import { ORDER } from "@/scene/surfaces";
import { useSettings } from "@/store/settings";
import { air, FAR_SHADOW, SKY } from "./air";
import { cloudPicture } from "./clouds";
import { CASTS, STANDS } from "./stands";

/** The sky is painted again when the sun has moved so far, in radians: every half minute. */
const MOVED = 0.0022;
/** Further than this, somebody has chosen another time, and the whole picture is painted at once. */
const JUMPED = 0.012;
/** Rows of the sky's picture that are painted for each picture on the screen. */
const ROWS = 3;

/**
 * The fine shadows around the visitor: metres to each side, and how far away the light stands. Their picture stays
 * where it is until the visitor is `step` metres from its middle.
 */
const NEAR = { reach: 28, away: 150, far: 420, size: 2048, step: 2.5 };

const RIGHT = new Vector3();
const UP = new Vector3();
const AXIS = new Vector3(0, 1, 0);
const LOOK = new Vector3();
const turned = new Matrix4();

function createDome() {
  return new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      ...air.uniforms,
      uClouds: { value: cloudPicture() },
      uDrift: { value: new Vector2() },
      uDisc: { value: new Vector3() },
      uLit: { value: new Vector3() },
      uShade: { value: new Vector3() },
      uStars: { value: new Matrix3() },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vTo;
      void main() {
        vTo = position;
        gl_Position = (projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0)).xyww;
      }`,
    fragmentShader: /* glsl */ `
      ${SKY}
      uniform float uNight; uniform float uTime;
      uniform sampler2D uClouds; uniform vec2 uDrift;
      uniform vec3 uDisc; uniform vec3 uLit; uniform vec3 uShade; uniform mat3 uStars;
      varying vec3 vTo;

      float random(vec3 at) { return fract(sin(dot(at, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }

      vec3 stars(vec3 to) {
        vec3 sum = vec3(0.0);
        for (int i = 0; i < 2; i++) {
          float size = i == 0 ? 46.0 : 90.0;
          vec3 at = to * size;
          vec3 cell = floor(at);
          float chance = random(cell + float(i) * 17.0);
          if (chance < 0.93) continue;
          vec3 star = cell + 0.5 + 0.35 * (vec3(random(cell + 1.0), random(cell + 2.0), random(cell + 3.0)) - 0.5);
          float away = length(at - normalize(star) * size);
          float bright = pow((chance - 0.93) / 0.07, 3.0) * 0.85 + 0.15;
          float point = smoothstep(i == 0 ? 0.075 : 0.13, 0.0, away);
          vec3 colour = mix(vec3(1.0, 0.86, 0.72), vec3(0.75, 0.86, 1.0), random(cell + 4.0));
          sum += colour * point * bright * (i == 0 ? 1.0 : 0.55) * (0.86 + 0.14 * sin(uTime * 2.0 + chance * 900.0));
        }
        // The Milky Way: a pale band across the sky.
        float band = exp(-pow(dot(to, normalize(vec3(0.46, 0.35, 0.82))) * 3.6, 2.0));
        float dust = texture2D(uClouds, to.xy * 0.7 + to.zx * 0.3).r;
        return sum * (0.8 + band) + vec3(0.055, 0.06, 0.085) * band * smoothstep(0.3, 0.75, dust);
      }

      float cover(vec2 at) {
        float large = texture2D(uClouds, at).r;
        float fine = texture2D(uClouds, at * 4.3 + 0.37).g;
        return large - (1.0 - fine) * 0.2;
      }
      /** The same, with the small curls at the edge. */
      float fineCover(vec2 at) {
        float curls = texture2D(uClouds, at * 11.7 + 0.11).g;
        float threads = texture2D(uClouds, at * 31.0 + 0.71).g;
        return cover(at) - (0.62 - curls) * 0.13 - (0.62 - threads) * 0.055;
      }

      void main() {
        vec3 to = normalize(vTo);
        vec3 colour = skyAt(to);
        float toSun = dot(to, uSun);
        float above = smoothstep(-0.01, 0.02, to.y);

        if (uNight > 0.02) {
          float dark = smoothstep(0.55, 1.0, uNight) * (1.0 - smoothstep(0.12, 0.42, max(colour.r, colour.g)));
          if (dark > 0.0) colour += stars(uStars * to) * dark * smoothstep(0.0, 0.25, to.y);
          // The moon, with its dark seas.
          float toMoon = -toSun;
          float inside = smoothstep(0.99986, 0.99990, toMoon);
          if (toMoon > 0.99) {
            vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), -uSun));
            vec2 on = vec2(dot(to, side), dot(to, cross(-uSun, side))) / 0.0145;
            float seas = texture2D(uClouds, on * 0.11 + 0.2).r;
            float rim = sqrt(max(0.0, 1.0 - dot(on, on)));
            vec3 moon = vec3(0.98, 0.97, 0.92) * (0.74 + 0.26 * smoothstep(0.62, 0.38, seas)) * (0.75 + 0.25 * rim);
            colour = mix(colour, moon, inside * uNight);
            colour += vec3(0.2, 0.24, 0.32) * uNight * pow(smoothstep(0.99, 1.0, toMoon), 3.0) * (1.0 - inside);
          }
        }
        float disc = smoothstep(0.99994, 0.99997, toSun);
        float shine = pow(max(toSun, 0.0), 900.0) * 0.5 + pow(max(toSun, 0.0), 90.0) * 0.1;
        colour = mix(colour, uDisc, clamp(disc + shine, 0.0, 1.0) * above * smoothstep(-0.012, 0.004, uSun.y));

        if (to.y > 0.015) {
          vec2 at = to.xz / (to.y + 0.14) * 0.105 + uDrift;
          float here = fineCover(at);
          float amount = smoothstep(0.4, 0.53, here) * smoothstep(0.015, 0.14, to.y);
          if (amount > 0.0) {
            // How much cloud is between this place and the light.
            vec3 light = uSun.y > -0.01 ? uSun : -uSun;
            vec2 toLight = light.xz / (max(light.y, 0.0) + 0.3) * 0.012;
            float between = max(0.0, cover(at + toLight) - 0.41) + max(0.0, cover(at + toLight * 2.6) - 0.43);
            float bright = exp(-between * 5.2 - max(0.0, here - 0.5) * 2.2);
            float edge = pow(max(dot(to, light), 0.0), 10.0) * (1.0 - amount);
            vec3 cloud = mix(uShade, uLit, clamp(bright + edge, 0.0, 1.0));
            // Far away the haze is before the clouds too.
            cloud = mix(colour, cloud, smoothstep(0.02, 0.3, to.y) * 0.75 + 0.2);
            colour = mix(colour, cloud, amount * 0.92);
          }
        }
        // A little noise, or the dark sky would show steps.
        colour += (random(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 255.0;
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
}

/** The shadows of the whole city, seen from the sun. */
function createFar() {
  const camera = new OrthographicCamera();
  camera.layers.set(CASTS);
  const material = new MeshBasicMaterial({ colorWrite: false });
  const bias = new Matrix4().makeScale(0.5, 0.5, 0.5).setPosition(0.5, 0.5, 0.5);
  return {
    material,
    draw({ gl, scene }: Pick<RootState, "gl" | "scene">, { light: { direction } }: SkyState) {
      const { reach } = FAR_SHADOW;
      const up = direction.y;
      const side = Math.sqrt(1 - up * up);
      const high = reach * up + 75 * side;
      Object.assign(camera, {
        left: -reach,
        right: reach,
        top: high,
        bottom: -high,
        near: 10,
        far: 2100,
      });
      camera.position.set(direction.x, direction.y, direction.z).multiplyScalar(1050);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      air.uniforms.uFarMatrix.value
        .copy(bias)
        .multiply(camera.projectionMatrix)
        .multiply(camera.matrixWorldInverse);

      const before = {
        target: gl.getRenderTarget(),
        auto: gl.shadowMap.autoUpdate,
        over: scene.overrideMaterial,
      };
      gl.shadowMap.autoUpdate = false;
      scene.overrideMaterial = material;
      gl.setRenderTarget(air.shadow);
      gl.clear();
      gl.render(scene, camera);
      gl.setRenderTarget(before.target);
      scene.overrideMaterial = before.over;
      gl.shadowMap.autoUpdate = before.auto;
    },
  };
}

/**
 * The fine shadows. What stands in the city for ever keeps its shadows in a picture of its own, which is drawn only
 * when it has to be. For each picture on the screen only what moves is drawn into a copy of it.
 */
function createNear() {
  // With 16 bits a step is 6 mm, which is finer than what a shadow is moved away from its thing.
  const picture = () => {
    const depth = new DepthTexture(NEAR.size, NEAR.size, UnsignedShortType);
    depth.compareFunction = LessEqualCompare;
    depth.minFilter = depth.magFilter = LinearFilter;
    return new WebGLRenderTarget(NEAR.size, NEAR.size, {
      depthTexture: depth,
      generateMipmaps: false,
    });
  };
  const [kept, shown] = [picture(), picture()];
  let isOld = true;
  let stand: Object3D[] = [];
  let giveBack = () => {};
  /** In the last picture only what stands still had a shadow. */
  let wasStill = false;
  return {
    /** The next picture draws all shadows. */
    forget() {
      isOld = true;
    },
    /** From now on Three.js draws the shadows of this light in two parts. */
    begin(gl: WebGLRenderer, { shadow }: DirectionalLight) {
      const all = gl.shadowMap;
      const { render } = all;
      const { clear } = gl;
      for (const target of [kept, shown]) gl.initRenderTarget(target);
      shadow.map = shown;
      const copy = (from: WebGLRenderTarget, to: WebGLRenderTarget) => {
        const target = gl.getRenderTarget();
        gl.copyTextureToTexture(from.depthTexture!, to.depthTexture!);
        gl.setRenderTarget(target);
      };
      all.render = (lights, scene, camera) => {
        if (!all.autoUpdate) return;
        const { layers } = shadow.camera;
        const isStill = useSettings.getState().shadows === "still";
        const isNew = isOld || (isStill && !wasStill);
        wasStill = isStill;
        if (isNew) {
          isOld = false;
          stand = [];
          scene.traverseVisible((thing) => {
            if (thing.castShadow && thing.layers.isEnabled(STANDS)) stand.push(thing);
          });
          layers.set(STANDS);
          render.call(all, lights, scene, camera);
          layers.set(0);
          copy(shown, kept);
        }
        if (isStill) return;
        for (const thing of stand) thing.castShadow = false;
        // Where Three.js would start with an empty picture, everything that stands is there already.
        gl.clear = () => {
          if (!isNew) copy(kept, shown);
        };
        render.call(all, lights, scene, camera);
        gl.clear = clear;
        for (const thing of stand) thing.castShadow = true;
      };
      giveBack = () => {
        all.render = render;
      };
    },
    dispose() {
      giveBack();
      for (const target of [kept, shown]) {
        target.depthTexture!.dispose();
        target.dispose();
      }
    },
  };
}

/** The work for the next sky, which can take several pictures. */
function createPainter() {
  let shown: SkyState | null = null;
  let next: ReturnType<typeof skyOf> | null = null;
  let row = 0;
  const between = (a: Sun, b: Sun) =>
    Math.acos(Math.min(1, new Vector3().copy(a.direction).dot(b.direction)));
  return {
    get shown() {
      return shown;
    },
    /** The new sky, when it has just been finished. */
    work(sun: Sun): SkyState | null {
      const away = shown ? between(shown.sun, sun) : Infinity;
      if (away > JUMPED) {
        next = skyOf(sun);
        next.paint(0, PICTURE.height);
        row = PICTURE.height;
      } else if (!next && away > MOVED) {
        next = skyOf(sun);
        row = 0;
      }
      if (!next) return null;
      if (row < PICTURE.height) {
        next.paint(row, row + ROWS);
        row += ROWS;
        return null;
      }
      shown = next;
      next = null;
      return shown;
    },
  };
}

type Lights = { sun: DirectionalLight; around: HemisphereLight };

/** Everything that changes with the sun, asked once for each picture. */
function createDaylight(game: Game, skin: Skin, lamps: Vec3[]) {
  const [dome, far, near, painter] = [createDome(), createFar(), createNear(), createPainter()];
  const { uniforms } = air;
  const own = dome.uniforms as Record<string, { value: unknown }>;
  const colourOf = (name: string) => own[name]!.value as Vector3;
  const hasCity = Boolean(game.level.land);
  /** From 0 outside to 1 in a room. */
  let inRoom = 0;
  let isReady = false;
  /** Where the visitor was when the fine shadows came with them. */
  const middle = new Vector3(Infinity, 0, 0);

  /** Puts a finished sky before the eyes. */
  function show(sky: SkyState, lights: Lights) {
    const { picture, sun, light, night, sunDisc, clouds } = sky;
    const pixels = air.picture.image.data as unknown as Uint16Array;
    for (let i = 0; i < picture.length; i++) pixels[i] = DataUtils.toHalfFloat(picture[i]!);
    air.picture.needsUpdate = true;
    uniforms.uSun.value.copy(sun.direction);
    uniforms.uNight.value = night;
    uniforms.uAbove.value.set(...sky.above);
    uniforms.uSunlight.value.set(...light.colour);
    uniforms.uLight.value.copy(light.direction);
    colourOf("uDisc").set(...sunDisc);
    colourOf("uLit").set(...clouds.lit);
    colourOf("uShade").set(...clouds.shade);
    const latitude = (game.clock.spot.latitude * Math.PI) / 180;
    AXIS.set(0, Math.sin(latitude), -Math.cos(latitude));
    (own.uStars!.value as Matrix3).setFromMatrix4(turned.makeRotationAxis(AXIS, sun.stars));
    lights.sun.color.setRGB(...light.colour);
  }

  /** How much light of the street lamps falls on the visitor, from 0 to 1. */
  function underLamp(night: number) {
    if (night === 0 || game.where) return 0;
    const { at } = game.eye();
    // High over the street a drone gets nothing of it.
    const high = game.drones?.flies ? at.y - game.drones.air.floor(at.x, at.z) : 0;
    let light = 0;
    for (const lamp of lamps) {
      const away = Math.hypot(lamp.x - at.x, lamp.z - at.z);
      light = Math.max(light, (1 - away / LAMP_REACH) ** 1.3 || 0);
    }
    return light * night * clamp(1 - (high - 4) / 8, 0, 1);
  }

  /** The light in the room where the visitor is. In a fine building it is another one at each place. */
  function roomsHere(): Skin["lamps"] {
    const { lamps } = skin;
    if (!air.rooms || game.where?.building.layout !== air.rooms.layout) return lamps;
    const { layout, ground, light } = air.rooms;
    const here = lightAt(light, layout, inside(game.player.view().at, ground.at, ground.heading));
    const { x, y, z } = uniforms.uAbove.value;
    const part = (even: Rgb, day: number): Rgb => {
      const sky = [x, y, z];
      return even.map(
        (value, c) => value * (0.3 + 0.95 * here.lamps) + sky[c]! * here.day * day,
      ) as Rgb;
    };
    return { above: part(lamps.above, 0.9), below: part(lamps.below, 0.4) };
  }

  /** The light of the place where the visitor is. All other places say how much theirs is different. */
  function share({ above, below, night }: SkyState, { around }: Lights) {
    const rooms = roomsHere();
    const lamp = underLamp(night);
    const { r, g, b } = uniforms.uLamp.value;
    const own: Rgb = [r * lamp, g * lamp, b * lamp];
    const here = (outside: Rgb, inside: Rgb, part: number) =>
      outside.map((value, c) => mix(value + own[c]! * part, inside[c]!, inRoom)) as Rgb;
    const [up, down] = [here(above, rooms.above, 1.5), here(below, rooms.below, 0.7)];
    around.color.setRGB(...up);
    around.groundColor.setRGB(...down);
    const less = (to: Vector3, a: Rgb, b: Rgb) => to.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    less(uniforms.uOutAbove.value, above, up);
    less(uniforms.uOutBelow.value, below, down);
    less(uniforms.uInAbove.value, skin.lamps.above, up);
    less(uniforms.uInBelow.value, skin.lamps.below, down);
    uniforms.uLamps.value.set(...skin.lamps.above);
  }

  /** The fine shadows go with the visitor, in whole points of their picture: otherwise their edges would crawl. */
  function follow({ light: { direction } }: SkyState, { sun: { target, position } }: Lights) {
    const { at: eye } = game.eye(game.between);
    // What moves and throws a shadow is on the ground, also when the visitor looks down on it.
    const at = game.drones?.flies ? { ...eye, y: game.drones.air.floor(eye.x, eye.z) } : eye;
    if (middle.distanceTo(at) < NEAR.step) return;
    middle.copy(at);
    near.forget();
    LOOK.set(direction.x, direction.y, direction.z);
    RIGHT.set(direction.z, 0, -direction.x).normalize();
    UP.crossVectors(LOOK, RIGHT);
    const point = (NEAR.reach * 2) / NEAR.size;
    const along = (axis: Vector3) => axis.x * at.x + axis.y * at.y + axis.z * at.z;
    const snapped = (axis: Vector3) => Math.round(along(axis) / point) * point;
    target.position
      .set(0, 0, 0)
      .addScaledVector(RIGHT, snapped(RIGHT))
      .addScaledVector(UP, snapped(UP))
      .addScaledVector(LOOK, along(LOOK));
    position.copy(target.position).addScaledVector(LOOK, NEAR.away);
    target.updateMatrixWorld();
  }

  return {
    dome,
    frame(state: RootState, seconds: number, lights: Lights) {
      // Every program reads the far shadows, so their picture must be there even where nothing is drawn in it.
      if (!isReady) {
        state.gl.initRenderTarget(air.shadow);
        if (hasCity) near.begin(state.gl, lights.sun);
      }
      isReady = true;
      uniforms.uOpen.value = Number(hasCity);
      game.clock.frame(isCalm() ? 10 : Math.min(seconds, 0.05));
      const painted = painter.work(game.clock.sun);
      if (painted) show(painted, lights);
      const { shown } = painter;
      if (!shown) return;
      if (hasCity && (painted || air.changed)) {
        air.changed = false;
        far.draw(state, shown);
        air.stands = true;
        middle.x = Infinity;
      }
      if (air.stands) {
        air.stands = false;
        near.forget();
      }
      inRoom = mix(inRoom, Number(Boolean(game.where)), ease(3, seconds));
      share(shown, lights);
      follow(shown, lights);
      if (isCalm()) return;
      own.uTime!.value = (own.uTime!.value as number) + seconds;
      const drift = own.uDrift!.value as Vector2;
      drift.set(drift.x + seconds * 0.00042, drift.y + seconds * 0.00016);
    },
    dispose() {
      (own.uClouds!.value as Texture).dispose();
      dome.dispose();
      far.material.dispose();
      near.dispose();
      uniforms.uOpen.value = 0;
    },
  };
}

/** The sky, the light of the sun or the moon, and all shadows. */
export function Sky({ game, skin, lamps }: { game: Game; skin: Skin; lamps: Vec3[] }) {
  const sun = useRef<DirectionalLight>(null);
  const around = useRef<HemisphereLight>(null);
  const daylight = useMemo(() => createDaylight(game, skin, lamps), [game, skin, lamps]);
  useEffect(() => () => daylight.dispose(), [daylight]);
  useFrame((state, delta) => {
    if (!sun.current || !around.current) return;
    daylight.frame(state, delta, { sun: sun.current, around: around.current });
  }, -0.5);

  const { reach } = NEAR;
  return (
    <>
      <hemisphereLight ref={around} />
      <directionalLight
        ref={sun}
        castShadow
        shadow-mapSize={[NEAR.size, NEAR.size]}
        shadow-bias={-0.0001}
        shadow-normalBias={0.035}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-reach, reach, reach, -reach, 1, NEAR.far]}
        />
      </directionalLight>
      <mesh material={daylight.dome} renderOrder={ORDER.sky} frustumCulled={false}>
        <sphereGeometry args={[1, 32, 20]} />
      </mesh>
    </>
  );
}

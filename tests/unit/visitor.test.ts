import { readFileSync } from "node:fs";
import {
  AnimationMixer,
  Group,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
  type BufferAttribute,
} from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { beforeAll, describe, expect, test } from "vitest";
import { KINDS } from "@/scene/people/person";
import { createMemory, finder } from "@/scene/player/bones";
import { createVisitor } from "@/scene/player/figure";
import { createManner, glance, type Doing } from "@/scene/player/manner";
import { baseSkin } from "@/scene/skins/base";

// The visitor: one of two bodies made in code, on a skeleton with movements from a file, and what the city adds to them.

let model: GLTF;
beforeAll(async () => {
  const data = readFileSync("public/assets/models/visitor.glb");
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  model = await new GLTFLoader().parseAsync(buffer as ArrayBuffer, "");
});
const surface = new MeshBasicMaterial();

describe("a body", () => {
  const most = { full: 22_000, near: 4_600, far: 1_200 };
  for (const kind of KINDS)
    for (const detail of ["full", "near", "far"] as const)
      test(`"${kind}" is whole, stands on the ground and stays within its triangles (${detail})`, () => {
        const { skin } = createVisitor(model.scene, baseSkin.visitor, { kind, detail, surface });
        const { position, normal, skinIndex, skinWeight } = skin.geometry.attributes;
        expect(skin.geometry.index!.count / 3).toBeLessThan(most[detail]);
        skin.geometry.computeBoundingBox();
        const { min, max } = skin.geometry.boundingBox!;
        expect(Math.abs(min.y)).toBeLessThan(0.02);
        expect(max.y).toBeGreaterThan(1.76);
        expect(max.y).toBeLessThan(1.92);
        // The corners of a plate with a round edge are folded together, so only triangles that can be seen count.
        const index = skin.geometry.index!;
        const point = (from: typeof position, i: number) =>
          new Vector3().fromBufferAttribute(from as BufferAttribute, index.getX(i));
        let broken = 0;
        for (let i = 0; i < index.count; i += 3) {
          const [a, b, c] = [0, 1, 2].map((k) => point(position, i + k)) as Vector3[];
          const wide = b!.sub(a!).cross(c!.sub(a!)).length() / 2;
          if (!Number.isFinite(wide)) broken++;
          if (wide < 1e-9) continue;
          for (const k of [0, 1, 2]) {
            const long = point(normal, i + k).length();
            if (!(long > 0.5 && long < 1.5)) broken++;
          }
        }
        expect(broken, "broken points").toBe(0);
        // Everything that bends has something on it.
        const used = new Set<string>();
        for (let i = 0; i < skinIndex!.count; i++)
          for (let k = 0; k < 2; k++)
            if (skinWeight!.getComponent(i, k) > 0.01)
              used.add(skin.skeleton.bones[skinIndex!.getComponent(i, k)]!.name.slice(4));
        for (const part of ["head", "neck", "spine003", "hips"]) expect(used).toContain(part);
        for (const side of ["L", "R"])
          for (const part of ["upper_arm", "forearm", "hand", "thigh", "shin", "foot"])
            expect(used, part + side).toContain(part + side);
      });
});

/** A figure in the middle of a clip, as the scene shows it. */
function shown(clip: string, time = 0) {
  const place = new Group();
  const { root } = createVisitor(model.scene, baseSkin.visitor, { detail: "far", surface });
  place.add(root);
  const mixer = new AnimationMixer(root);
  const own = model.animations.find(({ name }) => name === clip)!;
  mixer.clipAction(own).play();
  mixer.setTime(time * own.duration);
  place.updateMatrixWorld(true);
  const find = finder(root);
  const memory = createMemory();
  const at = (name: string) => find(name).getWorldPosition(new Vector3());
  /** Where a bone looks that looked ahead at first. */
  const looks = (name: string) => {
    const start = finder(model.scene)(name).getWorldQuaternion(new Quaternion()).invert();
    const now = find(name).getWorldQuaternion(new Quaternion()).multiply(start);
    return new Vector3(0, 0, 1).applyQuaternion(now);
  };
  return { place, root, memory, manner: createManner(root, memory), find, at, looks };
}
const REST: Doing = {
  motion: "idle",
  heading: 0,
  velocity: { x: 0, y: 0, z: 0 },
  view: { heading: 0, tilt: 0.2 },
  ground: { x: 0, y: 1, z: 0 },
  landed: 0,
  isCalm: false,
};
type Shown = ReturnType<typeof shown>;
function go({ place, memory, manner }: Shown, doing: Partial<Doing>, seconds: number) {
  for (let left = seconds; left > 0; left -= 1 / 60) {
    memory.undo();
    manner.frame(
      place,
      { ...REST, ...doing, landed: left === seconds ? (doing.landed ?? 0) : 0 },
      1 / 60,
    );
  }
  place.updateMatrixWorld(true);
}

describe("who stands", () => {
  test("stands at ease: feet under the hips, upright, and both soles on the ground", () => {
    for (const time of [0, 0.3, 0.6, 0.9]) {
      const { at } = shown("idle", time);
      const [left, right] = [at("footL"), at("footR")];
      expect(Math.hypot(left.x - right.x, left.z - right.z)).toBeLessThan(0.26);
      expect(left.x - right.x).toBeGreaterThan(0.14);
      expect(Math.abs(left.y - right.y)).toBeLessThan(0.01);
      expect(at("toeL").y).toBeLessThan(0.04);
      // The library has the hips lower, because it bends the knees to fight.
      expect(at("hips").y).toBeGreaterThan(0.89);
      expect(at("head").y - at("hips").y).toBeGreaterThan(0.6);
      // The hands hang beside the hips.
      expect(at("handL").y).toBeLessThan(1);
      expect(Math.abs(at("handL").z - at("hips").z)).toBeLessThan(0.2);
    }
  });
});

describe("the manner of the visitor", () => {
  test("they lean into a start and against a stop, and stand upright again", () => {
    const figure = shown("jog", 0.25);
    const upright = figure.at("head").z;
    const run = { motion: "run", velocity: { x: 0, y: 0, z: 8 } } as const;
    go(figure, run, 0.15);
    expect(figure.manner.lean.ahead).toBeGreaterThan(0.08);
    expect(figure.at("head").z).toBeGreaterThan(upright + 0.06);
    go(figure, run, 2);
    expect(Math.abs(figure.manner.lean.ahead)).toBeLessThan(0.01);
    go(figure, { motion: "idle" }, 0.15);
    expect(figure.manner.lean.ahead).toBeLessThan(-0.06);
  });

  test("they lean to the inside of a turn", () => {
    const figure = shown("jog", 0.25);
    go(figure, { motion: "run", velocity: { x: 0, y: 0, z: 8 } }, 2);
    // To the right is -x for somebody who looks along +z.
    go(figure, { motion: "run", velocity: { x: -5, y: 0, z: 6 } }, 0.12);
    expect(figure.manner.lean.side).toBeGreaterThan(0.05);
    expect(figure.at("head").x).toBeLessThan(figure.at("hips").x);
  });

  test("the head goes where the camera looks, and never further than a head can", () => {
    const figure = shown("idle");
    go(figure, { view: { heading: 0.8, tilt: 0.2 } }, 1.5);
    const { x, z } = figure.looks("head");
    expect(Math.atan2(x, z)).toBeGreaterThan(0.6);
    expect(Math.atan2(x, z)).toBeLessThan(1);
    // The feet do not follow.
    expect(figure.at("footL").x).toBeCloseTo(shown("idle").at("footL").x, 3);
    for (let turn = -3.1; turn < 3.1; turn += 0.1)
      expect(Math.abs(glance(turn, 1.15))).toBeLessThanOrEqual(1.15);
    // Seen from the front they look back at the camera.
    expect(Math.abs(glance(Math.PI - 0.1, 1.15))).toBeLessThan(0.11);
  });

  test("who has nothing to do looks around", () => {
    const figure = shown("idle");
    let widest = 0;
    for (let i = 0; i < 40; i++) {
      go(figure, {}, 1);
      widest = Math.max(widest, Math.abs(figure.manner.look.turn));
    }
    expect(widest).toBeGreaterThan(0.1);
    expect(widest).toBeLessThan(0.6);
  });

  test("the knees give way after a jump, and the feet stay where they are", () => {
    const figure = shown("jog", 0.25);
    const [hips, foot] = [figure.at("hips").y, figure.at("footL")];
    const run = { motion: "walk", landed: 7 } as const;
    go(figure, run, 0.1);
    expect(figure.at("hips").y).toBeLessThan(hips - 0.08);
    expect(figure.at("footL").distanceTo(foot)).toBeLessThan(0.02);
    go(figure, { motion: "walk" }, 1.5);
    expect(figure.at("hips").y).toBeCloseTo(hips, 2);
  });

  test("on a slope each foot finds its own height", () => {
    const figure = shown("idle");
    const flat = [figure.at("footL"), figure.at("footR")];
    const ground = new Vector3(-0.42, 0.9, 0).normalize();
    go(figure, { ground }, 1.5);
    for (const [i, name] of ["footL", "footR"].entries()) {
      const now = figure.at(name);
      const rise = -(ground.x * flat[i]!.x) / ground.y;
      expect(now.y - flat[i]!.y).toBeCloseTo(rise, 1);
      expect(Math.sign(now.y - flat[i]!.y)).toBe(Math.sign(rise));
    }
  });

  test("before the clip goes on, every bone is where the clip left it", () => {
    const figure = shown("jog", 0.4);
    const all = ["hips", "spine001", "spine003", "neck", "head", "thighL", "shinR", "footL"];
    const before = all.map((name) => figure.find(name).matrixWorld.toArray());
    go(
      figure,
      {
        motion: "run",
        velocity: { x: 3, y: 0, z: 7 },
        landed: 6,
        ground: { x: 0.3, y: 0.95, z: 0.1 },
        view: { heading: 1, tilt: 0.6 },
      },
      0.2,
    );
    figure.memory.undo();
    figure.root.rotation.set(0, 0, 0);
    figure.place.updateMatrixWorld(true);
    all.forEach((name, i) =>
      figure
        .find(name)
        .matrixWorld.toArray()
        .forEach((value, k) => expect(value, name).toBeCloseTo(before[i]![k]!, 6)),
    );
  });

  test("with reduced motion only the clips are shown", () => {
    const figure = shown("jog", 0.25);
    const before = figure.at("head");
    go(
      figure,
      {
        motion: "run",
        isCalm: true,
        velocity: { x: 0, y: 0, z: 8 },
        landed: 7,
        view: { heading: 1, tilt: 1 },
        ground: { x: 0.4, y: 0.9, z: 0 },
      },
      0.3,
    );
    expect(figure.at("head").distanceTo(before)).toBeLessThan(0.001);
  });
});

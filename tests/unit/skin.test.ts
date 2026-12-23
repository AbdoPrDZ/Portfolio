import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { OBJECT_SIZES } from "@/city/kit/free";
import { STREET_SIZES } from "@/city/kit/land";
import { MATERIALS } from "@/city/kit/types";
import { baseSkin, type ObjectLook } from "@/scene/skins/base";
import { describe, expect, it } from "vitest";

type Node = { name?: string; mesh?: number; children?: number[]; translation?: number[] };
type Model = {
  nodes: Node[];
  meshes: { primitives: { attributes: { POSITION: number } }[] }[];
  accessors: { min: number[]; max: number[] }[];
};
function open(name: string) {
  const file = readFileSync(`public/assets/models/${name}.glb`);
  return JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()) as Model;
}

/** The corners of everything under a node, from the lowest to the highest. */
function limits(model: Model, name: string) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  const visit = (index: number, [x = 0, y = 0, z = 0]: number[]) => {
    const { mesh, children = [], translation = [0, 0, 0] } = model.nodes[index]!;
    const at = [x + translation[0]!, y + translation[1]!, z + translation[2]!];
    for (const { attributes } of mesh === undefined ? [] : model.meshes[mesh]!.primitives) {
      const box = model.accessors[attributes.POSITION]!;
      for (const axis of [0, 1, 2]) {
        min[axis] = Math.min(min[axis]!, at[axis]! + box.min[axis]!);
        max[axis] = Math.max(max[axis]!, at[axis]! + box.max[axis]!);
      }
    }
    for (const child of children) visit(child, at);
  };
  visit(
    model.nodes.findIndex((node) => node.name === name),
    [0, 0, 0],
  );
  return { min, max };
}

type Size = { width: number; depth: number; height: number };
/** It must not stand further out than its place, and must not be a toy that is lost in it. */
function expectToFit(
  file: Model,
  { model, scale: [x, y, z] }: ObjectLook,
  size: Size,
  deep = 0.05,
) {
  const parts = [model, `${model}-cover`]
    .filter((name) => file.nodes.some((node) => node.name === name))
    .map((name) => limits(file, name));
  expect(parts.length, model).toBeGreaterThan(0);
  const [min, max] = [
    [0, 1, 2].map((axis) => Math.min(...parts.map((part) => part.min[axis]!))),
    [0, 1, 2].map((axis) => Math.max(...parts.map((part) => part.max[axis]!))),
  ];
  expect(Math.max(-min[0]!, max[0]!) * x).toBeLessThanOrEqual(size.width / 2 + 0.01);
  expect(Math.max(-min[2]!, max[2]!) * z).toBeLessThanOrEqual(size.depth / 2 + 0.01);
  expect(max[1]! * y).toBeLessThanOrEqual(size.height + 0.01);
  expect(min[1]! * y).toBeGreaterThan(-deep);
  expect((max[0]! - min[0]!) * x, `${model} is too narrow`).toBeGreaterThan(size.width * 0.8);
}

describe("the base skin", () => {
  it("has a look for every material", () => {
    // The colour of `accent` comes from the robot of each building.
    const own = MATERIALS.filter((material) => material !== "accent");
    expect(Object.keys(baseSkin.materials).sort()).toEqual(own.sort());
  });

  it.each(Object.entries(baseSkin.objects))("keeps the %s inside its place", (role, look) => {
    const place = OBJECT_SIZES[role as keyof typeof OBJECT_SIZES];
    expectToFit(open("objects"), look, place);
  });

  it.each(Object.entries(baseSkin.land.models))(
    "keeps the %s of the streets inside its place",
    (role, look) => {
      // A planter goes a little into the ground, for slopes.
      const deep = role === "planter" ? 0.12 : 0.05;
      expectToFit(open("objects"), look, STREET_SIZES[role as keyof typeof STREET_SIZES], deep);
    },
  );

  it("has furniture for somebody of 1.83 metres", () => {
    const high = (look: ObjectLook, name = look.model) =>
      limits(open("objects"), name).max[1]! * look.scale[1];
    const { couch, armchair, table } = baseSkin.objects;
    // The back of a seat ends at the chest of somebody who stands beside it, and a low table at the knee.
    for (const seat of [couch, armchair]) {
      expect(high(seat, `${seat.model}-cover`)).toBeGreaterThan(1.1);
      expect(high(seat, `${seat.model}-cover`)).toBeLessThan(1.35);
    }
    expect(high(table)).toBeGreaterThan(0.42);
    expect(high(table)).toBeLessThan(0.55);
    expect(high(baseSkin.land.models.bench!)).toBeGreaterThan(1);
  });

  it("cannot change a layout: nothing in the kit knows a skin", () => {
    const folder = "src/city/kit";
    for (const name of readdirSync(folder)) {
      expect(readFileSync(join(folder, name), "utf8"), name).not.toMatch(/from ".*(scene|three)/);
    }
  });
});

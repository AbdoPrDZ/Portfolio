import { readFileSync } from "node:fs";
import { Box3, Vector3, type BufferAttribute } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { beforeAll, expect, test } from "vitest";
import { CARRIES } from "@/scene/robot/body";
import { createFigure, HEIGHT } from "@/scene/robot/figure";
import { baseSkin } from "@/scene/skins/base";

// The robots that explain the buildings: their body is made in code, on the bones of a file.

type Model = Parameters<typeof createFigure>[0];
let model: Model;
beforeAll(async () => {
  const data = readFileSync("public/assets/models/robot.glb");
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  model = await new GLTFLoader().parseAsync(buffer as ArrayBuffer, "");
});

const skinOf = (figure: ReturnType<typeof createFigure>) =>
  figure.root.getObjectByProperty("isSkinnedMesh", true) as import("three").SkinnedMesh;
const trianglesOf = (figure: ReturnType<typeof createFigure>) =>
  skinOf(figure).geometry.index!.count / 3;

test("a guide robot is one shape, as tall as planned, and stands on the ground", () => {
  const figure = createFigure(model, baseSkin.robot, "#ff0000");
  figure.root.updateMatrixWorld(true);
  const box = new Box3().setFromBufferAttribute(
    skinOf(figure).geometry.getAttribute("position") as BufferAttribute,
  );
  const scale = figure.root.scale.y;
  expect(box.min.y * scale).toBeGreaterThan(-0.02);
  expect(box.min.y * scale).toBeLessThan(0.02);
  expect(box.max.y * scale).toBeCloseTo(HEIGHT, 1);
  expect(figure.root.getObjectsByProperty("isMesh", true)).toHaveLength(1);
});

test("both versions stay within their triangles, and no point is broken", () => {
  const figure = createFigure(model, baseSkin.robot, "#ff0000");
  expect(trianglesOf(figure)).toBeLessThan(14_000);
  for (const isFar of [false, true]) {
    figure.show(isFar);
    const { position, normal } = skinOf(figure).geometry.attributes;
    for (const { array } of [position!, normal!])
      expect((array as Float32Array).every((one) => Number.isFinite(one))).toBe(true);
    const long = new Vector3();
    let flat = 0;
    for (let i = 0; i < normal!.count; i++)
      if (long.fromBufferAttribute(normal as BufferAttribute, i).length() < 0.5) flat++;
    expect(flat, "points without a direction").toBe(0);
  }
  expect(trianglesOf(figure)).toBeLessThan(7_000);
});

test("every part of the body hangs on a bone that moves it", () => {
  const figure = createFigure(model, baseSkin.robot, "#ff0000");
  const used = new Set(skinOf(figure).geometry.getAttribute("skinIndex").array);
  for (const [i, name] of CARRIES.entries()) {
    if (used.has(i)) continue;
    throw new Error(`Nothing hangs on "${name}"`);
  }
  expect(skinOf(figure).skeleton.bones).toHaveLength(CARRIES.length);
});

test("the colour of the building is on the body, and the rest is shared", () => {
  const [red, blue] = ["#ff0000", "#0000ff"].map((accent) =>
    skinOf(createFigure(model, baseSkin.robot, accent)),
  );
  const count = (skin: typeof red, wanted: [number, number, number]) => {
    const { array } = skin!.geometry.getAttribute("color");
    let found = 0;
    for (let i = 0; i < array.length; i += 3)
      if (wanted.every((value, c) => array[i + c] === value)) found++;
    return found;
  };
  expect(count(red, [1, 0, 0])).toBeGreaterThan(50);
  expect(count(red, [0, 0, 1])).toBe(0);
  expect(count(blue, [0, 0, 1])).toBe(count(red, [1, 0, 0]));
  expect(red!.geometry.getAttribute("position")).toBe(blue!.geometry.getAttribute("position"));
});

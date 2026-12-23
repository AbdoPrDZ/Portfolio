import { ESLint } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";

const eslint = new ESLint();
const RULES = ["no-restricted-imports", "no-restricted-syntax"];

async function problems(code: string, filePath = "src/sim/player/example.ts") {
  const [result] = await eslint.lintText(code, { filePath });
  return result!.messages.filter(({ ruleId }) => ruleId && RULES.includes(ruleId)).length;
}

describe("src/sim stays free of React and of the renderer", () => {
  // The first use loads the linter and all its rules, which is slow on a busy computer.
  beforeAll(async () => {
    await problems("export {};\n");
  }, 60_000);

  it.each([
    'import { useState } from "react";',
    'import { createRoot } from "react-dom/client";',
    'import { Vector3 } from "three";',
    'import type { Vector3 } from "three";',
    'import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";',
    'import { useFrame } from "@react-three/fiber";',
    'import { create } from "zustand";',
    'import { Box } from "@/scene/TestScene";',
    'import { Hud } from "../../ui/hud";',
    'export { Vector3 } from "three";',
    'const three = await import("three");',
  ])("refuses %s", async (code) => {
    expect(await problems(`${code}\n`)).toBe(1);
  });

  it.each([
    'import RAPIER from "@dimforge/rapier3d-compat";',
    'import { createStore } from "zustand/vanilla";',
    'import { loadPhysics } from "../physics";',
    'import { city } from "@/city/data/city";',
  ])("allows %s", async (code) => {
    expect(await problems(`${code}\n`)).toBe(0);
  });

  it("does not limit the scene", async () => {
    expect(await problems('import { Vector3 } from "three";\n', "src/scene/example.ts")).toBe(0);
  });
});

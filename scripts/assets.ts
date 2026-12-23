// Packs the models and sounds that the site uses from `assets/download/` into `public/assets/`: npm run assets
//
// Each packed file needs its record in `src/content/assets.ts`, or `npm run check:content` stops the build.

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { packSounds } from "../src/lib/audio/bank.ts";
import { carShapes } from "./lib/car.ts";
import { carSounds } from "./lib/car-sounds.ts";
import { citySounds } from "./lib/city-sounds.ts";
import { foliagePicture } from "./lib/foliage.ts";
import { pack, type Source } from "./lib/glb.ts";
import { objectPicture, objectShapes, packShapes } from "./lib/objects.ts";
import { materialPicture } from "./lib/materials.ts";
import { peopleFile, raised, standing } from "./lib/people.ts";

const root = join(import.meta.dirname, "..");
const download = (path: string) => join(root, "assets/download", path);
const LIBRARY =
  "quaternius/universal-animation-library/Animation Library[Standard]/Godot/AnimationLibrary_Godot_Standard.glb";

/**
 * Movements of the visitor on seats. Those of the city are higher than the chair of the library, and in a car lower: there
 * the feet stand on the street at first, and then on the floor of the car.
 */
const [HIGH, LOW, FLOOR] = [0.14, -0.2, -0.34];
const seats = {
  sitDown: ["Sitting_Enter", HIGH],
  sit: ["Sitting_Idle_Loop", HIGH],
  getUp: ["Sitting_Exit", HIGH],
  getIn: ["Sitting_Enter", LOW],
  drive: ["Driving_Loop", FLOOR],
  getOut: ["Sitting_Exit", LOW],
} as const;

/** Movements of somebody who stands. The library shows a fighter. */
const stands = { idle: "Idle_Loop", interact: "Interact" } as const;

const files: Record<string, Source[]> = {
  "assets/models/visitor.glb": [
    {
      file: download(LIBRARY),
      isBare: true,
      animations: {
        ...stands,
        walk: "Walk_Loop",
        jog: "Jog_Fwd_Loop",
        sprint: "Sprint_Loop",
        jump: "Jump_Start",
        fall: "Jump_Loop",
        land: "Jump_Land",
        swim: "Swim_Fwd_Loop",
        float: "Swim_Idle_Loop",
        ...Object.fromEntries(Object.entries(seats).map(([name, [clip]]) => [name, clip])),
      },
      changes: Object.fromEntries([
        ...(await Promise.all(
          Object.entries(seats).map(
            async ([name, [clip, lift]]) =>
              [name, await raised(download(LIBRARY), clip, lift)] as const,
          ),
        )),
        ...(await Promise.all(
          Object.entries(stands).map(
            async ([name, clip]) => [name, await standing(download(LIBRARY), clip)] as const,
          ),
        )),
      ]),
    },
  ],
  "assets/models/robot.glb": [
    {
      file: download("threejs/robot-expressive/RobotExpressive.glb"),
      animations: { idle: "Idle", walk: "Walking", run: "Running", wave: "Wave", nod: "Yes" },
    },
  ],
};

function save(name: string, data: Uint8Array) {
  const path = join(root, "public", name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
  console.log(`${name}: ${(data.length / 1024).toFixed(0)} KB`);
}

save("assets/textures/plants.webp", await foliagePicture(download("")));
save("assets/textures/materials.webp", await materialPicture(download("")));
save("assets/textures/objects.webp", await objectPicture(download("")));
save("assets/models/objects.glb", packShapes(objectShapes(download(""))));
save("assets/models/car.glb", packShapes(carShapes(download("petkov/challenger/Challenger.glb"))));
save("assets/sounds/car.bin", packSounds(carSounds(download("fsd50k"))));
save("assets/sounds/city.bin", packSounds(citySounds(download("fsd50k"))));
save("assets/models/people.bin", await peopleFile(download(LIBRARY)));
for (const [name, sources] of Object.entries(files)) {
  const missing = sources.find(({ file }) => !existsSync(file));
  if (missing) {
    console.error(`${missing.file} is missing. Run: node scripts/fetch-assets.mjs`);
    process.exit(1);
  }
  save(name, await pack(sources));
}

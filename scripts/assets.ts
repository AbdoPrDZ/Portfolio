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
import { peopleFile } from "./lib/people.ts";

const root = join(import.meta.dirname, "..");
const download = (path: string) => join(root, "assets/download", path);
const LIBRARY =
  "quaternius/universal-animation-library/Animation Library[Standard]/Godot/AnimationLibrary_Godot_Standard.glb";

const files: Record<string, Source[]> = {
  "assets/models/visitor.glb": [
    {
      file: download(LIBRARY),
      animations: {
        Idle_Loop: "idle",
        Walk_Loop: "walk",
        Jog_Fwd_Loop: "jog",
        Sprint_Loop: "sprint",
        Jump_Start: "jump",
        Jump_Loop: "fall",
        Jump_Land: "land",
        Interact: "interact",
        Swim_Fwd_Loop: "swim",
        Swim_Idle_Loop: "float",
        Driving_Loop: "drive",
      },
    },
  ],
  "assets/models/robot.glb": [
    {
      file: download("threejs/robot-expressive/RobotExpressive.glb"),
      animations: {
        Idle: "idle",
        Walking: "walk",
        Running: "run",
        Wave: "wave",
        Yes: "nod",
      },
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

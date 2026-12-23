// Downloads the free 3D objects, textures, skies and sounds listed below into assets/download/ (git-ignored).
// Run: node scripts/fetch-assets.mjs
// What is already there is skipped. Rules and uses: .agents/blueprints/PRS_LAND.assets.md
import { execFile } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "assets", "download");
const PARALLEL = 5;
const OGA = "https://opengameart.org/sites/default/files/";

const kaykit = [
  "City-Builder-Bits",
  "Furniture-Bits",
  "Prototype-Bits",
  "Space-Base-Bits",
  "Restaurant-Bits",
  "Character-Pack-Adventures",
].map((name) => ({
  dir: `kaykit/${name.toLowerCase()}`,
  author: "Kay Lousberg",
  page: `https://github.com/KayKit-Game-Assets/KayKit-${name}-1.0`,
  archive: `https://codeload.github.com/KayKit-Game-Assets/KayKit-${name}-1.0/tar.gz/refs/heads/main`,
}));

const openGameArt = (source, author, packs) =>
  packs.map(([slug, file]) => ({
    dir: `${source}/${slug}`,
    author,
    page: `https://opengameart.org/content/${slug}`,
    archive: OGA + file,
  }));

const kenney = openGameArt("kenney", "Kenney (kenney.nl)", [
  ["furniture-kit", "kenney_furniturePack.zip"],
  ["city-kit-commercial", "kenney_city-kit-commercial_2.1.zip"],
  ["city-kit-suburban", "kenney_city-kit-suburban_2.0.zip"],
  ["city-kit-industrial", "kenney_city-kit-industrial_2.0.zip"],
  ["city-kit-roads", "kenney_city-kit-roads_2.2.zip"],
  ["building-kit", "kenney_building-kit.zip"],
  ["car-kit", "kenney_car-kit_3.1.zip"],
  ["nature-kit", "Nature%20Kit%20%282.1%29.zip"],
  ["space-kit", "space-kit-1.0.zip"],
  ["interface-sounds", "kenney_interfaceSounds.zip"],
]);

const quaternius = openGameArt("quaternius", "Quaternius (quaternius.com)", [
  ["universal-animation-library", "universal_animation_librarystandard.zip"],
  ["universal-animation-library-2", "universal_animation_library_2standard.zip"],
  ["stylized-nature-megakit", "stylized_nature_megakitstandard.zip"],
  ["modular-sci-fi-megakit", "modular_scifi_megakitstandard.zip"],
  ["animated-lowpoly-robot", "Animated%20Robot%20-%20Oct%202018.zip"],
]);

const robot = [
  {
    dir: "threejs/robot-expressive",
    author: "Tomás Laulhé, modified by Don McCurdy",
    page: "https://github.com/mrdoob/three.js/tree/r187/examples/models/gltf/RobotExpressive",
    files: ["RobotExpressive.glb", "README.md"].map((name) => ({
      name,
      url: `https://raw.githubusercontent.com/mrdoob/three.js/r187/examples/models/gltf/RobotExpressive/${name}`,
    })),
  },
];

/**
 * Cars that ask for a credit. The first one is used, and its credit is on the page /credits. The pages themselves ask
 * for an account; the open collection Objaverse holds the same files, with the licence and the author in each of them.
 */
const cars = [
  [
    "petkov/challenger",
    "preslav.petkov0606",
    "Challenger",
    "000-113",
    "94208b77d32a4934afd88f52615fd4b8",
  ],
  // Looked at, and not used.
  [
    "sketchfab/v12-goblin",
    "Olli Teittinen (ollitei)",
    "V12Goblin",
    "000-112",
    "0a20e49ad5774d778567cb5c3f345786",
  ],
  [
    "sketchfab/rayback-mohawk",
    "Swiss_Fox",
    "RaybackMohawk",
    "000-124",
    "2c5ea0d5f73246549c0b9b68f53627e9",
  ],
  ["sketchfab/gourami", "Fishboe", "Gourami", "000-101", "bf29aca039c447ab913608e3f6818875"],
  [
    "sketchfab/challenger-gesy",
    "Gesy",
    "Challenger",
    "000-051",
    "2c1f18d2f0214cb7a746fc5dd2baeebe",
  ],
  [
    "sketchfab/challenger-srt",
    "SDC PERFORMANCE",
    "Challenger",
    "000-046",
    "38a1fd572beb433fa2d26d8c1070c8fa",
  ],
  [
    "sketchfab/challenger-1970",
    "Artem P",
    "Challenger",
    "000-142",
    "915d29c2e6af4ef8a48a93337835f3c8",
  ],
  [
    "sketchfab/challenger-demon",
    "javadbayat",
    "Challenger",
    "000-070",
    "c91bea8c7d114555a0d5ca400dc17db6",
  ],
].map(([dir, author, name, folder, id]) => ({
  dir,
  author,
  page: `https://sketchfab.com/3d-models/${id}`,
  licence: "CC BY 4.0",
  files: [
    {
      name: `${name}.glb`,
      url: `https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/${folder}/${id}.glb`,
    },
  ],
}));

/** It asks for a credit too, but is not used any more. */
const khronos = [
  {
    dir: "khronos/car-concept",
    author: "Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH",
    page: "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept",
    licence: "CC BY 4.0",
    files: ["glTF-Binary/CarConcept.glb", "LICENSE.md", "README.md"].map((name) => ({
      name: path.basename(name),
      url: `https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/${name}`,
    })),
  },
];

const polyHaven = (type, ids) =>
  ids.map((id) => ({
    dir: `polyhaven/${type}/${id}`,
    author: "Poly Haven",
    page: `https://polyhaven.com/a/${id}`,
    polyHaven: { type, id },
  }));

const realisticModels = polyHaven("models", [
  "modern_arm_chair_01",
  "sofa_02",
  "sofa_03",
  "modern_coffee_table_01",
  "modern_coffee_table_02",
  "metal_office_desk",
  "bar_chair_round_01",
  "metal_stool_01",
  "Shelf_01",
  "modern_ceiling_lamp_01",
  "desk_lamp_arm_01",
  "potted_plant_01",
  "potted_plant_02",
  "potted_plant_04",
  "planter_box_01",
  "planter_box_02",
  "street_lamp_01",
  "street_lamp_02",
  "modular_street_seating",
  "painted_wooden_bench",
  "fire_hydrant",
  "classic_laptop",
  "circuit_board",
  "retro_multimeter",
  "security_camera_01",
  "Sofa_01",
  "Ottoman_01",
  "mid_century_lounge_chair",
  "coffee_table_round_01",
  "metal_trash_can",
  "outdoor_table_chair_set_01",
  "covered_car",
  "GreenChair_01",
  "metal_stool_02",
]);

const skies = polyHaven("hdris", [
  "kloofendal_48d_partly_cloudy_puresky",
  "belfast_sunset_puresky",
  "kloppenheim_06_puresky",
  "overcast_soil_puresky",
  "satara_night_no_lamps",
  "shanghai_bund",
  "canary_wharf",
]);

/** Photos of leaves have holes around them, so they come in a form that keeps every edge sharp. */
const LEAVES = ["LeafSet013", "LeafSet014", "LeafSet016", "LeafSet019", "LeafSet022", "LeafSet024"];

const surfaces = [
  "Concrete034",
  "Concrete048",
  "Metal049A",
  "Metal063",
  "Facade021A",
  "Facade024A",
  "PavingStones151",
  "PavingStones153",
  "Asphalt031",
  "Road007",
  "Tiles141",
  "Marble012",
  "Travertine009",
  "WoodFloor051",
  "Wood097",
  "Plaster001",
  "Carpet016",
  "Fabric086",
  "Grass001",
  "Plastic013A",
  "Bark001",
  "Bark007",
  "Bark012",
  "Bark014",
  ...LEAVES,
].map((id) => ({
  dir: `ambientcg/${id}`,
  author: "ambientCG",
  page: `https://ambientcg.com/a/${id}`,
  archive: `https://ambientcg.com/get?file=${id}_1K-${LEAVES.includes(id) ? "PNG" : "JPG"}.zip`,
}));

/**
 * Sounds that people gave to freesound.org, from a collection of Hugging Face. Each clip here is CC0: the collection
 * says it for every single one. The page of a clip is freesound.org/s/<number>.
 */
const CLIPS = {
  dev: [
    36834, 42096, 50698, 87681, 113197, 116608, 123022, 127980, 127981, 131385, 148628, 156969,
    157257, 173009, 175234, 191950, 205505, 205507, 205510, 210585, 215712, 218301, 220281, 232794,
    248103, 257905, 260121, 260122, 260124, 267904, 316579, 323496, 331214, 331218, 331542, 346299,
    353953, 363112, 369500, 370277, 371719, 387955, 387964, 387983, 388504, 390849, 391948, 394304,
    395105, 398038, 398460, 400726, 400727, 400733, 400744, 404300, 405114, 405135, 406761, 406763,
    411148, 411526, 413908, 414710, 421134, 422739, 422743, 422745, 422747, 422756, 422762, 425824,
    426021, 427085, 429037, 429038, 431902, 433866,
  ],
  eval: [119449, 136629, 181187, 182785, 208695, 209965, 233557, 233558, 432638],
};
const sounds = [
  {
    dir: "fsd50k",
    author: "Many people of freesound.org, collected by the FSD50K team",
    page: "https://huggingface.co/datasets/Fhrozen/FSD50k",
    files: Object.entries(CLIPS).flatMap(([part, ids]) =>
      ids.map((id) => ({
        name: `${id}.wav`,
        url: `https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/${part}/${id}.wav`,
      })),
    ),
  },
];

const packs = [
  ...robot,
  ...cars,
  ...khronos,
  ...kaykit,
  ...kenney,
  ...quaternius,
  ...surfaces,
  ...skies,
  ...realisticModels,
  ...sounds,
];

async function request(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { "User-Agent": "asset-fetch/1.0" } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response;
    } catch (error) {
      if (attempt === 3) throw new Error(`${url}: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    }
  }
}

async function download(url, file) {
  await mkdir(path.dirname(file), { recursive: true });
  await pipeline(Readable.fromWeb((await request(url)).body), createWriteStream(file));
}

/** A path from a remote list may never leave the folder of its pack. */
function inside(folder, name) {
  const file = path.resolve(folder, name);
  if (!file.startsWith(path.resolve(folder) + path.sep)) throw new Error(`Unsafe path: ${name}`);
  return file;
}

async function filesOnPolyHaven({ type, id }) {
  const files = await (await request(`https://api.polyhaven.com/files/${id}`)).json();
  if (type === "hdris") {
    const { url } = files.hdri["2k"].hdr;
    return [{ name: path.basename(url), url }];
  }
  const { url, include } = files.gltf["1k"].gltf;
  return [
    { name: path.basename(url), url },
    ...Object.entries(include).map(([name, file]) => ({ name, url: file.url })),
  ];
}

async function extract(archive, folder) {
  // The tar of Windows and macOS also opens ZIP files. Linux needs unzip for them.
  const zip = archive.endsWith(".zip");
  if (zip && process.platform === "linux") return run("unzip", ["-q", archive, "-d", folder]);
  const tar =
    process.platform === "win32" ? path.join(process.env.SystemRoot, "System32", "tar.exe") : "tar";
  return run(tar, ["-xf", archive, "-C", folder]);
}

async function fetchPack(pack) {
  const folder = path.join(ROOT, pack.dir);
  if (await stat(folder).catch(() => null)) return "already there";
  const partial = `${folder}.partial`;
  await rm(partial, { recursive: true, force: true });
  await mkdir(partial, { recursive: true });
  if (pack.archive) {
    const archive = `${partial}${pack.archive.includes("tar.gz") ? ".tar.gz" : ".zip"}`;
    await download(pack.archive, archive);
    await extract(archive, partial);
    await rm(archive);
  } else {
    const files = pack.files ?? (await filesOnPolyHaven(pack.polyHaven));
    for (const { name, url } of files) await download(url, inside(partial, name));
  }
  await rename(partial, folder);
  return "downloaded";
}

async function measure(folder) {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name));
  const sizes = await Promise.all(files.map(async (file) => (await stat(file)).size));
  const licence = files.find(
    (file) => /licen[cs]e[^\\/]*\.txt$/i.test(file) || /LICENSE(\.md)?$/.test(file),
  );
  const named = licence
    ? (/CC0|Creative Commons Zero|CC-BY-4\.0/i.exec(await readFile(licence, "utf8"))?.[0] ?? "")
    : null;
  return { files: files.length, bytes: sizes.reduce((sum, size) => sum + size, 0), named };
}

const failed = [];
const queue = [...packs];
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    for (let pack = queue.shift(); pack; pack = queue.shift()) {
      try {
        console.log(`${pack.dir}: ${await fetchPack(pack)}`);
      } catch (error) {
        failed.push(pack.dir);
        console.error(`${pack.dir}: FAILED, ${error.message}`);
      }
    }
  }),
);

const rows = [];
let total = 0;
for (const pack of packs.filter(({ dir }) => !failed.includes(dir))) {
  const { files, bytes, named } = await measure(path.join(ROOT, pack.dir));
  total += bytes;
  const { licence = "CC0" } = pack;
  const isSame = /BY/i.test(licence) === /BY/i.test(named ?? "");
  const proof =
    named === null
      ? "stated on the source page"
      : named && isSame
        ? "licence file in the pack"
        : `CHECK: licence file does not say ${licence}`;
  rows.push(
    `| \`${pack.dir}\` | ${pack.author} | ${pack.page} | ${licence} | ${proof} | ${files} | ${(bytes / 1e6).toFixed(1)} |`,
  );
}
await writeFile(
  path.join(ROOT, "INDEX.md"),
  `# Downloaded assets

Written by \`scripts/fetch-assets.mjs\`. This folder is git-ignored. CC0 is free for any use and needs no credit. Everything else is credited on /credits.

| Folder | Author | Source | Licence | Confirmed by | Files | MB |
|---|---|---|---|---|---|---|
${rows.join("\n")}

Total: ${rows.length} packs, ${(total / 1e6).toFixed(0)} MB.
`,
);
console.log(`\n${rows.length} of ${packs.length} packs, ${(total / 1e6).toFixed(0)} MB.`);
if (failed.length) {
  console.error(`Failed: ${failed.join(", ")}`);
  process.exitCode = 1;
}

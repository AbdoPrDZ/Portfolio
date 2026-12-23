import type { Asset } from "./schema.ts";

/** The source of everything on the site that somebody else made. Files in `public/assets/` must be here. */
export const assets: Asset[] = [
  {
    file: "Geist and Geist Mono",
    source: "https://github.com/vercel/geist-font",
    author: "Vercel",
    licence: "SIL Open Font License 1.1",
    date: "2026-12-22",
    changes: "None. Fetched from Google Fonts by each build and served by the site.",
  },
  {
    name: "The visitor and their movements",
    file: "assets/models/visitor.glb",
    source: "https://opengameart.org/content/universal-animation-library",
    author: "Quaternius",
    licence: "CC0 1.0",
    date: "2026-12-22",
    changes: "The figure with 11 of the movements, and stored in a smaller form.",
  },
  {
    name: "The inhabitants and their movements",
    file: "assets/models/people.bin",
    source: "https://opengameart.org/content/universal-animation-library",
    author: "Quaternius",
    licence: "CC0 1.0",
    date: "2026-12-22",
    changes:
      "The figure with 9 of the movements, a quarter of its triangles and other colours. The visor, the ears and the lights are our own, and they sit as high as our benches are.",
  },
  {
    name: "The robots of the buildings",
    file: "assets/models/robot.glb",
    source: "https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf/RobotExpressive",
    author: "Tomás Laulhé, changed by Don McCurdy",
    licence: "CC0 1.0",
    date: "2026-12-22",
    changes:
      "The figure with 5 of the movements, and other colours. Pointing and talking are our own.",
  },
  {
    name: "Sofas, armchairs, tables and benches",
    file: "assets/models/objects.glb",
    source: "https://polyhaven.com/models",
    author: "Poly Haven",
    licence: "CC0 1.0",
    date: "2026-12-22",
    changes:
      "Three models (modern_arm_chair_01, modern_coffee_table_01 and modular_street_seating) with a tenth of their triangles. The sofa is built from the armchair. Rugs, bins and planters are our own.",
  },
  {
    name: "Wood, leather, metal, carpet and concrete",
    file: "assets/textures/objects.webp",
    source: "https://ambientcg.com",
    author: "Poly Haven, and Lennart Demes of ambientCG",
    licence: "CC0 1.0",
    date: "2026-12-22",
    changes:
      "The materials of the three models, with Carpet016 and Concrete034 of ambientCG, in one small picture.",
  },
  {
    name: "Leaves and bark",
    file: "assets/textures/plants.webp",
    source: "https://ambientcg.com/list?type=atlas",
    author: "Lennart Demes, ambientCG",
    licence: "CC0 1.0",
    date: "2026-12-22",
    changes:
      "Photos of leaves (LeafSet016, 019, 022 and 024) put together to twigs, and of bark (Bark001 and 014). The shapes of the trees, bushes and hedges are our own.",
  },
  {
    name: "The cars",
    file: "assets/models/car.glb",
    source:
      "https://sketchfab.com/3d-models/dodge-challenger-srt-hellcat-2015-94208b77d32a4934afd88f52615fd4b8",
    author: "preslav.petkov0606",
    licence: "CC BY 4.0",
    terms: "https://creativecommons.org/licenses/by/4.0/",
    date: "2026-12-23",
    changes:
      "The names, the logos and unseen parts are taken out, and about a hundredth of the triangles is left. The colours, the paint, the tyres, the wider wheel arches, the grilles and the light are our own. No car maker has a part in this city.",
  },
  {
    name: "The sounds of the cars",
    file: "assets/sounds/car.bin",
    source: "https://huggingface.co/datasets/Fhrozen/FSD50k",
    author:
      "RutgerMuller, monotraum, waveplay, ChemiCatz, jmpeeples, PauliusI, biholao, happy_boozer, HoBoTrails and DigPro120, all on freesound.org. Collected by the FSD50K team (CC BY 4.0)",
    licence: "CC0 1.0",
    date: "2026-12-23",
    changes:
      "Cut, cleaned and turned into loops of constant engine speed that follow the car. The whine of the supercharger and the wind are our own.",
  },
  {
    name: "The sounds of the city",
    file: "assets/sounds/city.bin",
    source: "https://huggingface.co/datasets/Fhrozen/FSD50k",
    author:
      "flogman, mrmccormack, kenders2000, Aiyumi, michaeljblake, mariiao2, Yoyodaman234, SpliceSound, EpicWizard, FractalStudios, Iamgiorgio, giddster, ssierra1202, dankri2, AGC66, swordofkings128, Fynixx, monte32, kretopi, KieranKeegan, Maxyspb and theuncertainman, all on freesound.org. Collected by the FSD50K team (CC BY 4.0)",
    licence: "CC0 1.0",
    date: "2026-12-23",
    changes:
      "Cut, cleaned and turned into loops without an end. The voices are mixed syllable by syllable, so nobody says anything. The bell of the elevators is our own.",
  },
];

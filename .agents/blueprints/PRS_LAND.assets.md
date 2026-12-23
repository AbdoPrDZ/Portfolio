# Asset Guide: Pr's Land

Where every 3D object, texture and sound comes from. Part of the blueprint [`PRS_LAND.md`](PRS_LAND.md). Pictures and
recordings of the projects are a different subject: see [`media/README.md`](../../media/README.md).

## Rules

1. **Three ways, in this order**: built by our own code; fetched by the agent from a free source; downloaded by hand by
   the owner, from the list below.
2. **CC0 first** (free for any use, no credit needed). CC-BY is allowed when nothing else fits, and is then credited on the
   credits page.
3. **Never used in the site**: files with an unclear licence, "personal use" or "editorial" files, and files that may not be passed on.
   A website sends its models to every visitor, and the repository may become public.
4. **Every file gets a record** before it is used: source page, author, licence, date, and what was changed.
5. **One style at a time.** Realistic and low-poly models side by side look wrong. Since phase 10C the plants, the
   furniture, the street objects and the cars are realistic, as the owner asked. The visitor and the robots are still
   simple figures. The final style is chosen in phase 18.
6. Nothing that costs money without the owner's approval.

## Where the files are

```text
source on the internet
   |  node scripts/fetch-assets.mjs
   v
assets/download/     everything downloaded, used or not. Git-ignored. INDEX.md lists each pack
   |  the needed models only, compressed, each with its record
   v
public/assets/       what a visitor's browser loads
```

- **Everything that is downloaded is kept in `assets/download/`**, also when it is not used (owner, 2026-12-22).
- The folder is not in Git. `node scripts/fetch-assets.mjs` fills it again and skips what is there. It has been run on
  Windows only so far. To
  add a source, add it to the list in that script.
- Packs downloaded by hand go in `assets/download/by-hand/`.

## Sources

Downloaded and checked on 2026-12-23: 103 packs, 1,056 MB. Every pack is CC0, except the cars of Sketchfab and Khronos,
which are CC BY 4.0. What the site uses is credited on `/credits`.

| Source | Downloaded | Style | Used for |
|---|---|---|---|
| Our own code | - | Ours | Buildings, stairs, elevators, desks, signs, screens, exhibits, the Arduino car, the shapes of trees and bushes, rugs, bins, planters |
| [Geist](https://github.com/vercel/geist-font) by Vercel, SIL Open Font License 1.1 | Fetched from Google Fonts by each build, then served by the site | Text | The base fonts until phase 18 |
| [KayKit](https://github.com/KayKit-Game-Assets) | 6 packs: furniture, city, prototype, space base, restaurant, characters | Low-poly | Nothing any more: replaced in phase 10C |
| [RobotExpressive](https://github.com/mrdoob/three.js/tree/r187/examples/models/gltf/RobotExpressive) by Tomás Laulhé, modified by Don McCurdy | 1 robot, 14 movements | Low-poly | Robot guides: only its skeleton and 5 movements. The body is our own |
| [Quaternius](https://quaternius.com) | 5 packs: two animation libraries, nature, sci-fi interiors, robot | Low-poly, painted | The visitor and the movements |
| [Kenney](https://kenney.nl/assets) | 10 packs: city, roads, buildings, furniture, cars, nature, space, sounds | Low-poly | Nothing now; perhaps button sounds in phase 25 |
| [Poly Haven](https://polyhaven.com) | 34 models, 7 skies | Realistic | Armchair, sofa, table and bench: `modern_arm_chair_01`, `modern_coffee_table_01`, `modular_street_seating` |
| [ambientCG](https://ambientcg.com) | 30 surfaces: concrete, metal, wood, stone, tiles, facades, bark, leaves | Realistic | Leaves (`LeafSet016`, `019`, `022`, `024`), bark (`Bark001`, `014`), carpet (`Carpet016`), concrete (`Concrete034`) |
| [Challenger by preslav.petkov0606](https://sketchfab.com/3d-models/dodge-challenger-srt-hellcat-2015-94208b77d32a4934afd88f52615fd4b8) | 1 car | Realistic | The cars. **CC BY 4.0**: no CC0 car looks real. Names and logos are taken out |
| Other cars of Sketchfab, `sketchfab/` | 7 cars, CC BY 4.0 | Realistic | Nothing: looked at before the choice |
| [Khronos sample assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) | 1 car, CC BY 4.0 | Realistic | Nothing any more: the first car, replaced on 2026-12-23 |
| [FSD50K](https://huggingface.co/datasets/Fhrozen/FSD50k), sounds that people gave to freesound.org | 87 recordings, each one CC0 | Real | All sounds of the car and of the city, from 44 of them |

Kenney and Quaternius packs come from the authors' pages on [OpenGameArt](https://opengameart.org), which offer direct
links.

Limits to remember:

- **Poly Haven models are too heavy as they are.** One armchair is 2.7 MB at the smallest texture size. `npm run assets`
  keeps about a tenth of the triangles (`scripts/lib/simplify.ts`) and puts all their surfaces in one small picture. Its
  trees are 66 to 215 MB each and were not downloaded: ours are built from photos of leaves.
- **The car** has about a hundred times as many triangles in the file as we use. `npm run assets` keeps some 56,000 near the
  visitor and 5,400 far away. The paint, the tyres, the wider wheel arches, the grilles and the light are our own.
- **A car on Sketchfab can be taken from a game.** The one the owner first pointed at was, so its licence is worth nothing.
  Look for how it was made before using one.
- **A sound collection has several licences.** Only the CC0 clips of FSD50K are taken; the collection says it for each clip.
- **Freesound and OpenGameArt do not want automatic visits by AI.** Never fetch from them by yourself. The links that
  `fetch-assets.mjs` already has are for a person who runs it.
- **Quaternius trees need smaller textures.** One tree uses about 8 MB of them, so they wait for Stage 2.
- **The sci-fi interiors pack** keeps its textures in a separate folder, so its models look for them in the wrong place.
  Put them together when a model is taken from it. `Decal_Line_90_001` is incomplete in the pack.
- **Quaternius also has packs under the QAL licence**, which forbids passing the files on. They are not used.
- **Mixamo is not used.** It needs an account, and its files may not be offered separately, which a website does in
  practice.

## What each object uses

| Object | Stage 1 | Stage 2, to decide in phase 18 | First needed |
|---|---|---|---|
| Buildings, stairs, elevators, doors | Our code | Our code with new materials | Phase 5 |
| Reception desk, signs, screens, plates | Our code | Our code | Phase 5 |
| Seating, tables, rugs | Poly Haven, made lighter; rugs are our code | The same | Phase 5, realistic since 10C |
| Benches, street lights, bins, planters | Poly Haven bench; the rest is our code | The same | Phase 9, realistic since 10C |
| Trees and plants | Our code with photos of leaves and bark | The same | Phase 9, realistic since 10C |
| Cars | Challenger, made lighter | The same | Phase 10C |
| Robot guides | RobotExpressive, coloured per building | Our own body on its skeleton (`src/scene/robot/body.ts`), after a picture from the owner | Phase 8, body in phase 19 |
| Visitor | The skeleton and the movements of the Quaternius animation library | A body of our own on it (`src/scene/people/person.ts`), after a picture from the owner | Phase 4, body in phase 19 |
| Inhabitants | The same skeleton, 9 movements as a table | Two bodies of our own, each near with 4,450 and far with 1,060 triangles | Phase 10C, bodies in phase 19 |
| Exhibits | Our code | Our code | Phase 7 |
| Arduino car and electronic parts | Our code | Our code, finer | Phase 12 |
| Surfaces | Plain colours | ambientCG or Poly Haven | Phase 19 |
| Sky | Our code | Our code or Poly Haven | Phase 21 |
| Sounds | Recordings of FSD50K, cut and turned into loops (`scripts/lib/sound.ts`). Drones and joints of robots are made in code | The same, and more | Phase 10C |

**The visitor** has walking, jogging, sprinting, jumping, landing, talking, sitting and using something. Only the needed
movements go into `public/assets/`, because the whole library is 6.7 MB. Nothing that can be seen of its figure is left: `isBare` in
`scripts/lib/glb.ts` keeps the skeleton only. Who stands, sits, swims or gets into a car moves differently from the library
(`scripts/lib/stand.ts`, `people.ts`).

**The robot** already walks, runs, waves, nods, shakes its head, sits, dances and gives a thumbs-up. It has no movement for
turning, pointing or talking. Its head, arms and hands have their own bones, so those three are made in code.

**The Arduino car** is built in code from the 2019 guide: chassis, Arduino Uno, L298N driver, ultrasonic sensor, servo,
breadboard, potentiometer, battery, wheels. Each part is a separate, named piece, because the exhibit takes the car apart.
No model with a clear free licence was found for these parts, and the 12 STL files are not used because nobody has
confirmed where they come from.

## Downloads by hand

**Nothing is needed for Stage 1.** One pack has no direct link and is worth having for Stage 2:

| Pack | Page | For |
|---|---|---|
| Downtown City MegaKit | https://quaternius.itch.io/downtown-city-megakit | Street details |

How:

1. Open the page, choose *Download Now*, then *No thanks, just take me to the downloads*.
2. Check that the page still says CC0.
3. Put the ZIP file in `assets/download/by-hand/`, without opening it.
4. Tell the agent. It checks the licence, picks the needed models, compresses them and writes the record.

To find something else, search [Poly Pizza](https://poly.pizza) or [Sketchfab](https://sketchfab.com) and filter for
**CC0** or **CC Attribution**. Send the page link together with the file, because the licence is on the page.

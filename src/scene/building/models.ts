import { Matrix4, Quaternion, Vector3, type BufferGeometry, type Mesh, type Object3D } from "three";
import { OBJECTS, type ObjectRole, type Placed } from "@/city/kit/types";
import type { PlacedBuilding } from "@/sim/levels/level";
import { place } from "@/sim/space";
import { roomPlant } from "@/scene/foliage/shapes";
import { joined, plain, shapesGeometry, type Shape } from "@/scene/paint";
import type { ObjectLook, Skin } from "@/scene/skins/base";

/** The pots of the plants in the rooms are so high. */
const POT = 0.5;

/** A round pot with earth in it. What grows out of it has another surface: see `plantsGeometry`. */
export function potGeometry({ outside, earth }: Skin["pot"]) {
  const turned = (profile: [number, number][], colour: string): Shape => ({
    is: "turned",
    round: 24,
    at: [0, 0, 0],
    size: [1, 1, 1],
    profile,
    colour,
  });
  return shapesGeometry([
    turned(
      [
        [0.2, 0],
        [0.23, 0.02],
        [0.3, POT - 0.03],
        [0.31, POT],
        [0.275, POT],
        [0.265, POT - 0.05],
      ],
      outside,
    ),
    turned(
      [
        [0.27, POT - 0.06],
        [0, POT - 0.05],
      ],
      earth,
    ),
  ]);
}

/** Which of some colours a building has. */
const coverOf = (covers: string[], id: string) =>
  covers[[...id].reduce((sum, sign) => sum + sign.charCodeAt(0), 0) % covers.length]!;

/** The shape of a model in the file with all objects. Its cover has a colour of its own. */
export function modelOf(scene: Object3D, { model, scale, covers = [] }: ObjectLook, of = "") {
  const parts: BufferGeometry[] = [];
  for (const name of [model, `${model}-cover`]) {
    const mesh = scene.getObjectByName(name) as Mesh | undefined;
    if (!mesh) continue;
    const isCover = name !== model;
    parts.push(plain(mesh.geometry, isCover ? { colour: coverOf(covers, of) } : undefined));
  }
  if (!parts.length) throw new Error(`The file has no model "${model}"`);
  return joined(parts).scale(...scale);
}

const UP = new Vector3(0, 1, 0);

/** Some copies of a shape, each where its piece stands in the city. */
function copies(model: BufferGeometry, pieces: Placed[], ground: PlacedBuilding["ground"]) {
  const made = pieces.map(({ at, heading }) => {
    const { x, y, z } = place(at, ground.at, ground.heading);
    const turn = new Quaternion().setFromAxisAngle(UP, heading + ground.heading);
    return model
      .clone()
      .applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), turn, new Vector3(1, 1, 1)));
  });
  model.dispose();
  return made;
}

/** All furniture on a floor, each piece where it stands in the city. */
export function furnitureParts(
  scene: Object3D,
  furniture: Placed[],
  { ground, layout }: PlacedBuilding,
  skin: Skin,
): BufferGeometry[] {
  return OBJECTS.flatMap((role: ObjectRole) => {
    const pieces = furniture.filter((piece) => piece.role === role);
    if (!pieces.length) return [];
    const model =
      role === "plant"
        ? potGeometry(skin.pot)
        : modelOf(scene, skin.objects[role], layout.building.id);
    return copies(model, pieces, ground);
  });
}

/** Everything green on a floor, or nothing. Two kinds take turns. */
export function plantsGeometry(furniture: Placed[], { ground }: PlacedBuilding) {
  const plants = furniture.filter(({ role }) => role === "plant");
  if (!plants.length) return null;
  return joined(
    [4, 11].flatMap((seed, kind) =>
      copies(
        roomPlant(seed, POT),
        plants
          .filter((_, i) => i % 2 === kind)
          // Turned by its place, so no two that stand together look the same.
          .map((plant) => ({ ...plant, heading: plant.at.x * 1.7 + plant.at.z * 2.3 })),
        ground,
      ),
    ),
  );
}

import { InstancedMesh, Matrix4, Quaternion, Vector3 } from "three";
import { land } from "@/city/data/land";
import { buoys } from "@/city/kit/coast";
import { shapesGeometry } from "../paint";
import type { Vec3 } from "@/sim/space";
import type { Skin } from "../skins/base";
import { surfacesOf } from "../surfaces";

// The buoys on the sea: they show where the water of the city ends, and swing on its waves.

const COLOURS = { hull: "#c8452b", band: "#eef0ec", steel: "#3b444d", lamp: "#7fe3ff" };
/** So far they lean to a side by themselves, in radians, and so much of the slope of a wave they take on. */
const SWINGS = { leans: 0.13, slope: 0.7 };

const EAST = new Vector3(1, 0, 0);

export function createBuoys(skin: Skin) {
  const geometry = shapesGeometry([
    {
      is: "turned",
      at: [0, -0.35, 0],
      size: [1, 1, 1],
      round: 14,
      profile: [
        [0, 0],
        [0.42, 0.06],
        [0.5, 0.3],
        [0.47, 0.6],
        [0.2, 1.12],
      ],
      colour: COLOURS.hull,
    },
    { is: "cylinder", at: [0, 0.83, 0], size: [0.42, 0.14, 0.42], round: 14, colour: COLOURS.band },
    { is: "cylinder", at: [0, 1.06, 0], size: [0.09, 0.34, 0.09], round: 8, colour: COLOURS.steel },
    {
      is: "ball",
      at: [0, 1.3, 0],
      size: [0.2, 0.2, 0.2],
      round: 10,
      colour: COLOURS.lamp,
      shines: 1,
    },
  ]);
  const places = buoys();
  const mesh = new InstancedMesh(geometry, surfacesOf(skin, "many").airy, places.length);
  mesh.receiveShadow = false;
  const [matrix, turn, at, one] = [
    new Matrix4(),
    new Quaternion(),
    new Vector3(),
    new Vector3(1, 1, 1),
  ];
  const [axis, leans] = [new Vector3(), new Quaternion()];
  return {
    mesh,
    /** `time` in seconds: the same that moves the waves. `wave` says how high they are at a place. */
    frame(time: number, wave: (at: Vec3) => number) {
      places.forEach(([x, y], i) => {
        const when = time * 1.15 + x * 0.11 + y * 0.07;
        axis.set(Math.sin(i * 2.4), 0, Math.cos(i * 2.4));
        turn.setFromAxisAngle(axis, Math.sin(when) * SWINGS.leans);
        const high = wave(at.set(x, 0, -y));
        const slope = Math.atan(high - wave(at.set(x, 0, -y - 1))) * SWINGS.slope;
        turn.premultiply(leans.setFromAxisAngle(EAST, slope));
        at.set(x, land.sea.level + high, -y);
        mesh.setMatrixAt(i, matrix.compose(at, turn, one));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (!mesh.boundingSphere) mesh.computeBoundingSphere();
    },
    dispose() {
      geometry.dispose();
      mesh.dispose();
    },
  };
}

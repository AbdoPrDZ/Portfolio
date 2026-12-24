import type { Object3D } from "three";
import { createTrail, type Ribbon } from "@/scene/trail";
import { PEOPLE } from "@/sim/people";
import type { Vec3 } from "@/sim/space";
import { finder } from "./bones";

// The light that stays behind somebody at the second and the third speed: from their shoulders, hips and feet.

/** Each begins at a bone, or some metres beside it. */
const RIBBONS: (Ribbon & { bone: string; side: number })[] = [
  { bone: "spine003", side: 0, wide: 0.3, bright: 0.34, long: 5.2 },
  { bone: "upper_armL", side: 0, wide: 0.075, bright: 0.85, long: 4.6 },
  { bone: "upper_armR", side: 0, wide: 0.075, bright: 0.85, long: 4.6 },
  { bone: "hips", side: 0.16, wide: 0.1, bright: 0.6, long: 4 },
  { bone: "hips", side: -0.16, wide: 0.1, bright: 0.6, long: 4 },
  { bone: "footL", side: 0, wide: 0.12, bright: 1.15, long: 5.6 },
  { bone: "footR", side: 0, wide: 0.12, bright: 1.15, long: 5.6 },
];

/** At the third speed they are so much longer. */
const LONGER = 0.7;

export function createOwnTrail(figure: Object3D) {
  const find = finder(figure);
  const bones = RIBBONS.map(({ bone }) => find(bone));
  const trail = createTrail(
    RIBBONS.map((one) => ({ ...one, wide: one.wide * PEOPLE })),
    { wide: 1.25 * PEOPLE, long: 9, lines: 0.16 },
    0.42,
  );
  return {
    ...trail,
    /** `side` is the direction to their left. */
    frame(
      at: Vec3,
      side: Vec3,
      { trail: shines, hot }: { trail: number; hot: number },
      ground: (x: number, z: number) => number,
      isSeen: boolean,
    ) {
      if (!isSeen && shines > 0.01) figure.parent?.updateWorldMatrix(true, true);
      trail.frame(
        at,
        shines,
        (i, to) => {
          bones[i]!.getWorldPosition(to);
          const by = RIBBONS[i]!.side * PEOPLE;
          to.x += side.x * by;
          to.z += side.z * by;
        },
        ground,
        { hot, stretch: 1 + hot * LONGER },
      );
    },
  };
}

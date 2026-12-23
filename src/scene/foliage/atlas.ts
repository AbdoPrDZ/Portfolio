/** The twigs in the picture for everything that grows. */
export type Twig = "oak" | "beech" | "fir" | "laurel";
export type Bark = "grey" | "brown";

/** Where everything is in that picture, in points. `scripts/lib/foliage.ts` makes it. */
export const ATLAS = {
  width: 1312,
  height: 896,
  /** Each twig has a square, with its stem at the bottom in the middle. */
  twig: 448,
  /** Column and row of each twig. */
  twigs: { oak: [0, 0], beech: [1, 0], fir: [0, 1], laurel: [1, 1] } satisfies Record<
    Twig,
    [number, number]
  >,
  /** Beside the twigs are two pieces of bark, one over the other, and then a white strip for plain colours. */
  bark: 384,
  barks: { grey: 0, brown: 1 } satisfies Record<Bark, number>,
  white: 32,
};

/** A part of the picture as a shape asks for it: from the lower left corner, from 0 to 1. */
export type Cell = { u: number; v: number; wide: number; high: number };

const cell = (left: number, top: number, wide: number, high: number): Cell => ({
  u: left / ATLAS.width,
  v: 1 - (top + high) / ATLAS.height,
  wide: wide / ATLAS.width,
  high: high / ATLAS.height,
});

export const twigCell = (name: Twig) => {
  const [column, row] = ATLAS.twigs[name];
  return cell(column * ATLAS.twig, row * ATLAS.twig, ATLAS.twig, ATLAS.twig);
};
/** A little smaller than its place, or the leaves beside it would shine through from far away. */
export const barkCell = (name: Bark) =>
  cell(ATLAS.twig * 2 + 6, ATLAS.barks[name] * ATLAS.twig + 6, ATLAS.bark - 12, ATLAS.twig - 12);
export const whiteCell = () => cell(ATLAS.width - 16, 16, 1, 1);

/**
 * What things are made of: small pictures without a colour of their own, because the colour of each thing is in its
 * points. Each says how light a point is, in which direction it leans, and how rough it is. `metres` is how much one
 * picture covers. The order is the order in the file.
 */
export const GRAINS = {
  /** Painted walls and lacquer: nearly nothing. */
  paint: { metres: 2 },
  plaster: { metres: 2.4 },
  concrete: { metres: 3 },
  travertine: { metres: 2.6 },
  /** Large stones in rows, with their joints. */
  slabs: { metres: 2.4 },
  /** Small stones, for the edges of a street. */
  setts: { metres: 2.4 },
  asphalt: { metres: 2.2 },
  veneer: { metres: 1.6 },
  oak: { metres: 2.4 },
  metal: { metres: 1.2 },
  carpet: { metres: 0.9 },
  terrazzo: { metres: 1.6 },
  /** Upright strips of wood with dark gaps. */
  slats: { metres: 1 },
  grass: { metres: 2.4 },
} as const;
export type Grain = keyof typeof GRAINS;
export const GRAIN_NAMES = Object.keys(GRAINS) as Grain[];

/** The file: four grey cells for each grain, side by side: light, lean across, lean along, and roughness. */
export const SHEET = { cell: 512, across: 8 } as const;
const cells = GRAIN_NAMES.length * 4;
export const SHEET_SIZE = {
  width: SHEET.cell * SHEET.across,
  height: SHEET.cell * Math.ceil(cells / SHEET.across),
};
/** Where a cell begins, in points. */
export const cellAt = (grain: number, part: number) => {
  const i = grain * 4 + part;
  return {
    left: (i % SHEET.across) * SHEET.cell,
    top: Math.floor(i / SHEET.across) * SHEET.cell,
  };
};

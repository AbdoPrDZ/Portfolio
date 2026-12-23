// The picture with the materials of all furniture and street objects. `scripts/lib/objects.ts` makes it.

export const OBJECT_PICTURE = { width: 2048, height: 1024 };

/** Where each material is, in points: from the left, from the top, and its size. */
export const OBJECT_CELLS = {
  leather: [0, 0, 512, 512],
  chair: [512, 0, 512, 512],
  table: [1024, 0, 512, 512],
  timber: [1536, 0, 512, 512],
  armrests: [512, 512, 256, 256],
  supports: [768, 512, 256, 256],
  carpet: [1024, 512, 512, 512],
  concrete: [1536, 512, 512, 512],
  /** Everything that has only a colour looks at the lower left corner, which is also where a shape without places looks. */
  white: [0, 512, 512, 512],
} satisfies Record<string, [left: number, top: number, wide: number, high: number]>;
export type ObjectCell = keyof typeof OBJECT_CELLS;

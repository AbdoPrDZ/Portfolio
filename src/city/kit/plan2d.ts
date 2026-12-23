import type { Rect } from "./types.ts";
import type { Layout } from "./types.ts";
import { bayArea, partArea } from "./free.ts";

export type FloorDrawing = {
  walls: Rect[];
  panes: Rect[];
  stairs: Rect[];
  bays: { id: string; area: Rect }[];
  rooms: { id: string; name: string; area: Rect }[];
};

/** One floor seen from above, cut at the height of a person. It comes from the same layout as the walls. */
export function drawFloor(layout: Layout, level: number): FloorDrawing {
  const cut = layout.levels[level]! + 1.4;
  const cutting = layout.parts.filter(
    ({ at, size, slope, unseen, stops }) =>
      !unseen &&
      stops !== "none" &&
      slope === undefined &&
      at.y - size.y / 2 < cut &&
      at.y + size.y / 2 > cut,
  );
  const seen = (glass: boolean) =>
    cutting.filter(({ material }) => (material === "glass") === glass).map(partArea);
  return {
    walls: seen(false),
    panes: seen(true),
    stairs: layout.parts
      .filter((part) => part.level === level && part.material === "step" && part.stops === "none")
      .map(partArea),
    bays: layout.bays
      .filter((bay) => bay.level === level)
      .map((bay) => ({ id: bay.id, area: bayArea(bay) })),
    rooms: layout.rooms
      .filter((room) => room.level === level)
      .map(({ id, name, area }) => ({ id, name, area })),
  };
}

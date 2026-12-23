import { mediaFiles } from "../content/media.ts";
import { buildings } from "./data/buildings/index.ts";
import { districts } from "./data/districts.ts";
import type { Basis, Building, BuildingId, Exhibit } from "./schema.ts";

// Names and look-ups for everything in the city. Ids are built here and nowhere else:
//
//   b1                      a building
//   b1.2                    its second floor
//   b1.2.install            a room
//   b1.2.install.module     an exhibit

export const floorId = (building: string, level: number) => `${building}.${level}`;
export const roomId = (building: string, level: number, room: string) =>
  `${floorId(building, level)}.${room}`;
export const exhibitId = (building: string, level: number, room: string, exhibit: string) =>
  `${roomId(building, level, room)}.${exhibit}`;

export const findBuilding = (id: BuildingId) => buildings.find((building) => building.id === id)!;

export const buildingsIn = (district: string) => buildings.filter(({ id }) => id[0] === district);
export const districtOf = (building: Building) =>
  districts.find(({ id }) => id === building.id[0])!;

/** Every exhibit of a building, with its full id. */
export const exhibitsIn = (building: Building) =>
  building.floors.flatMap((floor, level) =>
    floor.rooms.flatMap((room) =>
      room.exhibits.map((exhibit) => ({
        id: exhibitId(building.id, level, room.id, exhibit.id),
        room: roomId(building.id, level, room.id),
        level,
        exhibit,
      })),
    ),
  );

/** The building with the main exhibition of a project. */
export const homeOf = (project: string) =>
  buildings.find((building) => building.home.includes(project));

/** What the small plate on an exhibit says. A screen shows a drawing until its first file arrives. */
export function basisOf(exhibit: Exhibit): Basis {
  if (exhibit.type !== "screen") return exhibit.basis;
  return exhibit.media.some((slot) => mediaFiles[slot]) ? "recorded" : "concept";
}

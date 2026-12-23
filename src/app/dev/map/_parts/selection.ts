import { buildings } from "@/city/data/buildings";
import { districts } from "@/city/data/districts";
import { districtOf } from "@/city/places";
import type { Building, District, Floor, Room } from "@/city/schema";

/** What the visitor of the map looks at. The address holds it: `#b`, `#b1`, `#b1.2`, `#b1.2.install`. */
export type Selection = {
  district?: District;
  building?: Building;
  floor?: { level: number; floor: Floor };
  room?: Room;
};

/** An address that leads nowhere shows as much as it can: `#b1.9` is building B1. */
export function readSelection(address: string): Selection {
  const [first = "", level = "", name] = address.split(".");
  const building = buildings.find(({ id }) => id === first);
  if (!building) return { district: districts.find(({ id }) => id === first) };

  const district = districtOf(building);
  const floor = /^\d$/.test(level) ? building.floors[Number(level)] : undefined;
  if (!floor) return { district, building };
  return {
    district,
    building,
    floor: { level: Number(level), floor },
    room: floor.rooms.find(({ id }) => id === name),
  };
}

import type { City } from "../schema.ts";

export const city: City = {
  radius: 270,
  plaza: { radius: 45 },
  ring: { radius: 130, width: 12 },
  avenue: { width: 14 },
  floorHeight: { ground: 6, upper: 4.5 },
};

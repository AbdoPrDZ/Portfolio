import type { Building } from "../../schema.ts";

export const d4: Building = {
  id: "d4",
  name: "Database Center",
  position: { across: 34, along: 0 },
  faces: "left",
  size: { width: 26, depth: 18 },
  core: "left",
  stairs: 1,
  elevators: 1,
  facade: { style: "shades" },
  robot: { name: "Query", accent: "#4d7ea8", voice: { pitch: 0.9, rate: 0.96 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "vault", type: "object-with-callouts", basis: "concept", about: [] }],
        },
      ],
    },
    {
      title: "PostgreSQL",
      rooms: [
        {
          id: "postgresql",
          name: "PostgreSQL",
          type: "exhibition",
          exhibits: [
            {
              id: "separation",
              type: "comparison",
              basis: "simulation",
              about: ["j-erp", "codesecretary"],
            },
          ],
        },
      ],
    },
    {
      title: "Small and fast stores",
      rooms: [
        {
          id: "stores",
          name: "Small and fast stores",
          type: "exhibition",
          exhibits: [
            {
              id: "stores",
              type: "story-wall",
              basis: "real data",
              about: ["realtime-packages", "localmind", "beda3a"],
            },
          ],
        },
      ],
    },
  ],
  home: [],
  seeAlso: ["b1", "a4", "c2", "e3", "e1"],
  next: ["d1"],
  open: false,
};

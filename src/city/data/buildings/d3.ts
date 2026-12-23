import type { Building } from "../../schema.ts";

export const d3: Building = {
  id: "d3",
  name: "Cloud & Containers Center",
  position: { across: -33, along: -14 },
  faces: "right",
  size: { width: 22, depth: 16 },
  core: "back-left",
  stairs: 1,
  elevators: 1,
  facade: { style: "plain" },
  robot: { name: "Crate", accent: "#c7783a", voice: { pitch: 0.8, rate: 1.02 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "yard", type: "object-with-callouts", basis: "concept", about: [] }],
        },
      ],
    },
    {
      title: "Start the stack",
      rooms: [
        {
          id: "stack",
          name: "Start the stack",
          type: "exhibition",
          exhibits: [{ id: "order", type: "switchboard", basis: "simulation", about: ["j-erp"] }],
        },
      ],
    },
  ],
  home: [],
  seeAlso: ["b1", "a3"],
  next: ["d4"],
  open: false,
};

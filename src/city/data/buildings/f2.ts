import type { Building } from "../../schema.ts";

export const f2: Building = {
  id: "f2",
  name: "Electronics Lab",
  position: { across: 32, along: 0 },
  faces: "left",
  size: { width: 24, depth: 16 },
  core: "back-left",
  stairs: 1,
  elevators: 1,
  facade: { style: "plain" },
  robot: { name: "Ohm", accent: "#ffc81e", voice: { pitch: 0.85, rate: 1.0 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [
            { id: "circuit", type: "flow-line", basis: "concept", about: [], large: true },
          ],
        },
      ],
    },
    {
      title: "Circuits, and what comes next",
      rooms: [
        {
          id: "circuits",
          name: "Circuits, and what comes next",
          type: "exhibition",
          exhibits: [
            { id: "rlc", type: "story-wall", basis: "concept", about: ["rlc-circuit-tool"] },
            { id: "learning", type: "story-wall", basis: "real data", about: ["skills"] },
          ],
        },
      ],
    },
  ],
  home: ["rlc-circuit-tool"],
  seeAlso: ["e2"],
  next: ["e2"],
  open: true,
};

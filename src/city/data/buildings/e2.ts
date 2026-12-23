import type { Building } from "../../schema.ts";

export const e2: Building = {
  id: "e2",
  name: "Education Building",
  position: { across: -35, along: 14 },
  faces: "right",
  size: { width: 22, depth: 18 },
  core: "left",
  stairs: 1,
  elevators: 1,
  facade: { style: "shades" },
  robot: { name: "Byte", accent: "#46b5ff", voice: { pitch: 1.35, rate: 1.08 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "steps", type: "timeline", basis: "concept", about: [] }],
        },
      ],
    },
    {
      title: "From electricity to software",
      rooms: [
        {
          id: "studies",
          name: "From electricity to software",
          type: "exhibition",
          exhibits: [{ id: "studies", type: "story-wall", basis: "real data", about: ["career"] }],
        },
      ],
    },
    {
      title: "ALX learning projects",
      rooms: [
        {
          id: "alx",
          name: "ALX learning projects",
          type: "exhibition",
          exhibits: [{ id: "exercises", type: "code-wall", basis: "real data", about: ["alx"] }],
        },
      ],
    },
  ],
  home: ["alx"],
  seeAlso: ["f2"],
  next: ["e1"],
  open: false,
};

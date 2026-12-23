import type { Building } from "../../schema.ts";

export const e4: Building = {
  id: "e4",
  name: "Personal Profile Headquarters",
  position: { across: -35, along: -14 },
  faces: "right",
  size: { width: 22, depth: 18 },
  core: "right",
  stairs: 1,
  elevators: 1,
  facade: { style: "fins", crown: "steps" },
  robot: { name: "Echo", accent: "#ff9f43", voice: { pitch: 1.05, rate: 1.0 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [
            { id: "portrait", type: "story-wall", basis: "real data", about: ["profile"] },
          ],
        },
      ],
    },
    {
      title: "Skills map",
      rooms: [
        {
          id: "skills",
          name: "Skills map",
          type: "exhibition",
          exhibits: [{ id: "map", type: "switchboard", basis: "real data", about: ["skills"] }],
        },
      ],
    },
    {
      title: "Contact office",
      rooms: [
        {
          id: "contact",
          name: "Contact office",
          type: "exhibition",
          exhibits: [{ id: "links", type: "story-wall", basis: "real data", about: ["profile"] }],
        },
      ],
    },
  ],
  home: [],
  seeAlso: ["a3", "b1", "c2", "d1", "e1", "f1"],
  next: ["p1"],
  open: false,
};

import type { Building } from "../../schema.ts";

export const p1: Building = {
  id: "p1",
  name: "Welcome Pavilion",
  position: { across: 0, along: -62 },
  faces: "onward",
  size: { width: 30, depth: 30 },
  core: "back-right",
  stairs: 1,
  elevators: 1,
  facade: { style: "shades", crown: "ring" },
  robot: { name: "Pico", accent: "#35d6ff", voice: { pitch: 1.2, rate: 1.04 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception and city model",
          type: "reception",
          exhibits: [
            {
              id: "model",
              type: "object-with-callouts",
              basis: "real data",
              about: [],
              large: true,
            },
          ],
        },
      ],
    },
    {
      title: "First steps",
      rooms: [
        {
          id: "gallery",
          name: "First steps gallery",
          type: "exhibition",
          exhibits: [{ id: "welcome", type: "story-wall", basis: "real data", about: ["profile"] }],
        },
        { id: "balcony", name: "Balcony", type: "view", exhibits: [] },
      ],
    },
  ],
  home: [],
  seeAlso: ["a3", "b1", "c2", "d1", "e1", "f1"],
  next: ["b1", "f1"],
  open: true,
};

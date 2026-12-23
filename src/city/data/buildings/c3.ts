import type { Building } from "../../schema.ts";

export const c3: Building = {
  id: "c3",
  name: "Machine Learning & Vision Lab",
  position: { across: 33, along: 14 },
  faces: "left",
  size: { width: 22, depth: 18 },
  core: "left",
  stairs: 1,
  elevators: 1,
  facade: { style: "plain" },
  robot: { name: "Iris", accent: "#e0559b", voice: { pitch: 1.2, rate: 1.0 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "numbers", type: "comparison", basis: "concept", about: [] }],
        },
      ],
    },
    {
      title: "Finding a face",
      rooms: [
        {
          id: "detection",
          name: "Finding a face",
          type: "exhibition",
          exhibits: [
            {
              id: "detection",
              type: "flow-line",
              basis: "simulation",
              about: ["face-recognition"],
            },
          ],
        },
      ],
    },
    {
      title: "Recognizing it",
      rooms: [
        {
          id: "recognition",
          name: "Recognizing it",
          type: "exhibition",
          exhibits: [
            { id: "matching", type: "flow-line", basis: "simulation", about: ["face-recognition"] },
            { id: "credits", type: "story-wall", basis: "real data", about: ["face-recognition"] },
          ],
        },
      ],
    },
  ],
  home: ["face-recognition"],
  seeAlso: ["c2"],
  next: ["f1"],
  open: false,
};

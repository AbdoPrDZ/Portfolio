import type { Building } from "../../schema.ts";

export const f1: Building = {
  id: "f1",
  name: "Robotics Workshop",
  position: { across: 0, along: 39 },
  faces: "back",
  size: { width: 30, depth: 30 },
  core: "back-right",
  stairs: 1,
  elevators: 1,
  facade: { style: "shades", crown: "steps" },
  robot: { name: "Servo", accent: "#ff5a36", voice: { pitch: 1.1, rate: 1.08 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [
            {
              id: "car",
              type: "object-with-callouts",
              basis: "real data",
              about: ["autonomous-car"],
              large: true,
            },
          ],
        },
        {
          id: "track",
          name: "Test track",
          type: "outdoor",
          position: { across: -39, along: 26 },
          size: { width: 30, depth: 28 },
          exhibits: [
            { id: "drive", type: "autonomous-car", basis: "simulation", about: ["autonomous-car"] },
          ],
        },
      ],
    },
    {
      title: "How it sees",
      rooms: [
        {
          id: "sensor",
          name: "How it sees",
          type: "exhibition",
          exhibits: [
            { id: "echo", type: "flow-line", basis: "simulation", about: ["autonomous-car"] },
          ],
        },
      ],
    },
    {
      title: "How it was built",
      rooms: [
        {
          id: "build",
          name: "How it was built",
          type: "exhibition",
          exhibits: [
            { id: "code", type: "code-wall", basis: "real data", about: ["autonomous-car"] },
            { id: "guide", type: "story-wall", basis: "real data", about: ["autonomous-car"] },
            {
              id: "condition",
              type: "decision-wall",
              basis: "real data",
              about: ["autonomous-car"],
            },
          ],
        },
      ],
    },
  ],
  home: ["autonomous-car"],
  seeAlso: ["f2"],
  next: ["f2"],
  open: true,
};

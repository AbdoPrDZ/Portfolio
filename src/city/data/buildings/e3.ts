import type { Building } from "../../schema.ts";

export const e3: Building = {
  id: "e3",
  name: "Technical Library",
  position: { across: 35, along: 0 },
  faces: "left",
  size: { width: 26, depth: 18 },
  core: "back-left",
  stairs: 1,
  elevators: 1,
  facade: { style: "plain" },
  robot: { name: "Page", accent: "#a98467", voice: { pitch: 1.0, rate: 0.94 } },
  floors: [
    {
      title: "Reception and reading room",
      rooms: [
        {
          id: "reception",
          name: "Reception and reading room",
          type: "reception",
          exhibits: [
            { id: "notes", type: "object-with-callouts", basis: "real data", about: [] },
            {
              id: "clock",
              type: "object-with-callouts",
              basis: "real data",
              about: ["digital-clock"],
              media: ["digital-clock/default", "digital-clock/hover", "digital-clock/custom"],
            },
          ],
        },
      ],
    },
    {
      title: "CodeSecretary",
      rooms: [
        {
          id: "day",
          name: "CodeSecretary",
          type: "exhibition",
          exhibits: [
            {
              id: "day",
              type: "comparison",
              basis: "simulation",
              about: ["codesecretary"],
              media: ["codesecretary/timeline"],
            },
          ],
        },
      ],
    },
    {
      title: "Lessons learned",
      rooms: [
        {
          id: "lessons",
          name: "Lessons learned",
          type: "exhibition",
          exhibits: [
            { id: "data", type: "decision-wall", basis: "real data", about: ["darija-llm-lab"] },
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
  home: ["codesecretary", "digital-clock"],
  seeAlso: ["c2", "f1"],
  next: ["c4"],
  open: false,
};

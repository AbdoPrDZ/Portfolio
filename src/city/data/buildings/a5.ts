import type { Building } from "../../schema.ts";

export const a5: Building = {
  id: "a5",
  name: "Software Architecture Building",
  position: { across: 33, along: -15 },
  faces: "left",
  size: { width: 24, depth: 18 },
  core: "back-left",
  stairs: 1,
  elevators: 1,
  facade: { style: "shades" },
  robot: { name: "Layer", accent: "#00a7c4", voice: { pitch: 0.9, rate: 0.98 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "layers", type: "layer-model", basis: "concept", about: [] }],
        },
      ],
    },
    {
      title: "Shapes",
      rooms: [
        {
          id: "shapes",
          name: "Shapes",
          type: "exhibition",
          exhibits: [
            { id: "modules", type: "layer-model", basis: "real data", about: ["j-erp"] },
            { id: "one-core", type: "layer-model", basis: "real data", about: ["localmind"] },
            { id: "services", type: "layer-model", basis: "real data", about: ["codesecretary"] },
          ],
        },
      ],
    },
    {
      title: "Decisions",
      rooms: [
        {
          id: "decisions",
          name: "Decisions",
          type: "exhibition",
          exhibits: [
            { id: "schema", type: "decision-wall", basis: "real data", about: ["j-erp"] },
            { id: "permissions", type: "decision-wall", basis: "real data", about: ["j-erp"] },
            {
              id: "durations",
              type: "decision-wall",
              basis: "real data",
              about: ["codesecretary"],
            },
            { id: "rollback", type: "decision-wall", basis: "real data", about: ["otacenter"] },
            { id: "context", type: "decision-wall", basis: "real data", about: ["localmind"] },
          ],
        },
      ],
    },
    {
      title: "How this city works",
      rooms: [
        {
          id: "city",
          name: "How this city works",
          type: "exhibition",
          exhibits: [{ id: "city", type: "layer-model", basis: "real data", about: [] }],
        },
      ],
    },
  ],
  home: [],
  seeAlso: ["b1", "c2", "e3", "a3"],
  next: ["e3"],
  open: false,
};

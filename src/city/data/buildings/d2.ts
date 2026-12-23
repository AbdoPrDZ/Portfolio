import type { Building } from "../../schema.ts";

export const d2: Building = {
  id: "d2",
  name: "DevOps Tower",
  position: { across: -34, along: 14 },
  faces: "right",
  size: { width: 22, depth: 18 },
  core: "right",
  stairs: 1,
  elevators: 1,
  facade: { style: "fins", crown: "steps" },
  robot: { name: "Patch", accent: "#3fae49", voice: { pitch: 1.0, rate: 1.06 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "stations", type: "flow-line", basis: "concept", about: [] }],
        },
      ],
    },
    {
      title: "Checks before release",
      rooms: [
        {
          id: "checks",
          name: "Checks before release",
          type: "exhibition",
          exhibits: [
            {
              id: "checks",
              type: "checkpoint",
              basis: "simulation",
              about: ["j-erp", "codesecretary"],
            },
          ],
        },
      ],
    },
    {
      title: "Testers first",
      rooms: [
        {
          id: "testers",
          name: "Testers first",
          type: "exhibition",
          exhibits: [
            { id: "promotion", type: "flow-line", basis: "simulation", about: ["otacenter"] },
          ],
        },
      ],
    },
  ],
  home: [],
  seeAlso: ["a3", "b1", "e3"],
  next: ["d3"],
  open: false,
};

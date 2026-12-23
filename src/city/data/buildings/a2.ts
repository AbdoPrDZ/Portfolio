import type { Building } from "../../schema.ts";

export const a2: Building = {
  id: "a2",
  name: "Frontend Development Tower",
  position: { across: -33, along: 15 },
  faces: "right",
  size: { width: 22, depth: 18 },
  core: "back-left",
  stairs: 1,
  elevators: 1,
  facade: { style: "shades", crown: "blades" },
  robot: { name: "Pixel", accent: "#ff6fb1", voice: { pitch: 1.3, rate: 1.05 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "sizes", type: "comparison", basis: "concept", about: [] }],
        },
      ],
    },
    {
      title: "Building a page",
      rooms: [
        {
          id: "builder",
          name: "Building a page",
          type: "exhibition",
          exhibits: [{ id: "parts", type: "switchboard", basis: "simulation", about: ["j-erp"] }],
        },
      ],
    },
    {
      title: "Dashboards",
      rooms: [
        {
          id: "dashboards",
          name: "Dashboards",
          type: "exhibition",
          exhibits: [
            {
              id: "dashboards",
              type: "screen",
              about: ["otacenter", "codesecretary"],
              media: ["otacenter/dashboard", "codesecretary/timeline"],
            },
          ],
        },
      ],
    },
    {
      title: "Three languages",
      rooms: [
        {
          id: "languages",
          name: "Three languages",
          type: "exhibition",
          exhibits: [
            {
              id: "directions",
              type: "comparison",
              basis: "simulation",
              about: ["j-erp", "7isab"],
            },
          ],
        },
      ],
    },
  ],
  home: [],
  seeAlso: ["b1", "a3", "e3"],
  next: ["a3"],
  open: false,
};

import type { Building } from "../../schema.ts";

export const a1: Building = {
  id: "a1",
  name: "Backend Engineering Tower",
  position: { across: -33, along: -15 },
  faces: "right",
  size: { width: 22, depth: 18 },
  core: "left",
  stairs: 1,
  elevators: 1,
  facade: { style: "fins", crown: "steps" },
  robot: { name: "Route", accent: "#2864f5", voice: { pitch: 1.0, rate: 1.06 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "request", type: "flow-line", basis: "simulation", about: [] }],
        },
      ],
    },
    {
      title: "Stock Management System",
      rooms: [
        {
          id: "stock",
          name: "Stock Management System",
          type: "exhibition",
          exhibits: [
            {
              id: "pages",
              type: "screen",
              about: ["stock-management"],
              media: [
                "stock-management/dashboard",
                "stock-management/products",
                "stock-management/orders",
              ],
            },
            { id: "story", type: "story-wall", basis: "real data", about: ["stock-management"] },
          ],
        },
      ],
    },
    {
      title: "Rules and access",
      rooms: [
        {
          id: "access",
          name: "Rules and access",
          type: "exhibition",
          exhibits: [
            { id: "rules", type: "checkpoint", basis: "simulation", about: ["j-erp", "otacenter"] },
          ],
        },
      ],
    },
    {
      title: "More backends",
      rooms: [
        {
          id: "backends",
          name: "More backends",
          type: "exhibition",
          exhibits: [
            {
              id: "backends",
              type: "story-wall",
              basis: "concept",
              about: ["kaizen-exchange", "service-electronic", "transfer-tracking"],
            },
          ],
        },
      ],
    },
  ],
  home: ["stock-management", "kaizen-exchange", "service-electronic", "transfer-tracking"],
  seeAlso: ["b1", "a3"],
  next: ["a2"],
  open: false,
};

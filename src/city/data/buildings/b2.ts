import type { Building } from "../../schema.ts";

export const b2: Building = {
  id: "b2",
  name: "Business Automation Center",
  position: { across: 35, along: 14 },
  faces: "left",
  size: { width: 24, depth: 18 },
  core: "right",
  stairs: 1,
  elevators: 1,
  facade: { style: "plain" },
  robot: { name: "Relay", accent: "#ff7a33", voice: { pitch: 1.15, rate: 1.12 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "copying", type: "comparison", basis: "simulation", about: [] }],
        },
      ],
    },
    {
      title: "Client Debt Limit",
      rooms: [
        {
          id: "limits",
          name: "Client Debt Limit",
          type: "exhibition",
          exhibits: [
            { id: "limits", type: "checkpoint", basis: "simulation", about: ["client-debt-limit"] },
          ],
        },
      ],
    },
    {
      title: "Systems that agree",
      rooms: [
        {
          id: "sync",
          name: "Systems that agree",
          type: "exhibition",
          exhibits: [
            { id: "bridge", type: "flow-line", basis: "simulation", about: ["ecommerce-bridge"] },
            { id: "shop", type: "story-wall", basis: "concept", about: ["odoo-ecom"] },
          ],
        },
      ],
    },
  ],
  home: ["client-debt-limit", "ecommerce-bridge", "odoo-ecom"],
  seeAlso: ["a3"],
  next: ["b4"],
  open: true,
};

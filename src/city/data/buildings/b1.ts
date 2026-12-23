import type { Building } from "../../schema.ts";

export const b1: Building = {
  id: "b1",
  name: "ERP & Odoo Tower",
  position: { across: 0, along: 44 },
  faces: "back",
  size: { width: 30, depth: 30 },
  core: "back-left",
  stairs: 1,
  elevators: 2,
  facade: { style: "modules", crown: "terrace" },
  finish: "crafted",
  robot: { name: "Ledger", accent: "#d99a1c", voice: { pitch: 0.85, rate: 1.0 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "company", type: "flow-line", basis: "simulation", about: [] }],
        },
      ],
    },
    {
      title: "Odoo development",
      rooms: [
        {
          id: "odoo",
          name: "Odoo development",
          type: "exhibition",
          exhibits: [
            { id: "versions", type: "timeline", basis: "real data", about: ["career"] },
            {
              id: "command-line",
              type: "story-wall",
              basis: "real data",
              about: ["odoo-command-line"],
            },
            {
              id: "small-modules",
              type: "story-wall",
              basis: "concept",
              about: ["small-odoo-modules"],
            },
          ],
        },
      ],
    },
    {
      title: "J-ERP",
      rooms: [
        {
          id: "idea",
          name: "The idea",
          type: "exhibition",
          exhibits: [
            {
              id: "layers",
              type: "layer-model",
              basis: "real data",
              about: ["j-erp"],
              media: ["j-erp/form"],
            },
          ],
        },
        {
          id: "install",
          name: "Install a module",
          type: "exhibition",
          exhibits: [
            {
              id: "module",
              type: "module-install",
              basis: "simulation",
              about: ["j-erp"],
              media: ["j-erp/install-module", "j-erp/modules"],
            },
          ],
        },
        {
          id: "security",
          name: "Security",
          type: "exhibition",
          exhibits: [
            { id: "permissions", type: "decision-wall", basis: "real data", about: ["j-erp"] },
          ],
        },
      ],
    },
    {
      title: "Odoo Bridge",
      rooms: [
        {
          id: "bridge",
          name: "Odoo Bridge",
          type: "exhibition",
          exhibits: [
            { id: "crossing", type: "checkpoint", basis: "concept", about: ["odoo-bridge"] },
          ],
        },
      ],
    },
    {
      title: "ALG-Mart",
      rooms: [
        {
          id: "market",
          name: "ALG-Mart",
          type: "exhibition",
          exhibits: [{ id: "orders", type: "flow-line", basis: "concept", about: ["alg-mart"] }],
        },
      ],
    },
    {
      title: "ERP in practice",
      rooms: [
        {
          id: "practice",
          name: "ERP in practice",
          type: "exhibition",
          exhibits: [{ id: "areas", type: "switchboard", basis: "real data", about: ["career"] }],
        },
        { id: "gallery", name: "Viewing gallery", type: "view", exhibits: [] },
      ],
    },
  ],
  home: ["j-erp", "odoo-command-line", "odoo-bridge", "alg-mart", "small-odoo-modules"],
  seeAlso: ["c1", "b4"],
  next: ["b2"],
  open: true,
};

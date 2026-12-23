import type { Building } from "../../schema.ts";

export const b4: Building = {
  id: "b4",
  name: "Data Management Center",
  position: { across: -35, along: 0 },
  faces: "right",
  size: { width: 26, depth: 18 },
  core: "left",
  stairs: 1,
  elevators: 1,
  facade: { style: "fins" },
  robot: { name: "Index", accent: "#7f9b2f", voice: { pitch: 0.95, rate: 0.98 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "papers", type: "comparison", basis: "concept", about: [] }],
        },
      ],
    },
    {
      title: "From records to answers",
      rooms: [
        {
          id: "answers",
          name: "From records to answers",
          type: "exhibition",
          exhibits: [
            {
              id: "spreadsheet",
              type: "screen",
              about: ["odoo-ai-spreadsheet"],
              media: ["odoo-ai-spreadsheet/ask", "odoo-ai-spreadsheet/result"],
            },
            {
              id: "reach",
              type: "switchboard",
              basis: "simulation",
              about: ["odoo-ai-spreadsheet"],
            },
          ],
        },
      ],
    },
    {
      title: "Keeping data safe",
      rooms: [
        {
          id: "safety",
          name: "Keeping data safe",
          type: "exhibition",
          exhibits: [
            { id: "drafts", type: "decision-wall", basis: "real data", about: ["j-erp"] },
            { id: "deletion", type: "decision-wall", basis: "real data", about: ["j-erp"] },
          ],
        },
      ],
    },
  ],
  home: ["odoo-ai-spreadsheet"],
  seeAlso: ["b1", "d4"],
  next: ["c1"],
  open: true,
};

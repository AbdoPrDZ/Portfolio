import type { Building } from "../../schema.ts";

export const c1: Building = {
  id: "c1",
  name: "AI Engineering Center",
  position: { across: -33, along: 0 },
  faces: "right",
  size: { width: 24, depth: 18 },
  core: "back-left",
  stairs: 1,
  elevators: 1,
  facade: { style: "shades" },
  robot: { name: "Vector", accent: "#5b6dff", voice: { pitch: 1.0, rate: 1.0 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "loop", type: "flow-line", basis: "simulation", about: [] }],
        },
      ],
    },
    {
      title: "Odoo AI Assistant",
      rooms: [
        {
          id: "assistant",
          name: "Odoo AI Assistant",
          type: "exhibition",
          exhibits: [
            {
              id: "chat",
              type: "screen",
              about: ["odoo-ai-assistant"],
              media: ["odoo-ai-assistant/chat"],
            },
            {
              id: "versions",
              type: "timeline",
              basis: "real data",
              about: ["odoo-ai-assistant", "odoo-ai-spreadsheet"],
            },
          ],
        },
      ],
    },
    {
      title: "One interface, many models",
      rooms: [
        {
          id: "models",
          name: "One interface, many models",
          type: "exhibition",
          exhibits: [
            {
              id: "models",
              type: "switchboard",
              basis: "simulation",
              about: ["odoo-ai-spreadsheet", "localmind"],
            },
          ],
        },
      ],
    },
  ],
  home: ["odoo-ai-assistant"],
  seeAlso: ["c2", "b4"],
  next: ["c2"],
  open: false,
};

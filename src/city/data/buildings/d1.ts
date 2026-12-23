import type { Building } from "../../schema.ts";

export const d1: Building = {
  id: "d1",
  name: "Networking & Security Center",
  position: { across: 0, along: 44 },
  faces: "back",
  size: { width: 30, depth: 30 },
  core: "back-left",
  stairs: 1,
  elevators: 2,
  facade: { style: "shades", crown: "blades" },
  robot: { name: "Cipher", accent: "#d8434e", voice: { pitch: 0.75, rate: 0.98 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "gate", type: "checkpoint", basis: "simulation", about: [] }],
        },
      ],
    },
    {
      title: "Smart Proxy Pass",
      rooms: [
        {
          id: "gateway",
          name: "Smart Proxy Pass",
          type: "exhibition",
          exhibits: [
            { id: "gateway", type: "checkpoint", basis: "concept", about: ["smart-proxy-pass"] },
          ],
        },
      ],
    },
    {
      title: "Sessions and permissions",
      rooms: [
        {
          id: "sessions",
          name: "Sessions and permissions",
          type: "exhibition",
          exhibits: [
            { id: "sessions", type: "decision-wall", basis: "real data", about: ["j-erp"] },
          ],
        },
      ],
    },
    {
      title: "Locked end to end",
      rooms: [
        {
          id: "encryption",
          name: "Locked end to end",
          type: "exhibition",
          exhibits: [{ id: "journey", type: "flow-line", basis: "simulation", about: ["7isab"] }],
        },
      ],
    },
  ],
  home: ["smart-proxy-pass"],
  seeAlso: ["b1", "a3"],
  next: ["d2"],
  open: false,
};

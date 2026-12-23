import type { Building } from "../../schema.ts";

export const c4: Building = {
  id: "c4",
  name: "Intelligent Agents Center",
  position: { across: 33, along: -14 },
  faces: "left",
  size: { width: 22, depth: 18 },
  core: "back-right",
  stairs: 1,
  elevators: 1,
  facade: { style: "fins" },
  robot: { name: "Prompt", accent: "#9a5cff", voice: { pitch: 1.1, rate: 1.04 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "desk", type: "flow-line", basis: "concept", about: [] }],
        },
      ],
    },
    {
      title: "IT-AI-Agent",
      rooms: [
        {
          id: "support",
          name: "IT-AI-Agent",
          type: "exhibition",
          exhibits: [
            { id: "support", type: "story-wall", basis: "concept", about: ["it-ai-agent"] },
          ],
        },
      ],
    },
    {
      title: "ai-skills",
      rooms: [
        {
          id: "rules",
          name: "ai-skills",
          type: "exhibition",
          exhibits: [
            { id: "rules", type: "decision-wall", basis: "real data", about: ["ai-skills"] },
          ],
        },
      ],
    },
  ],
  home: ["it-ai-agent", "ai-skills"],
  seeAlso: ["c2"],
  next: ["e3"],
  open: false,
};

import type { Building } from "../../schema.ts";

export const c2: Building = {
  id: "c2",
  name: "Local AI Laboratory",
  position: { across: 0, along: 44 },
  faces: "back",
  size: { width: 30, depth: 30 },
  core: "back-right",
  stairs: 1,
  elevators: 2,
  facade: { style: "fins", crown: "steps" },
  robot: { name: "Token", accent: "#00b8a9", voice: { pitch: 0.8, rate: 0.96 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "computer", type: "object-with-callouts", basis: "concept", about: [] }],
        },
      ],
    },
    {
      title: "LocalMind: one request",
      rooms: [
        {
          id: "request",
          name: "One request",
          type: "exhibition",
          exhibits: [
            {
              id: "walk",
              type: "request-walk",
              basis: "simulation",
              about: ["localmind"],
              media: ["localmind/session"],
            },
          ],
        },
      ],
    },
    {
      title: "LocalMind: memory and limits",
      rooms: [
        {
          id: "memory",
          name: "Memory and limits",
          type: "exhibition",
          exhibits: [
            {
              id: "limits",
              type: "checkpoint",
              basis: "simulation",
              about: ["localmind"],
              media: ["localmind/memory"],
            },
          ],
        },
      ],
    },
    {
      title: "Darija-LLM-Lab: the right dialect",
      rooms: [
        {
          id: "dialect",
          name: "The right dialect",
          type: "exhibition",
          exhibits: [
            { id: "filter", type: "switchboard", basis: "simulation", about: ["darija-llm-lab"] },
          ],
        },
      ],
    },
    {
      title: "Darija-LLM-Lab: an honest failure",
      rooms: [
        {
          id: "failure",
          name: "An honest failure",
          type: "exhibition",
          exhibits: [
            { id: "echo", type: "decision-wall", basis: "real data", about: ["darija-llm-lab"] },
            { id: "cost", type: "decision-wall", basis: "real data", about: ["darija-llm-lab"] },
          ],
        },
      ],
    },
  ],
  home: ["localmind", "darija-llm-lab"],
  seeAlso: ["c1"],
  next: ["c3"],
  open: false,
};

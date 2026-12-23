import type { Building } from "../../schema.ts";

export const e1: Building = {
  id: "e1",
  name: "Professional Journey Center",
  position: { across: 0, along: 44 },
  faces: "back",
  size: { width: 30, depth: 30 },
  core: "back-right",
  stairs: 1,
  elevators: 2,
  facade: { style: "fins", crown: "ring" },
  robot: { name: "Atlas", accent: "#e0b03a", voice: { pitch: 0.95, rate: 0.98 } },
  floors: [
    {
      title: "Reception: 2019",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [
            {
              id: "beginning",
              type: "timeline",
              basis: "real data",
              about: ["career", "autonomous-car", "face-recognition"],
            },
          ],
        },
      ],
    },
    {
      title: "2019 to 2022",
      rooms: [
        {
          id: "first-apps",
          name: "First apps",
          type: "exhibition",
          exhibits: [
            {
              id: "pages",
              type: "screen",
              about: ["wallet-app", "factory-system-lite"],
              media: ["wallet-app/home", "factory-system-lite/home"],
            },
            {
              id: "years",
              type: "timeline",
              basis: "real data",
              about: ["islamic-chat", "wallet-app", "factory-system-lite"],
            },
          ],
        },
      ],
    },
    {
      title: "2023 to 2025",
      rooms: [
        {
          id: "freelance",
          name: "Packages and freelance work",
          type: "exhibition",
          exhibits: [
            {
              id: "years",
              type: "timeline",
              basis: "real data",
              about: ["career", "beda3a", "realtime-packages"],
              media: ["beda3a/data-model"],
            },
          ],
        },
      ],
    },
    {
      title: "2025 to today",
      rooms: [
        {
          id: "today",
          name: "2025 to today",
          type: "exhibition",
          exhibits: [
            {
              id: "years",
              type: "timeline",
              basis: "real data",
              about: [
                "career",
                "otacenter",
                "localmind",
                "j-erp",
                "darija-llm-lab",
                "7isab",
                "codesecretary",
                "ai-skills",
              ],
            },
          ],
        },
      ],
    },
  ],
  home: ["islamic-chat", "wallet-app", "factory-system-lite", "beda3a"],
  seeAlso: ["f1", "c3", "a4", "a3", "b1", "c2", "e3", "c4"],
  next: ["e4"],
  open: false,
};

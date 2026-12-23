import type { Building } from "../../schema.ts";

export const a3: Building = {
  id: "a3",
  name: "Mobile Development Center",
  position: { across: 0, along: 47 },
  faces: "back",
  size: { width: 30, depth: 30 },
  core: "back-right",
  stairs: 1,
  elevators: 2,
  facade: { style: "fins", crown: "ring" },
  robot: { name: "Swipe", accent: "#7c5cff", voice: { pitch: 1.25, rate: 1.08 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "phones", type: "object-with-callouts", basis: "concept", about: [] }],
        },
      ],
    },
    {
      title: "OTACenter",
      rooms: [
        {
          id: "control",
          name: "OTACenter control room",
          type: "exhibition",
          exhibits: [
            {
              id: "release",
              type: "update-wall",
              basis: "simulation",
              about: ["otacenter"],
              media: ["otacenter/dashboard", "otacenter/release", "otacenter/statistics"],
            },
          ],
        },
      ],
    },
    {
      title: "Update clients and OTAStore",
      rooms: [
        {
          id: "clients",
          name: "Update clients",
          type: "exhibition",
          exhibits: [
            { id: "rollback", type: "update-wall", basis: "simulation", about: ["otacenter"] },
          ],
        },
        {
          id: "store",
          name: "OTAStore",
          type: "exhibition",
          exhibits: [
            {
              id: "store",
              type: "screen",
              about: ["otacenter"],
              media: ["otastore/store", "otastore/update"],
            },
          ],
        },
      ],
    },
    {
      title: "7isab",
      rooms: [
        {
          id: "7isab",
          name: "7isab",
          type: "exhibition",
          exhibits: [
            {
              id: "pages",
              type: "screen",
              about: ["7isab"],
              media: ["7isab/home", "7isab/prayers", "7isab/tasks", "7isab/wallet", "7isab/arabic"],
            },
            { id: "story", type: "story-wall", basis: "real data", about: ["7isab"] },
          ],
        },
      ],
    },
    {
      title: "Android and chat",
      rooms: [
        {
          id: "ussd",
          name: "USSDCommand",
          type: "exhibition",
          exhibits: [
            { id: "command", type: "flow-line", basis: "simulation", about: ["ussd-command"] },
          ],
        },
        {
          id: "chat",
          name: "Real-time Chat App",
          type: "exhibition",
          exhibits: [
            { id: "message", type: "flow-line", basis: "simulation", about: ["chat-app"] },
          ],
        },
      ],
    },
    {
      title: "Apps for field teams",
      rooms: [
        {
          id: "field",
          name: "Apps for field teams",
          type: "exhibition",
          exhibits: [
            {
              id: "apps",
              type: "story-wall",
              basis: "concept",
              about: ["assets-review-app", "sale-order-preparation-app"],
            },
          ],
        },
      ],
    },
  ],
  home: [
    "otacenter",
    "7isab",
    "ussd-command",
    "chat-app",
    "assets-review-app",
    "sale-order-preparation-app",
  ],
  seeAlso: ["b1", "e1"],
  next: ["a4"],
  open: false,
};

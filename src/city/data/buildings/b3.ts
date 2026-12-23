import type { Building } from "../../schema.ts";

export const b3: Building = {
  id: "b3",
  name: "API & Integrations Building",
  position: { across: 35, along: -14 },
  faces: "left",
  size: { width: 22, depth: 18 },
  core: "back-right",
  stairs: 1,
  elevators: 1,
  facade: { style: "shades" },
  robot: { name: "Link", accent: "#1f9ed1", voice: { pitch: 1.05, rate: 1.04 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [{ id: "sockets", type: "switchboard", basis: "concept", about: [] }],
        },
      ],
    },
    {
      title: "Clients for other systems",
      rooms: [
        {
          id: "clients",
          name: "Clients for other systems",
          type: "exhibition",
          exhibits: [
            {
              id: "clients",
              type: "story-wall",
              basis: "concept",
              about: ["sawa9ly-api", "project-timeline"],
            },
            { id: "good-api", type: "story-wall", basis: "concept", about: [] },
          ],
        },
      ],
    },
    {
      title: "Messages in real time",
      rooms: [
        {
          id: "messages",
          name: "Messages in real time",
          type: "exhibition",
          exhibits: [
            { id: "event", type: "flow-line", basis: "simulation", about: ["realtime-packages"] },
          ],
        },
      ],
    },
  ],
  home: ["sawa9ly-api", "project-timeline"],
  seeAlso: ["a4", "b1"],
  next: ["c4"],
  open: true,
};

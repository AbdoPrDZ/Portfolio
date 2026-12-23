import type { Building } from "../../schema.ts";

export const a4: Building = {
  id: "a4",
  name: "Open Source House",
  position: { across: 33, along: 15 },
  faces: "left",
  size: { width: 20, depth: 18 },
  core: "right",
  stairs: 1,
  elevators: 1,
  facade: { style: "plain" },
  robot: { name: "Fork", accent: "#18b27a", voice: { pitch: 1.05, rate: 1.0 } },
  floors: [
    {
      title: "Reception",
      rooms: [
        {
          id: "reception",
          name: "Reception",
          type: "reception",
          exhibits: [
            {
              id: "shelves",
              type: "object-with-callouts",
              basis: "real data",
              about: ["realtime-packages"],
            },
          ],
        },
      ],
    },
    {
      title: "Flutter packages",
      rooms: [
        {
          id: "flutter",
          name: "Flutter packages",
          type: "exhibition",
          exhibits: [
            { id: "samples", type: "code-wall", basis: "real data", about: ["realtime-packages"] },
          ],
        },
      ],
    },
    {
      title: "Servers and C++",
      rooms: [
        {
          id: "servers",
          name: "Servers and C++",
          type: "exhibition",
          exhibits: [
            {
              id: "echo-server",
              type: "code-wall",
              basis: "real data",
              about: ["realtime-packages"],
            },
            { id: "cpp", type: "code-wall", basis: "real data", about: ["pusher-client-cpp"] },
            { id: "credits", type: "story-wall", basis: "real data", about: ["realtime-packages"] },
          ],
        },
      ],
    },
  ],
  home: ["realtime-packages", "pusher-client-cpp"],
  seeAlso: ["b3"],
  next: ["b3"],
  open: false,
};

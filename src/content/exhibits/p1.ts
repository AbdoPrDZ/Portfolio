import type { ExhibitTexts } from "../schema.ts";

export const p1: ExhibitTexts = {
  "p1.0.reception.model": {
    title: "The whole city",
    text: "A model of Pr’s Land with all its districts and buildings. Choose a district, and the way to it lights up outside.",
    show: {
      type: "object-with-callouts",
      object: "city",
      callouts: [
        {
          at: [-1.38, 0.42, 0],
          title: "Software Engineering",
          text: "In the west: servers, web pages, mobile and desktop apps, and open source.",
          leads: "a",
        },
        {
          at: [1.38, 0.46, 0],
          title: "Enterprise Systems",
          text: "In the east: ERP and Odoo, business automation, integrations and data.",
          leads: "b",
        },
        {
          at: [-0.69, 0.42, -1.2],
          title: "Artificial Intelligence",
          text: "In the north-west: local AI, assistants, agents and machine learning.",
          leads: "c",
        },
        {
          at: [0.69, 0.36, -1.2],
          title: "Robotics & Embedded",
          text: "In the north-east: a small car that drives itself, and electronics.",
          leads: "f",
        },
        {
          at: [-0.69, 0.42, 1.2],
          title: "Infrastructure",
          text: "In the south-west: networks and security, servers, containers and databases.",
          leads: "d",
        },
        {
          at: [0.69, 0.42, 1.2],
          title: "Career & Knowledge",
          text: "In the south-east: work, education, the library and the person behind it all.",
          leads: "e",
        },
      ],
    },
  },
  "p1.1.gallery.welcome": {
    title: "Who is AbdoPrDZ?",
    text: "The person behind the city in one minute, and how to move around and talk to the robots.",
    show: {
      type: "story-wall",
      panels: [
        {
          title: "The person",
          text: "Abderrahmane Guerguer, known as AbdoPrDZ: a software developer from Algeria. Freelance until 2025, now at SARL Broad Technology.",
        },
        {
          title: "Walking",
          text: "W A S D or the arrows to walk, Shift to run, Space to jump. On a phone: the left side walks, the right side looks.",
        },
        {
          title: "Using things",
          text: "Come close to an exhibit or an elevator and press E, or touch the blue button. The hint is below the picture.",
        },
        {
          title: "The robots",
          text: "Each building has one. Press T, or touch its name. It leads you or follows you, and you can always say no.",
        },
      ],
    },
  },
};

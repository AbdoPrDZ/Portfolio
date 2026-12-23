import type { District } from "../schema.ts";

export const districts: District[] = [
  { id: "p", name: "Pr’s Plaza", position: [0, 0], landmark: "p1" },
  {
    id: "a",
    name: "Software Engineering",
    position: [-190, 0],
    landmark: "a3",
    square: { width: 44, depth: 60 },
  },
  {
    id: "b",
    name: "Enterprise Systems",
    position: [190, 0],
    landmark: "b1",
    square: { width: 48, depth: 54 },
  },
  {
    id: "c",
    name: "Artificial Intelligence",
    position: [-95, 165],
    landmark: "c2",
    square: { width: 44, depth: 54 },
  },
  {
    id: "d",
    name: "Infrastructure",
    position: [-95, -165],
    landmark: "d1",
    square: { width: 46, depth: 54 },
  },
  {
    id: "e",
    name: "Career & Knowledge",
    position: [95, -165],
    landmark: "e1",
    square: { width: 48, depth: 54 },
  },
  {
    id: "f",
    name: "Robotics & Embedded",
    position: [95, 165],
    landmark: "f1",
    square: { width: 44, depth: 44 },
  },
];

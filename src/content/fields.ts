import type { Field } from "./schema.ts";

export const fields: Field[] = [
  {
    id: "enterprise",
    name: "Enterprise systems",
    short: "Enterprise",
    summary: "Software that runs a business: ERP, Odoo, orders, stock and credit.",
  },
  {
    id: "ai",
    name: "AI, machine learning and vision",
    short: "AI",
    summary: "Agents, language models and a computer that finds a face.",
  },
  {
    id: "mobile",
    name: "Mobile apps and updates",
    short: "Mobile",
    summary: "Apps, and the system that delivers them to phones.",
  },
  {
    id: "robotics",
    name: "Robotics and electronics",
    short: "Robotics",
    summary: "Sensors, motors and circuits.",
  },
  {
    id: "open-source",
    name: "Open source and developer tools",
    short: "Open source",
    summary: "Packages and tools for other developers.",
  },
  {
    id: "backend",
    name: "Backends and access",
    short: "Backends",
    summary: "Servers behind the apps, and the gate in front of them.",
  },
  {
    id: "early",
    name: "First apps",
    short: "First apps",
    summary: "Early Flutter work, kept here to show the road travelled.",
  },
  {
    id: "learning",
    name: "Learning projects",
    short: "Learning",
    summary: "Coursework and practice. Not production work.",
  },
];

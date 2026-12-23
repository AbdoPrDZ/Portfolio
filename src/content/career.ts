import type { CareerEntry } from "./schema.ts";

/** Newest first. An entry without a date goes last. */
export const career: CareerEntry[] = [
  {
    id: "broad-technology",
    kind: "work",
    title: "Software Engineer",
    organization: "SARL Broad Technology",
    place: "Algeria",
    from: "2025-02",
    points: [
      "Builds application features and assistants on top of large language models.",
      "Delivers mobile apps connected to Odoo, with controlled access to ERP operations.",
      "Develops OTACenter, with client libraries for Expo and React Native.",
      "Designs and maintains APIs and integration services for business applications.",
    ],
  },
  {
    id: "technician-superior",
    kind: "education",
    title: "Technician Superior, Web and Mobile Development",
    organization: "INSFP Mohamed Tayeb Boucenna",
    place: "Algeria",
    from: "2023",
    to: "2025",
    points: [],
  },
  {
    id: "freelance",
    kind: "work",
    title: "Independent Software Developer",
    organization: "Freelance",
    place: "Algeria",
    from: "2019",
    to: "2025",
    points: [
      "Delivered more than 20 Odoo solutions across versions 8 to 18: accounting, inventory, purchasing, HR, point of sale, reporting and warehouse work.",
      "Built the Client Debt Limit module, a rule engine for credit limits.",
      "Automated the exchange of data between Odoo and mobile apps for field and warehouse teams.",
      "Connected Odoo with mobile apps and other services through REST APIs, Node.js, Redis and WebSockets.",
      "Made API responses faster through caching and better queries.",
      "Deployed and maintained systems on Linux with Docker, Nginx and OpenResty.",
    ],
  },
  {
    id: "baccalaureate",
    kind: "education",
    title: "Baccalaureate, Electricity",
    place: "Algeria",
    points: [],
  },
];

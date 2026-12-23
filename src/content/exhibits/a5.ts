import type { ExhibitTexts } from "../schema.ts";

export const a5: ExhibitTexts = {
  "a5.0.reception.layers": {
    title: "The layers of an application",
    text: "A transparent building in miniature. Each floor is one layer of an application, and a question travels from the top to the bottom and back.",
  },
  "a5.1.shapes.modules": {
    title: "J-ERP: made of modules",
    text: "A core, and modules that each bring their own data, menus and pages. Every database has its own set of modules.",
  },
  "a5.1.shapes.one-core": {
    title: "LocalMind: one core, many doors",
    text: "Every interface uses the same core: chat service, agent, model, tools and database. The command line is built, the other interfaces are planned.",
  },
  "a5.1.shapes.services": {
    title: "CodeSecretary: separate parts",
    text: "An agent on the computer collects the evidence. A separate engine turns it into work sessions. In development.",
  },
  "a5.2.decisions.schema": {
    title: "Migration files, or none?",
    text: "J-ERP needs none. It compares the database with the models and brings it up to date in one transaction.",
  },
  "a5.2.decisions.permissions": {
    title: "Where do permissions live?",
    text: "J-ERP enforces them in the data layer. Every path to the data is covered, not only the screens.",
  },
  "a5.2.decisions.durations": {
    title: "May AI decide a duration?",
    text: "In CodeSecretary it never does. Fixed rules turn the evidence into work sessions, so the same day always gives the same result.",
  },
  "a5.2.decisions.rollback": {
    title: "What if an update is broken?",
    text: "An update that fails to start is taken back by the phone itself, so a mistake cannot break an installed app.",
  },
  "a5.2.decisions.context": {
    title: "How much should a model read?",
    text: "LocalMind sends what matters for the question, not everything that was ever said.",
  },
  "a5.3.city.city": {
    title: "Pr’s Land explains itself",
    text: "The city as a stack of layers: records, places, the building kit, the simulation and the picture. It also shows how elevators, robots and the loading of floors work.",
  },
};

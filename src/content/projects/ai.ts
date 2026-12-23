import type { Project } from "../schema.ts";

export const ai: Project[] = [
  {
    id: "localmind",
    name: "LocalMind",
    summary:
      "A framework for AI agents that remember, use tools and ask before anything risky. It can run on a local model.",
    field: "ai",
    maturity: "in development",
    visibility: "show",
    lead: true,
    years: { from: 2026 },
    stack: ["Python", "llama.cpp", "SQLAlchemy", "SQLite"],
    origin: "own",
    sections: [
      {
        title: "Where it stands",
        text: "The command-line version is done. The web, API and desktop interfaces are planned, not built.",
      },
      {
        title: "How it works",
        points: [
          {
            title: "One core, many front ends",
            text: "Every interface uses the same chat service, agent, model backend, tools and database.",
          },
          {
            title: "Any model",
            text: "The model can be a local one that runs on the processor, or an online provider.",
          },
          {
            title: "Memory between chats",
            text: "A small snapshot of what it knows goes into each prompt. The agent searches for more when it needs it.",
          },
          {
            title: "Counted costs",
            text: "Token use and the estimated cost are tracked for each chat.",
          },
        ],
      },
      {
        title: "Decisions",
        points: [
          {
            title: "Selected context, not the full history",
            text: "The model receives what matters for the question instead of everything that was ever said.",
          },
          {
            title: "Guarded tools",
            text: "Files stay inside allowed folders. Shell commands are off by default and need approval.",
          },
          {
            title: "Tools made from the data",
            text: "The tools that create, read, update and delete are generated from the data models.",
          },
        ],
      },
    ],
    links: [{ label: "LocalMind on GitHub", url: "https://github.com/AbdoPrDZ/LocalMind" }],
    credits: [],
  },
  {
    id: "darija-llm-lab",
    name: "Darija-LLM-Lab",
    summary:
      "Teaching a small language model Algerian Darija, on a computer without a graphics card.",
    field: "ai",
    maturity: "research",
    visibility: "show",
    lead: false,
    years: { from: 2026 },
    stack: ["Python", "Qwen3-0.6B", "LoRA"],
    origin: "own",
    sections: [
      {
        title: "Where it stands",
        text: "There is no usable model yet. The original model still beats both trained versions. What is missing is data: there are about 1,400 examples, and 10,000 to 30,000 are needed.",
      },
      {
        title: "The right dialect",
        text: "Most “Darija” data is Moroccan, and some is Tunisian. A model that answers in the wrong dialect still sounds fluent, so the mistake is silent. The project blocks those sources and audits every example.",
      },
      {
        title: "An honest failure",
        text: "The first version repeated every question. An experiment found the cause: 82% of the examples were translation pairs, which had taught the model to repeat its input.",
      },
      {
        title: "What a processor can do",
        text: "Training takes 2.76 seconds per example on an Intel i7-10700.",
      },
    ],
    links: [
      {
        label: "Darija-LLM-Lab on GitHub",
        url: "https://github.com/AbdoPrDZ/Darija-LLM-Lab",
        licence: "MIT for the code; the data may not be passed on",
      },
    ],
    credits: [],
  },
  {
    id: "odoo-ai-assistant",
    name: "Odoo AI Assistant",
    summary: "A chat assistant inside Odoo 14, and the first step toward the later AI modules.",
    field: "ai",
    visibility: "show",
    lead: false,
    years: { from: 2025 },
    stack: ["Odoo 14", "Python"],
    origin: "own",
    sections: [
      {
        title: "From one module to three",
        text: "This first version is a single module. Its successor for Odoo 18 adds providers, tools and spreadsheets: see Odoo AI Spreadsheet Analytics.",
      },
    ],
    links: [
      {
        label: "odoo-ai_assistant on GitHub",
        url: "https://github.com/AbdoPrDZ/odoo-ai_assistant",
      },
    ],
    credits: [],
  },
  {
    id: "ai-skills",
    name: "ai-skills",
    summary:
      "Working rules for AI coding agents: remember the project, plan before building, verify before finishing.",
    field: "ai",
    visibility: "show",
    lead: false,
    years: { from: 2026 },
    stack: ["Agent skills", "Markdown"],
    origin: "own",
    sections: [
      {
        title: "Discipline, not knowledge",
        text: "A coding agent usually knows how to do a task well. These rules make it actually do so.",
      },
      {
        title: "Four skills",
        points: [
          {
            title: "project-context",
            text: "Keeps a short description of the project that the agent reads before it works.",
          },
          {
            title: "blueprint-plan-progress",
            text: "Designs, plans and tracks larger changes in three files. Important decisions are asked, never assumed.",
          },
          {
            title: "odoo-module-manifest",
            text: "Keeps the description and the changelog of an Odoo module up to date.",
          },
          {
            title: "local-mind-project",
            text: "Builds a complete application on top of LocalMind without rewriting it.",
          },
        ],
      },
      { title: "Used here", text: "Pr’s Land is designed and planned with the first two." },
    ],
    links: [{ label: "ai-skills on GitHub", url: "https://github.com/AbdoPrDZ/ai-skills" }],
    credits: [],
  },
  {
    id: "face-recognition",
    name: "Face recognition",
    summary: "Finds and recognizes faces from a camera in real time. A learning project from 2019.",
    field: "ai",
    maturity: "learning project",
    visibility: "show",
    lead: false,
    years: { from: 2019 },
    stack: ["Python", "OpenCV", "Tkinter"],
    origin: "builds on others",
    sections: [
      {
        title: "How it works",
        points: [
          {
            title: "Find",
            text: "Haar cascades look for a face in the grey version of the picture.",
          },
          { title: "Learn", text: "Sample pictures of each person train an LBPH recognizer." },
          { title: "Recognize", text: "New faces are compared with the ones it has learned." },
        ],
      },
      {
        title: "Also in the project",
        points: [
          {
            text: "One live program that recognizes known faces and adds a new one with a key press: 50 pictures, then training again.",
          },
          { text: "An Arabic table to name and manage the saved faces." },
        ],
      },
    ],
    links: [
      {
        label: "The scripts on GitHub",
        url: "https://github.com/AbdoPrDZ/Simpel-programming-with-abdo",
      },
    ],
    credits: [
      {
        name: "Marcelo Rovai, MJRoBot.org",
        work: "Developed the scripts for collecting, training and recognizing faces",
      },
      { name: "Anirban Kar", work: "Wrote the code those scripts are based on" },
    ],
  },
  {
    id: "it-ai-agent",
    name: "IT-AI-Agent",
    summary: "An assistant for IT support that works with a helpdesk.",
    field: "ai",
    visibility: "limited",
  },
];

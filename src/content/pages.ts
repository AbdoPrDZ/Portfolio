/** The words of the pages themselves. Facts about people and projects are in the records. */
export const pages = {
  home: {
    description: "The portfolio of AbdoPrDZ, built as a 3D city you can walk through.",
  },
  portfolio: {
    title: "Portfolio",
    skip: "Skip to the content",
    menu: { projects: "Projects", skills: "Skills", career: "Career", contact: "Contact" },
    city: "Visit the city",
    remote: "Remote-ready",
    projects: {
      title: "Projects",
      legend:
        "Every building is a field, and every window is a project. A lit window has its own page. A dark one is described in brief.",
      limited: "In brief",
    },
    skills: {
      title: "Skills",
      introduction:
        "Each skill leads to the projects that prove it. Where there is no link, none of the pages here shows that skill yet.",
      learningNote: "First steps, not expertise yet.",
    },
    career: { title: "Career and education", now: "today", work: "Work", education: "Education" },
    contact: {
      title: "Get in touch",
      text: "The quickest way is a message on LinkedIn. The code is on GitHub.",
    },
  },
  project: {
    back: "All projects",
    field: "Field",
    state: "State",
    year: "Year",
    stack: "Built with",
    links: "Links",
    credits: "Credit where it is due",
    creditsText: "This project builds on the work of other people:",
    next: "Next project",
  },
  credits: {
    title: "Credits",
    introduction:
      "Pr's Land uses work that other people share. Everything here that somebody else made is on this list.",
    what: "Used here",
    author: "Made by",
    licence: "Licence",
    changes: "Changes",
    code: "The city also stands on open-source software: Next.js, React, Three.js, React Three Fiber, Rapier and Zustand among them.",
    projects: "Credits for the projects are on the pages of those projects.",
  },
  maturity: {
    released: "Released",
    "in development": "In development",
    research: "Research",
    "learning project": "Learning project",
  },
} as const;

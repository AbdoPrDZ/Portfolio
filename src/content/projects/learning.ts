import type { Project } from "../schema.ts";

const repository = (name: string) => ({
  label: name,
  url: `https://github.com/AbdoPrDZ/${name}`,
});

export const learning: Project[] = [
  {
    id: "alx",
    name: "ALX learning projects",
    summary:
      "Programming foundations practised through ALX coursework: C, Python, the web, systems and DevOps.",
    field: "learning",
    maturity: "learning project",
    visibility: "show",
    lead: false,
    years: { from: 2023, to: 2024 },
    stack: ["C", "Python", "Shell"],
    origin: "builds on others",
    sections: [
      {
        title: "What was practised",
        points: [
          {
            title: "Low-level C",
            text: "A printf, a simple shell, an interpreter for Monty byte code and binary trees.",
          },
          {
            title: "Python and the web",
            text: "Higher-level programming, and an AirBnB clone in four steps.",
          },
          { title: "Systems and DevOps", text: "Exercises in system engineering." },
        ],
      },
    ],
    links: [
      repository("alx-low_level_programming"),
      repository("printf"),
      repository("simple_shell"),
      repository("monty"),
      repository("binary_trees"),
      repository("alx-higher_level_programming"),
      repository("AirBnB_clone"),
      repository("AirBnB_clone_v2"),
      repository("AirBnB_clone_v3"),
      repository("AirBnB_clone_v4"),
      repository("alx-system_engineering-devops"),
    ],
    credits: [
      {
        name: "The contributors of AirBnB_clone_v4",
        work: "The fourth step continues a shared repository with several authors",
      },
      { name: "ALX", work: "Designed the exercises" },
    ],
  },
];

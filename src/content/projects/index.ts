import type { Project, ShownProject } from "../schema.ts";
import { ai } from "./ai.ts";
import { backend } from "./backend.ts";
import { early } from "./early.ts";
import { enterprise } from "./enterprise.ts";
import { learning } from "./learning.ts";
import { mobile } from "./mobile.ts";
import { openSource } from "./open-source.ts";
import { robotics } from "./robotics.ts";

/** Every approved project. The order inside a field is the order on the page. */
export const projects: Project[] = [
  ...enterprise,
  ...ai,
  ...mobile,
  ...robotics,
  ...openSource,
  ...backend,
  ...early,
  ...learning,
];

export const shownProjects = projects.filter(
  (project): project is ShownProject => project.visibility === "show",
);

export const findShownProject = (id: string) => shownProjects.find((project) => project.id === id);

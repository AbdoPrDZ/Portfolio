import Link from "next/link";
import { pages } from "@/content/pages";
import type { Project, ShownProject } from "@/content/schema";
import { facts, highlights } from "./text";

/** The project that opens a field: its most important choices can be read without another click. */
function LeadProject({ project }: { project: ShownProject }) {
  return (
    <div className="relative border border-white/15 bg-linear-to-br from-[#152a4a] to-[#0d1b31] p-6 transition-colors hover:border-cyan/60 sm:p-8">
      <h4 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        <Link
          href={`/portfolio/${project.id}`}
          className="after:absolute after:inset-0 hover:text-cyan"
        >
          {project.name}
        </Link>
      </h4>
      <p className="mt-3 max-w-xl text-lg text-pretty">{project.summary}</p>
      <dl className="mt-7 space-y-4 border-t border-white/15 pt-5">
        {highlights(project).map(({ title, text }) => (
          <div key={title} className="gap-6 sm:grid sm:grid-cols-[11rem_1fr]">
            <dt className="font-medium text-balance">{title}</dt>
            <dd className="mt-1 text-pretty text-mist sm:mt-0">{text}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 text-sm text-mist">
        {[...facts(project), project.stack.join(", ")].join(" · ")}
      </p>
    </div>
  );
}

function ProjectRow({ project }: { project: Project }) {
  const shown = project.visibility === "show";
  return (
    <div
      className={`relative grid grid-cols-[auto_1fr] gap-x-4 border-t border-white/10 py-5 sm:gap-x-5 ${
        shown ? "transition-colors hover:bg-white/5" : ""
      }`}
    >
      <span aria-hidden="true" className={`window mt-1 h-5 w-4 ${shown ? "bg-lit" : ""}`} />
      <div className="gap-6 md:grid md:grid-cols-[1fr_10rem]">
        <div>
          <h4 className="text-lg font-medium">
            {shown ? (
              <Link
                href={`/portfolio/${project.id}`}
                className="text-link after:absolute after:inset-0 hover:text-cyan"
              >
                {project.name}
              </Link>
            ) : (
              project.name
            )}
          </h4>
          <p className="mt-1 text-pretty text-mist">{project.summary}</p>
          {shown && <p className="mt-2 text-sm text-mist">{project.stack.join(", ")}</p>}
        </div>
        <p className="mt-2 flex flex-wrap gap-x-3 text-sm text-mist md:mt-1 md:block md:text-right">
          {(shown ? facts(project) : [pages.portfolio.projects.limited]).map((fact) => (
            <span key={fact} className="md:block">
              {fact}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}

export function ProjectList({ projects }: { projects: Project[] }) {
  const lead = projects.find(
    (project): project is ShownProject => project.visibility === "show" && project.lead,
  );
  return (
    <ul className={lead && "[&>li:nth-child(2)>div]:border-t-0"}>
      {lead && (
        <li>
          <LeadProject project={lead} />
        </li>
      )}
      {projects
        .filter((project) => project !== lead)
        .map((project) => (
          <li key={project.id}>
            <ProjectRow project={project} />
          </li>
        ))}
    </ul>
  );
}

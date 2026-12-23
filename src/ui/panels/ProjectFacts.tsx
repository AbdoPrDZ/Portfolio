import { pages } from "@/content/pages";
import type { Project } from "@/content/schema";
import { words } from "@/content/words";

/** What the record of a project says, for somebody who wants to know more. */
export function ProjectFacts({ project }: { project: Project }) {
  if (project.visibility === "limited") return null;
  const { id, name, summary, maturity, stack, sections, credits } = project;
  return (
    <section className="mt-8 border-t border-white/20 pt-5">
      <h3 className="text-xl font-semibold wrap-anywhere">{name}</h3>
      {maturity && <p className="text-sm text-cyan">{pages.maturity[maturity]}</p>}
      <p className="mt-2 text-pretty text-mist">{summary}</p>
      <p className="mt-3 text-sm">
        <span className="text-mist">{words.exhibit.builtWith}: </span>
        {stack.join(", ")}
      </p>
      {credits.length > 0 && (
        <p className="mt-2 text-sm">
          <span className="text-mist">{words.exhibit.credits}: </span>
          {credits.map((credit) => credit.name).join(", ")}
        </p>
      )}
      {sections.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer py-1 font-medium">
            {words.exhibit.more} {name}
          </summary>
          {sections.map((section) => (
            <div key={section.title} className="mt-4">
              <h4 className="font-semibold">{section.title}</h4>
              {section.text && <p className="mt-1 text-pretty text-mist">{section.text}</p>}
              <ul className="space-y-2">
                {section.points?.map((point) => (
                  <li key={point.text} className="mt-2 text-pretty">
                    {point.title && <strong className="block font-medium">{point.title}</strong>}
                    <span className="text-mist">{point.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </details>
      )}
      <a
        href={`/portfolio/${id}`}
        target="_blank"
        rel="noopener"
        className="text-link mt-4 inline-block py-1"
      >
        {words.exhibit.page}
        <span className="sr-only">
          : {name}, {words.exhibit.newTab}
        </span>
      </a>
    </section>
  );
}

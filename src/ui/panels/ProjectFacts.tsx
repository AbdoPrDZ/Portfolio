import type { ReactNode } from "react";
import { showOf } from "@/city/exhibits";
import { mediaSlots } from "@/content/media";
import { pages } from "@/content/pages";
import type { Project, ShowOf } from "@/content/schema";
import { words } from "@/content/words";
import { hasPicture, Pictures } from "./Pictures";

type Shown = Extract<Project, { visibility: "show" }>;
const say = words.exhibit;

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-7">
      <h4 className="text-sm font-semibold tracking-wide text-cyan uppercase">{title}</h4>
      {children}
    </section>
  );
}

/** The layers of a project from the top to the bottom, with what passes between them. */
function Architecture({ show }: { show: ShowOf<"layer-model"> }) {
  const { layers, passes } = show;
  return (
    <ol className="mt-3">
      {layers.toReversed().map(({ title, text }, i) => (
        <li key={title}>
          {i > 0 && passes && (
            <p
              className="flex items-center justify-center gap-6 py-1 text-xs text-mist"
              aria-hidden={i > 1}
            >
              <span>↓ {passes.down}</span>
              <span>↑ {passes.up}</span>
            </p>
          )}
          <div className="rounded-xl border border-white/20 bg-white/5 px-4 py-2.5">
            <strong className="font-semibold">{title}</strong>
            <p className="text-sm text-pretty text-mist">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** The pages of a project as its modules declare them. Their lines are empty: nobody invents data. */
function DrawnPages({ show }: { show: ShowOf<"module-install"> }) {
  return (
    <>
      <p className="mt-2 text-sm text-mist">{say.noPicture}</p>
      <div className="mt-3 space-y-3" aria-hidden>
        {show.modules.map(({ name, page, menus }) => {
          if (!page) return null;
          return (
            <div key={name} className="flex overflow-hidden rounded-lg border border-white/20">
              <ul className="w-24 shrink-0 space-y-1.5 bg-white/8 p-2.5 text-xs text-mist">
                {show.core.menus.slice(0, 2).map(({ title }) => (
                  <li key={title}>{title}</li>
                ))}
                <li className="-mx-1 rounded bg-cyan px-1 font-medium text-navy">
                  {menus?.[0]?.title}
                </li>
              </ul>
              <div className="min-w-0 flex-1 p-3">
                <p className="text-sm font-semibold">{page.title}</p>
                <div className="mt-2 flex gap-3 border-b border-white/20 pb-1.5 text-xs text-mist">
                  {page.columns.map((column) => (
                    <span key={column} className="min-w-0 flex-1 truncate">
                      {column}
                    </span>
                  ))}
                </div>
                {[0, 1, 2].map((row) => (
                  <div key={row} className="flex gap-3 border-b border-white/8 py-2">
                    {page.columns.map((column) => (
                      <span key={column} className="flex-1">
                        <span className="block h-1.5 w-2/3 rounded-full bg-white/12" />
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function Links({ project }: { project: Shown }) {
  const { id, name, links } = project;
  const look =
    "flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors";
  const isNew = <span className="sr-only">, {say.newTab}</span>;
  return (
    <ul className="mt-7 space-y-2">
      {links.map(({ label, url, licence, demo }) => (
        <li key={url}>
          <a
            href={url}
            target="_blank"
            rel="noopener"
            className={`${look} ${demo ? "bg-electric hover:bg-electric/85" : "bg-white text-navy hover:bg-white/85"}`}
          >
            <span>
              {label}
              {isNew}
            </span>
            <span className={`font-normal ${demo ? "text-white/85" : "text-navy/70"}`}>
              {demo ? say.demo : licence} <span aria-hidden>↗</span>
            </span>
          </a>
        </li>
      ))}
      <li>
        <a
          href={`/portfolio/${id}`}
          target="_blank"
          rel="noopener"
          className={`${look} border border-white/30 hover:border-white hover:bg-white/10`}
        >
          <span>
            {say.page}
            <span className="sr-only">: {name}</span>
            {isNew}
          </span>
          <span aria-hidden>↗</span>
        </a>
      </li>
    </ul>
  );
}

/** What the record of a project says, for somebody who wants to know more. */
export function ProjectFacts({ project }: { project: Project }) {
  if (project.visibility === "limited") return null;
  const { id, name, summary, maturity, years, stack, sections, credits } = project;
  const layers = showOf(id, "layer-model");
  const modules = showOf(id, "module-install");
  const slots = mediaSlots.filter(({ record }) => record === id).map((slot) => slot.id);
  const hasPictures = slots.some(hasPicture);
  const [problem, ...others] = sections;
  return (
    <article>
      <h3 className="text-3xl leading-tight font-semibold wrap-anywhere">{name}</h3>
      {(maturity || years) && (
        <p className="mt-1 text-sm text-cyan">
          {[
            maturity && pages.maturity[maturity],
            years && (years.to ? `${years.from} – ${years.to}` : `${say.since} ${years.from}`),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      <p className="mt-3 text-lg text-pretty">{summary}</p>
      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={say.builtWith}>
        {stack.map((one) => (
          <li key={one} className="rounded-full bg-white/12 px-3 py-1 text-sm">
            {one}
          </li>
        ))}
      </ul>
      {credits.length > 0 && (
        <p className="mt-3 text-sm">
          <span className="text-mist">{say.credits}: </span>
          {credits.map((credit) => credit.name).join(", ")}
        </p>
      )}
      <Links project={project} />
      {problem?.text && (
        <Part title={problem.title}>
          <p className="mt-2 text-pretty">{problem.text}</p>
        </Part>
      )}
      {layers && (
        <Part title={say.architecture}>
          <Architecture show={layers} />
        </Part>
      )}
      {(hasPictures || modules) && (
        <Part title={say.pictures}>
          {hasPictures ? <Pictures slots={slots} /> : <DrawnPages show={modules!} />}
        </Part>
      )}
      {(problem?.text ? others : sections).map((section) => (
        <details key={section.title} className="group mt-5 border-t border-white/20 pt-4">
          <summary className="cursor-pointer font-semibold">{section.title}</summary>
          {section.text && <p className="mt-2 text-pretty text-mist">{section.text}</p>}
          <ul className="mt-1">
            {section.points?.map((point) => (
              <li key={point.text} className="mt-3 text-pretty">
                {point.title && <strong className="block font-medium">{point.title}</strong>}
                <span className="text-mist">{point.text}</span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </article>
  );
}

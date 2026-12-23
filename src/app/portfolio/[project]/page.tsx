import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fields } from "@/content/fields";
import { filledMedia } from "@/content/media";
import { pages } from "@/content/pages";
import { findShownProject, shownProjects } from "@/content/projects";
import { Building } from "../_parts/Building";
import { yearsOf } from "../_parts/text";

const words = pages.project;

// Only projects shown in full have a page. Any other address, a limited project included, is not found.
export const dynamicParams = false;
export const generateStaticParams = () => shownProjects.map(({ id }) => ({ project: id }));

export async function generateMetadata({
  params,
}: PageProps<"/portfolio/[project]">): Promise<Metadata> {
  const project = findShownProject((await params).project);
  return project ? { title: project.name, description: project.summary } : {};
}

export default async function ProjectPage({ params }: PageProps<"/portfolio/[project]">) {
  const project = findShownProject((await params).project) ?? notFound();
  const field = fields.find(({ id }) => id === project.field)!;
  const next = shownProjects[(shownProjects.indexOf(project) + 1) % shownProjects.length]!;
  const media = filledMedia(project.id);
  const facts = [
    [words.field, field.name],
    [words.state, project.maturity && pages.maturity[project.maturity]],
    [words.year, yearsOf(project)],
    [words.stack, project.stack.join(", ")],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));

  /** Little is written about some early projects. Their facts then take the whole width. */
  const factsOnly = !media.length && !project.sections.length && !project.credits.length;

  return (
    <article className="mx-auto max-w-6xl px-5 pt-8 sm:px-8 sm:pt-12">
      <Link href={`/portfolio#${field.id}`} className="text-link inline-block py-2 text-mist">
        {words.back}
      </Link>
      <header className="mt-8 flex items-end justify-between gap-12 border-b border-white/25">
        <div className="pb-10 sm:pb-14">
          <h1 className="text-[clamp(2.25rem,7vw,4.75rem)] leading-none font-semibold tracking-tight text-balance wrap-anywhere">
            {project.name}
          </h1>
          <p className="mt-6 max-w-2xl text-xl text-pretty text-mist">{project.summary}</p>
        </div>
        <div className="hidden shrink-0 md:block">
          <Building field={project.field} only={project.id} large />
        </div>
      </header>

      <div
        className={`pt-10 lg:pt-14 ${factsOnly ? "" : "gap-16 lg:grid lg:grid-cols-[1fr_17rem]"}`}
      >
        <aside className={factsOnly ? "" : "mb-12 lg:order-2 lg:mb-0"}>
          <dl
            className={`grid grid-cols-2 gap-x-6 gap-y-4 ${factsOnly ? "sm:grid-cols-4" : "lg:grid-cols-1"}`}
          >
            {facts.map(([name, value]) => (
              <div key={name}>
                <dt className="text-sm text-mist">{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {project.links.length > 0 && (
            <>
              <h2 className="mt-8 text-sm text-mist">{words.links}</h2>
              <ul>
                {project.links.map((link) => (
                  <li key={link.url} className="py-1.5">
                    <a href={link.url} className="text-link wrap-anywhere hover:text-cyan">
                      {link.label}
                    </a>
                    {link.licence && (
                      <span className="block text-sm text-mist">{link.licence}</span>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>

        <div className={factsOnly ? "hidden" : "space-y-14"}>
          {media.map(({ id, sizes, alt, caption }) => {
            const largest = sizes.at(-1)!;
            return (
              <figure key={id}>
                {/* The sizes were made by `npm run media`, so Next.js has nothing left to do. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/${largest.file}`}
                  srcSet={sizes.map(({ file, width }) => `/${file} ${width}w`).join(", ")}
                  sizes="(min-width: 64rem) 46rem, 100vw"
                  width={largest.width}
                  height={largest.height}
                  alt={alt}
                  loading="lazy"
                  className="h-auto max-w-full border border-white/15"
                />
                <figcaption className="mt-3 text-sm text-mist">{caption}</figcaption>
              </figure>
            );
          })}
          {project.sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-2xl font-semibold tracking-tight">{section.title}</h2>
              {section.text && <p className="mt-3 max-w-2xl text-lg text-pretty">{section.text}</p>}
              {section.points && (
                <ul className="mt-2 max-w-2xl">
                  {section.points.map((point) => (
                    <li
                      key={point.text}
                      className="border-b border-white/10 py-4 text-pretty last:border-0"
                    >
                      {point.title && (
                        <strong className="block text-lg font-medium wrap-anywhere">
                          {point.title}
                        </strong>
                      )}
                      <span className={point.title ? "text-mist" : ""}>{point.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
          {project.credits.length > 0 && (
            <section>
              <h2 className="text-2xl font-semibold tracking-tight">{words.credits}</h2>
              <p className="mt-3 max-w-2xl text-lg">{words.creditsText}</p>
              <ul className="mt-2 max-w-2xl">
                {project.credits.map((credit) => (
                  <li key={credit.name} className="border-b border-white/10 py-4 last:border-0">
                    <strong className="block text-lg font-medium">{credit.name}</strong>
                    <span className="text-mist">{credit.work}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      <nav aria-label={words.next} className="mt-20 border-t border-white/10 py-12 sm:mt-28">
        <Link href={`/portfolio/${next.id}`} className="group inline-block">
          <span className="block text-mist">{words.next}</span>
          <span className="text-3xl font-semibold tracking-tight wrap-anywhere group-hover:text-cyan">
            {next.name}
          </span>
        </Link>
      </nav>
    </article>
  );
}

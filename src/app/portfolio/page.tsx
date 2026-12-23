import type { Metadata } from "next";
import Link from "next/link";
import { career } from "@/content/career";
import { fields } from "@/content/fields";
import { pages } from "@/content/pages";
import { profile } from "@/content/profile";
import { projects, shownProjects } from "@/content/projects";
import { SKILL_GROUPS } from "@/content/schema";
import { skills } from "@/content/skills";
import { FieldSkyline } from "./_parts/FieldSkyline";
import { ProjectList } from "./_parts/ProjectList";
import { periodOf } from "./_parts/text";

const words = pages.portfolio;

export const metadata: Metadata = {
  title: words.title,
  description: `${profile.name}, ${profile.titles.join(", ")}. ${profile.introduction}`,
};

const nameOf = (id: string) => shownProjects.find((project) => project.id === id)!.name;

export default function PortfolioPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <section aria-labelledby="name" className="pt-14 sm:pt-24">
        <div className="gap-12 lg:grid lg:grid-cols-[1fr_17rem] lg:items-end">
          <div>
            <h1
              id="name"
              className="text-[clamp(2.5rem,8.5vw,5.75rem)] leading-[0.98] font-semibold tracking-tight"
            >
              {profile.name}
            </h1>
            <p className="mt-6 text-xl text-cyan sm:text-2xl">{profile.tagline}</p>
            <p className="mt-4 max-w-2xl text-lg text-pretty">{profile.introduction}</p>
          </div>
          <ul className="mt-8 space-y-1 text-mist lg:mt-0">
            {profile.titles.map((title) => (
              <li key={title} className="text-white">
                {title}
              </li>
            ))}
            <li className="pt-3">
              {profile.country} ({profile.timeZone}). {words.remote}.
            </li>
            {profile.languages.map(({ name, level }) => (
              <li key={name}>
                {name}, {level}
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-16 sm:mt-20">
          <FieldSkyline />
        </div>
      </section>

      <section id="projects" aria-labelledby="projects-title" className="pt-20 sm:pt-28">
        <h2 id="projects-title" className="text-4xl font-semibold tracking-tight sm:text-5xl">
          {words.projects.title}
        </h2>
        <p className="mt-4 max-w-2xl text-lg text-pretty text-mist">{words.projects.legend}</p>
        {fields.map((field) => (
          <section
            key={field.id}
            id={field.id}
            aria-labelledby={`${field.id}-title`}
            className="mt-16 gap-12 lg:mt-24 lg:grid lg:grid-cols-[15rem_1fr]"
          >
            <div className="mb-6 self-start lg:sticky lg:top-24 lg:mb-0">
              <h3
                id={`${field.id}-title`}
                className="text-2xl font-semibold tracking-tight text-balance"
              >
                {field.name}
              </h3>
              <p className="mt-2 text-pretty text-mist">{field.summary}</p>
            </div>
            <ProjectList projects={projects.filter((project) => project.field === field.id)} />
          </section>
        ))}
      </section>

      <section id="skills" aria-labelledby="skills-title" className="pt-24 sm:pt-36">
        <h2 id="skills-title" className="text-4xl font-semibold tracking-tight sm:text-5xl">
          {words.skills.title}
        </h2>
        <p className="mt-4 max-w-2xl text-lg text-pretty text-mist">{words.skills.introduction}</p>
        <div className="mt-10">
          {SKILL_GROUPS.map((group) => (
            <div
              key={group}
              className="gap-12 border-t border-white/10 py-6 lg:grid lg:grid-cols-[15rem_1fr]"
            >
              <div>
                <h3 className="text-lg font-medium">{group}</h3>
                {group === "Learning now" && (
                  <p className="text-sm text-mist">{words.skills.learningNote}</p>
                )}
              </div>
              <ul className="mt-3 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:mt-0">
                {skills
                  .filter((skill) => skill.group === group)
                  .map((skill) => (
                    <li key={skill.name}>
                      {skill.name}
                      {skill.evidence.length > 0 && (
                        <span className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-mist">
                          {skill.evidence.map((id) => (
                            <Link
                              key={id}
                              href={`/portfolio/${id}`}
                              className="text-link py-1 hover:text-white"
                            >
                              {nameOf(id)}
                            </Link>
                          ))}
                        </span>
                      )}
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section id="career" aria-labelledby="career-title" className="pt-24 sm:pt-36">
        <h2 id="career-title" className="text-4xl font-semibold tracking-tight sm:text-5xl">
          {words.career.title}
        </h2>
        <ol className="mt-10">
          {career.map((entry) => (
            <li
              key={entry.id}
              className="gap-12 border-t border-white/10 py-7 lg:grid lg:grid-cols-[15rem_1fr]"
            >
              <p className="text-mist">
                {words.career[entry.kind]}
                {periodOf(entry) && <span className="block text-white">{periodOf(entry)}</span>}
              </p>
              <div className="mt-3 lg:mt-0">
                <h3 className="text-xl font-semibold">{entry.title}</h3>
                <p className="text-mist">
                  {[entry.organization, entry.place].filter(Boolean).join(", ")}
                </p>
                {entry.points.length > 0 && (
                  <ul className="mt-4 max-w-2xl list-disc space-y-2 pl-5 marker:text-cyan">
                    {entry.points.map((point) => (
                      <li key={point} className="text-pretty">
                        {point}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="contact" aria-labelledby="contact-title" className="py-24 sm:py-36">
        <h2 id="contact-title" className="text-4xl font-semibold tracking-tight sm:text-5xl">
          {words.contact.title}
        </h2>
        <p className="mt-4 max-w-2xl text-lg text-mist">{words.contact.text}</p>
        <ul className="mt-8 flex flex-wrap gap-4">
          {profile.links.map((link, index) => (
            <li key={link.url}>
              <a href={link.url} className={index === 0 ? "button-primary" : "button-quiet"}>
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

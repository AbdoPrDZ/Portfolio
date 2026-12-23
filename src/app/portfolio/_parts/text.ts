import { pages } from "@/content/pages";
import type { CareerEntry, ShownProject } from "@/content/schema";

export function yearsOf({ years }: ShownProject) {
  if (!years) return undefined;
  return years.to ? `${years.from} to ${years.to}` : `${years.from}`;
}

/** What is known about the state and the age of a project. An unknown state is not mentioned. */
export const facts = (project: ShownProject) =>
  [project.maturity && pages.maturity[project.maturity], yearsOf(project)].filter(
    (fact) => fact !== undefined,
  );

/** The choices behind a project or, when none are written down, how it works. */
export function highlights(project: ShownProject) {
  const titled = project.sections.filter((section) => section.points?.every(({ title }) => title));
  const best = titled.find(({ title }) => title === "Decisions") ?? titled[0];
  return best?.points ?? [];
}

const MONTHS =
  "January February March April May June July August September October November December";

function readableMonth(value: string) {
  const [year, month] = value.split("-");
  return month ? `${MONTHS.split(" ")[Number(month) - 1]} ${year}` : year!;
}

export function periodOf({ from, to }: CareerEntry) {
  if (!from) return undefined;
  return `${readableMonth(from)} to ${to ? readableMonth(to) : pages.portfolio.career.now}`;
}

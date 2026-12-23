import { exhibitTexts } from "../content/exhibits/index.ts";
import { projects } from "../content/projects/index.ts";
import type { ExhibitText, ExhibitTexts, Project, Show } from "../content/schema.ts";
import { basisOf } from "./places.ts";
import type { Basis, Exhibit, ExhibitType } from "./schema.ts";

/** Everything that an exhibit shows. The panel and the 3D model are both made from it. */
export type ExhibitContent = {
  type: ExhibitType;
  title: string;
  text: string;
  basis: Basis;
  /** Only the name and the general description may be told. */
  limited: boolean;
  projects: Project[];
  /** Places for pictures. */
  media: string[];
  show?: Show;
};

const findProject = (id: string) => projects.find((project) => project.id === id);

/** A story wall without words of its own tells what the record of its project says. */
function storyOf(about: Project[]): Show | undefined {
  const [project, ...others] = about;
  if (!project || others.length || project.visibility === "limited") return undefined;
  const points = project.sections.flatMap((section) => section.points ?? []);
  const panels = points.flatMap(({ title, text }) =>
    title && title.length <= 34 && text.length <= 140 ? [{ title, text }] : [],
  );
  return panels.length ? { type: "story-wall", panels: panels.slice(0, 4) } : undefined;
}

/** What an exhibit shows, from the city data and the records. */
export function contentOf(
  id: string,
  exhibit: Exhibit,
  texts: ExhibitTexts = exhibitTexts,
): ExhibitContent {
  const about = exhibit.about.flatMap((one) => findProject(one) ?? []);
  const base = { type: exhibit.type, basis: basisOf(exhibit), projects: about };
  if (about.some(({ visibility }) => visibility === "limited")) {
    // Nothing else is told about them, whatever somebody writes into a text file.
    return {
      ...base,
      title: about.map(({ name }) => name).join(", "),
      text: about.length === 1 ? about[0]!.summary : "",
      limited: true,
      media: [],
      ...(about.length > 1 &&
        exhibit.type === "story-wall" && {
          show: {
            type: "story-wall" as const,
            panels: about.map(({ name, summary }) => ({ title: name, text: summary })),
          },
        }),
    };
  }
  const written: ExhibitText | undefined = texts[id];
  const show = written?.show ?? (exhibit.type === "story-wall" ? storyOf(about) : undefined);
  return {
    ...base,
    title: written?.title ?? id,
    text: written?.text ?? "",
    limited: false,
    media: exhibit.media ?? [],
    ...(show && { show }),
  };
}

import type { FieldId } from "@/content/schema";
import { projects } from "@/content/projects";

/** Lit windows switch on one after another, in an order that looks unplanned and is always the same. */
const delay = (index: number, building: number) => ((index * 7 + building * 5) % 13) * 70 + 150;

/**
 * A field drawn as a building with one window per project. With `only`, a single window is lit: the
 * project the visitor is reading about.
 */
export function Building({
  field,
  position = 0,
  only,
  large = false,
}: {
  field: FieldId;
  position?: number;
  only?: string;
  large?: boolean;
}) {
  const windows = projects.filter((project) => project.field === field);
  return (
    <span
      aria-hidden="true"
      className={`block border-t-2 border-cyan/70 bg-linear-to-b from-[#142743] to-[#0d1a2e] transition-colors group-hover:border-cyan group-hover:from-[#1b3560] ${
        large ? "w-36 px-6 pt-7 pb-12" : "px-2.5 pt-4 pb-7 sm:px-4"
      }`}
    >
      <span className={`grid grid-cols-2 justify-items-center ${large ? "gap-5" : "gap-2.5"}`}>
        {windows.map((project, index) => {
          const lit = only ? project.id === only : project.visibility === "show";
          return (
            <span
              key={project.id}
              className={`window ${large ? "h-9 w-7" : "h-5 w-3.5 sm:w-4"} ${lit ? "window-lit" : ""}`}
              style={lit ? { animationDelay: `${delay(index, position)}ms` } : undefined}
            />
          );
        })}
      </span>
    </span>
  );
}

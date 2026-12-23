import { fields } from "@/content/fields";
import { projects } from "@/content/projects";
import { Building } from "./Building";

/** The table of contents, drawn as a street: each building leads to its field. */
export function FieldSkyline() {
  return (
    <nav aria-label="Fields">
      <ul className="grid grid-cols-4 items-end gap-x-2 gap-y-8 sm:grid-cols-8 sm:gap-x-3">
        {fields.map((field, position) => {
          const count = projects.filter((project) => project.field === field.id).length;
          return (
            <li key={field.id}>
              <a
                href={`#${field.id}`}
                aria-label={`${field.short}, ${count === 1 ? "1 project" : `${count} projects`}`}
                className="group block"
              >
                <Building field={field.id} position={position} />
                <span className="block border-t border-white/25 pt-2 text-[0.8125rem] leading-snug text-mist group-hover:text-white sm:text-sm">
                  {field.short}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

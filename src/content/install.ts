import { words } from "./words.ts";

type State = {
  now: "pages" | "tables" | "rows" | "menus" | "undo" | null;
  chosen: number;
  plan: number[];
  result: "installed" | "undone" | null;
  isInstalled(i: number): boolean;
};
type Module = {
  name: string;
  needs?: number[] | undefined;
  rows?: { count: number }[] | undefined;
};

/** What happens while modules are installed, as one sentence. The wall and the panel both say it. */
export function tellInstall(modules: Module[], { now, chosen, plan, result }: State): string {
  const say = words.install;
  const name = modules[chosen]?.name ?? "";
  if (now === "pages") {
    const others = plan.filter((i) => i !== chosen).map((i) => modules[i]!.name);
    return others.length ? say.with(name, others.join(", ")) : say.steps.pages.text;
  }
  if (now === "undo") return say.undo;
  if (now) return say.steps[now].text;
  if (result === "undone") return say.undone;
  if (result === "installed") {
    // A module without tables, menus and pages must not be praised for them.
    return modules[chosen]?.rows ? say.loaded(name) : say.done(name);
  }
  return chosen < 0 ? say.empty : say.there(name);
}

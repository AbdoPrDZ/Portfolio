import { STEP } from "../loop.ts";

// How J-ERP installs a module, in the order of its code: first the pages are built, then everything else
// happens in one transaction. See `.agents/knowledge/projects/j-erp.md`.

/** The steps that a visitor sees, each with its length in seconds. */
export const INSTALL_STEPS = [
  { id: "pages", seconds: 1.8 },
  { id: "tables", seconds: 2 },
  { id: "rows", seconds: 1.4 },
  { id: "menus", seconds: 1.6 },
] as const;
export type InstallStep = (typeof INSTALL_STEPS)[number]["id"];
/** A step that fails stops half-way. Then the transaction is undone. */
const FAILS_IN: InstallStep = "menus";
const UNDO = 1.8;

export type Installer = ReturnType<typeof createInstaller>;

/** One database in which modules are installed. `needs` has the modules that must be there first. */
export function createInstaller(needs: number[][], changed: () => void) {
  const none = () => needs.map(() => false);
  let installed = none();
  /** Files of pages stay when a transaction is undone. */
  let built = none();
  let chosen = -1;
  let fails = false;
  /** The modules that are being installed, in their order. */
  let plan: number[] = [];
  let step = -1;
  let undoing = false;
  let time = 0;
  let result: "installed" | "undone" | null = null;

  function planOf(i: number): number[] {
    const order: number[] = [];
    const visit = (module: number) => {
      if (installed[module] || order.includes(module)) return;
      for (const needed of needs[module]!) visit(needed);
      order.push(module);
    };
    visit(i);
    return order;
  }

  return {
    install(i: number) {
      if (plan.length || !(i in needs)) return false;
      chosen = i;
      result = null;
      plan = planOf(i);
      step = plan.length ? 0 : -1;
      time = 0;
      changed();
      return plan.length > 0;
    },
    /** Another database on the same server: only `core` is in it. */
    startAgain() {
      if (plan.length) return;
      installed = none();
      built = none();
      chosen = -1;
      result = null;
      changed();
    },
    letFail(value: boolean) {
      if (plan.length) return;
      fails = value;
      changed();
    },

    step(seconds = STEP) {
      if (!plan.length) return;
      time += seconds;
      if (undoing) {
        if (time < UNDO) return;
        undoing = false;
        result = "undone";
        plan = [];
        step = -1;
        changed();
        return;
      }
      const { id, seconds: length } = INSTALL_STEPS[step]!;
      if (fails && id === FAILS_IN && time > length / 2) {
        undoing = true;
        time = 0;
        changed();
        return;
      }
      if (time < length) return;
      time = 0;
      if (id === "pages") built = built.map((was, i) => was || plan.includes(i));
      step++;
      if (step === INSTALL_STEPS.length) {
        installed = installed.map((was, i) => was || plan.includes(i));
        result = "installed";
        plan = [];
        step = -1;
      }
      changed();
    },

    /** Whether something of a module can be seen now. */
    has(i: number, part: InstallStep) {
      if (part === "pages") return built[i]!;
      if (installed[i]) return true;
      const place = INSTALL_STEPS.findIndex(({ id }) => id === part);
      return plan.includes(i) && !undoing && step >= place;
    },
    isInstalled: (i: number) => installed[i]!,
    needs: (i: number) => needs[i]!.filter((n) => !installed[n]),
    get chosen() {
      return chosen;
    },
    get plan() {
      return plan;
    },
    /** The step that runs now. */
    get now(): InstallStep | "undo" | null {
      return undoing ? "undo" : step >= 0 ? INSTALL_STEPS[step]!.id : null;
    },
    get fails() {
      return fails;
    },
    get result() {
      return result;
    },
    get busy() {
      return plan.length > 0;
    },
    get isEmpty() {
      return !installed.includes(true) && !built.includes(true);
    },
  };
}

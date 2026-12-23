import { useEffect, useId, useRef, useState } from "react";
import { words } from "@/content/words";
import type { Game } from "@/sim/game";
import type { Clock } from "@/sim/sky/clock";
import { useHud } from "@/store/hud";
import { takesKeys } from "@/ui/input/controls";
import { useFreeMouse } from "@/ui/input/useFreeMouse";

const KEY = "prs-land.hour";
const DEGREE = Math.PI / 180;
/** Hours between two places of the slider. */
const STEP = 0.25;
const LAST = 24 - STEP;

function remember(hour: number | null) {
  try {
    if (hour === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, String(hour));
  } catch {
    // A browser that keeps nothing still shows the chosen time.
  }
}

function remembered() {
  try {
    const hour = parseFloat(localStorage.getItem(KEY) ?? "");
    return hour >= 0 && hour < 24 ? hour : null;
  } catch {
    return null;
  }
}

const asTime = (hour: number) => {
  const minutes = Math.floor(hour * 60 + 0.001) % 1440;
  return [Math.floor(minutes / 60), minutes % 60]
    .map((one) => String(one).padStart(2, "0"))
    .join(":");
};

/** The hours that people look for. Where the sun does not rise today, there is no sunrise. */
function momentsOf(clock: Clock) {
  const low = clock.hoursAt(3 * DEGREE);
  const noon = clock.noon;
  return [
    ...(low ? [{ id: "sunrise", hour: low[0] } as const] : []),
    { id: "noon", hour: noon } as const,
    ...(low ? [{ id: "sunset", hour: low[1] } as const] : []),
    { id: "night", hour: (noon + 9.5) % 24 } as const,
  ];
}

/** A clock with the time in the city. It opens, and then the visitor can choose another time. */
export function TimeOfDay({ game }: { game: Game }) {
  const { clock } = game;
  const [isOpen, setOpen] = useState(false);
  useFreeMouse(isOpen);
  const [chosen, setChosen] = useState<number | null>(null);
  const [own, setOwn] = useState(() => clock.own);
  const button = useRef<HTMLButtonElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const panel = useId();

  const choose = (hour: number | null) => {
    clock.choose(hour);
    setChosen(hour);
    setOwn(clock.own);
    remember(hour);
  };

  useEffect(() => {
    const hour = remembered();
    clock.choose(hour, true);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the browser's memory can only be read here
    setChosen(hour);
    const timer = setInterval(() => setOwn(clock.own), 10_000);
    return () => clearInterval(timer);
  }, [clock]);

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const isMine =
        event.target instanceof Node && (slider.current?.form?.contains(event.target) ?? false);
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      // While a robot speaks, this key skips what it says.
      const isTaken = useHud.getState().talk?.line != null;
      if (
        event.code === "KeyN" &&
        !event.repeat &&
        !isTaken &&
        (isMine || !takesKeys(event.target))
      ) {
        event.preventDefault();
        setOpen((open) => !open);
      }
      if (event.code === "Escape" && isMine) setOpen(false);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);

  // The keyboard goes to the slider with it, and back into the city when it closes.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (isOpen) slider.current?.focus();
    else if (wasOpen.current) button.current?.blur();
    wasOpen.current = isOpen;
  }, [isOpen]);

  const hour = chosen ?? own;
  const [low, high] = [clock.noon - 6, clock.noon + 6];
  return (
    <section
      aria-label={words.time.title}
      className={`max-w-[calc(100vw-2rem)] text-sm backdrop-blur-sm transition-colors ${isOpen ? "rounded-2xl bg-navy/90" : "rounded-3xl bg-navy/75 hover:bg-navy"}`}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={isOpen}
        aria-controls={panel}
        title={`${words.time.title} (N)`}
        onClick={() => setOpen(!isOpen)}
        className="flex h-11 w-full items-center gap-2 rounded-3xl px-3.5 text-left font-medium"
      >
        <svg viewBox="0 0 20 20" aria-hidden className="size-5 shrink-0 text-cyan">
          {hour > low && hour < high ? (
            <>
              <circle cx="10" cy="10" r="4" fill="currentColor" />
              <path
                d="M10 1v3M10 16v3M1 10h3M16 10h3M3.6 3.6l2.2 2.2M14.2 14.2l2.2 2.2M3.6 16.4l2.2-2.2M14.2 5.8l2.2-2.2"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </>
          ) : (
            <path d="M16.5 12.6A7.2 7.2 0 0 1 7.4 3.5a7.2 7.2 0 1 0 9.1 9.1Z" fill="currentColor" />
          )}
        </svg>
        <span className="tabular-nums">{asTime(hour)}</span>
        <span className={isOpen ? "font-normal text-mist" : "sr-only"}>
          {chosen === null ? words.time.own : words.time.chosen}
        </span>
      </button>
      <form
        id={panel}
        hidden={!isOpen}
        onSubmit={(event) => event.preventDefault()}
        className="w-80 max-w-full px-4 pb-4"
      >
        <input
          ref={slider}
          type="range"
          min={0}
          max={LAST}
          step={STEP}
          value={Math.min(LAST, Math.round(hour / STEP) * STEP)}
          aria-label={words.time.hour}
          aria-valuetext={asTime(hour)}
          onChange={(event) => choose(+event.target.value)}
          className="w-full accent-cyan"
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {isOpen &&
            momentsOf(clock).map(({ id, hour }) => (
              <button
                key={id}
                type="button"
                onClick={() => choose(hour)}
                className="rounded-full bg-white/10 px-3 py-1.5 hover:bg-white/20"
              >
                {words.time[id]}
              </button>
            ))}
          <button
            type="button"
            aria-pressed={chosen === null}
            onClick={() => choose(null)}
            className={`rounded-full px-3 py-1.5 ${chosen === null ? "bg-electric text-white" : "bg-white/10 hover:bg-white/20"}`}
          >
            {words.time.mine}
          </button>
        </div>
      </form>
    </section>
  );
}

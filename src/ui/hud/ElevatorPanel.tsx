import { useEffect } from "react";
import { words } from "@/content/words";
import type { Game } from "@/sim/game";
import { useHud, type Cabin } from "@/store/hud";
import { useFreeMouse } from "@/ui/input/useFreeMouse";

function sayWhere({ floors, level, going, state, blocked }: Cabin) {
  const name = (of: number) => {
    const floor = floors.find((other) => other.level === of);
    return `${of}, ${floor?.title}`;
  };
  if (blocked && going.length) return words.elevator.blocked;
  // Said as soon as somebody chose, before the doors have closed.
  if (state === "moving" || going.length)
    return `${words.elevator.going} ${name(going[0] ?? level)}`;
  return `${words.elevator.floor} ${name(level)}`;
}

/** The buttons in a cabin: every real floor with its name. The visitor can walk out at any time. */
export function ElevatorPanel({ game }: { game: Game }) {
  const cabin = useHud((hud) => hud.cabin);
  const isInside = cabin !== null;
  useFreeMouse(isInside);

  useEffect(() => {
    if (!isInside) return;
    const choose = (event: KeyboardEvent) => {
      const digit = /^(?:Digit|Numpad)(\d)$/.exec(event.code)?.[1];
      if (digit && !event.ctrlKey && !event.metaKey && !event.altKey) game.cabin?.call(+digit);
    };
    window.addEventListener("keydown", choose);
    return () => window.removeEventListener("keydown", choose);
  }, [isInside, game]);

  if (!cabin) return null;
  const { floors, level, going, state } = cabin;
  /** What is on a floor, where its name does not say it. */
  const roomsOn = (of: number) => {
    const rooms = game.where?.building.layout.rooms.filter((room) => room.level === of) ?? [];
    return rooms.length > 1 ? rooms.map(({ name }) => name).join(" · ") : null;
  };
  return (
    <section
      data-overlay
      aria-label={words.elevator.title}
      className="absolute top-20 right-4 z-10 max-h-[calc(100%-6rem)] w-72 max-w-[60%] overflow-y-auto rounded-2xl bg-navy/95 p-3 shadow-xl"
    >
      <p role="status" className="px-2 pt-1 pb-3 text-sm text-cyan">
        {sayWhere(cabin)}
      </p>
      <ul className="flex flex-col-reverse gap-1">
        {floors.map((floor) => {
          const isHere = floor.level === level && state !== "moving";
          const isNext = going.includes(floor.level);
          return (
            <li key={floor.level}>
              <button
                type="button"
                aria-current={isHere ? "location" : undefined}
                aria-pressed={isNext}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => game.cabin?.call(floor.level)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm ${isNext ? "bg-electric text-white" : isHere ? "bg-white/15" : "hover:bg-white/10"}`}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-white/40 font-semibold">
                  {floor.level}
                </span>
                <span>
                  {floor.title}
                  {roomsOn(floor.level) && (
                    <span
                      className={`block text-xs ${isNext ? "text-white/85" : "text-mist"}`}
                      aria-hidden
                    >
                      {roomsOn(floor.level)}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => game.cabin?.hold()}
        disabled={state === "moving"}
        className="mt-2 w-full rounded-xl border border-white/25 px-3 py-2 text-sm hover:bg-white/10 disabled:opacity-40"
      >
        {words.elevator.open}
      </button>
    </section>
  );
}

import { useEffect, useId, useRef } from "react";
import { words } from "@/content/words";
import type { Game } from "@/sim/game";
import { useHud, type Here } from "@/store/hud";
import { useFreeMouse } from "@/ui/input/useFreeMouse";
import { useKey } from "@/ui/input/useKey";

const say = words.floors;

/**
 * Where the visitor is in a building, and the way to every other room of it: they choose a floor or a room, lights on
 * the floor lead to the elevator, and it goes there by itself.
 */
export function FloorGuide({ game }: { game: Game }) {
  const here = useHud((hud) => hud.here);
  const isBusy = useHud((hud) => hud.reading !== null || hud.drive !== null);
  if (!here || isBusy) return null;
  return <Guide key={here.building} game={game} here={here} />;
}

function Guide({ game, here }: { game: Game; here: Here }) {
  const goal = useHud((hud) => hud.goal);
  const isOpen = useHud((hud) => hud.choosing);
  const isRiding = useHud((hud) => hud.cabin !== null);
  const device = useHud((hud) => hud.device);
  const list = useId();
  const current = useRef<HTMLButtonElement>(null);
  useFreeMouse(isOpen);

  const turn = () => game.choose(!isOpen);
  useKey("KeyF", turn);
  useKey("Escape", () => game.choose(false), isOpen);
  // The keyboard goes to the floor of the visitor with it, and back into the building when it closes.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (isOpen) current.current?.focus();
    else if (wasOpen.current) (document.activeElement as HTMLElement | null)?.blur();
    wasOpen.current = isOpen;
  }, [isOpen]);

  const layout = game.where?.building.layout;
  const floors = (layout?.building.floors ?? []).map(({ title }, level) => ({
    level,
    title,
    rooms: layout!.rooms.filter((room) => room.level === level),
  }));
  const go = (room: string) => {
    if (goal?.room === room) game.finder.stop();
    else game.goTo(room);
    game.choose(false);
  };
  const keepKeys = (event: { preventDefault: () => void }) => event.preventDefault();

  return (
    <section
      data-overlay
      aria-label={say.title}
      className="pointer-events-none absolute inset-x-0 top-4 z-20 flex flex-col items-center gap-2 px-4 *:pointer-events-auto max-md:top-20"
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={list}
        aria-keyshortcuts="F"
        title={say.choose}
        onPointerDown={keepKeys}
        onClick={turn}
        className="flex h-11 max-w-full items-center gap-3 rounded-full bg-navy/75 pr-3 pl-2 text-sm backdrop-blur-sm transition-colors hover:bg-navy"
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/15 font-semibold tabular-nums">
          {here.level}
        </span>
        <span className="truncate font-medium">{here.title}</span>
        <span className="truncate text-mist max-sm:hidden">{here.name}</span>
        {device === "keyboard" && (
          <kbd className="rounded-md bg-white/90 px-1.5 font-sans text-xs/5 font-semibold text-navy">
            F
          </kbd>
        )}
      </button>

      {goal && !isOpen && (
        <p
          role="status"
          className="flex max-w-full items-center gap-3 rounded-full bg-electric py-1.5 pr-1.5 pl-4 text-sm text-white shadow-lg"
        >
          <span className="truncate font-medium">
            {goal.level === here.level ? "" : `${goal.level} · `}
            {goal.name}
          </span>
          <span className="truncate text-white/85">
            {goal.level === here.level ? say.toRoom : isRiding ? say.rides : say.toElevator}
          </span>
          <button
            type="button"
            aria-label={say.stop}
            title={say.stop}
            onPointerDown={keepKeys}
            onClick={() => game.finder.stop()}
            className="grid size-7 shrink-0 place-items-center rounded-full bg-white/15 hover:bg-white/30"
          >
            <svg viewBox="0 0 20 20" aria-hidden className="size-3.5" stroke="currentColor">
              <path d="m4 4 12 12M16 4 4 16" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
        </p>
      )}

      <ol
        id={list}
        hidden={!isOpen}
        aria-label={say.choose}
        className="max-h-[calc(100dvh-11rem)] w-[26rem] max-w-full space-y-0.5 overflow-y-auto rounded-2xl bg-navy/92 p-2 shadow-xl"
      >
        {isOpen &&
          floors.toReversed().map(({ level, title, rooms }) => {
            const isHere = level === here.level;
            // The room of a floor often has the name of the floor.
            const [first, ...others] = rooms;
            const isAlone = !others.length;
            const chosen = (room: string) => goal?.room === room;
            return (
              <li
                key={level}
                aria-current={isHere ? "location" : undefined}
                className={`rounded-xl ${isHere ? "bg-white/8" : ""}`}
              >
                <button
                  ref={isHere ? current : undefined}
                  type="button"
                  aria-label={`${say.floor} ${level}, ${title}`}
                  onClick={() => first && go(first.id)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-white/10"
                >
                  <span
                    className={`grid size-8 shrink-0 place-items-center rounded-full font-semibold ${isAlone && first && chosen(first.id) ? "bg-electric" : isHere ? "bg-white text-navy" : "border border-white/35"}`}
                  >
                    {level}
                  </span>
                  <span className="flex-1 font-medium">{title}</span>
                  {isHere && <span className="text-xs text-cyan">{say.here}</span>}
                </button>
                {!isAlone && (
                  <ul className="flex flex-wrap gap-1.5 pr-3 pb-2.5 pl-14">
                    {rooms.map(({ id, name }) => (
                      <li key={id}>
                        <button
                          type="button"
                          aria-pressed={chosen(id)}
                          onClick={() => go(id)}
                          className={`rounded-full px-3 py-1 text-sm ${chosen(id) ? "bg-electric text-white" : "bg-white/10 text-mist hover:bg-white/20 hover:text-white"}`}
                        >
                          {name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
      </ol>
    </section>
  );
}

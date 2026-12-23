import { useEffect, useId, useState } from "react";
import { districts } from "@/city/data/districts";
import type { StopId } from "@/city/kit/roads";
import { words } from "@/content/words";
import type { Game } from "@/sim/game";
import { useHud, type Drive } from "@/store/hud";
import { takesKeys, type Controls } from "@/ui/input/controls";

const say = words.car;
/** What is not a district has a name of its own: one for the list, and one in a sentence. */
const nameOf = (stop: StopId, isInSentence = false) => {
  if (stop === "lake") return isInSentence ? say.toLake : say.lake;
  if (stop === "sea") return isInSentence ? say.toSea : say.sea;
  return districts.find(({ id }) => id === stop)!.name;
};
/** On a small screen the list would cover the street. */
const hasRoom = () => innerWidth > 640 && innerHeight > 560;

function sayWhat({ trip }: Drive) {
  if (!trip) return say.hand;
  if (trip.state === "goes" || trip.state === "there")
    return `${say[trip.state]} ${nameOf(trip.stop, true)}`;
  return say[trip.state];
}

/** What the visitor can do in a car: choose a place, take the wheel again, or get out. */
export function CarPanel({ game, controls }: { game: Game; controls: Controls | null }) {
  const drive = useHud((hud) => hud.drive);
  if (!drive || !game.cars) return null;
  return <Panel drive={drive} cars={game.cars} controls={controls} />;
}

/** What is left of the boost. It fills by itself, and faster in a drift. */
function Boost() {
  const boost = useHud((hud) => hud.boost);
  return (
    <div className="flex items-center gap-3 px-2 py-1.5 text-sm text-mist">
      {say.boost}
      <div
        role="meter"
        aria-label={say.boost}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={boost}
        className="h-2 flex-1 overflow-hidden rounded-full bg-white/15"
      >
        <div
          className={`h-full origin-left rounded-full ${boost < 16 ? "bg-amber-400" : "bg-cyan"}`}
          style={{ transform: `scaleX(${boost / 100})` }}
        />
      </div>
    </div>
  );
}

type Cars = NonNullable<Game["cars"]>;

function Panel({ drive, cars, controls }: { drive: Drive; cars: Cars; controls: Controls | null }) {
  const speed = useHud((hud) => hud.speed);
  const device = useHud((hud) => hud.device);
  const [isOpen, setOpen] = useState(hasRoom);
  const list = useId();
  const { trip } = drive;
  const isGoing = trip?.state === "goes" || trip?.state === "slows";

  useEffect(() => {
    const choose = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (takesKeys(event.target)) return;
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code)?.[1];
      const stop = digit && cars.stops[+digit - 1];
      if (stop) cars.go(stop);
    };
    window.addEventListener("keydown", choose);
    return () => window.removeEventListener("keydown", choose);
  }, [cars]);

  const button =
    "rounded-xl border border-white/25 px-3 py-2 text-left text-sm hover:border-white hover:bg-white/10";
  // Driving goes on with the same keys after a click.
  const keepKeys = (event: { preventDefault: () => void }) => event.preventDefault();
  return (
    <section
      data-overlay
      aria-label={say.title}
      className="absolute top-20 right-4 z-10 max-h-[calc(100%-6rem)] w-72 max-w-[60%] overflow-y-auto rounded-2xl bg-navy/92 p-3 shadow-xl"
    >
      <p className="px-2 text-3xl font-semibold tabular-nums">
        {speed} <span className="text-sm font-normal text-mist">{say.speed}</span>
      </p>
      <Boost />
      <p role="status" className="px-2 pt-1 pb-3 text-sm text-cyan">
        {sayWhat(drive)}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {isGoing && (
          <button type="button" onPointerDown={keepKeys} onClick={cars.stop} className={button}>
            {say.stop}
          </button>
        )}
        <button
          type="button"
          onPointerDown={keepKeys}
          onClick={() => controls?.press("interact")}
          className={`${button} flex items-center gap-2`}
        >
          {device === "keyboard" && (
            <kbd className="rounded-md bg-white px-1.5 font-sans text-xs/5 font-semibold text-navy">
              E
            </kbd>
          )}
          {say.leave}
        </button>
        <button
          type="button"
          onPointerDown={(event) => {
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            controls?.hold("horn", true);
          }}
          onLostPointerCapture={() => controls?.hold("horn", false)}
          onKeyDown={({ code }) => controls?.hold("horn", code === "Enter" || code === "Space")}
          onKeyUp={() => controls?.hold("horn", false)}
          onBlur={() => controls?.hold("horn", false)}
          className={`${button} flex touch-none items-center gap-2 select-none`}
        >
          {device === "keyboard" && (
            <kbd className="rounded-md bg-white px-1.5 font-sans text-xs/5 font-semibold text-navy">
              H
            </kbd>
          )}
          {say.horn}
        </button>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={list}
          onPointerDown={keepKeys}
          onClick={() => setOpen(!isOpen)}
          className={button}
        >
          {isOpen ? say.hide : say.show}
        </button>
      </div>
      <ul id={list} hidden={!isOpen} aria-label={say.where} className="mt-3 space-y-1">
        {cars.stops.map((stop, i) => {
          const isChosen = trip?.stop === stop;
          return (
            <li key={stop}>
              <button
                type="button"
                aria-pressed={isChosen && isGoing}
                aria-current={isChosen && trip.state === "there" ? "location" : undefined}
                onPointerDown={keepKeys}
                onClick={() => {
                  cars.go(stop);
                  setOpen(hasRoom());
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm ${isChosen && isGoing ? "bg-electric text-white" : isChosen ? "bg-white/15" : "hover:bg-white/10"}`}
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-full border border-white/40 font-semibold">
                  {i + 1}
                </span>
                {nameOf(stop)}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

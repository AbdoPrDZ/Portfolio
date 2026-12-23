import { useEffect, useState, type ReactNode } from "react";
import { words } from "@/content/words";
import type { Game } from "@/sim/game";
import { useHud, type Talk } from "@/store/hud";
import { useFreeMouse } from "@/ui/input/useFreeMouse";
import { setVoice } from "./useVoice";

type Page = "closed" | "choices" | "rooms" | "log";

/** A key by its letter, wherever it is on this keyboard. Where there are no Latin letters, by its place. */
const isLetter = (event: KeyboardEvent, letter: string) =>
  event.key.toUpperCase() === letter ||
  (!/^[a-z]$/i.test(event.key) && event.code === `Key${letter}`);
const isPlain = (event: KeyboardEvent) =>
  !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey;

/**
 * The card of the robot: its subtitles, and what the visitor can ask for. It never stops the visitor, who
 * can walk on while it is open.
 */
export function Conversation({ game }: { game: Game }) {
  const talk = useHud((hud) => hud.talk);
  const isReading = useHud((hud) => hud.reading !== null);
  // While somebody reads an exhibit, the subtitles are in its panel.
  if (!talk || isReading) return null;
  return <Card key={talk.id} game={game} talk={talk} />;
}

function Card({ game, talk }: { game: Game; talk: Talk }) {
  const { asks, isHere, mode, name } = talk;
  const isInCabin = useHud((hud) => hud.cabin !== null);
  const [page, setPage] = useState<Page>(asks ? "choices" : "closed");
  // The robot opens the choices when it asks, and closes them when it stops asking.
  const [asked, setAsked] = useState(asks);
  if (asked !== asks) {
    setAsked(asks);
    setPage(asks ? "choices" : "closed");
  }
  const isOpen = isHere && page !== "closed";
  // The choices have numbers. The lists behind them are too long for that.
  useFreeMouse(isOpen && page !== "choices");
  const say = words.guide;
  const choose = (choice: Parameters<NonNullable<Game["guide"]>["choose"]>[0]) => () => {
    game.guide?.choose(choice);
    setPage("closed");
  };

  const choices: { label: string; act: () => void }[] = [
    ...(mode === "lead" ? [] : [{ label: say.lead, act: choose("lead") }]),
    ...(mode === "follow" ? [] : [{ label: say.follow, act: choose("follow") }]),
    { label: say.here, act: choose("here") },
    ...(talk.canHearMore ? [{ label: say.more, act: choose("more") }] : []),
    ...(asks || !talk.canRepeat ? [] : [{ label: say.repeat, act: choose("repeat") }]),
    { label: say.to, act: () => setPage("rooms") },
    ...(asks || !talk.canRepeat ? [] : [{ label: say.log, act: () => setPage("log") }]),
    ...(mode !== "none" || asks ? [{ label: say.stop[mode], act: choose("stop") }] : []),
  ];

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (!isPlain(event)) return;
      if (isLetter(event, "T") && isHere) {
        event.preventDefault();
        setPage(page === "closed" ? "choices" : "closed");
      }
      if (isLetter(event, "N")) game.guide?.speech.skip();
      // In a cabin the numbers are floors.
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code)?.[1];
      if (digit && isOpen && page === "choices" && !isInCabin) choices[+digit - 1]?.act();
      if (event.key === "Escape" && isOpen) setPage("closed");
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  });

  return (
    <section
      data-overlay
      aria-label={say.title}
      // On a small screen the thumbs need the lower part, so there it is at the top.
      className="flex w-full flex-col items-center px-4 max-sm:absolute max-sm:top-20"
    >
      <div className="pointer-events-auto w-full max-w-2xl rounded-2xl bg-navy/92 shadow-xl empty:hidden">
        {isOpen && (
          <div className="max-h-[42dvh] overflow-y-auto px-3 pt-3 sm:px-4 sm:pt-4">
            {page === "choices" && (
              <ul className="flex flex-wrap gap-1.5 sm:gap-2" aria-label={say.ask}>
                {choices.map(({ label, act }, i) => (
                  <li key={label}>
                    <Choice onClick={act} number={isInCabin ? null : i + 1}>
                      {label}
                    </Choice>
                  </li>
                ))}
              </ul>
            )}
            {page === "rooms" && (
              <Rooms
                game={game}
                back={() => setPage("choices")}
                go={(room) => {
                  game.guide?.takeTo(room);
                  setPage("closed");
                }}
              />
            )}
            {page === "log" && <Log game={game} back={() => setPage("choices")} />}
          </div>
        )}
        <Subtitles game={game} talk={talk}>
          {isHere && (
            <button
              type="button"
              aria-expanded={isOpen}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => setPage(isOpen ? "closed" : "choices")}
              className="flex items-center gap-2 rounded-full border border-white/30 px-3 py-1.5 text-sm hover:border-white hover:bg-white/10"
            >
              <Key>T</Key>
              {isOpen ? say.close : `${say.talk} ${name}`}
            </button>
          )}
        </Subtitles>
      </div>
    </section>
  );
}

/** What the robot says, with its name. Also shown in the panel of an exhibit. */
export function Subtitles({
  game,
  talk,
  children,
}: {
  game: Game;
  talk: Talk;
  children?: ReactNode;
}) {
  const voice = useHud((hud) => hud.voice);
  const { name, accent, state, line } = talk;
  const say = words.guide;
  return (
    <div className="px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="mr-auto flex items-center gap-2.5 text-sm">
          <span aria-hidden className="size-3 rounded-full" style={{ background: accent }} />
          <strong className="font-semibold">{name}</strong>
          <span className="text-mist max-sm:sr-only">{say.states[state]}</span>
        </p>
        {line && (
          <button
            type="button"
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => game.guide?.speech.skip()}
            className="flex items-center gap-2 rounded-full px-3 py-1.5 text-sm hover:bg-white/10"
          >
            <Key>N</Key>
            {say.skip}
          </button>
        )}
        <button
          type="button"
          aria-pressed={voice}
          aria-label={voice ? say.voiceOff : say.voiceOn}
          title={voice ? say.voiceOff : say.voiceOn}
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => setVoice(!voice)}
          className="rounded-full p-2 hover:bg-white/10"
        >
          <Speaker isOn={voice} />
        </button>
        {children}
      </div>
      <p aria-live="polite" className="leading-snug sm:text-lg text-pretty not-empty:mt-2">
        {line?.text}
      </p>
    </div>
  );
}

function Rooms({ game, back, go }: { game: Game; back: () => void; go: (room: string) => void }) {
  const guide = game.guide;
  if (!guide) return null;
  return (
    <>
      <Choice onClick={back}>{words.guide.back}</Choice>
      <ul className="mt-3 grid gap-1 sm:grid-cols-2">
        {guide.stops.map(({ id, level, name }) => (
          <li key={id}>
            <button
              type="button"
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => go(id)}
              className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left text-sm hover:bg-white/10"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full border border-white/40 font-semibold">
                {level}
              </span>
              {name}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function Log({ game, back }: { game: Game; back: () => void }) {
  const said = game.guide?.speech.log ?? [];
  return (
    <>
      <Choice onClick={back}>{words.guide.back}</Choice>
      <ol className="mt-3 space-y-2.5 text-sm text-pretty">
        {said.length ? (
          said.map(({ text }, i) => <li key={i}>{text}</li>)
        ) : (
          <li>{words.guide.silent}</li>
        )}
      </ol>
    </>
  );
}

function Choice({
  number = null,
  onClick,
  children,
}: {
  number?: number | null;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onPointerDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="flex items-center gap-2 rounded-full bg-electric px-3 py-1.5 text-sm font-medium sm:px-4 sm:py-2 text-white hover:bg-[#1f57e0]"
    >
      {number !== null && <Key>{number}</Key>}
      {children}
    </button>
  );
}

/** A key, for visitors who have a keyboard. */
function Key({ children }: { children: ReactNode }) {
  const device = useHud((hud) => hud.device);
  if (device !== "keyboard") return null;
  return (
    <kbd className="rounded bg-white px-1.5 font-sans text-xs font-semibold text-navy">
      {children}
    </kbd>
  );
}

function Speaker({ isOn }: { isOn: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-2">
      <path d="M4 9.5v5h3.5L12 19V5L7.5 9.5Z" strokeLinejoin="round" />
      {isOn ? (
        <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" strokeLinecap="round" />
      ) : (
        <path d="m16 9.5 5 5m0-5-5 5" strokeLinecap="round" />
      )}
    </svg>
  );
}

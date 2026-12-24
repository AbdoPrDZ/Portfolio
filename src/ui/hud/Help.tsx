import { useEffect, useId, useState, type ReactNode } from "react";
import { words } from "@/content/words";
import { useHud } from "@/store/hud";
import { useKey } from "@/ui/input/useKey";
import { DockButton, Icon } from "./DockButton";

/** On a small screen it would cover the place of the stick. */
const hasRoom = () => innerWidth > 640 && innerHeight > 560;
/** Seconds that it stays after the first steps, so that somebody can read on while they walk. */
const STAYS = 5;

/**
 * How to move, for the device that the visitor uses. It is open when somebody comes, and folds itself up after their
 * first steps. In the first car and with the first drone it opens once more. The other buttons of the corner stand before its own.
 */
export function Help({ children }: { children: ReactNode }) {
  const device = useHud((hud) => hud.device);
  const way = useHud((hud) => (hud.drive ? "driving" : hud.flight ? "flying" : "walking"));
  const knows = useHud((hud) =>
    hud.drive ? hud.speed > 15 : hud.flight ? hud.flight.speed > 15 : hud.moved,
  );
  const [isOpen, setOpen] = useState(hasRoom);
  /** The settings stand at the same place. */
  const isCovered = useHud((hud) => hud.setting);
  /** The visitor opened it by hand, so only they close it. */
  const [isAsked, setAsked] = useState(false);
  /** They know the way of moving that they have seen before. */
  const [seen, setSeen] = useState(["walking"]);
  const panel = useId();

  if (!seen.includes(way)) {
    setSeen([...seen, way]);
    if (hasRoom()) setOpen(true);
  }
  useEffect(() => {
    if (!knows || !isOpen || isAsked) return;
    const timer = setTimeout(() => setOpen(false), STAYS * 1000);
    return () => clearTimeout(timer);
  }, [knows, isOpen, isAsked]);

  const turn = () => {
    setAsked(!isOpen);
    setOpen(!isOpen);
  };
  useKey("?", turn);

  return (
    <>
      <section
        id={panel}
        hidden={!isOpen || isCovered}
        aria-label={words.help.title}
        className="mb-2 max-w-[calc(100vw-2rem)] rounded-2xl bg-navy/80 px-4 py-3.5 text-sm backdrop-blur-sm"
      >
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
          {(way === "walking" ? words.help : words.help[way])[device].map(([keys, meaning]) => (
            <div key={keys} className="contents">
              <dt className="text-cyan">{keys}</dt>
              <dd className="text-mist">{meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="flex max-w-[calc(100vw-2rem)] flex-wrap items-end gap-2">
        {children}
        <DockButton
          label={words.help.title}
          hint="?"
          isLit={isOpen}
          aria-expanded={isOpen}
          aria-controls={panel}
          onClick={turn}
        >
          <Icon>
            <path d="M7.2 7.3a2.9 2.9 0 1 1 4.3 2.6c-1 .6-1.5 1.1-1.5 2.2" />
            <path d="M10 15.2v.1" strokeWidth="2.2" />
          </Icon>
        </DockButton>
      </div>
    </>
  );
}

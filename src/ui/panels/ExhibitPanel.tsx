import { useEffect, useId, useRef, useState, type KeyboardEvent as KeyEvent } from "react";
import { words } from "@/content/words";
import type { Game } from "@/sim/game";
import { useHud } from "@/store/hud";
import { useFreeMouse } from "@/ui/input/useFreeMouse";
import { Subtitles } from "../dialogue/Conversation";
import { Controls } from "./Controls";
import { ProjectFacts } from "./ProjectFacts";
import { Pictures } from "./Pictures";

/**
 * Everything that an exhibit shows, as normal text and buttons. The visitor stands still while it is open,
 * and the 3D model does what is chosen here.
 */
export function ExhibitPanel({ game }: { game: Game }) {
  const reading = useHud((hud) => hud.reading);
  if (!reading) return null;
  return <Panel key={reading.id} game={game} />;
}

function Panel({ game }: { game: Game }) {
  const box = useRef<HTMLDialogElement>(null);
  const exhibit = game.reading;
  const talk = useHud((hud) => hud.talk);
  useFreeMouse();

  useEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    // The camera moves aside, so the panel never hides what it is about.
    const measure = () => {
      const { left, top, width } = dialog.getBoundingClientRect();
      const beside = width < innerWidth * 0.8;
      game.camera.fit({
        right: beside ? 1 - left / innerWidth : 0,
        bottom: beside ? 0 : 1 - top / innerHeight,
      });
    };
    measure();
    window.addEventListener("resize", measure);
    const useKey = (event: KeyboardEvent) => {
      if (event.code !== "KeyE" || event.repeat || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      game.close();
    };
    window.addEventListener("keydown", useKey);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("keydown", useKey);
      game.camera.fit({ right: 0, bottom: 0 });
    };
  }, [game]);

  /** 0 is the exhibit itself, and then come the projects that it is about. */
  const [page, setPage] = useState(0);
  const id = useId();
  if (!exhibit) return null;
  const { content } = exhibit;
  const { name, meaning } = words.basis[content.basis];
  const projects = content.limited
    ? []
    : content.projects.filter(({ visibility }) => visibility === "show");
  // More names than this do not fit side by side.
  const tabs = projects.length < 3 ? projects : [];
  const project = tabs[page - 1];
  const names = [words.exhibit.exhibit, ...tabs.map((one) => one.name)];
  const turnPage = (to: number) => {
    setPage(to);
    box.current?.scrollTo({ top: 0 });
  };
  const useArrows = (event: KeyEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!by) return;
    event.preventDefault();
    const to = (page + by + names.length) % names.length;
    turnPage(to);
    document.getElementById(`${id}-tab-${to}`)?.focus();
  };
  return (
    <dialog
      ref={box}
      data-overlay
      aria-labelledby="exhibit-title"
      onClose={() => game.close()}
      className="fixed inset-x-0 top-auto bottom-0 m-0 h-[55dvh] max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-navy/95 px-5 pb-8 text-white shadow-2xl backdrop:bg-transparent md:inset-y-0 md:right-0 md:left-auto md:h-dvh md:w-[min(27rem,42vw)] md:px-7"
    >
      <div className="sticky top-0 z-10 -mx-5 bg-navy px-5 pt-5 pb-3 md:-mx-7 md:px-7 md:pt-7">
        <div className="flex items-start justify-between gap-4">
          <h2 id="exhibit-title" className="text-2xl leading-tight font-semibold text-balance">
            {content.title}
          </h2>
          <button
            type="button"
            autoFocus
            onClick={() => game.close()}
            className="shrink-0 rounded-full border border-white/30 px-4 py-2 text-sm hover:border-white hover:bg-white/10"
          >
            {words.exhibit.close}
          </button>
        </div>
        {tabs.length > 0 && (
          <div
            role="tablist"
            aria-label={content.title}
            onKeyDown={useArrows}
            className="mt-4 flex gap-1 rounded-full bg-white/8 p-1 text-sm"
          >
            {names.map((one, i) => (
              <button
                key={one}
                id={`${id}-tab-${i}`}
                type="button"
                role="tab"
                aria-selected={page === i}
                aria-controls={`${id}-page`}
                tabIndex={page === i ? 0 : -1}
                onClick={() => turnPage(i)}
                className={`min-w-0 flex-1 truncate rounded-full px-3 py-1.5 font-medium transition-colors ${page === i ? "bg-white text-navy" : "text-mist hover:text-white"}`}
              >
                {one}
              </button>
            ))}
          </div>
        )}
      </div>
      <div
        {...(tabs.length > 0 && {
          id: `${id}-page`,
          role: "tabpanel",
          "aria-labelledby": `${id}-tab-${page}`,
        })}
        className="pt-2"
      >
        {project ? (
          <ProjectFacts key={project.id} project={project} />
        ) : (
          <>
            {content.text && <p className="text-lg text-pretty">{content.text}</p>}
            {content.limited && <p className="mt-3 text-mist">{words.exhibit.limited}</p>}
            <p className="mt-4 text-sm text-mist">
              <strong className="mr-2 rounded-full border border-white/40 px-2.5 py-0.5 font-medium text-white">
                {name}
              </strong>
              {meaning}
            </p>
            <Controls exhibit={exhibit} />
            <Pictures slots={content.media} />
            {tabs.length === 0 &&
              projects.map((one) => (
                <div key={one.id} className="mt-8 border-t border-white/20 pt-5">
                  <ProjectFacts project={one} />
                </div>
              ))}
          </>
        )}
      </div>
      {talk?.line && (
        <div className="sticky -bottom-8 -mx-5 mt-6 bg-deep md:-mx-7">
          <Subtitles game={game} talk={talk} />
        </div>
      )}
    </dialog>
  );
}

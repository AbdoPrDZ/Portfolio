import { useEffect, useRef } from "react";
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

  if (!exhibit) return null;
  const { content } = exhibit;
  const { name, meaning } = words.basis[content.basis];
  return (
    <dialog
      ref={box}
      data-overlay
      aria-labelledby="exhibit-title"
      onClose={() => game.close()}
      className="fixed inset-x-0 top-auto bottom-0 m-0 h-[55dvh] max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-navy/95 px-5 pb-8 text-white shadow-2xl backdrop:bg-transparent md:inset-y-0 md:right-0 md:left-auto md:h-dvh md:w-[min(27rem,42vw)] md:px-7"
    >
      <div className="sticky top-0 -mx-5 flex items-start justify-between gap-4 bg-navy px-5 pt-5 pb-3 md:-mx-7 md:px-7 md:pt-7">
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
      {!content.limited &&
        content.projects.map((project) => <ProjectFacts key={project.id} project={project} />)}
      {talk?.line && (
        <div className="sticky -bottom-8 -mx-5 mt-6 bg-deep md:-mx-7">
          <Subtitles game={game} talk={talk} />
        </div>
      )}
    </dialog>
  );
}

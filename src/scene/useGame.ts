import { useEffect, useState } from "react";
import { createGame, type Game } from "@/sim/game";
import type { Level } from "@/sim/levels/level";
import { fail, tell } from "@/store/loading";

/** Starts the game for a level, and cleans it up when the page is left. */
export function useGame(level: Level): Game | null {
  const [game, setGame] = useState<Game | null>(null);

  useEffect(() => {
    let current: Game | null = null;
    let left = false;
    // Who asked their device for less movement turns the view by themselves, and nobody walks around them.
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const turns = () => {
      if (!current) return;
      current.camera.follow(!calm.matches);
      current.calm = current.crowd.calm = calm.matches;
      if (current.drones) current.drones.calm = calm.matches;
    };
    calm.addEventListener("change", turns);
    createGame(level).then(
      (created) => {
        if (left) {
          created.dispose();
          return;
        }
        current = created;
        turns();
        setGame(created);
        tell("world");
      },
      (error: unknown) => {
        console.error(error);
        if (!left) fail();
      },
    );
    const hide = () => {
      if (current) current.loop.paused = document.hidden;
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      left = true;
      document.removeEventListener("visibilitychange", hide);
      calm.removeEventListener("change", turns);
      setGame(null);
      current?.dispose();
    };
  }, [level]);

  return game;
}

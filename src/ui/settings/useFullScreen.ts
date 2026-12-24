import { useSyncExternalStore } from "react";

const listen = (change: () => void) => {
  document.addEventListener("fullscreenchange", change);
  return () => document.removeEventListener("fullscreenchange", change);
};

/** The whole screen for the city. Null where the browser does not offer it, as on an iPhone. */
export function useFullScreen() {
  const isFull = useSyncExternalStore(listen, () => document.fullscreenElement !== null);
  if (!document.fullscreenEnabled) return null;
  const turn = (full: boolean) => {
    const asked = full ? document.documentElement.requestFullscreen() : document.exitFullscreen();
    // It can be refused. Then the switch stays as it was.
    asked.catch(() => {});
  };
  return { isFull, turn };
}

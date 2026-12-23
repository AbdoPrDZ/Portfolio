import { useEffect, useState } from "react";
import { useHud } from "@/store/hud";
import { createSound, type CitySound } from "./sound";

const KEY = "prs-land.sound";

/** Remembers on this device whether the visitor wants to hear the city. */
export function setSound(sound: boolean) {
  useHud.setState({ sound });
  try {
    localStorage.setItem(KEY, sound ? "on" : "off");
  } catch {
    // Without storage the choice lasts as long as the page.
  }
}

/** The sounds of the city, from the first key or touch until the page is left. */
export function useSound(): CitySound | null {
  const isOn = useHud((hud) => hud.sound);
  const [sound, setCreated] = useState<CitySound | null>(null);

  useEffect(() => {
    const created = createSound();
    try {
      if (localStorage.getItem(KEY) === "off") useHud.setState({ sound: false });
    } catch {
      // Then the sound is on.
    }
    created.turn(useHud.getState().sound);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a server has no loudspeaker
    setCreated(created);
    const listeners = new AbortController();
    const { signal } = listeners;
    for (const name of ["pointerdown", "pointerup", "keydown"] as const)
      window.addEventListener(name, created.wake, { signal, capture: true, passive: true });
    document.addEventListener("visibilitychange", created.rest, { signal });
    return () => {
      listeners.abort();
      created.dispose();
      setCreated(null);
    };
  }, []);

  useEffect(() => sound?.turn(isOn), [sound, isOn]);
  return sound;
}

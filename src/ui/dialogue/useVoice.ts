import { useEffect, useState } from "react";
import { browserVoice } from "@/lib/speech/browser-voice";
import type { Game } from "@/sim/game";
import { useHud } from "@/store/hud";
import { useSettings } from "@/store/settings";

const KEY = "prs-land.voice";

/** Remembers on this device whether the visitor wants to hear voices. */
export function setVoice(voice: boolean) {
  useHud.setState({ voice });
  try {
    localStorage.setItem(KEY, voice ? "on" : "off");
  } catch {
    // Without storage the choice lasts as long as the page.
  }
}

/** Reads every line of the robots aloud, while the visitor wants that. */
export function useVoice(game: Game) {
  const [voice] = useState(browserVoice);
  const isOn = useHud((hud) => hud.voice);
  const version = useHud((hud) => hud.talk?.version);
  const id = useHud((hud) => hud.talk?.line?.id);

  useEffect(() => {
    try {
      if (localStorage.getItem(KEY) === "off") useHud.setState({ voice: false });
    } catch {
      // Then the voice is on.
    }
  }, []);

  useEffect(() => {
    const guide = game.guide;
    const line = guide?.speech.current;
    if (!voice || !isOn || !guide || !line?.text || line.id !== id || document.hidden) return;
    // Another volume is heard with the next line.
    const { all, voices } = useSettings.getState().volume;
    const style = { ...guide.building.robot.voice, volume: all * voices };
    voice.read(line, style, {
      began: () => guide.speech.hold(line.id),
      ended: () => guide.speech.release(line.id),
    });
    const hide = () => {
      if (document.hidden) stop();
    };
    const stop = () => {
      voice.stop();
      guide.speech.release(line.id);
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [voice, isOn, game, version, id]);
}

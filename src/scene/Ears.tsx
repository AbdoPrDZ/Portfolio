"use client";

import { useFrame } from "@react-three/fiber";
import type { Game } from "@/sim/game";
import { useSound } from "@/sound/useSound";
import { useHud } from "@/store/hud";
import { useSettings } from "@/store/settings";

/** What the visitor hears. It follows the simulation, as the pictures do. */
export function Ears({ game }: { game: Game }) {
  const sound = useSound();
  useFrame(({ gl }) => {
    if (!sound) return;
    const isSpeaking = useHud.getState().voice && (game.guide?.speech.busy ?? false);
    sound.frame(game, isSpeaking, useSettings.getState().volume);
    // For the browser tests, which hear nothing.
    const { dataset } = gl.domElement;
    if (dataset.sound !== sound.state) dataset.sound = sound.state;
  });
  return null;
}

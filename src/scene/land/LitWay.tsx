"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useState } from "react";
import { Color, Quaternion, Vector3 } from "three";
import { buildings } from "@/city/data/buildings/index";
import { districts } from "@/city/data/districts";
import { marksOn, wayTo } from "@/city/kit/ways";
import type { Game } from "@/sim/game";
import { clamp } from "@/sim/space";
import { Many } from "@/scene/Many";
import { isCalm } from "@/scene/motion";
import { shapesGeometry } from "@/scene/paint";
import type { Skin } from "@/scene/skins/base";

/** Metres from one wave of light to the next, and metres that it runs in a second. */
const WAVE = { long: 24, speed: 14 };
/** High enough that it never fights with the stones, also far away. */
const HIGH = 0.05;

const UP = new Vector3(0, 1, 0);
const [turn, tilt, normal] = [new Quaternion(), new Quaternion(), new Vector3()];

/** An arrow of two bars that looks along +z. */
const arrow = () =>
  shapesGeometry(
    [-1, 1].map((side) => ({
      at: [side * 0.3, 0, 0],
      size: [0.86, 0.02, 0.24],
      turn: [0, side * 0.62, 0],
      colour: "#ffffff",
    })),
  );

/** Arrows of light that show the way to the district which the visitor chose at the model of the city. */
export function LitWay({ game, skin }: { game: Game; skin: Skin }) {
  const [lit, setLit] = useState<string | null>(null);
  useFrame(() => setLit(game.lit));
  const marks = useMemo(() => {
    const target = districts.find(({ id }) => id === lit);
    return target ? marksOn(wayTo(target, districts, buildings)) : [];
  }, [lit]);
  const shape = useMemo(() => arrow(), []);
  const [rest, bright] = useMemo(
    () => [new Color(skin.land.paved.line), new Color(skin.exhibits.glow)] as const,
    [skin],
  );
  return (
    <Many
      count={marks.length}
      shape={shape}
      surface="glow"
      skin={skin}
      each={(i, { matrix, colour }) => {
        const { at, heading, lean, far } = marks[i]!;
        const wave = ((far - game.exhibits.clock * WAVE.speed) / WAVE.long) % 1;
        // The first arrow of a wave is the brightest, and those behind it fade.
        const light = isCalm() ? 1 : clamp(((wave + 1) % 1) * 1.6 - 0.2, 0, 1);
        turn.setFromAxisAngle(UP, heading);
        turn.premultiply(tilt.setFromUnitVectors(UP, normal.set(lean.x, lean.y, lean.z)));
        matrix.makeRotationFromQuaternion(turn).setPosition(at.x, at.y + HIGH, at.z);
        colour.copy(rest).lerp(bright, light);
      }}
    />
  );
}

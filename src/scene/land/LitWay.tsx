"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useState } from "react";
import { Color, Quaternion, Vector3 } from "three";
import { buildings } from "@/city/data/buildings/index";
import { districts } from "@/city/data/districts";
import { marksOn, wayTo, type Mark } from "@/city/kit/ways";
import type { Game } from "@/sim/game";
import { clamp } from "@/sim/space";
import { Many } from "@/scene/Many";
import { isCalm } from "@/scene/motion";
import { shapesGeometry } from "@/scene/paint";
import type { Skin } from "@/scene/skins/base";

/** Metres from one wave of light to the next, and metres that it runs in a second. */
const WAVES = { street: { long: 24, speed: 14 }, floor: { long: 7.5, speed: 6 } };
/** How large the arrows are: seen from far over a street, or at the feet. */
const SIZES = { street: 1, floor: 0.42 };
/** High enough that it never fights with the stones, also far away. */
const HIGH = { street: 0.05, floor: 0.035 };

const UP = new Vector3(0, 1, 0);
const [turn, tilt, normal] = [new Quaternion(), new Quaternion(), new Vector3()];

/** The lights on a floor change while somebody walks, so there is always room for this many. */
const MOST = 40;

/** An arrow of two bars that looks along +z. */
const arrow = (size: number) =>
  shapesGeometry(
    [-1, 1].map((side) => ({
      at: [side * 0.3 * size, 0, 0],
      size: [0.86 * size, 0.02, 0.24 * size],
      turn: [0, side * 0.62, 0],
      colour: "#ffffff",
    })),
  );

/** Arrows of light on the ground. Waves of light run along them. */
function Arrows({
  game,
  skin,
  marks,
  on,
}: {
  game: Game;
  skin: Skin;
  marks: Mark[];
  on: "street" | "floor";
}) {
  const shape = useMemo(() => arrow(SIZES[on]), [on]);
  const [rest, bright] = useMemo(
    () => [new Color(skin.land.paved.line), new Color(skin.exhibits.glow)] as const,
    [skin],
  );
  const wave = WAVES[on];
  return (
    <Many
      count={on === "floor" ? (marks.length ? MOST : 0) : marks.length}
      shape={shape}
      surface="glow"
      skin={skin}
      each={(i, { matrix, colour }) => {
        const mark = marks[i];
        if (!mark) return void matrix.makeScale(0, 0, 0);
        const { at, heading, lean, far } = mark;
        const place = ((far - game.exhibits.clock * wave.speed) / wave.long) % 1;
        // The first arrow of a wave is the brightest, and those behind it fade.
        const light = isCalm() ? 1 : clamp(((place + 1) % 1) * 1.6 - 0.2, 0, 1);
        turn.setFromAxisAngle(UP, heading);
        turn.premultiply(tilt.setFromUnitVectors(UP, normal.set(lean.x, lean.y, lean.z)));
        matrix.makeRotationFromQuaternion(turn).setPosition(at.x, at.y + HIGH[on], at.z);
        colour.copy(rest).lerp(bright, light);
      }}
    />
  );
}

/** The way to the district which the visitor chose at the model of the city. */
export function LitWay({ game, skin }: { game: Game; skin: Skin }) {
  const [lit, setLit] = useState<string | null>(null);
  useFrame(() => setLit(game.lit));
  const marks = useMemo(() => {
    const target = districts.find(({ id }) => id === lit);
    return target ? marksOn(wayTo(target, districts, buildings)) : [];
  }, [lit]);
  return <Arrows game={game} skin={skin} marks={marks} on="street" />;
}

/** The way through a building to the room which the visitor chose in the list of floors. */
export function FloorWay({ game, skin }: { game: Game; skin: Skin }) {
  const [marks, setMarks] = useState<Mark[]>([]);
  useFrame(() => setMarks(game.finder.marks));
  return <Arrows game={game} skin={skin} marks={marks} on="floor" />;
}

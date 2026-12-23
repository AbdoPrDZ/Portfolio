"use client";

import { useMemo } from "react";
import { floorId } from "@/city/places";
import type { Game } from "@/sim/game";
import { partOf } from "@/sim/levels/level";
import { vec } from "@/sim/space";
import type { Skin } from "@/scene/skins/base";
import { skinOf } from "@/scene/skins";
import { doorColours, Leaves, type DoorView } from "./Leaves";

/** The leaves slide past the wall on its inner side. */
const AHEAD = { entrance: -0.2, side: -0.2, room: -0.14, elevator: 0 };

type Ask = () => DoorView;

/** Everything that slides open in a building: its doors, those of the elevators, and those of the cabins. */
function doorsOf(
  game: Game,
  isMine: (thing: { id: string }) => boolean,
  colours?: DoorView["colours"],
): Ask[] {
  const { doors } = game;
  const views = doors.places.flatMap(({ kind, ...spot }, i): Ask[] =>
    isMine(spot)
      ? [() => ({ ...spot, ahead: AHEAD[kind], open: doors.open(i, game.between), colours })]
      : [],
  );
  for (const elevator of game.elevators.filter(({ spot }) => isMine(spot))) {
    const { door, at, heading, depth, floors } = elevator.spot;
    const look = (y: number, ahead: number, open: number): DoorView => ({
      ...door,
      at: vec(at.x, y, at.z),
      heading,
      ahead: depth / 2 + ahead,
      open,
      colours,
    });
    floors.forEach(({ y }, i) =>
      views.push(() => {
        const now = elevator.view(game.between);
        return look(y, 0.1, i === now.floor ? now.open : 0);
      }),
    );
    views.push(() => {
      const now = elevator.view(game.between);
      return look(now.y, -0.03, now.open);
    });
  }
  return views;
}

/** The doors of all buildings that are loaded. The list stays the same as long as nothing was loaded or freed. */
function loadedDoors(game: Game) {
  const { streaming, level } = game;
  if (!level.buildings) {
    const every = doorsOf(game, () => true);
    return { most: every.length, now: () => every };
  }
  const owners = level.buildings.map(({ layout }) => {
    const { id } = layout.building;
    return { ground: floorId(id, 0), doors: doorsOf(game, partOf(id), doorColours(skinOf(id))) };
  });
  let shown: readonly string[] = [];
  let list: Ask[] = [];
  return {
    most: owners.reduce((sum, { doors }) => sum + doors.length, 0),
    now: () => {
      if (shown !== streaming.shown) {
        shown = streaming.shown;
        list = owners.flatMap(({ ground, doors }) => (shown.includes(ground) ? doors : []));
      }
      return list;
    },
  };
}

/** All doors that can be seen: two draw calls for the whole city. */
export function Doors({ game, skin }: { game: Game; skin: Skin }) {
  const { most, now } = useMemo(() => loadedDoors(game), [game]);
  return <Leaves most={most} doors={now} skin={skin} />;
}

"use client";

import { useFrame } from "@react-three/fiber";
import { useState, type ComponentType } from "react";
import type { Show } from "@/content/schema";
import type { Game } from "@/sim/game";
import type { Exhibit } from "@/sim/interaction/exhibits";
import { skinOf } from "@/scene/skins";
import type { Skin } from "@/scene/skins/base";
import { Comparison, Switchboard } from "./choices";
import { LayerModel, ObjectWithCallouts } from "./models";
import type { ExhibitProps } from "./parts";
import { AutonomousCar, TrackGround } from "./signature/AutonomousCar";
import { ModuleInstall } from "./signature/ModuleInstall";
import { typeOf } from "./still";
import { Checkpoint, FlowLine } from "./tracks";
import { CodeWall, DecisionWall, Screen, StoryWall, Timeline } from "./walls";

const TYPES: Record<Show["type"], ComponentType<ExhibitProps>> = {
  "story-wall": StoryWall,
  screen: Screen,
  "object-with-callouts": ObjectWithCallouts,
  "layer-model": LayerModel,
  "flow-line": FlowLine,
  switchboard: Switchboard,
  checkpoint: Checkpoint,
  comparison: Comparison,
  timeline: Timeline,
  "decision-wall": DecisionWall,
  "code-wall": CodeWall,
  "module-install": ModuleInstall,
  "autonomous-car": AutonomousCar,
};

function One({ exhibit, game, skin }: { exhibit: Exhibit; game: Game; skin: Skin }) {
  const [version, setVersion] = useState(exhibit.machine.version);
  useFrame(() => {
    if (exhibit.machine.version !== version) setVersion(exhibit.machine.version);
  });
  const { at, heading } = exhibit;
  const Type = TYPES[typeOf(exhibit)];
  return (
    <group position={[at.x, at.y, at.z]} rotation-y={heading}>
      <Type exhibit={exhibit} game={game} skin={skin} version={version} />
    </group>
  );
}

/** The floors of the exhibits in the open. They can be seen from far away. */
export function Grounds({ game, skin }: { game: Game; skin: Skin }) {
  return game.exhibits.all
    .filter(({ machine }) => machine.car)
    .map((exhibit) => {
      const guide = game.guides.find(({ id }) => exhibit.id.startsWith(`${id}.`));
      const accent = guide?.building.robot.accent ?? skin.exhibits.accent;
      return <TrackGround key={exhibit.id} exhibit={exhibit} skin={skin} accent={accent} />;
    });
}

/** The boards and the moving parts of all exhibits that are loaded. */
export function Exhibits({ game, skin }: { game: Game; skin: Skin }) {
  const { exhibits, streaming } = game;
  const [shown, setShown] = useState(streaming.shown);
  useFrame(() => setShown(streaming.shown));
  return (
    <>
      {exhibits.all
        .filter(({ id }) => shown.includes(id))
        .map((exhibit) => (
          <One
            key={exhibit.id}
            exhibit={exhibit}
            game={game}
            skin={game.level.buildings ? skinOf(exhibit.id.split(".")[0]!) : skin}
          />
        ))}
    </>
  );
}

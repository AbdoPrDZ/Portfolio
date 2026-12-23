"use client";

import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import type { Game } from "@/sim/game";
import { groundDistance, type Vec3 } from "@/sim/space";
import type { Skin } from "@/scene/skins/base";
import { Robot, usePreparedRobots } from "./Robot";

/** Somebody outside can see a robot through the windows from this far. */
const NEAR = 38;

/** The robots of the buildings near the visitor. */
export function Robots({ game, skin }: { game: Game; skin: Skin }) {
  usePreparedRobots(skin.robot);
  const [near, setNear] = useState<string[]>([]);
  const wait = useRef(0);
  useFrame((_, delta) => {
    wait.current -= delta;
    if (wait.current > 0) return;
    wait.current = 0.4;
    const { at } = game.eye();
    const now = game.guides
      .filter((guide) => guide.isVisited || groundDistance(guide.rider.at, at) < NEAR)
      .map(({ id }) => id);
    if (now.join() !== near.join()) setNear(now);
  });
  return game.guides
    .filter(({ id }) => near.includes(id))
    .map((guide) => (
      <Robot
        key={guide.id}
        look={skin.robot}
        accent={guide.building.robot.accent}
        pose={() => {
          const view = guide.view(game.between);
          const { isWaving, isTalking, pointsAt } = guide;
          const isHidden = isInThePicture(game, view.at);
          return { ...view, speed: guide.body.speed, isWaving, isTalking, pointsAt, isHidden };
        }}
      />
    ));
}

/** So near to the camera, or between it and what somebody reads, a robot would only hide the picture. */
export function isInThePicture({ camera, reading }: Game, robot: Vec3) {
  const eye = camera.at;
  if (Math.abs(eye.y - robot.y - 1) > 2.5) return false;
  if (groundDistance(eye, robot) < 0.9) return true;
  if (!reading) return false;
  const [dx, dz] = [reading.at.x - eye.x, reading.at.z - eye.z];
  const length = Math.hypot(dx, dz) || 1;
  const along = ((robot.x - eye.x) * dx + (robot.z - eye.z) * dz) / length;
  const beside = Math.abs((robot.x - eye.x) * dz - (robot.z - eye.z) * dx) / length;
  return along > 0 && along < length && beside < reading.width / 2 + 0.6;
}

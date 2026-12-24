"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { PerspectiveCamera, type Camera } from "three";
import type { Game } from "@/sim/game";
import { groundDistance } from "@/sim/space";
import { useHud, type Cabin, type Talk } from "@/store/hud";
import type { Controls } from "@/ui/input/controls";

/** Tells the layer on top what the visitor can do now, and only when that changed. */
function tellHud(game: Game) {
  const { offer, cabin } = game;
  const hud = useHud.getState();
  if (offer?.id !== hud.offer?.id || offer?.label !== hud.offer?.label) {
    useHud.setState({ offer: offer && { id: offer.id, label: offer.label } });
  }
  const now: Cabin | null = cabin && {
    id: cabin.spot.id,
    floors: cabin.spot.floors,
    level: cabin.level,
    going: cabin.going,
    state: cabin.state,
    blocked: cabin.blocked,
  };
  if (JSON.stringify(now) !== JSON.stringify(hud.cabin)) useHud.setState({ cabin: now });
  const { reading, where, finder, choosing } = game;
  const building = where?.building.layout.building;
  if (building?.id !== hud.here?.building || where?.level !== hud.here?.level) {
    const { id, name, floors } = building ?? {};
    useHud.setState({
      here: where && {
        building: id!,
        name: name!,
        level: where.level,
        title: floors![where.level]!.title,
      },
    });
  }
  if (finder.goal !== hud.goal) useHud.setState({ goal: finder.goal });
  if (choosing !== hud.choosing) useHud.setState({ choosing });
  if (reading?.id !== hud.reading?.id || reading?.machine.version !== hud.reading?.version) {
    useHud.setState({ reading: reading && { id: reading.id, version: reading.machine.version } });
  }
}

/** Where the car goes, and how fast. Nobody can read a number that changes with every picture. */
function tellDrive(game: Game, isTime: boolean) {
  const { cars } = game;
  const hud = useHud.getState();
  if (!cars?.mine) {
    if (hud.drive) useHud.setState({ drive: null, speed: 0, boost: 0 });
    return;
  }
  const { trip, mine } = cars;
  const last = hud.drive?.trip;
  if (!hud.drive || trip?.stop !== last?.stop || trip?.state !== last?.state)
    useHud.setState({ drive: { trip: trip && { stop: trip.stop, state: trip.state } } });
  const speed = Math.round(Math.abs(mine.body.speed) * 3.6);
  const { boost } = mine.body;
  // The key is felt at once, so its speed is shown at once too.
  if (boost !== hud.boost) useHud.setState({ boost });
  if (isTime && speed !== hud.speed) useHud.setState({ speed });
}

/** How high the drone of the visitor is, and how fast. */
function tellFlight(game: Game, isTime: boolean) {
  const { drones } = game;
  const hud = useHud.getState();
  const isDark = drones?.isDark ?? false;
  if (isDark !== hud.dark) useHud.setState({ dark: isDark });
  if (!drones?.mine || !drones.flies) {
    if (hud.flight) useHud.setState({ flight: null });
    return;
  }
  if (hud.flight && !isTime) return;
  const { at, speed } = drones.mine.flight;
  const high = Math.max(0, Math.round(at.y - drones.air.floor(at.x, at.z)));
  const pace = Math.round(speed * 3.6);
  if (high !== hud.flight?.high || pace !== hud.flight?.speed)
    useHud.setState({ flight: { high, speed: pace } });
}

/** What the robot says and does. The object is new only when something in it changed. */
function tellTalk(game: Game) {
  const { guide } = game;
  const talk: Talk | null = guide && {
    id: guide.id,
    name: guide.name,
    accent: guide.building.robot.accent,
    mode: guide.mode,
    state: guide.state,
    asks: guide.asks,
    isHere: guide.isVisited,
    line: guide.speech.current?.text ? guide.speech.current : null,
    version: guide.speech.version,
    canHearMore: guide.more !== null,
    canRepeat: guide.speech.canRepeat,
  };
  const last = useHud.getState().talk;
  const isSame =
    talk && last
      ? (Object.keys(talk) as (keyof Talk)[]).every((key) => talk[key] === last[key])
      : talk === last;
  if (!isSame) useHud.setState({ talk });
}

function widen(camera: Camera, fov: number) {
  if (!(camera instanceof PerspectiveCamera) || camera.fov === fov) return;
  camera.fov = fov;
  camera.updateProjectionMatrix();
}

/** Runs the simulation once for each picture, before anything is drawn. */
export function Driver({ game, controls }: { game: Game; controls: Controls | null }) {
  const sinceReport = useRef(1);

  useFrame(({ camera, gl, size }, delta) => {
    game.camera.fit({ aspect: size.width / size.height });
    sinceReport.current += delta;
    const isTime = sinceReport.current > 0.1;
    if (isTime) sinceReport.current = 0;
    if (controls) {
      const input = controls.read(delta);
      game.frame(delta, input);
      if (input.interact) game.interact();
      tellHud(game);
      tellTalk(game);
      tellDrive(game, isTime);
      tellFlight(game, isTime);
    }
    const { at, target, fov, roll } = game.camera;
    camera.position.set(at.x, at.y, at.z);
    camera.lookAt(target.x, target.y, target.z);
    if (roll) camera.rotateZ(roll);
    widen(camera, fov);

    const visitor = game.player.view(game.between).at;
    if (isTime && !useHud.getState().moved && groundDistance(visitor, game.level.start.at) > 6)
      useHud.setState({ moved: true });
    if (isTime) {
      // For the browser tests, which have no other way to know where the visitor is.
      gl.domElement.dataset.at = [visitor.x, visitor.y, visitor.z]
        .map((n) => n.toFixed(2))
        .join(" ");
      gl.domElement.dataset.motion = game.player.motion;
      const drone = game.drones?.view(1)?.at;
      gl.domElement.dataset.drone = drone
        ? [drone.x, drone.y, drone.z].map((n) => n.toFixed(2)).join(" ")
        : "";
    }
  }, -1);

  return null;
}

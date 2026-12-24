"use client";

import { Canvas } from "@react-three/fiber";
import { NeutralToneMapping } from "three";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FOV } from "@/sim/camera/camera";
import type { Game } from "@/sim/game";
import { entranceOf } from "@/sim/levels/city";
import type { Level } from "@/sim/levels/level";
import { startAgain, tell, useLoading } from "@/store/loading";
import { Conversation } from "@/ui/dialogue/Conversation";
import { useVoice } from "@/ui/dialogue/useVoice";
import { CarPanel } from "@/ui/hud/CarPanel";
import { ElevatorPanel } from "@/ui/hud/ElevatorPanel";
import { Dock } from "@/ui/hud/Dock";
import { FloorGuide } from "@/ui/hud/FloorGuide";
import { Goggles } from "@/ui/hud/Goggles";
import { MouseHint } from "@/ui/hud/MouseHint";
import { Prompt } from "@/ui/hud/Prompt";
import { TouchControls } from "@/ui/hud/TouchControls";
import { Arrived } from "@/ui/loading/Arrived";
import { LoadingScreen } from "@/ui/loading/LoadingScreen";
import { ExhibitPanel } from "@/ui/panels/ExhibitPanel";
import { SettingsPanel } from "@/ui/settings/SettingsPanel";
import { createControls, type Controls } from "@/ui/input/controls";
import { ClosedBuilding, Names, OpenBuilding } from "./building/BuildingView";
import { Doors } from "./building/Doors";
import { Cars } from "./car/Cars";
import { Crowd } from "./crowd/Crowd";
import { Traces } from "./car/Traces";
import { Drones } from "./drone/Drones";
import { Elevators } from "./building/Elevators";
import { Exhibits, Grounds } from "./exhibits/Exhibits";
import { StillParts } from "./exhibits/StillParts";
import { Driver } from "./Driver";
import { Ears } from "./Ears";
import { Fast } from "./Fast";
import { KeepSmooth, SHARPEST } from "./KeepSmooth";
import { LampLight, lampsOf } from "./land/LampLight";
import { LandView } from "./land/LandView";
import { FloorWay, LitWay } from "./land/LitWay";
import { LevelView } from "./LevelView";
import { Visitor } from "./player/Visitor";
import { grains } from "./materials/grains";
import { Prepare } from "./Prepare";
import { Rate } from "./Rate";
import { objectPicture, plantPicture } from "./pictures";
import { Robots } from "./robot/Robots";
import { Sky } from "./sky/Sky";
import { baseSkin } from "./skins/base";
import { finalSkin } from "./skins/final";
import { skinOf } from "./skins";
import { Water } from "./water/Water";
import { useGame } from "./useGame";
import { Warm } from "./Warm";

/** Only for places without a sky of their own. */
const HAZE = "#bcd8fb";
/** In metres. Things in the next district are clear, and the blocks around the city are only shapes in the mist. */
const MIST = { from: 90, to: 560 };

export type CityCanvasProps = {
  level: Level;
  /** Extra things in the 3D view and on top of it, for the developer pages. */
  extras?: (game: Game) => { scene?: ReactNode; panel?: ReactNode };
};

/** The robots, for the eyes and for the ears. */
function Talking({ game }: { game: Game }) {
  useVoice(game);
  return <Conversation game={game} />;
}

/** Elevators and exhibits of a place without buildings, for the developer pages. */
function Loose({ game }: { game: Game }) {
  return (
    <>
      <Elevators game={game} elevators={game.elevators} skin={baseSkin} />
      <StillParts exhibits={game.exhibits.all} skin={baseSkin} />
    </>
  );
}

/** The 3D view with everything that belongs to it: the world, the visitor, the controls and the help. */
export default function CityCanvas({ level, extras }: CityCanvasProps) {
  const game = useGame(level);
  const view = useRef<HTMLDivElement>(null);
  const [isReady, setReady] = useState(false);
  const ready = useCallback(() => setReady(true), []);
  /** The city is before the eyes of the visitor, and not the screen in front of it. */
  const isShown = useLoading((loading) => loading.shown);
  const [controls, setControls] = useState<Controls | null>(null);

  useEffect(() => {
    // This runs, so its code is there.
    tell("code");
    return startAgain;
  }, []);
  useEffect(() => {
    if (!view.current) return;
    const created = createControls(view.current);
    setControls(created);
    return () => {
      created.dispose();
      setControls(null);
    };
  }, []);

  const names = useMemo(() => [...(level.buildings ?? []), ...(level.closed ?? [])], [level]);
  const lamps = useMemo(
    () => lampsOf(level.land ?? [], level.land ? names.map((one) => entranceOf(one, 2.5).at) : []),
    [level, names],
  );
  // They are asked for in the browser only: a server has no pictures to show.
  const pictures = useMemo(
    () =>
      game
        ? Promise.all([objectPicture().loaded, plantPicture().loaded, grains().loaded])
        : undefined,
    [game],
  );
  const extra = game && extras?.(game);
  return (
    <>
      <div ref={view} className="absolute inset-0 touch-none select-none">
        <Canvas
          // Nothing is drawn before its programs are there.
          frameloop={isReady ? "always" : "never"}
          shadows="percentage"
          dpr={[1, SHARPEST]}
          camera={{ fov: FOV, near: 0.1, far: 700 }}
          gl={{ toneMapping: NeutralToneMapping }}
        >
          <fog attach="fog" args={[HAZE, MIST.from, MIST.to]} />
          <LevelView level={level} />
          {level.land && (
            <group name="land">
              <LandView places={level.land} buildings={names} skin={finalSkin} />
            </group>
          )}
          <group name="closed">
            {level.closed?.map((building) => (
              <ClosedBuilding
                key={building.layout.building.id}
                building={building}
                skin={baseSkin}
              />
            ))}
            {names.length > 0 && <Names buildings={names} skinOf={skinOf} />}
          </group>
          {game && (
            <>
              <KeepSmooth />
              <Rate />
              <Driver game={game} controls={controls} />
              <Ears game={game} />
              <Sky game={game} skin={baseSkin} lamps={lamps} />
              {level.land && <LampLight lamps={lamps} />}
              {level.land && <Water game={game} skin={baseSkin} />}
              {/* After the lights, which decide what the programs look like. */}
              <Warm skin={baseSkin} />
              <group name="people">
                <Suspense>
                  <Visitor game={game} skin={baseSkin} />
                  <Arrived part="visitor" />
                </Suspense>
                <Suspense>
                  <Robots game={game} skin={baseSkin} />
                  <Arrived part="robots" />
                </Suspense>
                <Suspense>
                  <Cars game={game} skin={baseSkin} />
                  <Arrived part="cars" />
                </Suspense>
                <Traces game={game} />
                <Fast game={game} />
                <Drones game={game} skin={baseSkin} />
                <Crowd game={game} skin={baseSkin} />
              </group>
              {level.buildings?.map((building) => (
                <OpenBuilding
                  key={building.layout.building.id}
                  building={building}
                  game={game}
                  skin={skinOf(building.layout.building.id)}
                />
              ))}
              {!level.buildings && <Loose game={game} />}
              <group name="doors">
                <Doors game={game} skin={baseSkin} />
              </group>
              <Grounds game={game} skin={baseSkin} />
              <group name="exhibits">
                <Exhibits game={game} skin={baseSkin} />
              </group>
              {level.land && <LitWay game={game} skin={baseSkin} />}
              <FloorWay game={game} skin={baseSkin} />
              {extra?.scene}
              <Prepare onReady={ready} needs={pictures} />
            </>
          )}
        </Canvas>
      </div>
      {/* Behind the loading screen nothing can be reached. */}
      <div className="contents" inert={!isShown}>
        {game?.drones && <Goggles controls={controls} />}
        {game && <FloorGuide game={game} />}
        {game && <Dock game={game} hasSky={Boolean(level.land)} />}
        {game && <ElevatorPanel game={game} />}
        {game && <CarPanel game={game} controls={controls} />}
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-end pb-4">
          <Prompt controls={controls} />
          {game && <Talking game={game} />}
        </div>
        {game && <ExhibitPanel game={game} />}
        <TouchControls controls={controls} />
        <MouseHint />
        {game && <SettingsPanel />}
        {extra?.panel}
      </div>
      <LoadingScreen />
      <p role="status" className="sr-only">
        {isShown ? "The 3D view is ready" : "Loading the 3D view"}
      </p>
    </>
  );
}

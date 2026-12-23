"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, useEffect } from "react";
import { NeutralToneMapping } from "three";
import { buildings } from "@/city/data/buildings/index";
import { Robot } from "@/scene/robot/Robot";
import { baseSkin } from "@/scene/skins/base";
import { vec } from "@/sim/space";
import type { Does } from "./RobotLine";

const SPEED: Partial<Record<Does, number>> = { walk: 2.6, run: 6 };

function Look({ isClose }: { isClose: boolean }) {
  const camera = useThree((state) => state.camera);
  const view = useThree();
  // For the scripts that take pictures.
  useEffect(() => void Object.assign(window, { view }), [view]);
  useEffect(() => {
    camera.position.set(
      ...((isClose ? [-5.6, 1.5, 4.6] : [0, 4.4, 14]) as [number, number, number]),
    );
    camera.lookAt(isClose ? -6.6 : 0, isClose ? 0.8 : 0.4, isClose ? 0.6 : -1);
  }, [camera, isClose]);
  return null;
}

export default function RobotView({ does, isClose }: { does: Does; isClose: boolean }) {
  return (
    <Canvas shadows="percentage" gl={{ toneMapping: NeutralToneMapping }} camera={{ fov: 45 }}>
      <color attach="background" args={["#dfe9f8"]} />
      <hemisphereLight args={["#f1f6ff", "#c6c9d2", 2]} />
      <directionalLight color="#fff3df" intensity={2.6} position={[-6, 9, 8]} castShadow>
        <orthographicCamera attach="shadow-camera" args={[-14, 14, 14, -14, 1, 40]} />
      </directionalLight>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[60, 40]} />
        <meshStandardMaterial color="#d6c6ab" />
      </mesh>
      <Look isClose={isClose} />
      <Suspense>
        {buildings.map(({ id, robot }, i) => {
          const at = vec(((i % 8) - 3.5) * 2, 0, 2 - Math.floor(i / 8) * 3);
          return (
            <Robot
              key={id}
              look={baseSkin.robot}
              accent={robot.accent}
              pose={() => ({
                at,
                heading: 0.35,
                speed: SPEED[does] ?? 0,
                isWaving: does === "wave",
                isTalking: does === "talk" || does === "point",
                pointsAt: does === "point" ? vec(at.x - 2, 1.6, at.z + 1.6) : null,
              })}
            />
          );
        })}
      </Suspense>
    </Canvas>
  );
}

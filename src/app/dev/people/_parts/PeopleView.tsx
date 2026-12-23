"use client";

import { useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo } from "react";
import { AnimationMixer, NeutralToneMapping } from "three";
import { KINDS, type Detail, type Kind } from "@/scene/people/person";
import { createVisitor } from "@/scene/player/figure";
import { air } from "@/scene/sky/air";
import { baseSkin } from "@/scene/skins/base";

const MODEL = "/assets/models/visitor.glb";
/** From the left: how far each figure is turned, and how fine it is. */
const PLACES: { turn: number; detail: Detail }[] = [
  { turn: 0.35, detail: "full" },
  { turn: Math.PI / 2, detail: "full" },
  { turn: Math.PI + 0.35, detail: "full" },
  { turn: 0.35, detail: "near" },
  { turn: 0.35, detail: "far" },
];

function Look() {
  const view = useThree();
  // For the scripts that take pictures.
  useEffect(() => void Object.assign(window, { view }), [view]);
  return null;
}

function Person({ clip, kind, detail }: { clip: string; kind: Kind; detail: Detail }) {
  const { scene, animations } = useGLTF(MODEL, false, false);
  const { figure, mixer } = useMemo(() => {
    const figure = createVisitor(scene, baseSkin.visitor, { kind, detail });
    return { figure, mixer: new AnimationMixer(figure.root) };
  }, [scene, kind, detail]);
  useEffect(() => {
    const wanted = animations.find(({ name }) => name === clip);
    mixer.stopAllAction();
    if (wanted) mixer.clipAction(wanted).play();
  }, [animations, clip, mixer]);
  useEffect(() => () => figure.dispose(), [figure]);
  useFrame((_, delta) => {
    const { time } = window as { time?: number };
    if (time === undefined) mixer.update(delta);
    else mixer.setTime(time);
  });
  return <primitive object={figure.root} />;
}

function Clips({ onClips }: { onClips: (names: string[]) => void }) {
  const { animations } = useGLTF(MODEL, false, false);
  useEffect(() => onClips(["none", ...animations.map(({ name }) => name)]), [animations, onClips]);
  return null;
}

export default function PeopleView({
  clip,
  onClips,
}: {
  clip: string;
  onClips: (names: string[]) => void;
}) {
  return (
    <Canvas
      shadows="percentage"
      gl={{ toneMapping: NeutralToneMapping }}
      camera={{ fov: 26, position: [0, 1.5, 9] }}
      onCreated={({ camera, gl }) => {
        camera.lookAt(0, 0.95, 0);
        // There is no city here that would draw it, and without it nothing outside can be drawn.
        gl.initRenderTarget(air.shadow);
      }}
    >
      <color attach="background" args={["#c9d3de"]} />
      <hemisphereLight args={["#f1f6ff", "#a6a9b2", 1.7]} />
      <directionalLight color="#fff3df" intensity={2.8} position={[-6, 9, 8]} castShadow>
        <orthographicCamera attach="shadow-camera" args={[-6, 6, 6, -6, 1, 40]} />
      </directionalLight>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[60, 40]} />
        <meshStandardMaterial color="#8d949c" />
      </mesh>
      <Look />
      <Suspense>
        <Clips onClips={onClips} />
        {KINDS.map((kind, row) =>
          PLACES.map(({ turn, detail }, i) => (
            <group
              key={`${kind} ${i}`}
              position={[(i - 2) * 0.95 + (row ? 4.9 : 0), 0, 0]}
              rotation-y={turn}
            >
              <Person clip={clip} kind={kind} detail={detail} />
            </group>
          )),
        )}
      </Suspense>
    </Canvas>
  );
}

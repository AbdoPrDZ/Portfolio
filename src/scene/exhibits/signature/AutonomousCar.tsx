"use client";

import { useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Vector3, type Group, type Mesh } from "three";
import { CONSOLE, KERB, openParts, TOTEM_AT } from "@/city/kit/collision";
import type { ShowOf } from "@/content/schema";
import { distanceOf, tellTrack } from "@/content/track";
import { words } from "@/content/words";
import { CAR, CM, FIELD, KNOB, PLACES, TRACK, WALL } from "@/sim/exhibits/car";
import type { Exhibit } from "@/sim/interaction/exhibits";
import { ease, mix } from "@/sim/space";
import { Many } from "@/scene/Many";
import { isCalm } from "@/scene/motion";
import { shapesGeometry, type Shape } from "@/scene/paint";
import type { Skin } from "@/scene/skins/base";
import { useStands } from "@/scene/sky/stands";
import { surfacesOf } from "@/scene/surfaces";
import { Board } from "../Board";
import { drivingCar } from "../car/parts";
import { senseShape, senseSurface } from "../car/sense";
import { EDGE, heading, plate, type ExhibitProps } from "../parts";
import type { Pen } from "../pen";
import { TOTEM } from "../still";

/** One millimetre of the real car. */
const MILLIMETRE = CM / 10;
/** The top of the console leans toward the visitor. */
const DESK = { w: 1.62, h: 0.78, lean: -0.95, y: CONSOLE.height + 0.14 };
const KNOB_AT = { x: 0.52, y: -0.04, size: 0.2 };
/** Half a turn and a bit more, as the knob on a board. */
const TURN = 2.4;

const size = new Vector3();
const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/** The floor with its grid, the kerb around it, the console and the stand of the board. It is always there. */
function groundOf({ width, depth }: Pick<Exhibit, "width" | "depth">, skin: Skin, accent: string) {
  const { frame, stage, board } = skin.exhibits;
  const { cell, across, along } = TRACK;
  const line = { colour: "#8fa0bf", shines: 0.55 };
  const shapes: Shape[] = [
    { at: [0, 0.015, 0], size: [width, 0.05, depth], colour: "#4c5872" },
    ...range(across - 1).map((i): Shape => ({
      at: [(i + 1) * cell - FIELD.x, 0.0425, 0],
      size: [0.05, 0.008, depth],
      ...line,
    })),
    ...range(along - 1).map((i): Shape => ({
      at: [0, 0.0425, (i + 1) * cell - FIELD.z],
      size: [width, 0.0082, 0.05],
      ...line,
    })),
  ];
  // The kerb in two colours, as beside a road for races.
  const long = 1.25;
  const kerb = (length: number, put: (at: number) => Pick<Shape, "at" | "size">) =>
    range(Math.round(length / long)).map((i): Shape => ({
      ...put((i + 0.5) * long - length / 2),
      colour: i % 2 ? board : accent,
    }));
  const [x, z] = [width / 2 + KERB.thick / 2, depth / 2 + KERB.thick / 2];
  for (const side of [-1, 1]) {
    shapes.push(
      ...kerb(width, (at) => ({
        at: [at, KERB.high / 2, side * z],
        size: [long, KERB.high, KERB.thick],
      })),
      ...kerb(depth, (at) => ({
        at: [side * x, KERB.high / 2, at],
        size: [KERB.thick, KERB.high, long],
      })),
      ...[-1, 1].map((other): Shape => ({
        at: [side * x, KERB.high / 2 + 0.01, other * z],
        size: [KERB.thick, KERB.high + 0.02, KERB.thick],
        colour: frame,
      })),
    );
  }
  const console = openParts({ width, depth })[4]!;
  shapes.push(
    {
      at: [0, CONSOLE.height / 2 - 0.05, console.at.z],
      size: [CONSOLE.width - 0.3, CONSOLE.height - 0.1, CONSOLE.depth - 0.14],
      colour: stage,
    },
    {
      at: [0, DESK.y - 0.02, console.at.z + 0.04],
      size: [CONSOLE.width, 0.06, 0.86],
      turn: [Math.PI / 2 + DESK.lean, 0, 0],
      colour: frame,
    },
    {
      at: [TOTEM_AT.x, 1.4, depth / 2 + TOTEM_AT.z],
      size: [TOTEM.w + 0.1, 2.8, 0.1],
      colour: frame,
    },
  );
  return shapes;
}

/** What of the track never changes. It is also there while nobody is near enough to read its board. */
export function TrackGround({
  exhibit,
  skin,
  accent,
}: {
  exhibit: Exhibit;
  skin: Skin;
  accent: string;
}) {
  const { at, heading, width, depth } = exhibit;
  const geometry = useMemo(
    () => shapesGeometry(groundOf({ width, depth }, skin, accent)),
    [width, depth, skin, accent],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  const mesh = useRef<Mesh>(null);
  useStands(mesh, geometry, true);
  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={surfacesOf(skin).outer}
      position={[at.x, at.y, at.z]}
      rotation-y={heading}
      castShadow
      receiveShadow
    />
  );
}

const wallShape = () =>
  shapesGeometry([
    { at: [0, WALL.high / 2, 0], size: [1, WALL.high, WALL.thick], colour: "#ffffff" },
    { at: [0, WALL.high - 0.05, 0], size: [1.002, 0.07, WALL.thick + 0.012], colour: "#9fb0cc" },
  ]);

/** The walls that the visitor puts on the track. They grow out of it. */
function Walls({ exhibit, skin }: ExhibitProps) {
  const car = exhibit.machine.car!;
  const shape = useMemo(() => wallShape(), []);
  const grown = useRef<number[]>([]);
  return (
    <Many
      count={PLACES.length}
      shape={shape}
      surface="outer"
      skin={skin}
      casts
      each={(i, { matrix }, { delta }) => {
        const { x, z, along } = PLACES[i]!;
        const wanted = car.walls[i] ? 1 : 0;
        const was = grown.current[i] ?? wanted;
        const now = isCalm() ? wanted : mix(was, wanted, ease(12, delta));
        grown.current[i] = Math.abs(now - wanted) < 0.01 ? wanted : now;
        const high = grown.current[i];
        const long = TRACK.cell + WALL.thick;
        if (along === "z") matrix.makeRotationY(Math.PI / 2);
        matrix.scale(size.set(high ? long : 0, high, high ? 1 : 0)).setPosition(x, 0.04, z);
      }}
    />
  );
}

/** The car itself: its body, two wheels, and the sensor that turns on its servo. */
function Model({ exhibit, game, skin }: ExhibitProps) {
  const car = exhibit.machine.car!;
  const group = useRef<Group>(null);
  const head = useRef<Group>(null);
  const left = useRef<Mesh>(null);
  const right = useRef<Mesh>(null);
  const made = useMemo(() => {
    const { body, wheel, head, ...places } = drivingCar(MILLIMETRE);
    return {
      ...places,
      body: shapesGeometry(body),
      wheel: shapesGeometry(wheel),
      head: shapesGeometry(head),
    };
  }, []);
  useEffect(
    () => () => {
      for (const shape of [made.body, made.wheel, made.head]) shape.dispose();
    },
    [made],
  );
  useFrame(() => {
    const { x, z, heading, servo, wheels } = car.view(game.between);
    group.current?.position.set(x, 0.04, z);
    group.current?.rotation.set(0, heading, 0);
    head.current?.rotation.set(0, servo, 0);
    // Growing numbers turn forward: the left wheel is on the side of +x.
    left.current?.rotation.set(wheels.left, 0, 0);
    right.current?.rotation.set(wheels.right, 0, 0);
  });
  const surface = surfacesOf(skin).outer;
  const look = { material: surface, castShadow: true, receiveShadow: true };
  const [x, y, z] = made.wheelAt;
  return (
    <group ref={group}>
      <mesh geometry={made.body} {...look} />
      <mesh ref={left} geometry={made.wheel} position={[x, y, z]} {...look} />
      <mesh ref={right} geometry={made.wheel} position={[-x, y, z]} {...look} />
      <group ref={head} position={made.headAt}>
        <mesh geometry={made.head} {...look} />
        <Sense exhibit={exhibit} skin={skin} />
      </group>
    </group>
  );
}

/** What the sensor hears, before its eyes. */
function Sense({ exhibit, skin }: Pick<ExhibitProps, "exhibit" | "skin">) {
  const car = exhibit.machine.car!;
  const shape = useMemo(() => senseShape(), []);
  useEffect(() => () => shape.dispose(), [shape]);
  const mesh = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (!mesh.current) return;
    const { uniforms } = senseSurface;
    const { doing, sound } = car;
    const isOn = doing !== "off" && doing !== "start" && doing !== "back" && sound.age < 1.2;
    const wanted = isOn ? 1 : 0;
    uniforms.uShown!.value = mix(uniforms.uShown!.value as number, wanted, ease(9, delta));
    uniforms.uFar!.value = sound.far;
    uniforms.uStop!.value = car.stopsAt * CM;
    if (!isCalm()) uniforms.uTime!.value = ((uniforms.uTime!.value as number) + delta) % 100;
    uniforms.uFree!.value.set(skin.exhibits.glow);
    uniforms.uNear!.value.set(skin.exhibits.bad);
    mesh.current.visible = (uniforms.uShown!.value as number) > 0.01;
  });
  // The distance counts from the place of the sensor in the simulation.
  return (
    <mesh
      ref={mesh}
      geometry={shape}
      material={senseSurface}
      position={[0, 0.03, CAR.arm]}
      renderOrder={2}
      frustumCulled={false}
    />
  );
}

/** The board on the console: what the car hears and what it does, and the knob beside it. */
function Console({ exhibit, skin, version }: ExhibitProps) {
  const car = exhibit.machine.car!;
  const { depth } = exhibit;
  const say = words.track;
  const draw = useCallback(
    ({ rect, write, dot, colours }: Pen) => {
      void version;
      const { heard, stopsAt, doing } = car;
      const isNear = (cm: number | null) => cm !== null && cm <= stopsAt;
      const w = 0.32;
      (
        [
          [say.left, heard.left],
          [say.front, heard.ahead],
          [say.right, heard.right],
        ] as const
      ).forEach(([name, cm], i) => {
        const area = { x: 0.07 + i * (w + 0.03), y: 0.07, w, h: 0.3 };
        rect(area, { fill: colours.soft, round: 0.03 });
        write(
          name,
          { ...area, y: area.y + 0.02, h: 0.1 },
          { size: 0.07, align: "center", middle: true, colour: colours.quiet },
        );
        write(
          distanceOf(cm),
          { ...area, x: area.x + 0.02, w: w - 0.04, y: area.y + 0.12, h: 0.15 },
          {
            size: 0.1,
            weight: 700,
            align: "center",
            middle: true,
            colour: isNear(cm) ? colours.bad : colours.text,
          },
        );
      });
      write(
        tellTrack(car),
        { x: 0.12, y: 0.43, w: 0.95, h: 0.31 },
        { size: 0.075, min: 0.055, weight: 600 },
      );
      dot(0.075, 0.475, 0.022, { fill: doing === "off" ? colours.quiet : colours.good });
      const x = DESK.w / 2 + KNOB_AT.x;
      const y = DESK.h / 2 - KNOB_AT.y;
      // The scale around the knob.
      for (let i = 0; i <= 10; i++) {
        const angle = -TURN + (i / 10) * TURN * 2;
        const isOn = i / 10 <= car.knob / KNOB + 0.001;
        dot(x + Math.sin(angle) * 0.17, y - Math.cos(angle) * 0.17, 0.011, {
          fill: isOn ? colours.accent : colours.line,
        });
      }
      write(
        say.knob,
        { x: x - 0.23, y: 0.06, w: 0.46, h: 0.1 },
        { size: 0.065, weight: 600, align: "center", middle: true },
      );
      write(
        say.cm(stopsAt),
        { x: x - 0.23, y: 0.63, w: 0.46, h: 0.12 },
        { size: 0.09, weight: 700, align: "center", middle: true, colour: colours.accent },
      );
    },
    [car, say, version],
  );
  const knob = useMemo(
    () =>
      shapesGeometry([
        {
          is: "cylinder",
          at: [0, 0, 0.035],
          size: [KNOB_AT.size, 0.07, KNOB_AT.size],
          turn: [Math.PI / 2, 0, 0],
          round: 32,
          colour: skin.exhibits.text,
        },
        { at: [0, 0.06, 0.071], size: [0.014, 0.07, 0.006], colour: "#ffffff" },
      ]),
    [skin],
  );
  useEffect(() => () => knob.dispose(), [knob]);
  const turned = useRef<Mesh>(null);
  useFrame((_, delta) => {
    const wanted = TURN - (car.knob / KNOB) * TURN * 2;
    const { current: mesh } = turned;
    if (mesh) mesh.rotation.z = isCalm() ? wanted : mix(mesh.rotation.z, wanted, ease(14, delta));
  });
  const z = depth / 2 + KERB.thick + CONSOLE.gap + 0.04;
  return (
    <group position={[0, DESK.y + 0.012, z]} rotation-x={DESK.lean}>
      <Board w={DESK.w} h={DESK.h} position={[0, 0, 0.012]} draw={draw} skin={skin} />
      <mesh
        ref={turned}
        geometry={knob}
        material={surfacesOf(skin).outer}
        position={[KNOB_AT.x, KNOB_AT.y, 0.012]}
      />
    </group>
  );
}

/** The board beside the console, with the title and what the track is set up for. */
function Totem({ exhibit, skin, version }: ExhibitProps) {
  const { content, depth, machine } = exhibit;
  const { situations } = content.show as ShowOf<"autonomous-car">;
  const { situation } = machine.car!;
  const draw = useCallback(
    (pen: Pen) => {
      void version;
      const { rect, write, colours } = pen;
      const [x, w] = [EDGE * 0.75, TOTEM.w - EDGE * 1.5];
      const end = heading(pen, content, { x, w, bottom: 1.6 });
      const chosen = situation && situations[situation];
      const top = Math.max(end + 0.07, 1.3);
      const card = { x: x - 0.04, y: top, w: w + 0.08, h: TOTEM.h - 0.36 - top };
      rect(card, { fill: colours.soft, round: 0.05 });
      const area = { x: card.x + 0.09, w: card.w - 0.18 };
      write(
        chosen?.title ?? words.track.own,
        { ...area, y: card.y + 0.07, h: 0.2 },
        { size: 0.125, weight: 600, colour: colours.accent },
      );
      write(
        chosen?.text ?? words.track.walk,
        { ...area, y: card.y + 0.27, h: card.h - 0.31 },
        { size: 0.105, min: 0.07 },
      );
      plate(pen, content, TOTEM.h - 0.29, x);
    },
    [content, situations, situation, version],
  );
  return (
    <Board
      w={TOTEM.w}
      h={TOTEM.h}
      position={[TOTEM_AT.x, 0.1 + TOTEM.h / 2, depth / 2 + TOTEM_AT.z + 0.056]}
      draw={draw}
      skin={skin}
    />
  );
}

/**
 * The car from 2019 on its test track. It drives with the logic of its guide: the visitor turns the knob and puts
 * walls in its way, and sees what its sensor hears.
 */
export function AutonomousCar(props: ExhibitProps) {
  return (
    <>
      <Walls {...props} />
      <Model {...props} />
      <Console {...props} />
      <Totem {...props} />
    </>
  );
}

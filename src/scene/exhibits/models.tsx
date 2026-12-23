"use client";

import { useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BufferGeometry, CircleGeometry, Color, Float32BufferAttribute, Vector3 } from "three";
import type { ShowOf } from "@/content/schema";
import { ease, inside, mix, place } from "@/sim/space";
import { Many, type One } from "@/scene/Many";
import { painted, shapesGeometry } from "@/scene/paint";
import { Board } from "./Board";
import { EDGE, heading, plate, type ExhibitProps } from "./parts";
import type { Pen } from "./pen";
import { LAYER, standOf, TOTEM, totemAt } from "./still";

const WHITE = { colour: "#ffffff" };
const UP = new Vector3(0, 1, 0);

function Totem({
  exhibit,
  skin,
  chosen,
}: ExhibitProps & { chosen?: { title: string; text: string } | undefined }) {
  const { content } = exhibit;
  const draw = useCallback(
    (pen: Pen) => {
      const { rect, write, colours } = pen;
      const inner = TOTEM.w - EDGE * 1.5;
      const x = EDGE * 0.75;
      const end = heading(pen, content, { x, w: inner, bottom: chosen ? 1.35 : 2.25 });
      if (chosen) {
        const card = { x: x - 0.04, y: Math.max(end + 0.07, 1.2), w: inner + 0.08, h: 0 };
        card.h = TOTEM.h - 0.36 - card.y;
        rect(card, { fill: colours.soft, round: 0.05 });
        const area = { x: card.x + 0.09, w: card.w - 0.18 };
        const high = write(
          chosen.title,
          { ...area, y: card.y + 0.07, h: 0.26 },
          { size: 0.125, min: 0.095, weight: 600, colour: colours.accent },
        );
        write(
          chosen.text,
          { ...area, y: card.y + 0.1 + high, h: card.h - high - 0.14 },
          { size: 0.11 },
        );
      }
      plate(pen, content, TOTEM.h - 0.29, x);
    },
    [content, chosen],
  );
  const { x, y, z } = place({ x: 0, y: 0, z: 0.06 }, totemAt(exhibit), TOTEM.turn);
  return (
    <Board
      w={TOTEM.w}
      h={TOTEM.h}
      position={[x, y + 0.1 + TOTEM.h / 2, z]}
      rotation={[0, TOTEM.turn, 0]}
      draw={draw}
      skin={skin}
    />
  );
}

const dotShape = () => painted(new CircleGeometry(1, 24), WHITE);

/** A 3D object on a stand. Walking around it brings up its labels. */
export function ObjectWithCallouts(props: ExhibitProps) {
  const { exhibit, game, skin } = props;
  const show = exhibit.content.show as ShowOf<"object-with-callouts">;
  const { callouts } = show;
  const { pick } = exhibit.machine;
  const [near, setNear] = useState(-1);
  const dot = useMemo(() => dotShape(), []);
  const stand = useMemo(() => standOf(exhibit), [exhibit]);

  useFrame(() => {
    // The label on the side where the visitor stands.
    const { x, z } = inside(game.player.view().at, exhibit.at, exhibit.heading);
    const [dx, dz] = [x - stand.x, z];
    let best = -1;
    if (Math.hypot(dx, dz) < stand.radius + 3.6) {
      let score = -Infinity;
      callouts.forEach(({ at }, i) => {
        const side = (at[0] * dx + at[2] * dz) / Math.hypot(dx, dz) + at[1] * 0.01;
        if (side > score) [best, score] = [i, side];
      });
    }
    if (best !== near) setNear(best);
  });

  const shown = pick >= 0 ? pick : near;
  const chosen = callouts[shown];
  const { accent, board } = skin.exhibits;

  /** Each label has two dots that look at the camera: a large one, and a small one before it. */
  const label = (i: number, { matrix, colour }: One, eye: Vector3) => {
    const isInner = i >= callouts.length;
    const mine = i % callouts.length;
    const isShown = mine === shown;
    const [x, y, z] = callouts[mine]!.at;
    const spot = new Vector3(stand.x + x, stand.high + 0.03 + y, z);
    const size = isInner ? 0.032 : 0.065 * (isShown ? 1.35 : 1);
    const toEye = eye.clone().sub(spot).normalize();
    matrix
      .lookAt(eye, spot, UP)
      .scale(new Vector3(size, size, size))
      .setPosition(spot.addScaledVector(toEye, isInner ? 0.125 : 0.12));
    colour.set(isShown === isInner ? board : accent);
  };
  const eye = useRef(new Vector3());
  return (
    <>
      <Many
        count={callouts.length * 2}
        shape={dot}
        surface="glow"
        skin={skin}
        each={(i, one, { camera }) => {
          // The eye in the space of this exhibit.
          const { x, y, z } = inside(camera.position, exhibit.at, exhibit.heading);
          label(i, one, eye.current.set(x, y, z));
        }}
      />
      <Totem {...props} chosen={chosen} />
    </>
  );
}

const slabShape = () =>
  shapesGeometry([{ ...WHITE, at: [0, 0, 0], size: [LAYER.w, LAYER.h, LAYER.d] }]);
const ballShape = () =>
  shapesGeometry([{ ...WHITE, is: "ball", at: [0, 0, 0], size: [0.11, 0.11, 0.11], round: 16 }]);
const LABEL = { w: LAYER.w - 0.06, h: LAYER.h - 0.03 };

/** The fronts of all layers: one picture, cut into a strip for each of them. */
function labelStrips(count: number) {
  const geometry = new BufferGeometry();
  const uvs = Array.from({ length: count }, (_, i) => {
    const [top, bottom] = [1 - i / count, 1 - (i + 1) / count];
    return [0, bottom, 1, bottom, 1, top, 0, top];
  }).flat();
  const index = Array.from({ length: count }, (_, i) =>
    [0, 1, 2, 0, 2, 3].map((corner) => i * 4 + corner),
  ).flat();
  geometry.setAttribute("position", new Float32BufferAttribute(new Float32Array(count * 12), 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  // A board does not need them, but a shape without them would need a program of its own.
  geometry.setAttribute("normal", new Float32BufferAttribute(new Float32Array(count * 12), 3));
  geometry.setIndex(index);
  return geometry;
}

/** A stack that opens to show its layers and what passes between them. */
export function LayerModel(props: ExhibitProps) {
  const { exhibit, game, skin } = props;
  const { layers, passes } = exhibit.content.show as ShowOf<"layer-model">;
  const { pick } = exhibit.machine;
  const count = layers.length;
  const opened = useRef(0);
  const ahead = useRef<number[]>([]);
  const slab = useMemo(() => slabShape(), []);
  const ball = useMemo(() => ballShape(), []);
  const strips = useMemo(() => labelStrips(count), [count]);
  useEffect(() => () => strips.dispose(), [strips]);

  const heightOf = (i: number) => {
    const gap = mix(0.02, Math.min(0.26, 1.9 / count - LAYER.h), opened.current);
    return 0.42 + i * (LAYER.h + gap);
  };
  useFrame((_, delta) => {
    const { x, z } = inside(game.player.view().at, exhibit.at, exhibit.heading);
    const isNear = Math.hypot(x, z) < 5;
    opened.current = mix(opened.current, isNear || pick >= 0 ? 1 : 0, ease(3, delta));
    const corners = strips.getAttribute("position");
    for (let i = 0; i < count; i++) {
      const z = mix(ahead.current[i] ?? 0, i === pick ? 0.34 : 0, ease(6, delta));
      ahead.current[i] = z;
      const [y, front] = [heightOf(i), z + LAYER.d / 2 + 0.005];
      const [left, right] = [LAYER.x - LABEL.w / 2, LAYER.x + LABEL.w / 2];
      corners.setXYZ(i * 4, left, y - LABEL.h / 2, front);
      corners.setXYZ(i * 4 + 1, right, y - LABEL.h / 2, front);
      corners.setXYZ(i * 4 + 2, right, y + LABEL.h / 2, front);
      corners.setXYZ(i * 4 + 3, left, y + LABEL.h / 2, front);
    }
    corners.needsUpdate = true;
  });

  const { frame, off, accent, glow } = skin.exhibits;
  const tones = useMemo(
    () =>
      layers.map((_, i) =>
        new Color(frame).lerp(new Color(off), (count > 1 ? i / (count - 1) : 0) * 0.75),
      ),
    [layers, count, frame, off],
  );
  const draw = useCallback(
    ({ rect, write, colours }: Pen) =>
      layers.forEach(({ title }, i) => {
        const area = { x: 0, y: i * LABEL.h, ...LABEL };
        const isActive = i === pick;
        rect(area, { fill: isActive ? colours.accent : colours.board });
        write(
          title,
          { ...area, x: 0.08, w: area.w - 0.16 },
          {
            size: 0.13,
            weight: 600,
            middle: true,
            colour: isActive ? colours.accentText : colours.text,
          },
        );
      }),
    [layers, pick],
  );
  return (
    <>
      <Many
        count={count}
        shape={slab}
        surface="satin"
        skin={skin}
        each={(i, { matrix, colour }) => {
          matrix.setPosition(LAYER.x, heightOf(i), ahead.current[i] ?? 0);
          if (i === pick) colour.set(accent);
          else colour.copy(tones[i]!);
        }}
      />
      <Board w={LABEL.w} h={LABEL.h * count} shape={strips} draw={draw} skin={skin} />
      {/* What passes between the layers: one goes up while the other comes down. */}
      <Many
        count={passes ? 2 : 0}
        shape={ball}
        surface="glow"
        skin={skin}
        each={(i, { matrix, colour }) => {
          const way = (game.exhibits.clock * 0.22 + i * 0.5) % 1;
          const y = mix(heightOf(0), heightOf(count - 1), i ? 1 - way : way);
          if (opened.current < 0.6) matrix.makeScale(0, 0, 0);
          matrix.setPosition(LAYER.x + (i ? 1 : -1) * (LAYER.w / 2 + 0.09), y, 0.2);
          colour.set(i ? accent : glow);
        }}
      />
      <Totem {...props} chosen={layers[pick]} />
    </>
  );
}

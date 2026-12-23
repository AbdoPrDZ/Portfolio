"use client";

import { useCallback, useMemo, useRef } from "react";
import { BoxGeometry, Euler, IcosahedronGeometry, Vector3 } from "three";
import { words } from "@/content/words";
import type { ShowOf } from "@/content/schema";
import { mix, turnBetween } from "@/sim/space";
import { Many, type One } from "@/scene/Many";
import { painted, type Shape } from "@/scene/paint";
import { Board } from "./Board";
import { CircuitMoves, isCircuit, VOLTAGE } from "./circuit";
import { Changing, EDGE, heading, plate, type ExhibitProps } from "./parts";
import type { Pen } from "./pen";
import { ABOVE, AHEAD, BACK, TRACK } from "./still";

function Above({ exhibit, skin, draw }: ExhibitProps & { draw: (pen: Pen) => void }) {
  const { width, depth } = exhibit;
  return (
    <Board
      w={width - 0.1}
      h={ABOVE.h}
      position={[0, ABOVE.y, -depth / 2 + BACK + AHEAD]}
      draw={draw}
      skin={skin}
    />
  );
}

const WHITE = { colour: "#ffffff" };
const travellerShape = () => painted(new IcosahedronGeometry(0.13, 1), WHITE);
const requestShape = () => painted(new BoxGeometry(0.22, 0.22, 0.22), WHITE);
/** The size of the gate, measured in requests. */
const GATE = new Vector3(0.05, 0.34, 0.54).divideScalar(0.22);

/** Something travels through stations. */
export function FlowLine(props: ExhibitProps) {
  const { exhibit, game, skin } = props;
  const { content, width, machine } = exhibit;
  const show = content.show as ShowOf<"flow-line"> | undefined;
  const count = machine.moves.kind === "travel" ? machine.moves.count : 0;
  const { pick } = machine;
  const hasParts = isCircuit(exhibit);
  const w = width - 0.1;
  const step = (w - 1.25) / (count - 1);
  const traveller = useMemo(() => travellerShape(), []);
  const travel = ({ matrix, colour }: One) => {
    const { way } = machine;
    const last = count - 1;
    // From the last station it flies back to the first one.
    const back = Math.max(0, way - last);
    const x = back ? mix(last, 0, back) : way;
    const bounce = Math.sin((way % 1) * Math.PI) * (back ? 0.42 : 0.1);
    matrix
      .makeRotationFromEuler(new Euler(0, game.exhibits.clock * 0.8, 0.4))
      .setPosition((x - last / 2) * step, TRACK.y + 0.17 + bounce, TRACK.z);
    colour.set(skin.exhibits.glow);
  };

  const draw = useCallback(
    (pen: Pen) => {
      const { rect, write, line, dot, colours } = pen;
      const station = show?.stations[pick];
      const left = station ? w * 0.44 : w - EDGE * 2;
      heading(pen, content, { w: left - EDGE, bottom: 1.13 });
      if (!show || !station) {
        plate(pen, content, ABOVE.h - 0.27);
        return;
      }
      const card = { x: left + 0.1, y: 0.14, w: w - left - 0.1 - EDGE, h: 0.74 };
      rect(card, { fill: colours.soft, round: 0.05 });
      const inner = { x: card.x + 0.14, w: card.w - 0.28 };
      const high = write(
        `${pick + 1}. ${station.title}`,
        { ...inner, y: card.y + 0.09, h: 0.26 },
        { size: 0.17, weight: 600, colour: colours.accent },
      );
      write(
        station.text,
        { ...inner, y: card.y + 0.13 + high, h: card.h - high - 0.2 },
        { size: 0.135 },
      );
      const start = w / 2 - ((count - 1) / 2) * step;
      show.stations.forEach(({ title }, i) => {
        const x = start + i * step;
        const room = Math.min(step, (Math.min(x, w - x) - 0.03) * 2) - 0.06;
        write(
          title,
          { x: x - room / 2, y: 1.16, w: room, h: 0.28 },
          {
            size: 0.13,
            weight: i === pick ? 700 : 500,
            align: "center",
            middle: true,
            colour: i === pick ? colours.accent : colours.text,
          },
        );
        line([x, 1.47], [x, 1.58], i <= pick ? colours.accent : colours.line, 0.025);
      });
      plate(pen, content, 0.94, card.x);
      if (!hasParts) return;
      // What the two columns before each part are.
      const { current, voltage } = words.circuit;
      [current, voltage].forEach((name, i) => {
        const x = card.x + 1.25 + i * 0.95;
        dot(x, 1.02, 0.04, { fill: i ? VOLTAGE : colours.glow });
        write(name, { x: x + 0.08, y: 0.94, w: 0.8, h: 0.16 }, { size: 0.105, middle: true });
      });
    },
    [content, show, pick, count, step, w, hasParts],
  );

  const discs = useMemo(
    () =>
      Array.from({ length: count }, (_, i): Shape => ({
        is: "cylinder",
        at: [(i - (count - 1) / 2) * step, TRACK.y - 0.03, TRACK.z],
        size: [0.46, 0.07, 0.46],
        round: 32,
        colour: i === pick ? skin.exhibits.accent : skin.exhibits.off,
      })),
    [count, step, pick, skin],
  );
  return (
    <>
      <Above {...props} draw={draw} />
      {hasParts ? (
        <CircuitMoves {...props} />
      ) : (
        <>
          <Changing shapes={discs} skin={skin} />
          <Many
            count={count ? 1 : 0}
            shape={traveller}
            surface="glow"
            skin={skin}
            each={(_, one) => travel(one)}
          />
        </>
      )}
    </>
  );
}

/** Requests arrive, rules decide, some pass. */
export function Checkpoint(props: ExhibitProps) {
  const { exhibit, skin } = props;
  const { content, width, machine } = exhibit;
  const show = content.show as ShowOf<"checkpoint"> | undefined;
  const { pick, answers, set } = machine;
  const count = answers.length;
  const w = width - 0.1;
  const token = useMemo(() => requestShape(), []);
  const gate = useRef(0);
  const answer = pick >= 0 ? answers[pick] : null;
  const { good, bad, off, glow } = skin.exhibits;

  const move = (i: number, { matrix, colour }: One) => {
    const [far, gap] = [w / 2 - 0.35, 0.34];
    const wait = -far + i * gap;
    const passed = far - (count - 1 - i) * gap;
    const mine = answers[i];
    let x = mine === true ? passed : wait;
    if (i === pick && machine.playing) {
      const { way } = machine;
      x =
        way < 0.5
          ? mix(wait, -0.28, way * 2)
          : mix(-0.28, machine.answers[i] ? passed : wait, (way - 0.5) * 2);
    }
    matrix.setPosition(x, TRACK.y + 0.1, TRACK.z);
    colour.set(mine === true ? good : mine === false ? bad : glow);
  };
  /** The gate is one more box, which is thin and opens only for somebody who may pass. */
  const turnGate = ({ matrix, colour }: One, delta: number) => {
    const open = machine.playing && answer === true ? Math.PI / 2 : 0;
    gate.current += turnBetween(gate.current, open) * Math.min(1, delta * 9);
    matrix
      .makeRotationZ(gate.current)
      .scale(GATE)
      .setPosition(0, TRACK.y + 0.24, TRACK.z);
    colour.set(answer === true ? good : answer === false ? bad : off);
  };

  const draw = useCallback(
    (pen: Pen) => {
      const { rect, write, dot, colours } = pen;
      if (!show) {
        heading(pen, content, { w: w - EDGE * 2, bottom: 1.2 });
        plate(pen, content, ABOVE.h - 0.27);
        return;
      }
      const left = w * 0.36;
      heading(pen, content, { w: left - EDGE * 2.2, bottom: 1.28 });
      const middle = { x: left, w: w * 0.27 };
      let y = 0.16;
      y += write(
        words.exhibit.rules,
        { ...middle, y, h: 0.2 },
        { size: 0.12, weight: 600, colour: colours.accent },
      );
      y += 0.05;
      const rules = [
        ...(show.limits ?? []).map(
          ({ title, unit = "", values }, k) => `${title}: ${values[set[k]!]}${unit && ` ${unit}`}`,
        ),
        ...show.rules,
      ];
      const room = Math.min(0.3, (1.2 - y) / rules.length);
      rules.forEach((rule, i) => {
        dot(middle.x + 0.03, y + i * room + 0.075, 0.022, { fill: colours.accent });
        write(
          rule,
          { x: middle.x + 0.11, y: y + i * room, w: middle.w - 0.16, h: room - 0.02 },
          { size: 0.11 },
        );
      });
      const right = { x: middle.x + middle.w + 0.06, w: w - EDGE - middle.x - middle.w - 0.06 };
      const row = Math.min(0.26, 0.98 / count);
      show.requests.forEach(({ title }, i) => {
        const top = 0.15 + i * row;
        const mine = answers[i];
        const colour = mine === true ? colours.good : mine === false ? colours.bad : colours.quiet;
        rect(
          { ...right, y: top, h: row - 0.04 },
          { fill: i === pick ? colours.soft : colours.board, round: 0.03 },
        );
        const word = mine === null ? "" : mine ? words.exhibit.passed : words.exhibit.refused;
        write(
          title,
          { x: right.x + 0.08, y: top, w: right.w * 0.68, h: row - 0.04 },
          { size: 0.1, weight: 500, middle: true },
        );
        write(
          word,
          { x: right.x, y: top, w: right.w - 0.06, h: row - 0.04 },
          { size: 0.1, weight: 700, align: "right", middle: true, colour },
        );
      });
      const request = pick >= 0 ? show.requests[pick] : undefined;
      const reason =
        request && (answer === true ? request.yes : answer === false ? request.no : "");
      if (reason) {
        write(
          reason,
          { x: left, y: 1.2, w: w - left - EDGE, h: 0.34 },
          {
            size: 0.13,
            weight: 600,
            middle: true,
            colour: answer ? colours.good : colours.bad,
          },
        );
      }
      plate(pen, content, ABOVE.h - 0.27);
    },
    [content, show, pick, answers, answer, set, count, w],
  );

  return (
    <>
      <Above {...props} draw={draw} />
      <Many
        count={count + 1}
        shape={token}
        surface="satin"
        skin={skin}
        each={(i, one, { delta }) => (i < count ? move(i, one) : turnGate(one, delta))}
      />
    </>
  );
}

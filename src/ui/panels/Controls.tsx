import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ShowOf } from "@/content/schema";
import { words } from "@/content/words";
import { tellInstall } from "@/content/install";
import { distanceOf, tellTrack } from "@/content/track";
import { KNOB, KNOB_STEP, SITUATIONS } from "@/sim/exhibits/car";
import { INSTALL_STEPS } from "@/sim/exhibits/install";
import type { Exhibit } from "@/sim/interaction/exhibits";

const say = words.exhibit;

const button =
  "rounded-full border border-white/30 px-4 py-2 text-sm font-medium hover:border-white hover:bg-white/10 disabled:opacity-40 disabled:hover:border-white/30 disabled:hover:bg-transparent";
const choice =
  "block w-full rounded-xl border px-4 py-2.5 text-left font-medium border-white/20 hover:border-white/60 aria-pressed:border-electric aria-pressed:bg-electric aria-[current]:border-electric aria-[current]:bg-electric disabled:opacity-60";

/** What the visitor can do with an exhibit, and what it answers. Text appears where screen readers hear it. */
export function Controls({ exhibit }: { exhibit: Exhibit }) {
  const { show } = exhibit.content;
  if (!show) return <Plain exhibit={exhibit} />;
  switch (show.type) {
    case "story-wall":
      return (
        <ul className="mt-6 space-y-4">
          {show.panels.map(({ title, text }) => (
            <li key={title}>
              <strong className="font-semibold">{title}</strong>
              <p className="text-pretty text-mist">{text}</p>
            </li>
          ))}
        </ul>
      );
    case "screen":
      return (
        <Pick exhibit={exhibit} items={show.views}>
          {(view) => (
            <>
              <p>{view.text}</p>
              {/* The drawing itself, in words. */}
              <p className="mt-2 text-sm text-mist">
                {say.noPicture} {view.sketch.rows.map((row) => row.join(", ")).join(". ")}.
              </p>
            </>
          )}
        </Pick>
      );
    case "object-with-callouts":
      return (
        <Pick exhibit={exhibit} items={show.callouts}>
          {({ text }) => text}
        </Pick>
      );
    case "layer-model":
      return (
        // The highest layer comes first, as in the model.
        <Pick exhibit={exhibit} items={show.layers} turned>
          {({ text }) => text}
        </Pick>
      );
    case "comparison":
      return (
        <Pick exhibit={exhibit} items={show.sides}>
          {({ points }) => (
            <ul className="list-disc space-y-1 pl-5">
              {points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          )}
        </Pick>
      );
    case "timeline":
      return (
        <Pick
          exhibit={exhibit}
          items={show.points.map(({ when, title, text }) => ({ title: `${when}: ${title}`, text }))}
        >
          {({ text }) => text}
        </Pick>
      );
    case "code-wall":
      return (
        <Pick exhibit={exhibit} items={show.samples}>
          {({ code, note, source, language }) => (
            <>
              <p>{note}</p>
              <pre
                // Somebody without a mouse has to be able to scroll it.
                tabIndex={0}
                aria-label={language}
                className="mt-3 overflow-x-auto rounded-xl bg-deep p-4 font-mono text-xs leading-5"
              >
                {code}
              </pre>
              <p className="mt-2 text-sm wrap-anywhere text-mist">
                {say.source}: {source}
              </p>
            </>
          )}
        </Pick>
      );
    case "decision-wall":
      return <Decision exhibit={exhibit} show={show} />;
    case "flow-line":
      return <Flow exhibit={exhibit} show={show} />;
    case "switchboard":
      return <Switches exhibit={exhibit} show={show} />;
    case "checkpoint":
      return <Check exhibit={exhibit} show={show} />;
    case "module-install":
      return <Install exhibit={exhibit} show={show} />;
    case "autonomous-car":
      return <Track exhibit={exhibit} show={show} />;
  }
}

/** One thing after the other, or straight to any of them. */
function Pick<Item extends { title: string }>({
  exhibit: { machine },
  items,
  turned = false,
  children,
}: {
  exhibit: Exhibit;
  items: Item[];
  turned?: boolean;
  children: (item: Item) => ReactNode;
}) {
  const chosen = items[Math.max(machine.pick, 0)]!;
  const isChosen = machine.pick >= 0;
  const list = items.map((item, i) => ({ item, i }));
  const answer = useRef<HTMLDivElement>(null);
  const shown = useRef(machine.pick);
  useEffect(() => {
    if (shown.current === machine.pick) return;
    shown.current = machine.pick;
    // A long list pushes the answer under the words of the robot.
    if (isChosen) answer.current?.scrollIntoView({ block: "nearest" });
  });
  return (
    <div className="mt-6">
      {items.length > 1 && (
        <ul className="space-y-1.5">
          {(turned ? list.reverse() : list).map(({ item, i }) => (
            <li key={item.title}>
              <button
                type="button"
                aria-pressed={machine.pick === i}
                onClick={() => machine.choose(i)}
                className={choice}
              >
                {item.title}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div ref={answer} role="status" className="mt-4 scroll-mb-52 text-pretty">
        {isChosen && (
          <>
            {items.length === 1 && <strong className="font-semibold">{chosen.title}</strong>}
            {children(chosen)}
          </>
        )}
      </div>
    </div>
  );
}

function Decision({ exhibit, show }: { exhibit: Exhibit; show: ShowOf<"decision-wall"> }) {
  const { machine } = exhibit;
  const { options, chosen, reason } = show;
  return (
    <div className="mt-6">
      <h3 className="font-semibold">{say.choose}</h3>
      <ul className="mt-2 space-y-1.5">
        {options.map(({ title, text }, i) => (
          <li key={title}>
            <button
              type="button"
              aria-pressed={machine.pick === i}
              onClick={() => machine.choose(i)}
              className={choice}
            >
              {title}
              <span className="block text-sm font-normal text-mist">{text}</span>
            </button>
          </li>
        ))}
      </ul>
      <div role="status" className="mt-4">
        {machine.pick >= 0 && (
          <>
            <p className="font-semibold text-cyan">
              {say.chosen}: {options[chosen]!.title}
            </p>
            <p className="mt-1 text-pretty">{reason}</p>
          </>
        )}
      </div>
    </div>
  );
}

function Flow({ exhibit, show }: { exhibit: Exhibit; show: ShowOf<"flow-line"> }) {
  const { machine } = exhibit;
  const { stations, travels, loop } = show;
  return (
    <div className="mt-6">
      <p className="text-sm text-mist">
        {say.travels}: <span className="text-white">{travels}</span>
      </p>
      <Play exhibit={exhibit} />
      <ol className="mt-4 space-y-1.5">
        {stations.map(({ title }, i) => (
          <li key={title}>
            <button
              type="button"
              aria-current={machine.pick === i ? "step" : undefined}
              onClick={() => machine.choose(i)}
              className={choice}
            >
              {i + 1}. {title}
            </button>
          </li>
        ))}
      </ol>
      <p role="status" className="mt-4 text-pretty">
        {stations[machine.pick]!.text}
      </p>
      {loop && <span className="sr-only">{stations[0]!.title}</span>}
    </div>
  );
}

function Play({ exhibit: { machine } }: { exhibit: Exhibit }) {
  const { moves, pick, playing } = machine;
  if (moves.kind !== "travel") return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => (playing ? machine.pause() : machine.play())}
        className={`${button} border-electric bg-electric hover:bg-electric/80`}
      >
        {playing ? say.pause : say.play}
      </button>
      <button type="button" disabled={pick === 0} onClick={() => machine.back()} className={button}>
        {say.back}
      </button>
      <button
        type="button"
        disabled={!moves.loop && pick === moves.count - 1}
        onClick={() => machine.next()}
        className={button}
      >
        {say.next}
      </button>
    </div>
  );
}

function Switches({ exhibit, show }: { exhibit: Exhibit; show: ShowOf<"switchboard"> }) {
  const { machine } = exhibit;
  const { options, nothing } = show;
  return (
    <div className="mt-6">
      <ul className="space-y-1.5">
        {options.map(({ title }, i) => {
          const missing = machine.on[i] ? [] : machine.missing(i);
          return (
            <li key={title}>
              <button
                type="button"
                aria-pressed={machine.on[i]!}
                disabled={missing.length > 0}
                onClick={() => machine.toggle(i)}
                className={choice}
              >
                {title}
                {missing.length > 0 && (
                  <span className="block text-sm font-normal text-mist">
                    {say.needs}: {missing.map((n) => options[n]!.title).join(", ")}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <p role="status" className="mt-4 text-pretty">
        {machine.pick >= 0 ? options[machine.pick]!.result : nothing}
      </p>
    </div>
  );
}

function Check({ exhibit, show }: { exhibit: Exhibit; show: ShowOf<"checkpoint"> }) {
  const { machine } = exhibit;
  const { rules, limits = [], requests } = show;
  const { pick, answers, set } = machine;
  const answer = pick >= 0 ? answers[pick] : null;
  const request = requests[pick];
  return (
    <div className="mt-6">
      <h3 className="font-semibold">{say.rules}</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-mist">
        {rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
      {limits.map(({ title, unit, values }, k) => (
        <fieldset key={title} className="mt-4">
          <legend className="text-sm text-mist">
            {title}
            {unit && ` (${unit})`}
          </legend>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {values.map((value, i) => (
              <button
                key={value}
                type="button"
                aria-pressed={set[k] === i}
                onClick={() => machine.limit(k, i)}
                className={`${button} aria-pressed:border-electric aria-pressed:bg-electric`}
              >
                {value}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <ul className="mt-5 space-y-1.5">
        {requests.map(({ title, amounts }, i) => (
          <li key={title}>
            <button
              type="button"
              aria-current={pick === i ? "true" : undefined}
              disabled={machine.playing}
              onClick={() => machine.send(i)}
              className={choice}
            >
              {say.send}: {title}
              {amounts && limits.length > 0 && (
                <span className="block text-sm font-normal text-mist">
                  {limits.map((limit, k) => `${limit.title} ${amounts[k]}`).join(", ")}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p role="status" className="mt-4 text-pretty">
        {request && typeof answer === "boolean" && (
          <>
            <strong className={answer ? "text-[#6fe0b4]" : "text-[#ff9f98]"}>
              {answer ? say.passed : say.refused}.
            </strong>{" "}
            {answer ? request.yes : request.no}
          </>
        )}
      </p>
    </div>
  );
}

/** Modules for a database. The wall shows what each step does. */
function Install({ exhibit, show }: { exhibit: Exhibit; show: ShowOf<"module-install"> }) {
  const installer = exhibit.machine.installer!;
  const { modules } = show;
  const { busy, now, fails } = installer;
  const say = words.install;
  return (
    <div className="mt-6">
      <ul className="space-y-1.5">
        {modules.map(({ name, text }, i) => {
          const isInstalled = installer.isInstalled(i);
          const missing = installer.needs(i).map((n) => modules[n]!.name);
          return (
            <li key={name}>
              <button
                type="button"
                aria-pressed={isInstalled}
                // It keeps the focus while it works, so nobody has to find their place again.
                aria-disabled={busy || isInstalled}
                onClick={() => !isInstalled && installer.install(i)}
                className={`${choice} aria-disabled:cursor-default`}
              >
                {isInstalled ? say.installed : say.install}: {name}
                <span className="block text-sm font-normal text-mist">
                  {text}
                  {!isInstalled && missing.length > 0 && ` ${say.needs} ${missing.join(", ")}.`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={fails}
          aria-disabled={busy}
          onClick={() => installer.letFail(!fails)}
          className={`${button} aria-disabled:opacity-60 aria-pressed:border-electric aria-pressed:bg-electric`}
        >
          {say.fail}
        </button>
        <button
          type="button"
          aria-disabled={busy || installer.isEmpty}
          onClick={() => installer.startAgain()}
          className={`${button} aria-disabled:opacity-60`}
        >
          {say.again}
        </button>
      </div>
      <h3 className="mt-5 font-semibold">{say.progress}</h3>
      <ol className="mt-1 flex flex-wrap gap-x-4 text-sm text-mist">
        {INSTALL_STEPS.map(({ id }, i) => (
          <li
            key={id}
            aria-current={now === id ? "step" : undefined}
            className="aria-[current]:font-semibold aria-[current]:text-cyan"
          >
            {i + 1}. {say.steps[id].title}
          </li>
        ))}
      </ol>
      <p role="status" className="mt-3 text-pretty">
        {tellInstall(modules, installer)}
      </p>
    </div>
  );
}

/** A car that drives by itself: the visitor turns its knob and puts walls in its way. */
function Track({ exhibit, show }: { exhibit: Exhibit; show: ShowOf<"autonomous-car"> }) {
  const car = exhibit.machine.car!;
  const { doing, heard, stopsAt, situation } = car;
  const [isFull, setFull] = useState(false);
  const say = words.track;
  const isOn = doing !== "off";
  return (
    <div className="mt-6">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => (isOn ? car.stop() : car.start())}
          className={`${button} border-electric bg-electric hover:bg-electric/80`}
        >
          {isOn ? say.stop : say.start}
        </button>
        <button type="button" onClick={() => setFull(!car.putAhead())} className={button}>
          {say.ahead}
        </button>
        <button
          type="button"
          onClick={() => {
            setFull(false);
            car.clear();
          }}
          className={button}
        >
          {say.clear}
        </button>
      </div>
      <p role="status" className="text-sm text-mist">
        {isFull && <span className="mt-2 block">{say.full}</span>}
      </p>
      {/* It changes several times in each second: whoever listens reads it when they want to. */}
      <div className="mt-4 rounded-xl bg-white/10 p-4">
        <dl className="grid grid-cols-3 text-center">
          {(
            [
              [say.left, heard.left],
              [say.front, heard.ahead],
              [say.right, heard.right],
            ] as const
          ).map(([name, cm]) => (
            <div key={name}>
              <dt className="text-sm text-mist">{name}</dt>
              <dd
                className={`text-xl font-semibold tabular-nums ${cm !== null && cm <= stopsAt ? "text-[#ff9f98]" : ""}`}
              >
                {distanceOf(cm)}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 min-h-12 text-pretty">{tellTrack(car)}</p>
      </div>
      <label className="mt-5 block">
        <span className="flex justify-between gap-4">
          <span className="font-semibold">{say.knob}</span>
          <span className="tabular-nums">{say.cm(stopsAt)}</span>
        </span>
        <input
          type="range"
          min={0}
          max={KNOB}
          step={KNOB_STEP}
          value={car.knob}
          aria-valuetext={say.cm(stopsAt)}
          aria-describedby="knob-help"
          onChange={(event) => car.turn(Number(event.target.value))}
          className="mt-2 w-full accent-electric"
        />
        <span id="knob-help" className="block text-sm text-mist">
          {say.knobHelp}
        </span>
      </label>
      <h3 className="mt-5 font-semibold">{say.situations}</h3>
      <ul className="mt-2 space-y-1.5">
        {SITUATIONS.map((name) => (
          <li key={name}>
            <button
              type="button"
              aria-pressed={situation === name}
              onClick={() => {
                setFull(false);
                car.choose(name);
              }}
              className={choice}
            >
              {show.situations[name].title}
              <span className="block text-sm font-normal text-mist">
                {show.situations[name].text}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-mist">{say.walk}</p>
    </div>
  );
}

/** Exhibits that show a principle and tell nothing. */
function Plain({ exhibit }: { exhibit: Exhibit }) {
  const { machine } = exhibit;
  if (machine.moves.kind === "travel") return <Play exhibit={exhibit} />;
  if (machine.moves.kind === "send") {
    return (
      <div className="mt-6 flex flex-wrap gap-2">
        {machine.answers.map((answer, i) => (
          <button
            key={i}
            type="button"
            disabled={machine.playing}
            onClick={() => machine.send(i)}
            className={button}
          >
            {say.request} {i + 1}
            {answer !== null && `: ${answer ? say.passed : say.refused}`}
          </button>
        ))}
      </div>
    );
  }
  if (machine.moves.kind === "switch") {
    return (
      <div className="mt-6 flex flex-wrap gap-2">
        {machine.on.map((lit, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={lit}
            onClick={() => machine.toggle(i)}
            className={`${button} aria-pressed:border-electric aria-pressed:bg-electric`}
          >
            {say.option} {i + 1}
          </button>
        ))}
      </div>
    );
  }
  return null;
}

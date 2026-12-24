import { useId, type ReactNode } from "react";

/** The kinds of things that can be set. All of them are the browser's own, so each device knows how to use them. */

export function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="border-t border-white/12 py-4">
      <h3 id={id} className="text-sm font-semibold text-cyan">
        {title}
      </h3>
      <div className="mt-3 space-y-3.5">{children}</div>
    </section>
  );
}

/** One of a few. */
export function Choice<Name extends string>({
  label,
  options,
  value,
  isFirst = false,
  onChange,
}: {
  label: string;
  options: readonly { name: Name; label: string }[];
  /** Null if it is none of them. */
  value: Name | null;
  /** The keyboard comes here when the settings open. */
  isFirst?: boolean;
  onChange: (name: Name) => void;
}) {
  const id = useId();
  return (
    <fieldset>
      <legend className="text-sm">{label}</legend>
      <div className="mt-1.5 flex rounded-xl bg-white/10 p-1">
        {options.map(({ name, label }, i) => (
          <label
            key={name}
            className="relative flex-1 cursor-pointer rounded-lg px-1.5 py-1.5 text-center text-sm text-mist transition-colors hover:text-white has-checked:bg-electric has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-cyan"
          >
            <input
              type="radio"
              name={id}
              checked={value === name}
              autoFocus={isFirst && (value === name || (value === null && i === 0))}
              onChange={() => onChange(name)}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** On or off. */
export function Switch({
  label,
  isOn,
  onChange,
}: {
  label: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}) {
  return (
    <label className="relative flex cursor-pointer items-center justify-between gap-4 text-sm">
      {label}
      <input
        type="checkbox"
        role="switch"
        checked={isOn}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className="relative h-6 w-11 shrink-0 rounded-full bg-white/20 transition-colors peer-checked:bg-electric peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-cyan after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5"
      />
    </label>
  );
}

/** As much as somebody wants, in parts of a hundred. */
export function Slider({
  label,
  value,
  least = 0,
  most = 1,
  onChange,
}: {
  label: string;
  value: number;
  least?: number;
  most?: number;
  onChange: (value: number) => void;
}) {
  const percent = Math.round(value * 100);
  return (
    <label className="grid grid-cols-[8.5rem_1fr_3rem] items-center gap-3 text-sm max-sm:grid-cols-[6.5rem_1fr_3rem]">
      {label}
      <input
        type="range"
        min={Math.round(least * 100)}
        max={Math.round(most * 100)}
        step={5}
        value={percent}
        aria-valuetext={`${percent}%`}
        onChange={(event) => onChange(Number(event.target.value) / 100)}
        className="w-full accent-electric"
      />
      <span aria-hidden className="text-right text-mist tabular-nums">
        {percent}%
      </span>
    </label>
  );
}

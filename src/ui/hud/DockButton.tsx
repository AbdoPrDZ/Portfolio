import type { ComponentProps, ReactNode } from "react";

/** The signs of the buttons at the edge of the city are drawn with one line. */
export function Icon({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden
      className={`size-5 shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

/** A small round button with a sign. Its name and its key are in the hint, and a screen reader says them. */
export function DockButton({
  label,
  hint,
  isLit = false,
  children,
  ...props
}: {
  label: string;
  hint: string;
  isLit?: boolean;
  children: ReactNode;
} & ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-keyshortcuts={hint}
      title={`${label} (${hint})`}
      // Walking goes on with the same keys after a click.
      onPointerDown={(event) => event.preventDefault()}
      className={`grid size-11 place-items-center rounded-full bg-navy/75 backdrop-blur-sm transition-colors hover:bg-navy ${isLit ? "text-cyan" : "text-mist"}`}
      {...props}
    >
      {children}
    </button>
  );
}

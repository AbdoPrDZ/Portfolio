"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { words } from "@/content/words";
import { partNow, shareOf, useLoading } from "@/store/loading";
import { Skyline } from "../Skyline";

const say = words.loading;
/** Seconds after which it says that this takes long, and milliseconds in which it goes away. */
const LATE = 20;
const FADES = 700;

/**
 * What a visitor sees while the city gets ready: the skyline of the first page, whose windows light up with every part
 * that is there. The bar tells the truth: it knows what has arrived, and waits where nothing comes.
 */
export function LoadingScreen() {
  const { done, shown, failed } = useLoading();
  const [isLate, setLate] = useState(false);
  const [isGone, setGone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), LATE * 1000);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setGone(true), FADES);
    return () => clearTimeout(timer);
  }, [shown]);
  if (isGone) return null;

  const share = shareOf(done);
  const part = partNow(done);
  const percent = Math.round(share * 100);
  return (
    <div
      data-loading
      aria-hidden={shown}
      style={{ transitionDuration: `${FADES}ms` }}
      // From the first moment of the city the mouse belongs to it.
      className={`absolute inset-0 z-10 isolate overflow-hidden bg-linear-to-b from-deep via-navy to-[#173056] transition-opacity ease-out ${shown ? "pointer-events-none opacity-0" : ""}`}
    >
      <Skyline light={share} />
      <div className="relative mx-auto flex h-[55vh] max-w-md flex-col justify-end px-6 pb-[7vh] text-center max-sm:pb-[5vh]">
        {failed ? (
          <p role="alert" className="text-xl font-semibold text-balance">
            {say.failed}
          </p>
        ) : (
          <>
            <p className="text-3xl font-semibold tracking-tight sm:text-4xl">{say.title}</p>
            <div className="mt-6 flex items-baseline justify-between gap-4 text-sm">
              <span className="truncate text-mist">{part ? say.parts[part] : say.ready}</span>
              <span className="font-medium tabular-nums">{percent}%</span>
            </div>
            <div
              role="progressbar"
              aria-label={say.title}
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="relative mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/15"
            >
              <div
                style={{ transform: `scaleX(${share})` }}
                className="h-full origin-left rounded-full bg-linear-to-r from-electric to-cyan transition-transform duration-900 ease-out"
              />
              {/* It also moves while the browser is busy: so nobody thinks that everything has stopped. */}
              <div className="loading-shine absolute inset-y-0 left-0 w-1/3" />
            </div>
          </>
        )}
        <p className="mt-6 min-h-12 text-sm text-balance text-mist">
          {failed || isLate ? (
            <>
              {isLate && !failed && `${say.late} `}
              <Link href="/portfolio" className="text-link text-white">
                {say.portfolio}
              </Link>
            </>
          ) : (
            <>
              <span className="pointer-coarse:hidden">{say.keys}</span>
              <span className="hidden pointer-coarse:inline">{say.touch}</span>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

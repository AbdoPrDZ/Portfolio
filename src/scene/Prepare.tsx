"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type { WebGLRenderer } from "three";
import { partNow, show, tell, useLoading } from "@/store/loading";

/** Milliseconds between two looks at the programs. */
const LOOKS = 60;
/** So many pictures are drawn behind the loading screen: in the first ones the light and the shadows are made. */
const PICTURES = 5;
/** The first one takes most of their time. */
const FIRST = 0.8;
/** Seconds that it waits for the last things. The city can do without somebody who does not come. */
const WAITS = 6;

/** How many of the programs for the graphics card are ready, from 0 to 1. Asking for it does not stop anything. */
function programsReady({ info }: WebGLRenderer) {
  // The types of Three.js do not know the question.
  const programs = (info.programs ?? []) as unknown as { isReady(): boolean }[];
  return programs.filter((program) => program.isReady()).length / programs.length || 0;
}

/**
 * Makes all programs for the graphics card before the first picture. Asked for together, the browser prepares them
 * beside each other and the page stays alive. One after another, in the first picture, they would stop everything
 * for some seconds. It comes last, so everything that it must know is already there. With the first pictures it takes
 * the loading screen away.
 */
export function Prepare({
  onReady,
  needs,
}: {
  onReady: () => void;
  /** Pictures without which the first view would have holes. */
  needs?: Promise<unknown>;
}) {
  const { gl, scene, camera } = useThree();
  const drawn = useRef(0);
  const began = useRef(0);
  useEffect(() => {
    let left = false;
    void needs?.then(() => !left && tell("pictures"));
    const programs = gl.compileAsync(scene, camera);
    const timer = setInterval(() => tell("programs", programsReady(gl)), LOOKS);
    void Promise.all([programs, needs]).then(() => {
      clearInterval(timer);
      if (left) return;
      for (const part of ["pictures", "programs"] as const) tell(part);
      onReady();
    });
    return () => {
      left = true;
      clearInterval(timer);
    };
  }, [gl, scene, camera, onReady, needs]);

  useFrame(() => {
    const { shown, done } = useLoading.getState();
    if (shown) return;
    drawn.current += 1;
    if (drawn.current === 1) began.current = performance.now();
    if (drawn.current <= PICTURES)
      tell("first", FIRST + ((1 - FIRST) * (drawn.current - 1)) / (PICTURES - 1));
    else if (partNow(done) === null || performance.now() - began.current > WAITS * 1000) show();
  });
  return null;
}

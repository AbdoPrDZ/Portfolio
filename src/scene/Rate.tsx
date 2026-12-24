"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { useHud } from "@/store/hud";
import { useSettings } from "@/store/settings";

/** Seconds between two numbers: faster than this nobody can read them. */
const COUNTS = 0.5;

/** Counts the pictures of the last moment, for those who want to see how well their computer does. */
export function Rate() {
  const counted = useRef({ pictures: 0, seconds: 0 });
  const isOn = useSettings((settings) => settings.rate);
  useEffect(() => {
    counted.current = { pictures: 0, seconds: 0 };
    return () => useHud.setState({ rate: null });
  }, [isOn]);
  useFrame(({ gl }, delta) => {
    if (!isOn) return;
    const { current } = counted;
    current.pictures += 1;
    current.seconds += delta;
    if (current.seconds < COUNTS) return;
    const { width, height } = gl.domElement;
    const rate = Math.round(current.pictures / current.seconds);
    useHud.setState({ rate: { rate, size: `${width} × ${height}` } });
    counted.current = { pictures: 0, seconds: 0 };
  });
  return null;
}

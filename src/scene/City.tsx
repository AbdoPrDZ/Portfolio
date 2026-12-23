"use client";

import { useState } from "react";
import { cityLevel } from "@/sim/levels/city";
import CityCanvas, { type CityCanvasProps } from "./CityCanvas";

/** The city. Its data becomes streets and buildings here, in the browser, and not in the page that shows it. */
export default function City({
  tries = false,
  ...props
}: Omit<CityCanvasProps, "level"> & {
  /** For the developer page: with `?all` in the address every building is open, also an unfinished one. */
  tries?: boolean;
}) {
  const [level] = useState(() =>
    tries && location.search === "?all" ? cityLevel(() => true) : cityLevel(),
  );
  return <CityCanvas level={level} {...props} />;
}

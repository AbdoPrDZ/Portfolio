"use client";

import dynamic from "next/dynamic";

const loading = () => (
  <p role="status" className="grid h-full place-items-center text-mist">
    Loading the 3D view
  </p>
);

// Every 3D package is in its own download, which only the pages that show one of these load.

/** Any place, for the developer pages. */
export const SceneLoader = dynamic(() => import("./CityCanvas"), { ssr: false, loading });

/** The city. */
export const CityLoader = dynamic(() => import("./City"), { ssr: false, loading });

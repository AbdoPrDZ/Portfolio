"use client";

import dynamic from "next/dynamic";
import { LoadingScreen } from "@/ui/loading/LoadingScreen";

// The same screen goes on when the 3D code is there, so its bar never starts again.
const loading = () => <LoadingScreen />;

// Every 3D package is in its own download, which only the pages that show one of these load.

/** Any place, for the developer pages. */
export const SceneLoader = dynamic(() => import("./CityCanvas"), { ssr: false, loading });

/** The city. */
export const CityLoader = dynamic(() => import("./City"), { ssr: false, loading });

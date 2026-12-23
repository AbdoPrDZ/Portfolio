import { useEffect, useState } from "react";
import type { MediaFile } from "@/content/schema";

/** The largest size of an approved picture, once it has arrived. */
export function usePicture(file: MediaFile | undefined) {
  const [picture, setPicture] = useState<{ of: string; image: HTMLImageElement } | null>(null);
  const source = file?.sizes.at(-1)?.file;
  useEffect(() => {
    if (!source) return;
    let left = false;
    const image = new Image();
    image.onload = () => !left && setPicture({ of: source, image });
    image.src = `/${source}`;
    return () => {
      left = true;
    };
  }, [source]);
  return picture && picture.of === source ? picture.image : null;
}

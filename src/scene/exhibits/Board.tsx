"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace, type BufferGeometry } from "three";
import type { Skin } from "@/scene/skins/base";
import { createPen, PIXELS, type Pen } from "./pen";

/** What a reader would complain about. The gallery shows it, and a browser test looks at it. */
export const print = { spilled: new Set<string>(), smallest: Infinity };

type Place = {
  /** Metres. */
  w: number;
  h: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
};

/** A flat board with text and drawings, made by the browser. It is drawn again when `draw` changes. */
export function Board({
  w,
  h,
  draw,
  skin,
  shape,
  ...place
}: Place & {
  draw: (pen: Pen) => void;
  skin: Skin;
  /** Shows the picture on this shape and not on one flat board. */
  shape?: BufferGeometry;
}) {
  const sharp = useThree(({ gl }) => gl.capabilities.getMaxAnisotropy());
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * PIXELS);
    canvas.height = Math.round(h * PIXELS);
    const made = new CanvasTexture(canvas);
    made.colorSpace = SRGBColorSpace;
    made.anisotropy = Math.min(8, sharp);
    return made;
  }, [w, h, sharp]);
  useEffect(() => () => texture.dispose(), [texture]);

  useEffect(() => {
    const ctx = (texture.image as HTMLCanvasElement).getContext("2d")!;
    const paint = () => {
      ctx.setTransform(PIXELS, 0, 0, PIXELS, 0, 0);
      const pen = createPen(ctx, skin.exhibits);
      pen.rect({ x: 0, y: 0, w, h }, { fill: skin.exhibits.board });
      draw(pen);
      // Drawing with a font for the first time makes the browser fetch it. That drawing is not the last one.
      if (document.fonts.status === "loaded") {
        for (const text of pen.spilled) print.spilled.add(text);
        print.smallest = Math.min(print.smallest, pen.smallest);
      }
      // `needsUpdate` is how Three.js is told that a picture changed.
      // eslint-disable-next-line react-hooks/immutability
      texture.needsUpdate = true;
    };
    paint();
    if (document.fonts.status === "loaded") return;
    let left = false;
    void document.fonts.ready.then(() => !left && paint());
    return () => {
      left = true;
    };
  }, [texture, draw, skin, w, h]);

  return (
    <mesh {...place} {...(shape && { geometry: shape, frustumCulled: false })}>
      {!shape && <planeGeometry args={[w, h]} />}
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

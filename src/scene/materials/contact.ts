import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat } from "three";
import { STREET_SIZES, type Place } from "@/city/kit/land";
import { heightAt } from "@/city/kit/terrain";
import type { PlacedBuilding } from "@/sim/levels/level";

/** What the picture shows, in metres from the middle of the city: to the south it goes on to the sea. */
const AREA = { west: -288, north: -288, east: 288, south: 544 };
const WIDE = 2048;
const POINT = WIDE / (AREA.east - AREA.west);
const HIGH = Math.round((AREA.south - AREA.north) * POINT);

/**
 * Seen from above: how much of the sky each place on the ground sees. Buildings stand in a wide soft shade and in a
 * narrow dark one, and everything in the streets has a small one of its own. The browser paints it, once.
 */
export function contactPicture(places: Place[], buildings: PlacedBuilding[]) {
  const canvas = document.createElement("canvas");
  canvas.width = WIDE;
  canvas.height = HIGH;
  const paint = canvas.getContext("2d", { willReadFrequently: true })!;
  paint.fillStyle = "#fff";
  paint.fillRect(0, 0, WIDE, HIGH);

  /** Only the soft edge of a shape is wanted, so the shape itself is far outside of the picture. */
  const away = WIDE * 2;
  const shade = (soft: number, dark: number, draw: () => void) => {
    paint.shadowColor = `rgb(0 0 0 / ${dark})`;
    paint.shadowBlur = soft * 2 * POINT;
    paint.shadowOffsetX = away;
    draw();
  };
  const at = (x: number, z: number, turn: number, draw: () => void) => {
    paint.save();
    paint.translate((x - AREA.west) * POINT - away, (z - AREA.north) * POINT);
    paint.rotate(turn);
    paint.scale(POINT, POINT);
    draw();
    paint.restore();
  };
  paint.fillStyle = "#000";
  for (const { layout, ground } of buildings) {
    const { width, depth } = layout.building.size;
    at(ground.at.x, ground.at.z, -ground.heading, () => {
      for (const [soft, dark] of [
        [3.4, 0.62],
        [0.9, 0.6],
      ] as const)
        shade(soft, dark, () => paint.fillRect(-width / 2, -depth / 2, width, depth));
    });
  }
  for (const { role, at: spot, heading, size = 1 } of places.flatMap(({ objects }) => objects)) {
    const { width, depth } = STREET_SIZES[role];
    if (role === "basin" || role === "post") continue;
    // What grows on a roof or on a terrace.
    if (spot.y > heightAt([spot.x, -spot.z]) + 2) continue;
    const round = (radius: number, soft: number, dark: number) =>
      shade(soft, dark, () => {
        paint.beginPath();
        paint.arc(0, 0, radius, 0, Math.PI * 2);
        paint.fill();
      });
    at(spot.x, spot.z, -heading, () => {
      if (role === "tree") {
        round(1.7 * size, 1.6, 0.34);
        round(0.24 * size, 0.35, 0.7);
      } else if (role === "lamp") round(0.2, 0.2, 0.6);
      else if (role === "grass") round(0.3, 0.3, 0.6);
      else if (role === "bush" || role === "rock") round(width * size * 0.4, 0.4, 0.75);
      else {
        const wide = role === "hedge" ? size : width;
        shade(0.35, 0.7, () => paint.fillRect(-wide / 2, -depth / 2, wide, depth));
      }
    });
  }

  const { data } = paint.getImageData(0, 0, WIDE, HIGH);
  const open = new Uint8Array(WIDE * HIGH);
  for (let i = 0; i < open.length; i++) open[i] = data[i * 4]!;
  const texture = new DataTexture(open, WIDE, HIGH, RedFormat);
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return { texture, area: AREA };
}

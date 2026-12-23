import { BufferGeometry, CanvasTexture, Float32BufferAttribute, SRGBColorSpace } from "three";
import type { Sign } from "@/city/kit/types";
import { place, type Vec3 } from "@/sim/space";
import type { Skin } from "@/scene/skins/base";
import { drawProjectWall } from "./projectWall";

/** For each metre. Street signs are read from nearer to them than their size asks for. */
const PIXELS = 150;
/** The panels of a project have much to read. */
const FINE = 200;
const pixelsOf = ({ kind }: Sign) => (kind === "project" ? FINE : PIXELS);
const WIDTH = 2048;
const GAP = 6;

type Paint = CanvasRenderingContext2D;
const fontOf = () => getComputedStyle(document.body).fontFamily;

/** The largest size, up to `size`, at which a text fits. */
function fit(paint: Paint, text: string, size: number, weight: number, width: number) {
  let pixels = size;
  do paint.font = `${weight} ${pixels}px ${fontOf()}`;
  while (paint.measureText(text).width > width && (pixels -= 2) > 8);
}

function draw(paint: Paint, { kind, lines }: Sign, w: number, h: number, colours: Skin["signs"]) {
  const panel = (colour: string) => {
    paint.fillStyle = colour;
    paint.fillRect(0, 0, w, h);
  };
  paint.textBaseline = "middle";
  if (kind === "building" || kind === "room") {
    panel(kind === "room" ? colours.accent : colours.text);
    paint.fillStyle = colours.accentText;
    paint.textAlign = "center";
    fit(paint, lines[0]!, h * 0.62, 600, w * 0.92);
    paint.fillText(lines[0]!, w / 2, h * 0.53);
    return;
  }
  if (kind === "street") {
    // The name of the place, and what is there.
    const [name = "", ...places] = lines;
    panel(colours.text);
    paint.fillStyle = colours.accent;
    paint.fillRect(0, 0, w * 0.025, h);
    paint.fillStyle = colours.accentText;
    paint.textAlign = "left";
    const row = h / (places.length * 0.62 + 1.5);
    fit(paint, name, row * 0.86, 700, w * 0.88);
    paint.fillText(name, w * 0.07, places.length ? row * 0.72 : h * 0.53);
    places.forEach((place, i) => {
      fit(paint, place, row * 0.48, 500, w * 0.88);
      paint.fillText(place, w * 0.07, row * (1.5 + i * 0.62));
    });
    return;
  }
  panel(colours.panel);
  paint.fillStyle = colours.accent;
  paint.fillRect(0, 0, w, h * (kind === "floor" ? 0.05 : 0.02) + 4);
  paint.textAlign = "left";
  if (kind === "floor") {
    fit(paint, lines[0]!, h * 0.72, 700, w * 0.3);
    paint.fillText(lines[0]!, w * 0.05, h * 0.55);
    paint.fillStyle = colours.text;
    fit(paint, lines[1]!, h * 0.32, 600, w * 0.72);
    paint.fillText(lines[1]!, w * 0.22, h * 0.55);
    return;
  }
  const row = h / (lines.length + 0.9);
  lines.forEach((line, i) => {
    const [number = "", ...title] = line.split("  ");
    const y = row * (i + 1);
    paint.fillStyle = colours.accent;
    fit(paint, number, row * 0.62, 700, w * 0.1);
    paint.fillText(number, w * 0.06, y);
    paint.fillStyle = colours.text;
    fit(paint, title.join("  "), row * 0.56, 500, w * 0.76);
    paint.fillText(title.join("  "), w * 0.18, y);
  });
}

/**
 * All signs of a building in one picture and one shape, so they cost one draw call. The letters are drawn
 * by the browser with the font of the site.
 */
export function signSheet(
  /** A sign can have the look of its own building. */
  all: { sign: Sign; ground: { at: Vec3; heading: number }; colours?: Skin["signs"] }[],
  skin: Skin,
) {
  let [x, y, row] = [0, 0, 0];
  const spots = all.map(({ sign }) => {
    const pixels = pixelsOf(sign);
    const [w, h] = [Math.round(sign.width * pixels), Math.round(sign.height * pixels)];
    if (x + w > WIDTH) [x, y, row] = [0, y + row + GAP, 0];
    const spot = { x, y, w, h };
    x += w + GAP;
    row = Math.max(row, h);
    return spot;
  });
  const height = Math.max(2, y + row);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = height;
  const paint = canvas.getContext("2d")!;

  const [positions, uvs, index]: [number[], number[], number[]] = [[], [], []];
  all.forEach(({ sign, ground, colours = skin.signs }, i) => {
    const spot = spots[i]!;
    paint.save();
    paint.translate(spot.x, spot.y);
    paint.beginPath();
    paint.rect(0, 0, spot.w, spot.h);
    paint.clip();
    if (sign.kind === "project") {
      paint.scale(FINE, FINE);
      drawProjectWall(paint, sign.lines, sign, skin.projectWall);
    } else draw(paint, sign, spot.w, spot.h, colours);
    paint.restore();

    const first = positions.length / 3;
    for (const [side, up] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      const corner = { x: (side * sign.width) / 2, y: (up * sign.height) / 2, z: 0 };
      const at = place(place(corner, sign.at, sign.heading), ground.at, ground.heading);
      positions.push(at.x, at.y, at.z);
      uvs.push(
        (spot.x + ((side + 1) / 2) * spot.w) / WIDTH,
        1 - (spot.y + ((1 - up) / 2) * spot.h) / height,
      );
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  });

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return { geometry, texture };
}

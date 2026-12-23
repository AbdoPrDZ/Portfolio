// Makes one picture with everything that trees and bushes need: twigs put together from photos of single leaves,
// and two strips of bark. The trees themselves are made in the browser: see `src/scene/foliage/`.

import sharp, { type OverlayOptions } from "sharp";
import { scatter } from "../../src/city/kit/flat.ts";
import { ATLAS, type Twig } from "../../src/scene/foliage/atlas.ts";

type Leaf = { data: Buffer; width: number; height: number };

/** The leaves of a photo, each in a picture of its own with its stem at the bottom. */
async function leavesOf(folder: string): Promise<Leaf[]> {
  const id = folder.split(/[\\/]/).at(-1)!;
  const file = (map: string) => `${folder}/${id}_1K-PNG_${map}.png`;
  const mask = sharp(file("Opacity")).extractChannel(0);
  const { data: solid, info } = await mask.raw().toBuffer({ resolveWithObject: true });
  // In two steps: in one, sharp would take the new mask away again.
  const colours = await sharp(file("Color")).removeAlpha().toColourspace("srgb").raw().toBuffer();
  const size = { width: info.width, height: info.height };
  const photo = await sharp(colours, { raw: { ...size, channels: 3 } })
    .joinChannel(solid, { raw: { ...size, channels: 1 } })
    .png()
    .toBuffer();

  const seen = new Uint8Array(solid.length);
  const found: { left: number; top: number; width: number; height: number }[] = [];
  for (let start = 0; start < solid.length; start++) {
    if (seen[start] || solid[start]! < 128) continue;
    let [left, right, top, bottom, size] = [info.width, 0, info.height, 0, 0];
    const waiting = [start];
    seen[start] = 1;
    while (waiting.length) {
      const at = waiting.pop()!;
      const [x, y] = [at % info.width, Math.floor(at / info.width)];
      size++;
      [left, right] = [Math.min(left, x), Math.max(right, x)];
      [top, bottom] = [Math.min(top, y), Math.max(bottom, y)];
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const [nx, ny] = [x + dx, y + dy];
        if (nx < 0 || ny < 0 || nx >= info.width || ny >= info.height) continue;
        const next = ny * info.width + nx;
        if (seen[next] || solid[next]! < 128) continue;
        seen[next] = 1;
        waiting.push(next);
      }
    }
    // Dust is no leaf.
    if (size > solid.length / 400)
      found.push({ left, top, width: right - left + 1, height: bottom - top + 1 });
  }
  return Promise.all(
    found.map(async (box) => ({
      data: await sharp(photo).extract(box).png().toBuffer(),
      width: box.width,
      height: box.height,
    })),
  );
}

/** A leaf with its stem at a place, turned by some degrees to the right. */
async function laid(leaf: Leaf, at: [number, number], long: number, turn: number, light: number) {
  const scale = long / leaf.height;
  const [w, h] = [Math.max(2, Math.round(leaf.width * scale)), Math.round(long)];
  // Twice as high, so the stem is in the middle and stays there when the picture turns.
  const small = await sharp(leaf.data)
    .resize(w, h)
    .modulate({ brightness: light })
    .png()
    .toBuffer();
  const { data, info } = await sharp({
    create: { width: w, height: h * 2, channels: 4, background: "#00000000" },
  })
    .composite([{ input: small, left: 0, top: 0 }])
    .png()
    .toBuffer()
    .then((whole) =>
      sharp(whole)
        .rotate(turn, { background: "#00000000" })
        .png()
        .toBuffer({ resolveWithObject: true }),
    );
  return {
    input: data,
    left: Math.round(at[0] - info.width / 2),
    top: Math.round(at[1] - info.height / 2),
  };
}

const SIZE = ATLAS.twig;

/** A twig with leaves on both sides, from the bottom of its picture to the top. */
async function twig(
  leaves: Leaf[],
  { count, long, seed }: { count: number; long: number; seed: number },
) {
  const random = scatter(seed);
  const bare = SIZE / 2;
  // The main stem and its side twigs, bent a little.
  const stems = Array.from({ length: 7 }, (_, i) => {
    const up = i === 0 ? 0 : 0.12 + (i / 7) * 0.6;
    const side = i === 0 ? 0 : i % 2 ? 1 : -1;
    const from: [number, number] = [bare + Math.sin(up * 5) * 8, SIZE * (0.98 - up)];
    const angle = side * (0.75 + random() * 0.35);
    const far = SIZE * (i === 0 ? 0.86 : 0.4 * (1 - up * 0.55));
    const to: [number, number] = [from[0] + Math.sin(angle) * far, from[1] - Math.cos(angle) * far];
    return { from, to, angle, wide: i === 0 ? 7 : 4 };
  });
  const lines = stems
    .map(
      ({ from, to, wide }) =>
        `<path d="M${from} Q${(from[0] + to[0]) / 2 + 6} ${(from[1] + to[1]) / 2} ${to}" stroke="#5a4a33" stroke-width="${wide}" fill="none" stroke-linecap="round"/>`,
    )
    .join("");
  const layers: OverlayOptions[] = [
    { input: Buffer.from(`<svg width="${SIZE}" height="${SIZE}">${lines}</svg>`) },
  ];
  for (let i = 0; i < count; i++) {
    const stem = stems[i % stems.length]!;
    const part = 0.18 + 0.82 * Math.min(1, (i / count) * 0.6 + random() * 0.45);
    const at: [number, number] = [
      stem.from[0] + (stem.to[0] - stem.from[0]) * part,
      stem.from[1] + (stem.to[1] - stem.from[1]) * part,
    ];
    const side = random() < 0.5 ? -1 : 1;
    const turn =
      ((stem.angle + side * (part > 0.93 ? 0.15 : 0.5 + random() * 0.7)) * 180) / Math.PI;
    const leaf = leaves[Math.floor(random() * leaves.length)]!;
    // What lies below is darker.
    const light = 0.62 + 0.42 * (i / count) + (random() - 0.5) * 0.12;
    layers.push(await laid(leaf, at, long * (0.8 + random() * 0.4), turn, light));
  }
  return cut(layers);
}

/** A branch of a fir: photos of small branches along a stem. They lie with their stem to the right. */
async function firBranch(photos: Leaf[], seed: number) {
  const random = scatter(seed);
  const long = [...photos].sort((a, b) => b.width - a.width).slice(0, 2);
  const upright = await Promise.all(
    long.map(async ({ data }) => {
      const turned = await sharp(data).rotate(90).png().toBuffer({ resolveWithObject: true });
      return { data: turned.data, width: turned.info.width, height: turned.info.height };
    }),
  );
  const layers: OverlayOptions[] = [];
  const pairs = 7;
  for (let i = 0; i < pairs; i++) {
    const up = i / pairs;
    for (const side of [-1, 1]) {
      const at: [number, number] = [SIZE / 2 + (random() - 0.5) * 6, SIZE * (0.97 - up * 0.66)];
      const size = SIZE * (0.52 - up * 0.2) * (0.9 + random() * 0.2);
      layers.push(
        await laid(
          upright[i % 2]!,
          at,
          size,
          side * (56 - up * 20 + random() * 8),
          0.85 + up * 0.3,
        ),
      );
    }
  }
  layers.push(await laid(upright[0]!, [SIZE / 2, SIZE * 0.55], SIZE * 0.52, 0, 1.15));
  const stem = `<svg width="${SIZE}" height="${SIZE}"><path d="M${SIZE / 2} ${SIZE} L${SIZE / 2} ${SIZE * 0.3}" stroke="#4d3b28" stroke-width="8"/></svg>`;
  return cut([{ input: Buffer.from(stem) }, ...layers]);
}

/**
 * Puts the layers together, also those that begin outside of the picture. Then everything empty around the leaves is
 * cut off, with the bare end of the stem: the graphics card works on every point of a picture, also on empty ones.
 */
async function cut(layers: OverlayOptions[]) {
  const edge = SIZE;
  const whole = await sharp({
    create: { width: SIZE * 3, height: SIZE * 3, channels: 4, background: "#00000000" },
  })
    .composite(
      layers.map((layer) => ({
        ...layer,
        left: (layer.left ?? 0) + edge,
        top: (layer.top ?? 0) + edge,
      })),
    )
    .png()
    .toBuffer();
  const { data, info } = await sharp(whole).raw().toBuffer({ resolveWithObject: true });
  const [left, right, rows]: number[][] = [[], [], []];
  for (let y = 0; y < info.height; y++) {
    let [first, last] = [info.width, -1];
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * 4 + 3]! < 100) continue;
      first = Math.min(first, x);
      last = x;
    }
    if (last - first < SIZE / 8) continue;
    left!.push(first);
    right!.push(last);
    rows!.push(y);
  }
  const [x, y] = [Math.min(...left!), rows![0]!];
  const space = 3;
  return sharp(whole)
    .extract({ left: x, top: y, width: Math.max(...right!) - x + 1, height: rows!.at(-1)! - y + 1 })
    .resize(SIZE - space * 2, SIZE - space, { fit: "fill" })
    .extend({ left: space, right: space, top: space, background: "#00000000" })
    .png()
    .toBuffer();
}

/**
 * Gives the empty places the colour of the nearest leaves. Small versions of the picture mix neighbours, and with
 * black between the leaves every tree would have a dark edge.
 */
async function bled(picture: Buffer) {
  const { data, info } = await sharp(picture)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const wide = await sharp(picture)
    .resize(info.width / 16, info.height / 16)
    .blur(3)
    .resize(info.width, info.height)
    .ensureAlpha()
    .raw()
    .toBuffer();
  for (let i = 0; i < data.length; i += 4) {
    const own = data[i + 3]! / 255;
    for (let c = 0; c < 3; c++) {
      data[i + c] = Math.round(data[i + c]! * own + (wide[i + c]! || 60) * (1 - own));
    }
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png()
    .toBuffer();
}

/** A piece of bark as wide as the way around a trunk. */
const bark = (file: string, light: number) =>
  sharp(file)
    .resize(ATLAS.bark, ATLAS.twig, { fit: "cover" })
    .modulate({ brightness: light, saturation: 0.8 })
    .ensureAlpha()
    .png()
    .toBuffer();

/** The whole picture. `from` is the folder of the downloads. */
export async function foliagePicture(from: string): Promise<Buffer> {
  const set = (id: string) => leavesOf(`${from}/ambientcg/${id}`);
  const [oak, beech, fir, laurel] = await Promise.all(
    ["LeafSet016", "LeafSet024", "LeafSet019", "LeafSet022"].map(set),
  );
  const twigs: Record<Twig, Buffer> = {
    oak: await twig(oak!, { count: 120, long: 62, seed: 5 }),
    beech: await twig(beech!, { count: 150, long: 50, seed: 8 }),
    fir: await firBranch(fir!, 12),
    laurel: await twig(laurel!.slice(1), { count: 84, long: 80, seed: 21 }),
  };
  const barks = [
    await bark(`${from}/ambientcg/Bark001/Bark001_1K-JPG_Color.jpg`, 0.95),
    await bark(`${from}/ambientcg/Bark014/Bark014_1K-JPG_Color.jpg`, 0.9),
  ];
  const white = await sharp({
    create: { width: ATLAS.white, height: ATLAS.height, channels: 4, background: "#ffffff" },
  })
    .png()
    .toBuffer();
  const parts = Object.entries(ATLAS.twigs).map(([name, [column, row]]) => ({
    input: twigs[name as Twig],
    left: column * SIZE,
    top: row * SIZE,
  }));
  const whole = await sharp({
    create: { width: ATLAS.width, height: ATLAS.height, channels: 4, background: "#00000000" },
  })
    .composite([
      ...parts,
      ...barks.map((input, row) => ({ input, left: SIZE * 2, top: row * SIZE })),
      { input: white, left: ATLAS.width - ATLAS.white, top: 0 },
    ])
    .png()
    .toBuffer();
  return sharp(await bled(whole))
    .webp({ quality: 82, alphaQuality: 90, exact: true })
    .toBuffer();
}

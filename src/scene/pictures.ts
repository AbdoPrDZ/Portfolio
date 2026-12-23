import { SRGBColorSpace, Texture, TextureLoader } from "three";

export type SharedPicture = {
  texture: Texture;
  /** Settles when the picture is there, or when it is clear that it does not come. */
  loaded: Promise<unknown>;
};

/** A white picture: what needs it then shows its plain colours. */
function white() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, 1, 1);
  return canvas;
}

/** A picture that many surfaces share. It is asked for once, when the first of them needs it. */
export function sharedPicture(address: string): () => SharedPicture {
  let known: SharedPicture | null = null;
  return () => {
    if (known) return known;
    const texture = new Texture();
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    const loaded = new TextureLoader()
      .loadAsync(address)
      .then(({ image }) => image as unknown, white)
      .then((image) => {
        texture.image = image;
        texture.needsUpdate = true;
      });
    known = { texture, loaded };
    return known;
  };
}

/** All twigs and barks: see `foliage/atlas.ts`. */
export const plantPicture = sharedPicture("/assets/textures/plants.webp");
/** The materials of all furniture and street objects: see `building/atlas.ts`. */
export const objectPicture = sharedPicture("/assets/textures/objects.webp");

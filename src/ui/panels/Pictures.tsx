import { mediaFiles, mediaSlots } from "@/content/media";

export const hasPicture = (id: string) => Boolean(mediaFiles[id]);

/** The approved pictures of an exhibit. A place without one stays out of sight. */
export function Pictures({ slots }: { slots: string[] }) {
  const pictures = slots.flatMap((id) => {
    const file = mediaFiles[id];
    const slot = mediaSlots.find((one) => one.id === id);
    return file && slot ? [{ ...slot, ...file }] : [];
  });
  return pictures.map(({ id, sizes, alt, caption }) => {
    const largest = sizes.at(-1)!;
    return (
      <figure key={id} className="mt-6">
        {/* The sizes were made by `npm run media`, so Next.js has nothing left to do. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/${largest.file}`}
          srcSet={sizes.map(({ file, width }) => `/${file} ${width}w`).join(", ")}
          sizes="27rem"
          width={largest.width}
          height={largest.height}
          alt={alt}
          className="h-auto max-w-full border border-white/15"
        />
        <figcaption className="mt-2 text-sm text-mist">{caption}</figcaption>
      </figure>
    );
  });
}

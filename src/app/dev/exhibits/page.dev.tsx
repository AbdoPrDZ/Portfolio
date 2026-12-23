import { Gallery } from "./_parts/Gallery";

/** A place to try out movement, with everything that helps to judge it. Exists only while developing. */
export default function GalleryPage() {
  return (
    <main className="relative h-dvh overflow-hidden">
      <h1 className="sr-only">Gallery</h1>
      <Gallery />
    </main>
  );
}

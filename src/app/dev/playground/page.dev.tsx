import { Playground } from "./_parts/Playground";

/** A place to try out movement, with everything that helps to judge it. Exists only while developing. */
export default function PlaygroundPage() {
  return (
    <main className="relative h-dvh overflow-hidden">
      <h1 className="sr-only">Playground</h1>
      <Playground />
    </main>
  );
}

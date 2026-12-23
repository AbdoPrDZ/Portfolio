import { ListeningRoom } from "./_parts/ListeningRoom";

/** Every sound on its own, and the engine at any turns. Exists only while developing. */
export default function SoundPage() {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="text-2xl font-semibold">Listening room</h1>
      <ListeningRoom />
    </main>
  );
}

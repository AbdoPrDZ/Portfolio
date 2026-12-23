import { CityTry } from "./_parts/CityTry";

/** The whole city, with everything that helps to judge it. Exists only while developing. */
export default function CityTryPage() {
  return (
    <main className="relative h-dvh overflow-hidden">
      <h1 className="sr-only">Try the city</h1>
      <CityTry />
    </main>
  );
}

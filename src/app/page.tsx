import Link from "next/link";
import { Skyline } from "@/ui/Skyline";

export default function HomePage() {
  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center overflow-hidden bg-linear-to-b from-deep via-navy to-[#173056] px-6 pt-[16vh] pb-[48vh] text-center">
      <p className="font-mono text-sm tracking-[0.3em] text-cyan uppercase">AbdoPrDZ</p>
      <h1 className="mt-4 text-6xl font-semibold tracking-tight sm:text-8xl">Pr&rsquo;s Land</h1>
      <p className="mt-5 max-w-xl text-lg text-balance text-mist">
        A portfolio you can walk through. The city is being built: its first tower is open, and a
        robot is waiting inside.
      </p>
      <nav aria-label="Choose a view" className="mt-9 flex flex-wrap justify-center gap-4">
        <Link href="/city" className="button-primary">
          Enter the city
        </Link>
        <Link href="/portfolio" className="button-quiet">
          Normal portfolio
        </Link>
      </nav>
      <div className="-z-10">
        <Skyline />
      </div>
    </main>
  );
}

import Link from "next/link";
import { pages } from "@/content/pages";

const { menu, skip, city } = pages.portfolio;

export default function PortfolioLayout({ children }: LayoutProps<"/portfolio">) {
  return (
    <>
      <a
        href="#content"
        className="fixed top-3 left-3 z-20 -translate-y-20 rounded-full bg-white px-5 py-3 font-medium text-navy focus:translate-y-0"
      >
        {skip}
      </a>
      <header className="sticky top-0 z-10 border-b border-white/10 bg-navy/95">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-5 py-2 sm:px-8">
          <Link href="/" className="py-2 font-semibold tracking-tight hover:text-cyan">
            Pr&rsquo;s Land
          </Link>
          <nav aria-label="Main" className="flex flex-wrap gap-x-5 text-sm text-mist sm:gap-x-7">
            {Object.entries(menu).map(([id, label]) => (
              <Link key={id} href={`/portfolio#${id}`} className="py-2.5 hover:text-white">
                {label}
              </Link>
            ))}
            <Link href="/city" className="hidden py-2.5 text-cyan hover:text-white sm:block">
              {city}
            </Link>
          </nav>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <footer className="border-t border-white/10">
        <div className="mx-auto max-w-6xl px-5 py-6 text-sm text-mist sm:px-8">
          <Link href="/credits" className="text-link">
            {pages.credits.title}
          </Link>
        </div>
      </footer>
    </>
  );
}

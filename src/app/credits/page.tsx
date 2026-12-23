import type { Metadata } from "next";
import Link from "next/link";
import { assets } from "@/content/assets";
import { pages } from "@/content/pages";

const words = pages.credits;

export const metadata: Metadata = { title: words.title };

export default function CreditsPage() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-16 sm:px-8 sm:py-24">
      <nav aria-label="Main" className="flex gap-6 text-sm">
        <Link href="/" className="text-link">
          Pr&rsquo;s Land
        </Link>
        <Link href="/portfolio" className="text-link">
          {pages.portfolio.title}
        </Link>
        <Link href="/city" className="text-link">
          {pages.portfolio.city}
        </Link>
      </nav>
      <h1 className="mt-12 text-5xl font-semibold tracking-tight">{words.title}</h1>
      <p className="mt-5 max-w-2xl text-lg text-pretty text-mist">{words.introduction}</p>

      <div className="mt-12 overflow-x-auto" tabIndex={0} role="region" aria-label={words.what}>
        <table className="w-full min-w-2xl text-left">
          <thead className="text-sm text-mist">
            <tr>
              {[words.what, words.author, words.licence, words.changes].map((label) => (
                <th key={label} scope="col" className="py-3 pr-6 font-medium">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {assets.map(({ name, file, source, author, licence, terms, changes }) => (
              <tr key={file} className="border-t border-white/10 align-top">
                <th scope="row" className="py-4 pr-6 font-normal">
                  <a href={source} className="text-link">
                    {name ?? file}
                  </a>
                </th>
                <td className="py-4 pr-6">{author}</td>
                <td className="py-4 pr-6">
                  {terms ? (
                    <a href={terms} className="text-link">
                      {licence}
                    </a>
                  ) : (
                    licence
                  )}
                </td>
                <td className="py-4 text-mist">{changes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-12 max-w-2xl text-pretty text-mist">{words.code}</p>
      <p className="mt-3 max-w-2xl text-pretty text-mist">{words.projects}</p>
    </main>
  );
}

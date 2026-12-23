/** Something that may not be published. `what` is safe to print, `name` is not. */
export type Blocked = { what: string; name: string };
export type Found = { what: string; name: string; count: number };

const SEPARATORS = "[\\s_.-]*";
const same = (name: string) => name.toLowerCase().replace(/[\s_.-]+/g, "");
const escape = (part: string) => part.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");

/** Undoes the ways in which HTML, JavaScript and addresses hide a letter or a space. */
function readable(text: string) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/\\u([0-9a-f]{4})/gi, (_, code: string) => String.fromCharCode(parseInt(code, 16)))
    .replace(/%([2-7][0-9a-f])/gi, (_, code: string) => String.fromCharCode(parseInt(code, 16)))
    .replace(/\\[nrt]|&nbsp;/g, " ");
}

/**
 * Finds blocked names, however their parts are joined: `My-App`, `my_app`, `MyApp`. At each place the
 * longest known name counts, so an approved "App Lite" is not reported as a blocked "App", and a blocked
 * "App Lite Server" is not mistaken for the approved "App Lite".
 */
export function findNames(text: string, blocked: Blocked[], approved: string[]): Found[] {
  const allowed = new Set(approved.map(same));
  const known = new Map<string, Blocked | null>(approved.map((name) => [same(name), null]));
  for (const entry of blocked) {
    if (!allowed.has(same(entry.name))) known.set(same(entry.name), entry);
  }

  const all = [...approved, ...blocked.map(({ name }) => name)].filter((name) => same(name));
  if (!all.length) return [];
  const pattern = all
    .sort((a, b) => same(b).length - same(a).length)
    .map((name) =>
      name
        .split(/[\s_.-]+/)
        .filter(Boolean)
        .map(escape)
        .join(SEPARATORS),
    )
    .join("|");
  const names = new RegExp(`(?<![A-Za-z0-9])(?:${pattern})(?![A-Za-z0-9])`, "gi");

  const found = new Map<string, Found>();
  for (const [match] of readable(text).matchAll(names)) {
    const entry = known.get(same(match));
    if (!entry) continue;
    const before = found.get(entry.name);
    found.set(entry.name, { ...entry, count: (before?.count ?? 0) + 1 });
  }
  return [...found.values()];
}

/** Finds an email address or a phone number, also when the number is written with spaces or dashes. */
export function findContact(text: string, contact: { emails: string[]; phones: string[] }) {
  const plain = readable(text);
  const found: string[] = [];
  if (contact.emails.some((email) => plain.toLowerCase().includes(email.toLowerCase()))) {
    found.push("an email address");
  }
  const written = contact.phones.map((phone) =>
    // The last nine digits are the same with and without the country code.
    phone.replace(/\D/g, "").slice(-9).split("").join("[\\s().-]*"),
  );
  if (
    written.some((digits) =>
      new RegExp(`(?<!\\d)(?:\\+?\\d{1,4}[\\s().-]*)?${digits}(?!\\d)`).test(plain),
    )
  ) {
    found.push("a phone number");
  }
  return found;
}

/** Repositories of `owner` that a text links to. */
export function linkedRepositories(text: string, owner: string) {
  const links = readable(text).matchAll(
    new RegExp(`github\\.com/${escape(owner)}/([A-Za-z0-9_.-]+)`, "gi"),
  );
  return [...new Set([...links].map(([, name]) => name!.replace(/\.git$|\.$/, "")))];
}

export type ReviewRow = {
  number: string;
  project: string;
  repositories: string[];
  decision: "show" | "limited" | "hidden";
};

/** Reads the owner's review. A row without a clear decision counts as hidden. */
export function readReview(markdown: string): ReviewRow[] {
  return markdown.split("\n").flatMap((line) => {
    if (!/^\|\s*\d+\s*\|/.test(line)) return [];
    const cells = line.trim().slice(1, -1).split("|");
    const [number = "", project = "", repositories = ""] = cells.map((cell) => cell.trim());
    const decided = cells.at(-1)!.trim().toLowerCase();
    return [
      {
        number,
        project,
        repositories: [...repositories.matchAll(/`([^`]+)`/g)]
          .map(([, name]) => name!)
          .filter((name) => /[A-Za-z]/.test(name)),
        decision: /^show\b/.test(decided)
          ? "show"
          : /^limited\b/.test(decided)
            ? "limited"
            : "hidden",
      },
    ];
  });
}

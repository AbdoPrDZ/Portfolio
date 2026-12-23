import { describe, expect, it } from "vitest";
import { findContact, findNames, linkedRepositories, readReview } from "../../scripts/lib/names";

// Every name, address and number in this file is invented.
const blocked = [
  { what: "a hidden project", name: "Moon-Base" },
  { what: "a private repository", name: "harbour_lite_server" },
  { what: "a client", name: "Acme Works" },
];
const approved = ["Harbour Lite", "Moon-Base-Mini"];
const names = (text: string) => findNames(text, blocked, approved).map(({ name }) => name);

describe("private names", () => {
  it.each([
    "Moon-Base",
    "moon base",
    "MOON_BASE",
    "github.com/somebody/moonbase",
    '{"text":"\\nMoon-Base"}',
    "Moon&#x2D;Base",
    "Moon%20Base",
    "Moon\\u002DBase",
  ])("finds one in %s", (text) => {
    expect(names(text)).toEqual(["Moon-Base"]);
  });

  it("does not report an approved name that begins like a hidden one", () => {
    expect(names("Moon-Base-Mini and moon base mini")).toEqual([]);
  });

  it("reports a private name that begins like an approved one", () => {
    expect(names("Harbour Lite")).toEqual([]);
    expect(names("Harbour Lite and harbour-lite-server")).toEqual(["harbour_lite_server"]);
  });

  it("ignores a name inside a longer word", () => {
    expect(names("honeymoonbase, moonbases, AcmeWorkshop")).toEqual([]);
  });

  it("counts, and names what was found", () => {
    expect(findNames("Acme Works, ACME works", blocked, approved)).toEqual([
      { what: "a client", name: "Acme Works", count: 2 },
    ]);
  });

  it("lets an approval win when both lists have the same name", () => {
    expect(findNames("Harbour Lite", [{ what: "x", name: "harbour-lite" }], approved)).toEqual([]);
  });
});

describe("contact details", () => {
  const contact = { emails: ["someone@example.com"], phones: ["+999 555 01 23 45"] };
  it.each([
    ["Write to Someone@Example.com", "an email address"],
    ["someone&#64;example.com", "an email address"],
    ["+999 555 01 23 45", "a phone number"],
    ["0555-01-23-45", "a phone number"],
    ["tel:+999555012345", "a phone number"],
  ])("finds one in %s", (text, what) => {
    expect(findContact(text, contact)).toEqual([what]);
  });

  it("is not confused by other addresses and numbers", () => {
    expect(findContact("other@example.com 0.55501234567, 15550123459", contact)).toEqual([]);
  });
});

it("lists the repositories that a text links to", () => {
  const text =
    'href="https://github.com/Owner/one" https://github.com/owner/two.git) github.com/else/x';
  expect(linkedRepositories(text, "Owner")).toEqual(["one", "two"]);
});

it("reads a review, and treats a row without a decision as hidden", () => {
  const review = readReview(
    [
      "| # | Project | Repositories | Access | About | Proposed | Decided |",
      "|---|---|---|---|---|---|---|",
      "| 1 | Tower | `tower`, `tower-app` | public | A | Show | Show (2026-12-22) |",
      "| 2 | Bridge | `bridge` | private | B | Show | Limited (2026-12-22) |",
      "| 3 | Cellar | - | no repo | C | Show |  |",
      "| 4 | Attic | `attic` | public | D | Show | Hide (2026-12-22) |",
    ].join("\n"),
  );
  expect(review.map(({ project, decision }) => [project, decision])).toEqual([
    ["Tower", "show"],
    ["Bridge", "limited"],
    ["Cellar", "hidden"],
    ["Attic", "hidden"],
  ]);
  expect(review[0]!.repositories).toEqual(["tower", "tower-app"]);
});

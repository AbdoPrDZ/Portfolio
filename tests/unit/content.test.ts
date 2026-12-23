import { describe, expect, it } from "vitest";
import { career } from "@/content/career";
import { fields } from "@/content/fields";
import { mediaFiles, mediaSlots } from "@/content/media";
import { profile } from "@/content/profile";
import { projects } from "@/content/projects";
import type { MediaFile } from "@/content/schema";
import { skills } from "@/content/skills";
import { findContentProblems, type Content } from "../../scripts/lib/content-rules";

const limited = {
  id: "bridge",
  name: "Bridge",
  summary: "A bridge.",
  field: "enterprise",
  visibility: "limited",
};
const shown = {
  id: "tower",
  name: "Tower",
  summary: "A tower.",
  field: "enterprise",
  visibility: "show",
  lead: false,
  stack: ["Stone"],
  origin: "own",
  sections: [{ title: "What it does", text: "It stands." }],
  links: [{ label: "Tower", url: "https://example.com/tower" }],
  credits: [],
};
const file: MediaFile = {
  sizes: [{ file: "media/tower/top-640.webp", width: 640, height: 400 }],
  alt: "The top of the tower.",
  checked: "2026-12-22",
  sha256: "a".repeat(64),
};
const valid = {
  projects: [shown, limited],
  fields: [{ id: "enterprise", name: "Enterprise", short: "Enterprise", summary: "Business." }],
  skills: [{ name: "Masonry", group: "Languages", evidence: ["tower"] }],
  career: [{ id: "first", kind: "work", title: "Builder", from: "2019", points: [] }],
  profile,
  assets: [
    {
      file: "assets/tree.glb",
      source: "https://example.com/tree",
      author: "A. Author",
      licence: "CC0",
      date: "2026-12-22",
      changes: "None",
    },
  ],
  mediaSlots: [{ id: "tower/top", record: "tower", kind: "picture", caption: "The top" }],
  mediaFiles: { "tower/top": file },
};
const onDisk = { assets: ["assets/tree.glb"], media: ["media/tower/top-640.webp"] };

const problems = (change: Partial<Record<keyof Content, unknown>> = {}, files = onDisk) =>
  findContentProblems({ ...valid, ...change } as Content, files);

describe("content rules", () => {
  it("accepts correct content", () => {
    expect(problems()).toEqual([]);
  });

  it.each([
    ["a stack", { stack: ["Lua"] }],
    ["sections", { sections: shown.sections }],
    ["links", { links: shown.links }],
    ["media", { media: ["bridge/plan"] }],
    ["credits", { credits: [] }],
    ["years", { years: { from: 2024 } }],
  ])("refuses a limited project with %s", (_, extra) => {
    const found = problems({ projects: [shown, { ...limited, ...extra }] });
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("project bridge");
  });

  it.each([
    ["no visibility", { visibility: undefined }, "visibility"],
    ["a visibility that does not exist", { visibility: "hidden" }, "visibility"],
    ["a maturity that does not exist", { maturity: "perfect" }, "maturity"],
    ["other people's work and no credit", { origin: "builds on others" }, "needs a credit"],
    ["no word about whose work it is", { origin: undefined }, "origin"],
    ["an insecure link", { links: [{ label: "x", url: "http://example.com" }] }, "links"],
    ["an empty section", { sections: [{ title: "Empty" }] }, "needs text or points"],
    ["a source in its text", { summary: "A tower, see CV-A." }, "names a source"],
    ["a path into the private folder", { summary: "See private/notes.md" }, "names a source"],
    ["an unknown property", { client: "Somebody" }, "client"],
  ])("refuses a project with %s", (_, change, message) => {
    const found = problems({ projects: [{ ...shown, ...change }, limited] });
    expect(found.join("\n")).toContain(message);
  });

  it("accepts other people's work with a credit", () => {
    const project = {
      ...shown,
      origin: "builds on others",
      credits: [{ name: "A. Mason", work: "Laid the first stone" }],
    };
    expect(problems({ projects: [project, limited] })).toEqual([]);
  });

  it("refuses coursework that is not labelled as learning", () => {
    const course = { ...shown, field: "learning" };
    expect(problems({ projects: [course, limited] })).toEqual([
      'project tower: coursework must be labelled "learning project"',
    ]);
    const labelled = { ...course, maturity: "learning project" };
    expect(problems({ projects: [labelled, limited] })).toEqual([]);
  });

  it("refuses the same id twice", () => {
    expect(problems({ projects: [shown, shown, limited] })).toEqual([
      "project tower: exists twice",
    ]);
  });

  it.each(["bridge", "nothing"])("refuses %s as evidence for a skill", (id) => {
    const skill = { ...valid.skills[0], evidence: [id] };
    expect(problems({ skills: [skill] })).toEqual([
      `skill Masonry: "${id}" is not a project shown in full`,
    ]);
  });

  it("refuses a picture of a limited project", () => {
    const slot = { ...valid.mediaSlots[0], record: "bridge" };
    expect(problems({ mediaSlots: [slot] })).toHaveLength(1);
  });

  it("accepts an empty place, and refuses a file without a description or a check", () => {
    expect(problems({ mediaFiles: {} }, { ...onDisk, media: [] })).toEqual([]);
    expect(problems({ mediaFiles: { "tower/top": { ...file, alt: "" } } })).toHaveLength(1);
    expect(problems({ mediaFiles: { "tower/top": { ...file, checked: undefined } } })).toHaveLength(
      1,
    );
  });

  it("refuses published files that nobody approved or recorded", () => {
    expect(problems({}, { ...onDisk, media: [...onDisk.media, "media/tower/secret.png"] })).toEqual(
      ["public/media/tower/secret.png: was never approved"],
    );
    expect(problems({}, { ...onDisk, media: [] })).toEqual([
      "media files: public/media/tower/top-640.webp is missing",
    ]);
    expect(problems({}, { ...onDisk, assets: [...onDisk.assets, "assets/car.glb"] })).toEqual([
      "public/assets/car.glb: has no source and licence",
    ]);
  });
});

describe("the real content", () => {
  it("has every approved project once", () => {
    expect(projects).toHaveLength(39);
    expect(projects.filter(({ visibility }) => visibility === "show")).toHaveLength(25);
    expect(projects.filter(({ visibility }) => visibility === "limited")).toHaveLength(14);
  });

  it("uses every field, and at most one leading project in each", () => {
    for (const { id } of fields) {
      const inField = projects.filter(({ field }) => field === id);
      expect(inField.length, id).toBeGreaterThan(0);
      const leading = inField.filter((project) => project.visibility === "show" && project.lead);
      expect(leading.length, id).toBeLessThan(2);
    }
  });

  it("offers only the approved ways to make contact", () => {
    expect(profile.links.map(({ label }) => label)).toEqual(["LinkedIn", "GitHub"]);
    expect(JSON.stringify([profile, career, skills, projects])).not.toContain("@");
  });

  it("describes every filled place", () => {
    for (const [id, filled] of Object.entries(mediaFiles)) {
      expect(filled!.alt.length, id).toBeGreaterThan(20);
      expect(mediaSlots.some((slot) => slot.id === id)).toBe(true);
    }
  });
});

import type { ExhibitContent } from "@/city/exhibits";
import { EXHIBIT_TYPES } from "@/city/schema";
import type { Show, Sketch } from "@/content/schema";

// Example data for every type of exhibit: once with as little as it can have, once with as much. The words
// are about nothing real, so nobody can take them for a project.

const words = "Example text without meaning that shows how much room there is on this board. ";
/** A text of nearly the length that is allowed, which ends with a whole word. */
const long = (length: number) =>
  words
    .repeat(Math.ceil(length / words.length))
    .slice(0, length + 1)
    .replace(/\s+\S*$/, "");
const many = <T>(count: number, make: (i: number) => T) =>
  Array.from({ length: count }, (_, i) => make(i));
/** Names of 33 and of 43 letters. */
const name = (i: number) => `${i + 1}. A long name for some example`;
const longName = (i: number) => `${i + 1}. A choice with quite a long name in it`;

const small: Sketch = { rows: [["Title"], ["Content"]] };
const large: Sketch = {
  rows: [
    ["Menu", "Title of the page"],
    ["First number", "Second number", "Third number", "Fourth number"],
    ["List of all things", "Details of one thing"],
    ["Earlier", "Later"],
  ],
  tall: 2,
};

/** The track of the car is as large as the whole hall. It is only in the city. */
type Shown = Exclude<Show["type"], "autonomous-car">;

const least: Record<Shown, Show> = {
  "story-wall": { type: "story-wall", panels: [{ title: "One", text: "A single panel." }] },
  screen: { type: "screen", views: [{ title: "One page", text: "Its use.", sketch: small }] },
  "object-with-callouts": {
    type: "object-with-callouts",
    object: "computer",
    callouts: [{ at: [0, 0.95, -0.1], title: "Screen", text: "Shows the answer." }],
  },
  "layer-model": {
    type: "layer-model",
    layers: [
      { title: "Below", text: "Carries the rest." },
      { title: "Above", text: "Is what people see." },
    ],
  },
  "flow-line": {
    type: "flow-line",
    travels: "A letter",
    stations: ["Write", "Send", "Read"].map((title) => ({ title, text: "One step." })),
  },
  switchboard: {
    type: "switchboard",
    choose: "one",
    nothing: "Choose one.",
    options: [
      { title: "Day", result: "It is bright." },
      { title: "Night", result: "It is dark." },
    ],
  },
  checkpoint: {
    type: "checkpoint",
    rules: ["Only round things pass."],
    requests: [
      { title: "A ball", passes: true, yes: "It is round." },
      { title: "A box", passes: false, no: "It has corners." },
    ],
  },
  comparison: {
    type: "comparison",
    sides: [
      { title: "Before", points: ["By hand."] },
      { title: "After", points: ["By itself."] },
    ],
  },
  timeline: {
    type: "timeline",
    points: [
      { when: "First", title: "A start", text: "Something begins." },
      { when: "Then", title: "An end", text: "Something is done." },
    ],
  },
  "decision-wall": {
    type: "decision-wall",
    options: [
      { title: "This way", text: "Short." },
      { title: "That way", text: "Safe." },
    ],
    chosen: 1,
    reason: "Safe matters more here.",
  },
  "code-wall": {
    type: "code-wall",
    samples: [
      {
        title: "Hello",
        language: "Example",
        source: "Written for this gallery",
        code: 'print("Hello")',
        marks: [1],
        note: "One line.",
      },
    ],
  },
  "module-install": {
    type: "module-install",
    core: { tables: ["things"], menus: [{ title: "Home", place: 1 }] },
    modules: [
      { name: "one", text: "Only a menu.", menus: [{ title: "One", place: 2 }] },
      { name: "two", text: "Only data.", rows: [{ table: "things", count: 1 }] },
    ],
  },
};

const most: Record<Shown, Show> = {
  "story-wall": {
    type: "story-wall",
    panels: many(4, (i) => ({ title: name(i), text: long(140) })),
  },
  screen: {
    type: "screen",
    views: many(6, (i) => ({
      title: name(i),
      text: long(110),
      sketch: { ...large, mirrored: i % 2 === 1 },
    })),
  },
  "object-with-callouts": {
    type: "object-with-callouts",
    object: "blocks",
    callouts: many(8, (i) => ({
      at: [Math.sin(i * 0.8) * 0.7, 0.3 + (i % 3) * 0.4, Math.cos(i * 0.8) * 0.6],
      title: name(i),
      text: long(90),
    })),
  },
  "layer-model": {
    type: "layer-model",
    layers: many(6, (i) => ({ title: name(i), text: long(90) })),
    passes: { up: "Answers", down: "Questions" },
  },
  "flow-line": {
    type: "flow-line",
    travels: "An example",
    loop: true,
    stations: many(6, (i) => ({ title: `Long station name ${i + 1}`, text: long(110) })),
  },
  switchboard: {
    type: "switchboard",
    choose: "many",
    nothing: long(110),
    options: many(12, (i) => ({
      title: name(i),
      result: long(110),
      ...(i === 1 && { needs: [0] }),
    })),
  },
  checkpoint: {
    type: "checkpoint",
    rules: [
      "The first rule of the example, with a few more words.",
      "A second rule that is about something else.",
    ],
    limits: [
      { title: "First limit", unit: "units", values: [10, 20, 30, 40, 50], start: 2 },
      { title: "Second limit", unit: "units", values: [100, 200], start: 0 },
    ],
    requests: many(5, (i) => ({
      title: `${i + 1}. An example request`,
      amounts: [i * 12, i * 40],
      yes: long(110),
      no: long(110),
    })),
  },
  comparison: {
    type: "comparison",
    sides: many(3, (i) => ({
      title: name(i),
      points:
        i === 1
          ? many(4, (k) => `${k + 1}. A point that is as long as a point can be, or nearly`)
          : ["A short first point", "And a second one beside it"],
      ...(i !== 1 && {
        sketch: {
          rows: [
            ["Menu", "Title"],
            ["One", "Two", "Three"],
            ["List", "Details"],
          ],
          mirrored: i === 2,
        },
      }),
    })),
  },
  timeline: {
    type: "timeline",
    points: many(8, (i) => ({ when: `Year ${2019 + i}`, title: name(i), text: long(110) })),
  },
  "decision-wall": {
    type: "decision-wall",
    options: many(3, (i) => ({ title: longName(i), text: long(90) })),
    chosen: 0,
    reason: long(200),
  },
  "code-wall": {
    type: "code-wall",
    samples: many(4, (i) => ({
      title: name(i),
      language: "Example",
      source: "Written for this gallery",
      code: many(12, (line) =>
        `${line % 3 ? "  " : ""}step_${line}(first, second)`.padEnd(62, "."),
      ).join("\n"),
      marks: [2, 5, 6],
      note: long(110),
    })),
  },
  "module-install": {
    type: "module-install",
    core: {
      tables: many(4, (i) => `ex_things_${i + 1}`),
      menus: many(3, (i) => ({ title: `Menu number${i + 1}`, place: i * 40 })),
    },
    modules: many(4, (i) => ({
      name: `long_example_${i + 1}`,
      text: long(60),
      ...(i > 0 && { needs: many(i, (k) => k) }),
      ...(i < 3 && {
        tables: [
          {
            name: `example_table_${i + 1}`,
            columns: many(8, (k) => `long_column__${k + 1}`),
          },
        ],
      }),
      ...(i === 3
        ? { rows: many(2, (k) => ({ table: `ex_things_${k + 1}`, count: 1234 })) }
        : {
            page: { title: `Page number ${i + 1}`, columns: many(5, (k) => `Column no. ${k + 1}`) },
          }),
      ...(i === 1 && {
        menus: [
          { title: "Sample menu 1", place: 50, items: many(3, (k) => `Menu entry ${k + 1}`) },
        ],
      }),
    })),
  },
};

export type Example = { id: string; content: ExhibitContent };

const example = (
  id: string,
  content: Partial<ExhibitContent> & Pick<ExhibitContent, "type">,
): Example => ({
  id,
  content: {
    title: id,
    text: "",
    basis: "concept",
    limited: false,
    projects: [],
    media: [],
    ...content,
  },
});

/** Three of each type: empty as for a limited project, with little, and with a lot. */
export const examples: Example[][] = [...EXHIBIT_TYPES, "module-install" as const].map((type) => [
  example(`${type}, plain`, { type, limited: true, text: "Only a name and one sentence." }),
  example(`${type}, least`, {
    type,
    show: least[type],
    text: "A short text.",
    basis: "simulation",
  }),
  example(`${type}, most`, {
    type,
    title: `${type}, most: a title as long as titles can be`.slice(0, 50),
    show: most[type],
    text: long(type === "module-install" ? 100 : 190),
    basis: "real data",
  }),
]);

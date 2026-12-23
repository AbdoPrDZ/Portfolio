import { z } from "zod";
import { SITUATIONS } from "../sim/exhibits/car.ts";
import { DISTRICT_IDS } from "../city/schema.ts";

// The shape of everything a visitor can read. Records are plain data: they are checked by
// `npm run check:content` before each build, so this file never reaches a visitor's browser.
// Objects are strict. A limited project with a stack is an error, not a stack that is quietly dropped.

const text = z.string().trim().min(1);
const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use lower case words joined by -");
const day = z.iso.date();
const year = z.int().min(2019).max(2100);
const month = z.string().regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/, "use YYYY or YYYY-MM");
const url = z.url({ protocol: /^https$/ });

export const FIELD_IDS = [
  "enterprise",
  "ai",
  "mobile",
  "robotics",
  "open-source",
  "backend",
  "early",
  "learning",
] as const;

export const fieldSchema = z.strictObject({
  id: z.enum(FIELD_IDS),
  name: text,
  /** For places with little room, such as the skyline. */
  short: text.max(14),
  summary: text,
});

export const maturitySchema = z.enum([
  "released",
  "in development",
  "research",
  "learning project",
]);

export const linkSchema = z.strictObject({
  label: text,
  url,
  licence: text.optional(),
  /** It leads to the running project, and not to its code. */
  demo: z.literal(true).optional(),
});

/** Other people's work that a project builds on. */
export const creditSchema = z.strictObject({ name: text, work: text, url: url.optional() });

export const sectionSchema = z
  .strictObject({
    title: text,
    text: text.optional(),
    points: z
      .array(z.strictObject({ title: text.optional(), text }))
      .min(1)
      .optional(),
  })
  .refine((section) => section.text || section.points, "a section needs text or points");

const everyProject = {
  id,
  name: text,
  summary: text.max(170),
  field: z.enum(FIELD_IDS),
  /** Left out when nobody has said it. Never guessed. */
  maturity: maturitySchema.optional(),
};

/** Only the name and a general description. */
export const limitedProjectSchema = z.strictObject({
  ...everyProject,
  visibility: z.literal("limited"),
});

export const shownProjectSchema = z
  .strictObject({
    ...everyProject,
    visibility: z.literal("show"),
    lead: z.boolean(),
    years: z.strictObject({ from: year, to: year.optional() }).optional(),
    stack: z.array(text).min(1),
    /** Whether the project continues or includes other people's work, which then needs a credit. */
    origin: z.enum(["own", "builds on others"]),
    sections: z.array(sectionSchema),
    links: z.array(linkSchema),
    credits: z.array(creditSchema),
  })
  .refine((project) => project.origin === "own" || project.credits.length > 0, {
    message: "a project that builds on others needs a credit",
    path: ["credits"],
  });

export const projectSchema = z.discriminatedUnion("visibility", [
  shownProjectSchema,
  limitedProjectSchema,
]);

export const SKILL_GROUPS = [
  "Languages",
  "ERP",
  "Backend",
  "Real-time",
  "Frontend",
  "Mobile",
  "AI and machine learning",
  "Computer vision",
  "Robotics and electronics",
  "Infrastructure",
  "Databases",
  "Learning now",
] as const;

export const skillSchema = z.strictObject({
  name: text,
  group: z.enum(SKILL_GROUPS),
  /** Projects shown in full that prove the skill. Empty when no public project does. */
  evidence: z.array(id),
});

export const careerEntrySchema = z.strictObject({
  id,
  kind: z.enum(["work", "education"]),
  title: text,
  organization: text.optional(),
  place: text.optional(),
  from: month.optional(),
  /** Left out while it continues, or when there is no date at all. */
  to: month.optional(),
  points: z.array(text),
});

export const profileSchema = z.strictObject({
  name: text,
  handle: text,
  titles: z.array(text).min(1),
  tagline: text,
  introduction: text,
  country: text,
  timeZone: text,
  languages: z.array(z.strictObject({ name: text, level: text })).min(1),
  /** The approved ways to make contact. */
  links: z.array(linkSchema).min(1),
});

const slotId = z.string().regex(/^[a-z0-9-]+\/[a-z0-9-]+$/, "use <folder>/<name>");

/** A prepared place for one picture or recording. Without a file it is normal, and stays out of sight. */
export const mediaSlotSchema = z.strictObject({
  id: slotId,
  record: id,
  kind: z.enum(["picture", "recording"]),
  caption: text,
});

/** What `npm run media` writes when a file was looked at and approved. */
export const mediaFileSchema = z.strictObject({
  sizes: z
    .array(z.strictObject({ file: text, width: z.int().min(1), height: z.int().min(1) }))
    .min(1),
  alt: text,
  checked: day,
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});

export const mediaFilesSchema = z.record(slotId, mediaFileSchema);

/** The source of every font, 3D object, texture and sound. */
export const assetSchema = z.strictObject({
  /** What visitors read on the credits page. Without it, they read the file. */
  name: text.optional(),
  file: text,
  source: url,
  author: text,
  licence: text,
  /** The text of the licence, for one that asks for a link to it. */
  terms: url.optional(),
  date: day,
  changes: text,
});

/**
 * What a visitor finds at an exhibit. An exhibit about a limited project has no text of its own: it shows
 * the name and the summary of that project, and nothing else.
 */
export const exhibitTextSchema = z
  .strictObject({
    title: text.max(50),
    text: text.max(190),
    /** What its type needs to be more than a title and a text. */
    show: z.lazy(() => showSchema).optional(),
  })
  .refine(({ text, show }) => show?.type !== "module-install" || text.length <= 100, {
    path: ["text"],
    error: "there is room for only 100 letters beside a database",
  });

const name = text.max(34);
/**
 * These lengths are what fits on the boards in letters that can be read from where people stand. The gallery
 * of exhibits shows every type with texts of the full length, and a browser test checks that they fit.
 */
const short = text.max(110);
const place = z.int().min(0);

/** A drawing of a page or a thing as rows of named areas. `tall` is the row that takes the free height. */
export const sketchSchema = z.strictObject({
  rows: z
    .array(z.array(text.max(22)).min(1).max(5))
    .min(1)
    .max(6),
  tall: place.optional(),
  /** From right to left, as in Arabic. */
  mirrored: z.boolean().optional(),
});

/** An entry of a menu. The one with the lowest `place` comes first. */
const menuSchema = z.strictObject({
  title: text.max(13),
  place,
  items: z.array(text.max(14)).min(1).max(3).optional(),
});

export const EXHIBIT_OBJECTS = ["computer", "blocks", "city", "car"] as const;
/** The parts of a circuit that stand as large things on a flow line. */
export const CIRCUIT_PARTS = ["source", "resistor", "coil", "capacitor"] as const;

export const showSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("autonomous-car"),
    /** The ways to set up the track: what each is called, and what happens there. */
    situations: z.record(
      z.enum(SITUATIONS),
      z.strictObject({ title: text.max(16), text: text.max(150) }),
    ),
  }),
  z.strictObject({
    type: z.literal("story-wall"),
    panels: z
      .array(z.strictObject({ title: name, text: text.max(140) }))
      .min(1)
      .max(4),
  }),
  z.strictObject({
    type: z.literal("screen"),
    /** One for each place for a picture, in the same order. The drawing is shown until there is one. */
    views: z
      .array(z.strictObject({ title: name, text: short, sketch: sketchSchema }))
      .min(1)
      .max(6),
  }),
  z.strictObject({
    type: z.literal("object-with-callouts"),
    object: z.enum(EXHIBIT_OBJECTS),
    /** `at` is a place on the object, in metres from the middle of its stand. */
    callouts: z
      .array(
        z.strictObject({
          at: z.tuple([z.number(), z.number(), z.number()]),
          title: name,
          text: text.max(90),
          /** Choosing it lights the way to this district. */
          leads: z.enum(DISTRICT_IDS).optional(),
        }),
      )
      .min(1)
      .max(8),
  }),
  z.strictObject({
    type: z.literal("layer-model"),
    /** From the lowest to the highest. */
    layers: z
      .array(z.strictObject({ title: name, text: text.max(90) }))
      .min(2)
      .max(6),
    /** What travels between the layers. */
    passes: z.strictObject({ up: name, down: name }).optional(),
  }),
  z.strictObject({
    type: z.literal("flow-line"),
    /** What travels. */
    travels: name,
    stations: z
      .array(
        z.strictObject({
          title: text.max(20),
          text: short,
          /** The station is a part of a circuit. It needs a large exhibit, and then all stations are parts. */
          part: z.enum(CIRCUIT_PARTS).optional(),
        }),
      )
      .min(3)
      .max(6)
      .refine((all) => new Set(all.map(({ part }) => !part)).size === 1, {
        message: "either every station is a part of the circuit, or none",
      }),
    /** After the last station it goes on with the first. */
    loop: z.boolean().optional(),
  }),
  z.strictObject({
    type: z.literal("switchboard"),
    choose: z.enum(["one", "many"]),
    /** `needs` are the options that have to be on first. */
    options: z
      .array(
        z.strictObject({ title: name, result: short, needs: z.array(place).min(1).optional() }),
      )
      .min(2)
      .max(12),
    /** What the board says while nothing is on. */
    nothing: short,
  }),
  z.strictObject({
    type: z.literal("checkpoint"),
    /** Together with the limits at most four. */
    rules: z.array(text.max(60)).min(1).max(3),
    /** What the visitor can set. A request passes when none of its amounts is above its limit. */
    limits: z
      .array(
        z.strictObject({
          title: name,
          unit: text.max(6).optional(),
          values: z.array(z.number()).min(2).max(5),
          start: place,
        }),
      )
      .min(1)
      .max(3)
      .optional(),
    requests: z
      .array(
        z
          .strictObject({
            title: text.max(26),
            /** Always the same answer. */
            passes: z.boolean().optional(),
            /** One for each limit, in the same order. */
            amounts: z.array(z.number()).optional(),
            yes: short.optional(),
            no: short.optional(),
          })
          .refine((request) => (request.passes === undefined) !== (request.amounts === undefined), {
            message: "a request needs either an answer or amounts",
          })
          .refine(({ passes, yes, no }) => (passes === true || no) && (passes === false || yes), {
            message: "a request needs a reason for each answer it can get",
          }),
      )
      .min(2)
      .max(5),
  }),
  z.strictObject({
    type: z.literal("comparison"),
    sides: z
      .array(
        z
          .strictObject({
            title: name,
            points: z.array(text.max(60)).min(1).max(4),
            sketch: sketchSchema.optional(),
          })
          .refine(
            ({ points, sketch }) =>
              !sketch ||
              (points.length <= 2 &&
                points.every((point) => point.length <= 36) &&
                sketch.rows.length <= 3 &&
                sketch.rows.every(
                  (row) => row.length <= 3 && row.every((cell) => cell.length <= 14),
                )),
            "a side with a drawing has room for two short points and a small drawing",
          ),
      )
      .min(2)
      .max(3),
  }),
  z.strictObject({
    type: z.literal("timeline"),
    points: z
      .array(z.strictObject({ when: text.max(12), title: name, text: short }))
      .min(2)
      .max(8),
  }),
  z.strictObject({
    type: z.literal("decision-wall"),
    options: z
      .array(z.strictObject({ title: text.max(44), text: text.max(90) }))
      .min(2)
      .max(3),
    /** The place of the real choice in the options. */
    chosen: place,
    reason: text.max(200),
  }),
  z.strictObject({
    type: z.literal("code-wall"),
    samples: z
      .array(
        z.strictObject({
          title: name,
          language: text.max(14),
          /** Where the code can be found. Real code only. */
          source: text.max(90),
          code: z
            .string()
            .refine((code) => code.split("\n").length <= 12, "at most 12 lines")
            .refine((code) => code.split("\n").every((line) => line.length <= 62), {
              message: "at most 62 letters in a line",
            }),
          /** Numbers of the lines that matter most. The first line is 1. */
          marks: z.array(z.int().min(1)).max(6),
          note: short,
        }),
      )
      .min(1)
      .max(4),
  }),
  z.strictObject({
    type: z.literal("module-install"),
    /** What is in every database before anything is installed. */
    core: z.strictObject({
      tables: z.array(text.max(11)).min(1).max(4),
      menus: z.array(menuSchema).min(1).max(3),
    }),
    modules: z
      .array(
        z.strictObject({
          name: text.max(14),
          text: text.max(60),
          /** The modules that have to be there first. */
          needs: z.array(place).min(1).optional(),
          tables: z
            .array(
              z.strictObject({
                name: text.max(16),
                columns: z.array(text.max(14)).min(1).max(8),
              }),
            )
            .min(1)
            .max(2)
            .optional(),
          /** A column in the table and on the page of another module. */
          adds: z
            .strictObject({ table: text.max(16), column: text.max(14), heading: text.max(12) })
            .optional(),
          rows: z
            .array(z.strictObject({ table: text.max(16), count: z.int().min(1) }))
            .min(1)
            .max(2)
            .optional(),
          menus: z.array(menuSchema).min(1).max(2).optional(),
          page: z
            .strictObject({ title: text.max(20), columns: z.array(text.max(12)).min(1).max(5) })
            .optional(),
        }),
      )
      .min(2)
      .max(4),
  }),
]);

/** The kinds of robot lines, each with its longest length in words. */
export const LINE_WORDS = {
  greeting: 45,
  /** Instead of the greeting, for a visitor who comes back. */
  again: 25,
  floor: 20,
  room: 40,
  /** When the visitor asks to hear more. */
  more: 60,
  /** Once the visitor has used the exhibit. */
  after: 30,
  stairs: 25,
  goodbye: 40,
} as const;

/** `null` means that the line is needed and not written yet. It keeps the building closed. */
export const lineSchema = text.nullable();

export type FieldId = (typeof FIELD_IDS)[number];
export type Field = z.infer<typeof fieldSchema>;
export type Maturity = z.infer<typeof maturitySchema>;
export type Section = z.infer<typeof sectionSchema>;
export type Project = z.infer<typeof projectSchema>;
export type ShownProject = z.infer<typeof shownProjectSchema>;
export type LimitedProject = z.infer<typeof limitedProjectSchema>;
export type Skill = z.infer<typeof skillSchema>;
export type CareerEntry = z.infer<typeof careerEntrySchema>;
export type Profile = z.infer<typeof profileSchema>;
export type MediaSlot = z.infer<typeof mediaSlotSchema>;
export type MediaFile = z.infer<typeof mediaFileSchema>;
export type Asset = z.infer<typeof assetSchema>;
export type Sketch = z.infer<typeof sketchSchema>;
export type Show = z.infer<typeof showSchema>;
export type ShowOf<Type extends Show["type"]> = Extract<Show, { type: Type }>;
export type ExhibitObject = (typeof EXHIBIT_OBJECTS)[number];
export type ExhibitText = { title: string; text: string; show?: Show };
export type LineKind = keyof typeof LINE_WORDS;
/** By id: `b1.greeting`, `b1.2.floor`, `b1.2.install.room`. Ids never change. */
export type Lines = Record<string, string | null>;
/** By the id of the exhibit: `b1.2.install.module`. */
export type ExhibitTexts = Record<string, ExhibitText>;

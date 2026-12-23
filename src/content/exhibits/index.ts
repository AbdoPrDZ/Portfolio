import type { ExhibitTexts } from "../schema.ts";
import { p1 } from "./p1.ts";
import { a1 } from "./a1.ts";
import { a2 } from "./a2.ts";
import { a3 } from "./a3.ts";
import { a4 } from "./a4.ts";
import { a5 } from "./a5.ts";
import { b1 } from "./b1.ts";
import { b2 } from "./b2.ts";
import { b3 } from "./b3.ts";
import { b4 } from "./b4.ts";
import { c1 } from "./c1.ts";
import { c2 } from "./c2.ts";
import { c3 } from "./c3.ts";
import { c4 } from "./c4.ts";
import { d1 } from "./d1.ts";
import { d2 } from "./d2.ts";
import { d3 } from "./d3.ts";
import { d4 } from "./d4.ts";
import { e1 } from "./e1.ts";
import { e2 } from "./e2.ts";
import { e3 } from "./e3.ts";
import { e4 } from "./e4.ts";
import { f1 } from "./f1.ts";
import { f2 } from "./f2.ts";

/** What a visitor finds at each exhibit, by the id of the exhibit. */
export const exhibitTexts: ExhibitTexts = {
  ...p1,
  ...a1,
  ...a2,
  ...a3,
  ...a4,
  ...a5,
  ...b1,
  ...b2,
  ...b3,
  ...b4,
  ...c1,
  ...c2,
  ...c3,
  ...c4,
  ...d1,
  ...d2,
  ...d3,
  ...d4,
  ...e1,
  ...e2,
  ...e3,
  ...e4,
  ...f1,
  ...f2,
};

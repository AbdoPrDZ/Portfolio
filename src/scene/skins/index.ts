import { baseSkin, type Skin } from "./base";
import { finalSkin } from "./final";

/**
 * The buildings that have their final look already: the reference place, and its neighbours on the same square. These
 * have only its materials; their form and their rooms are as they were.
 */
const FINAL = new Set(["b1", "b2", "b3", "b4"]);

export const skinOf = (building: string): Skin => (FINAL.has(building) ? finalSkin : baseSkin);

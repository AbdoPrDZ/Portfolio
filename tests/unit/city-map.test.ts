import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CityPlan } from "@/app/dev/map/_parts/CityPlan";
import { Details } from "@/app/dev/map/_parts/Details";
import { readSelection } from "@/app/dev/map/_parts/selection";
import { buildings } from "@/city/data/buildings";
import { districts } from "@/city/data/districts";
import { floorId, roomId } from "@/city/places";
import { exhibitTexts } from "@/content/exhibits";
import { lines } from "@/content/lines";
import { projects } from "@/content/projects";

// The map is a developer page, so it is not in the build that the browser tests visit.

const panel = (address: string) =>
  renderToStaticMarkup(createElement(Details, readSelection(address)));
/** As it is written in HTML. */
const html = (text: string) => renderToStaticMarkup(createElement("i", null, text)).slice(3, -4);

const places = buildings.flatMap(({ id, floors }) => [
  id,
  ...floors.flatMap((floor, level) => [
    floorId(id, level),
    ...floor.rooms.map((room) => roomId(id, level, room.id)),
  ]),
]);

describe("the city map", () => {
  it("draws every district and building as a link", () => {
    const plan = renderToStaticMarkup(createElement(CityPlan, {}));
    for (const { id } of [...districts, ...buildings]) expect(plan).toContain(`href="#${id}"`);
  });

  it("leads from the city to every room", () => {
    const linked = new Set(
      ["", ...districts.map(({ id }) => id), ...places].flatMap((address) =>
        [...panel(address).matchAll(/href="#([^"]+)"/g)].map(([, to]) => to),
      ),
    );
    for (const place of places) expect(linked, place).toContain(place);
  });

  it("shows every text and every line somewhere", () => {
    const everything = places.map(panel).join("\n");
    for (const [id, { title, text }] of Object.entries(exhibitTexts)) {
      expect(everything, id).toContain(html(title));
      expect(everything, id).toContain(html(text));
    }
    for (const [id, line] of Object.entries(lines)) {
      if (line) expect(everything, id).toContain(html(line));
    }
    for (const { id, name, summary, visibility } of projects) {
      if (visibility === "limited") {
        expect(everything, id).toContain(html(name));
        expect(everything, id).toContain(html(summary));
      }
    }
  });

  it("shows as much as it can for an address that leads nowhere", () => {
    expect(readSelection("x9")).toEqual({ district: undefined });
    expect(readSelection("b1.9.roof").building?.id).toBe("b1");
    expect(readSelection("b1.9.roof").floor).toBeUndefined();
    expect(readSelection("b1.2.cellar").room).toBeUndefined();
  });
});

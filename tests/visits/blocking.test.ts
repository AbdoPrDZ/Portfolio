import { buildings } from "@/city/data/buildings/index";
import { vec } from "@/sim/space";
import { expect, it } from "vitest";
import { visit } from "../support/visit";

it.each(buildings.map(({ id }) => id))(
  "explains %s to somebody who always stands in its way",
  async (id) => {
    const v = await visit(id);
    v.enter();
    v.guide.choose("lead");
    v.until(
      "it explains the first room",
      () => v.heard.has(`${v.guide.stops[0]!.id}.room`),
      () => {
        const { at, heading } = v.guide.body.view();
        const ahead = vec(at.x + Math.sin(heading) * 0.7, 0, at.z + Math.cos(heading) * 0.7);
        v.walk({ level: 0, at: ahead }, { near: 0.2, run: true });
      },
      40,
    );
    expect(v.guide.rescues).toBe(0);
  },
);

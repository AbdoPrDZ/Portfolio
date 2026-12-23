import { useEffect } from "react";
import { DataArrayTexture, LinearFilter, Matrix4, RGBAFormat, Vector3 } from "three";
import type { PlacedBuilding } from "@/sim/levels/level";
import { air } from "@/scene/sky/air";
import { roomLightOf } from "./room-light";

const UP = new Vector3(0, 1, 0);

/** Gives the rooms of a crafted building their own soft light. There is one such building in the city for now. */
export function useRoomLight(building: PlacedBuilding) {
  useEffect(() => {
    const { layout, ground } = building;
    if (!layout.building.finish) return;
    const { width, depth } = layout.building.size;
    const { levels } = layout;
    const light = roomLightOf(layout);
    const texture = new DataArrayTexture(light.data, light.cells, light.cells, light.floors);
    texture.format = RGBAFormat;
    texture.minFilter = texture.magFilter = LinearFilter;
    texture.needsUpdate = true;
    const { uRoom, uRoomTo, uRoomSize, uRooms } = air.uniforms;
    const before = uRoom.value;
    uRoom.value = texture;
    uRoomTo.value
      .copy(new Matrix4().makeRotationAxis(UP, -ground.heading))
      .multiply(new Matrix4().makeTranslation(-ground.at.x, -ground.at.y, -ground.at.z));
    uRoomSize.value.set(width, depth, levels[1]!, levels[2]! - levels[1]!);
    uRooms.value = levels.length;
    air.rooms = { ...building, light };
    return () => {
      uRoom.value = before;
      uRooms.value = 0;
      air.rooms = null;
      texture.dispose();
    };
  }, [building]);
}

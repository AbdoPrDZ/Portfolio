import { floorId, roomId } from "@/city/places";
import type { Building, Room } from "@/city/schema";

const PIXELS = { ground: 96, upper: 72 };

/** The building cut open: its floors from top to bottom, every room a link. Room sizes are not real yet. */
export function Section({
  building,
  level,
  room: selected,
}: {
  building: Building;
  level?: number;
  room?: Room;
}) {
  const floors = building.floors.map((floor, index) => ({ floor, index })).reverse();
  return (
    <ol className="mt-6" aria-label="Floors, from top to bottom">
      {floors.map(({ floor, index }) => {
        const inside = floor.rooms.filter(({ type }) => type !== "outdoor");
        const outdoors = floor.rooms.filter(({ type }) => type === "outdoor");
        const cell = (room: Room, look: string) => (
          <a
            key={room.id}
            href={`#${roomId(building.id, index, room.id)}`}
            aria-current={room === selected ? "true" : undefined}
            className={`flex min-w-0 flex-1 items-end px-3 py-2 text-sm leading-tight max-sm:px-2 max-sm:text-xs transition-colors ${
              room === selected ? "bg-lit text-navy" : look
            }`}
          >
            {room.name}
          </a>
        );
        return (
          <li key={index} style={{ height: index ? PIXELS.upper : PIXELS.ground }} className="flex">
            <a
              href={`#${floorId(building.id, index)}`}
              aria-label={`Floor ${index || "G"}, ${floor.title}`}
              aria-current={index === level && !selected ? "true" : undefined}
              className={`flex w-11 shrink-0 items-end justify-center pb-2 font-mono transition-colors hover:text-cyan ${
                index === level ? "text-lit" : "text-mist"
              }`}
            >
              {index || "G"}
            </a>
            <div
              className={`flex flex-1 gap-1 border-x border-b border-cyan/50 bg-[#0d1a2e] p-1 ${
                index === building.floors.length - 1 ? "border-t-2 border-t-cyan" : ""
              }`}
            >
              {inside.map((room) => cell(room, "bg-unlit hover:bg-[#2f4d7a]"))}
              <Core elevators={building.elevators} />
            </div>
            {outdoors.map((room) => (
              <div
                key={room.id}
                className="flex w-28 border-b border-dashed border-cyan/50 pt-8 pl-1"
              >
                {cell(room, "bg-[#1a3a4a] hover:bg-[#24505f]")}
              </div>
            ))}
          </li>
        );
      })}
    </ol>
  );
}

/** The stairs and the elevators, which pass through every floor. */
function Core({ elevators }: { elevators: number }) {
  return (
    <span aria-hidden="true" className="flex gap-1">
      <svg viewBox="0 0 24 24" preserveAspectRatio="none" className="h-full w-7">
        <path
          d="M0 24V20H4V16H8V12H12V8H16V4H20V0"
          fill="none"
          vectorEffect="non-scaling-stroke"
          className="stroke-cyan/60"
        />
      </svg>
      {Array.from({ length: elevators }, (_, index) => (
        <span key={index} className="flex w-5 justify-center border border-cyan/40">
          <span className="w-px bg-cyan/40" />
        </span>
      ))}
    </span>
  );
}

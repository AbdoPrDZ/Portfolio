import type { ReactNode } from "react";
import { buildings } from "@/city/data/buildings";
import { city } from "@/city/data/city";
import { districts } from "@/city/data/districts";
import {
  basisOf,
  buildingsIn,
  exhibitId,
  exhibitsIn,
  findBuilding,
  floorId,
  homeOf,
  roomId,
} from "@/city/places";
import { heights } from "@/city/plan";
import type { Building, BuildingId, District, Exhibit, Floor, Room } from "@/city/schema";
import { exhibitTexts } from "@/content/exhibits";
import { lines } from "@/content/lines";
import { mediaFiles } from "@/content/media";
import { projects } from "@/content/projects";
import { Section } from "./Section";
import type { Selection } from "./selection";

const findProject = (id: string) => projects.find((project) => project.id === id);

/** `story-wall` becomes `Story wall`. */
const readable = (id: string) => (id[0]!.toUpperCase() + id.slice(1)).replaceAll("-", " ");

const LINE_NAMES: Record<string, string> = {
  greeting: "Greeting",
  again: "On a second visit",
  floor: "Arriving on the floor",
  room: "In the room",
  more: "Tell me more",
  after: "After using the exhibit",
  stairs: "On the stairs",
  goodbye: "Goodbye",
};

export function Details({ district, building, floor, room }: Selection) {
  if (!district) return <CityDetails />;
  if (!building) return <DistrictDetails district={district} />;
  return (
    <>
      <p className="text-mist">
        <a href={`#${district.id}`} className="text-link py-1">
          {district.name}
        </a>
      </p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight text-balance">{building.name}</h1>
      <p className="mt-2 text-mist">{measures(building, district)}</p>
      <Section building={building} level={floor?.level} room={room} />
      {floor && room ? (
        <RoomDetails building={building} level={floor.level} room={room} />
      ) : floor ? (
        <FloorDetails building={building} level={floor.level} floor={floor.floor} />
      ) : (
        <BuildingDetails building={building} />
      )}
    </>
  );
}

function measures(building: Building, district: District) {
  const { width, depth } = building.size;
  const { stairs, elevators } = building;
  return [
    `${building.id.toUpperCase()}${district.landmark === building.id ? ", the landmark" : ""}`,
    `${width} x ${depth} m, ${heights(building, city).roof} m high`,
    `${stairs} staircase, ${elevators} elevator${elevators > 1 ? "s" : ""}`,
    `${building.open ? "Open to visitors" : "Closed to visitors for now"}.`,
  ].join(". ");
}

function CityDetails() {
  const floors = buildings.flatMap((building) => building.floors);
  const rooms = floors.flatMap((floor) => floor.rooms);
  const written = Object.values(lines).filter((line) => line !== null).length;
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Pr’s Land, the whole city</h1>
      <p className="mt-3 text-pretty text-mist">
        {buildings.length} buildings with {floors.length} floors and {rooms.length} rooms, holding{" "}
        {buildings.flatMap(exhibitsIn).length} exhibits. The robots have {written} of their{" "}
        {Object.keys(lines).length} lines so far. Choose a district, then a building, a floor and a
        room.
      </p>
      {districts.map((district) => (
        <Part key={district.id} title={district.name} href={`#${district.id}`}>
          <BuildingList buildings={buildingsIn(district.id)} />
        </Part>
      ))}
      <Part title="Where is each project?">
        <ul className="space-y-1">
          {projects.map((project) => {
            const home = homeOf(project.id)!;
            return (
              <li key={project.id} className="flex justify-between gap-4">
                <span>
                  {project.name}
                  {project.visibility === "limited" && (
                    <span className="text-mist">, in brief</span>
                  )}
                </span>
                <BuildingLink id={home.id} />
              </li>
            );
          })}
        </ul>
      </Part>
    </>
  );
}

function DistrictDetails({ district }: { district: District }) {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{district.name}</h1>
      <ul className="mt-6">
        {buildingsIn(district.id).map((building) => (
          <li key={building.id} className="border-t border-white/10 py-5">
            <h2 className="text-xl font-semibold">
              <a href={`#${building.id}`} className="text-link">
                {building.name}
              </a>
            </h2>
            <p className="mt-1 text-mist">
              {building.id.toUpperCase()}, {building.floors.length} floors, with{" "}
              {building.robot.name}
            </p>
            <ProjectNames ids={building.home} />
          </li>
        ))}
      </ul>
    </>
  );
}

function BuildingDetails({ building }: { building: Building }) {
  const { id, robot, home, seeAlso, next } = building;
  return (
    <>
      <Speech robot={robot.name} ids={[`${id}.greeting`, `${id}.again`]} />
      <Part title="Projects at home here">
        {home.length ? (
          <ProjectNames ids={home} />
        ) : (
          <p>None. It explains its field with projects from other buildings.</p>
        )}
      </Part>
      <Part title="See also">
        <BuildingList buildings={seeAlso.map(findBuilding)} />
      </Part>
      <Part title="Where to go next">
        <BuildingList buildings={next.map(findBuilding)} />
      </Part>
      <Speech robot={robot.name} ids={[`${id}.stairs`, `${id}.goodbye`]} />
    </>
  );
}

function FloorDetails({
  building,
  level,
  floor,
}: {
  building: Building;
  level: number;
  floor: Floor;
}) {
  return (
    <>
      <h2 className="mt-8 text-2xl font-semibold tracking-tight">{floor.title}</h2>
      <Speech robot={building.robot.name} ids={[`${floorId(building.id, level)}.floor`]} />
      {floor.rooms.map((room) => (
        <Part key={room.id} title={room.name} href={`#${roomId(building.id, level, room.id)}`}>
          <Exhibits building={building} level={level} room={room} />
        </Part>
      ))}
    </>
  );
}

function RoomDetails({ building, level, room }: { building: Building; level: number; room: Room }) {
  const place = roomId(building.id, level, room.id);
  const ids = ["room", "more", "after"].map((kind) => `${place}.${kind}`);
  return (
    <>
      <h2 className="mt-8 text-2xl font-semibold tracking-tight">{room.name}</h2>
      <Exhibits building={building} level={level} room={room} />
      <Speech robot={building.robot.name} ids={ids.filter((id) => id in lines)} />
    </>
  );
}

function Exhibits({ building, level, room }: { building: Building; level: number; room: Room }) {
  if (!room.exhibits.length) return <p className="mt-3 text-mist">A place to look out.</p>;
  return (
    <ul className="mt-3 space-y-6">
      {room.exhibits.map((exhibit) => (
        <li key={exhibit.id}>
          <ExhibitDetails
            exhibit={exhibit}
            id={exhibitId(building.id, level, room.id, exhibit.id)}
          />
        </li>
      ))}
    </ul>
  );
}

function ExhibitDetails({ exhibit, id }: { exhibit: Exhibit; id: string }) {
  const written = exhibitTexts[id];
  const shown = exhibit.about.map(findProject).filter((project) => project !== undefined);
  return (
    <>
      <p className="text-sm text-cyan">
        {readable(exhibit.type)}, {basisOf(exhibit)}
      </p>
      {written ? (
        <>
          <h3 className="mt-1 text-lg font-medium">{written.title}</h3>
          <p className="mt-1 text-pretty">{written.text}</p>
          <ProjectNames ids={shown.map((project) => project.id)} />
        </>
      ) : (
        // A limited project: its name and its summary, and nothing else.
        shown.map((project) => (
          <div key={project.id} className="mt-1">
            <h3 className="text-lg font-medium">{project.name}</h3>
            <p>{project.summary}</p>
          </div>
        ))
      )}
      {exhibit.media && (
        <p className="mt-2 text-sm text-mist">
          Pictures:{" "}
          {exhibit.media
            .map((slot) => `${slot} (${mediaFiles[slot] ? "ready" : "still empty"})`)
            .join(", ")}
        </p>
      )}
    </>
  );
}

/** What the robot says, with a clear mark on every line that nobody has written yet. */
function Speech({ robot, ids }: { robot: string; ids: string[] }) {
  return (
    <div className="mt-8 border-l-2 border-cyan/60 pl-5">
      <p className="font-medium text-cyan">{robot} says</p>
      <dl className="mt-1 space-y-4">
        {ids.map((id) => (
          <div key={id}>
            <dt className="text-sm text-mist">{LINE_NAMES[id.split(".").at(-1)!]}</dt>
            <dd className={lines[id] ? "text-pretty" : "text-mist italic"}>
              {lines[id] ?? "Not written yet."}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Part({ title, href, children }: { title: string; href?: string; children: ReactNode }) {
  return (
    <section className="mt-8 border-t border-white/10 pt-5">
      <h2 className="text-lg font-semibold">
        {href ? (
          <a href={href} className="text-link">
            {title}
          </a>
        ) : (
          title
        )}
      </h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function BuildingLink({ id }: { id: BuildingId }) {
  return (
    <a href={`#${id}`} className="text-link shrink-0 font-mono text-sm">
      {id.toUpperCase()}
    </a>
  );
}

function BuildingList({ buildings: list }: { buildings: Building[] }) {
  return (
    <ul className="space-y-1">
      {list.map((building) => (
        <li key={building.id} className="flex justify-between gap-4">
          <a href={`#${building.id}`} className="text-link">
            {building.name}
          </a>
          <span className="font-mono text-sm text-mist">{building.id.toUpperCase()}</span>
        </li>
      ))}
    </ul>
  );
}

/** Projects with a page of their own are links. The others are only named. */
function ProjectNames({ ids }: { ids: string[] }) {
  if (!ids.length) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {ids.map(findProject).map(
        (project) =>
          project && (
            <li key={project.id}>
              {project.visibility === "show" ? (
                <a href={`/portfolio/${project.id}`} className="text-link">
                  {project.name}
                </a>
              ) : (
                <span className="text-mist">{project.name}, in brief</span>
              )}
            </li>
          ),
      )}
    </ul>
  );
}

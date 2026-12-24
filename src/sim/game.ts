import { createCamera, NO_LOOK, type Look } from "./camera/camera.ts";
import { waveAt } from "../city/kit/waves.ts";
import type { DistrictId } from "../city/schema.ts";
import { words } from "../content/words.ts";
import { createCars } from "./car/cars.ts";
import { createCrowd } from "./crowd/crowd.ts";
import type { Level } from "./levels/level.ts";
import { createDoors } from "./doors/doors.ts";
import { createDrones } from "./drone/drones.ts";
import { callButton, createElevator, type Rider } from "./elevator/elevator.ts";
import { bestOffer, type Offer } from "./interaction/offers.ts";
import { createExhibits, type Exhibit } from "./interaction/exhibits.ts";
import { createLoop } from "./loop.ts";
import { createFinder } from "./nav/finder.ts";
import { createNoises } from "./noises.ts";
import { createGuide } from "./robot/guide.ts";
import { createMemory, type Memory } from "./robot/speech.ts";
import { createClock, type Clock } from "./sky/clock.ts";
import { createPlayer, NO_INTENT, type Intent } from "./player/player.ts";
import { createRest } from "./player/rest.ts";
import { FLOATS, floorAt } from "./player/walker.ts";
import { createStreaming } from "./streaming/streaming.ts";
import {
  groundDistance,
  headingTo,
  place,
  soft,
  toPlan,
  turnBetween,
  vec,
  type Vec3,
} from "./space.ts";
import { whereIs, type Where } from "./where.ts";
import { createWorld } from "./world.ts";

/** So much of the picture belongs to somebody who puts their goggles on, in metres. */
const PILOT = { width: 2.6, depth: 0.7, height: 2.3 };
/** In water that is less deep people stand on the ground, and no wave carries them. In metres. */
const STANDS = 0.9;

/** What the visitor asks for in one picture. */
export type Input = { intent: Intent; look: Look };
export const NO_INPUT: Input = { intent: NO_INTENT, look: NO_LOOK };

export type Game = Awaited<ReturnType<typeof createGame>>;

/** The whole game without a screen: tests play it in the same way as a visitor does. */
export async function createGame(
  level: Level,
  memory: Memory = createMemory(),
  clock: Clock = createClock(),
) {
  const world = await createWorld(level.ground);
  world.add(level.solids);
  const noises = createNoises();
  const player = createPlayer(world, level.start);
  const rest = createRest(player);
  const doors = createDoors(world, level.doors ?? []);
  const elevators = (level.elevators ?? []).map((spot) => createElevator(world, spot));
  const exhibits = createExhibits(world, level.exhibits ?? [], (id) => game.open(id));
  const streaming = createStreaming({
    exhibits: exhibits.all.map(({ id, at, machine }) => ({ id, at, open: machine.car !== null })),
    buildings: (level.buildings ?? []).map(({ layout, ground }) => ({
      id: layout.building.id,
      ground,
      ...layout.building.size,
      floors: layout.levels.map((y) => ground.at.y + y),
    })),
  });
  world.step();
  const camera = createCamera(world, level.start);

  const drones = level.air
    ? createDrones(player, level.air, { land: level.ground ?? null, words: words.drone, noises })
    : null;
  /** What the visitor sees the city from: from where they are, or from the drone that they fly. */
  const eye = (between = 1) => drones?.view(between) ?? player.view(between);

  const visitor: Rider = {
    get at() {
      return player.view().at;
    },
    carry: player.carry,
    rescue: (to) => game.teleport(to),
  };

  /** Whether something at this place could be in the picture. */
  const isSeen = (at: Vec3) => {
    const from = eye().at;
    const isNear = Math.abs(at.y - from.y) < 3.4 && groundDistance(at, from) < 40;
    return isNear && Math.abs(turnBetween(camera.heading, headingTo(from, at))) < 1.1;
  };
  /** Whether a car at this place could be seen, near or far. */
  const isInView = (at: Vec3) => {
    const from = eye().at;
    return (
      groundDistance(at, from) < 160 &&
      Math.abs(turnBetween(camera.heading, headingTo(from, at))) < 0.95
    );
  };
  const cars = level.traffic
    ? createCars(world, player, level.traffic, { words: words.car, isSeen: isInView, noises })
    : null;
  const crowd = createCrowd({
    streets: level.streets ?? null,
    buildings: level.buildings ?? [],
    blocks: cars?.blocks ?? null,
    land: level.ground ?? null,
    cars,
    isSeen: isInView,
  });
  const guides = (level.guides ?? []).map((spot) => {
    const own = elevators.filter(({ spot: { id } }) =>
      id.startsWith(`${spot.layout.building.id}.`),
    );
    return createGuide(spot, own, memory, isSeen);
  });

  const finder = createFinder(elevators);
  /** The sign in each reception that lists the floors. */
  const directories = (level.buildings ?? []).flatMap((building) => {
    const { layout, ground } = building;
    const sign = layout.signs.find(({ kind }) => kind === "directory");
    const at = sign && place({ ...sign.at, y: layout.levels[0]! + 1.2 }, ground.at, ground.heading);
    return at ? [{ id: `${layout.building.id}.directory`, building, at }] : [];
  });

  let intent = NO_INTENT;
  let [jump, faster] = [false, false];
  const loop = createLoop(() => {
    player.begin();
    cars?.begin();
    drones?.begin();
    crowd.begin();
    // Everybody else stands at their desk, and costs nothing.
    const active = guides.filter(
      (guide) =>
        !guide.isQuiet ||
        guide.id === game.where?.building.layout.building.id ||
        guide.hasInYard(visitor.at),
    );
    for (const guide of active) guide.begin();
    // A robot that stands near a door does not keep it open.
    const walking = active.filter(({ body }) => body.walking);
    doors.step([visitor.at, ...walking.map(({ rider }) => rider.at), ...crowd.walking]);
    const riders = [visitor, ...active.map(({ rider }) => rider)];
    for (const elevator of elevators) elevator.step(riders);
    // What moved is found by the visitor only after this step.
    world.step();
    const wish = game.halted ? NO_INTENT : { ...intent, jump, faster };
    cars?.step(wish, crowd.inTheWay);
    drones?.step({
      move: wish.move,
      rise: Number(wish.brake) - Number(wish.sink),
      runs: wish.run,
      faster: wish.faster,
      heading: camera.heading,
    });
    if (rest.holds) rest.step(wish);
    // In a room and in a cabin more than a run would only lead into walls.
    else if (!cars?.holds && !drones?.holds)
      player.step(wish, camera.heading, game.where || game.cabin ? 1 : 3);
    jump = faster = false;
    exhibits.step(visitor.at);
    const { cabin, reading } = game;
    for (const guide of active) {
      const { at, heading } = player.view();
      guide.step({
        at,
        heading,
        speed: player.speed,
        cabin,
        reading: reading !== null,
        time: exhibits.clock,
      });
    }
    if (reading && reading.machine.version !== opened) {
      opened = reading.machine.version;
      game.guide?.used(reading.id);
    }
    // As people do: once the ride starts, they look at the door.
    const leaves = cabin && (cabin.state !== "open" || cabin.going.length > 0);
    if (leaves && player.speed < 0.2) player.turnTo(cabin.spot.heading);
    game.where = whereIs(level.buildings ?? [], player.view().at);
    if (!game.where) game.choosing = false;
    finder.step({ at: player.view().at, where: game.where, cabin });
    crowd.step(
      { at: eye().at, where: drones?.flies ? null : game.where },
      active.map(({ id, rider }) => ({ id, at: rider.at })),
    );
  });

  function offers(): Offer[] {
    // In a cabin the panel has everything there is to do.
    if (game.cabin) return [];
    if (cars?.holds) return cars.offers();
    if (drones?.holds) return drones.offers();
    const { at } = player.view();
    if (rest.holds) {
      if (rest.state !== "sit") return [];
      return [{ id: "seat.up", label: words.seat.up, at, reach: 1, act: rest.up }];
    }
    const chair = crowd.chair(at);
    const chairs: Offer[] = chair
      ? [
          {
            id: "seat.down",
            label: words.seat.down,
            at: chair.at,
            reach: 2.4,
            act: () => rest.down(chair),
          },
        ]
      : [];
    const calls = elevators.flatMap((elevator): Offer[] => {
      const { spot } = elevator;
      if (Math.hypot(spot.at.x - at.x, spot.at.z - at.z) > 6 || elevator.holds(at)) return [];
      const floor = spot.floors.find(({ y }) => Math.abs(y - at.y) < 1);
      const isHere = elevator.level === floor?.level;
      if (!floor || (isHere && ["open", "opening"].includes(elevator.state))) return [];
      return [
        {
          id: `${spot.id}.call`,
          label: elevator.going.includes(floor.level) ? words.elevator.coming : words.elevator.call,
          at: place(callButton(spot), vec(spot.at.x, floor.y, spot.at.z), spot.heading),
          reach: 2.6,
          act: () => elevator.call(floor.level),
        },
      ];
    });
    const signs = directories.flatMap(({ id, building, at }): Offer[] =>
      building === game.where?.building && !game.choosing
        ? [{ id, label: words.floors.choose, at, reach: 3, act: () => game.choose(true) }]
        : [],
    );
    const others = [
      ...calls,
      ...signs,
      ...exhibits.offers(player.view()),
      ...(cars?.offers() ?? []),
      ...(drones?.offers() ?? []),
      ...chairs,
    ];
    if (bestOffer(others, player.view())) return others;
    // A robot stands beside what it explains, so it comes last. On a tour it is part of the talk already.
    const robots = guides.flatMap((guide): Offer[] => {
      if (!guide.isVisited || guide.asks || guide.mode !== "none" || guide.rider.at.y - at.y > 1)
        return [];
      return [
        {
          id: `${guide.id}.robot`,
          label: `${words.guide.talk} ${guide.name}`,
          at: guide.rider.at,
          reach: 2.8,
          act: () => guide.ask(),
        },
      ];
    });
    return [...others, ...robots];
  }

  /** The state of the exhibit that the visitor saw last. */
  let opened = 0;
  /** The last picture came from a drone, or showed how the goggles go on. */
  let [flew, dressed] = [false, false];

  /** While the goggles go on, the visitor sees themselves from the front. Then the picture is that of the drone. */
  function lookThroughGoggles() {
    if (!drones) return;
    const { flies, mine } = drones;
    const dresses = mine !== null && !flies;
    if (dresses && !dressed) {
      const { at } = player.view();
      const to = headingTo(at, mine.home.at);
      // From the side on which the stand hides nothing.
      const side = turnBetween(to, headingTo(at, mine.stand)) > 0 ? -1 : 1;
      camera.focus({ at, heading: to + side * 0.62, ...PILOT });
    }
    if (dressed && !dresses && !flies) camera.focus(null);
    dressed = dresses;
    if (flies === flew) return;
    flew = flies;
    camera.cut(flies ? mine!.flight.view().heading : player.view().heading, flies);
  }

  const { land } = world;
  const game = {
    level,
    /** Seconds since the city began: they move the sea. For somebody who asked for less movement it stands still. */
    time: 0,
    calm: false,
    /** How much higher the sea is at a place now, because of its waves, in metres. */
    wave: (at: Vec3) => (land ? waveAt(toPlan(at), game.time) : 0),
    /** How far the waves carry the visitor, while they swim, in metres. */
    get afloat() {
      const { deep } = player;
      if (deep < STANDS) return 0;
      return game.wave(player.view(game.between).at) * soft((deep - STANDS) / (FLOATS - STANDS));
    },
    /** The time of day in the city. */
    clock,
    world,
    player,
    doors,
    elevators,
    exhibits,
    /** Which floors and exhibits are loaded. */
    streaming,
    guides,
    /** The other inhabitants of the city. */
    crowd,
    cars,
    drones,
    /** The visitor on a chair. */
    rest,
    camera,
    /** The way to a room that the visitor chose. */
    finder,
    /** The list of floors is open. */
    choosing: false,
    /** What made a noise since somebody listened. */
    noises,
    loop,
    /** The visitor stands still, for example while they read a panel. Everything else goes on. */
    halted: false,
    /** How far the picture is between the last two steps, from 0 to 1. */
    between: 1,
    /** The building and floor that the visitor is in. */
    where: null as Where,
    /** Where they see the city from. Only a drone is not where they are. */
    eye,

    /** Runs everything for one picture. */
    frame(seconds: number, input: Input) {
      intent = input.intent;
      // Kept until a step sees it: a fast screen draws more pictures than there are steps.
      jump ||= input.intent.jump;
      faster ||= input.intent.faster;
      game.between = loop.advance(seconds);
      if (!loop.paused && !game.calm) game.time += Math.min(seconds, 0.1);
      streaming.frame(seconds, {
        at: eye().at,
        building: drones?.flies ? null : (game.where?.building.layout.building.id ?? null),
        cabin: game.cabin,
        flies: drones?.flies,
      });
      if (!loop.paused) {
        lookThroughGoggles();
        const flown = drones?.view(game.between);
        if (flown && drones?.mine) {
          const { at, heading, pitch, roll } = flown;
          const { flight } = drones.mine;
          camera.frame(
            Math.min(seconds, 0.1),
            {
              at,
              heading,
              speed: flight.speed,
              lift: 0,
              rush: flight.rush,
              // Its camera hangs before it and stays level: only a little of its movement is felt.
              eyes: { at, heading, pitch: pitch * 0.3, roll: roll * 0.55 },
              aside: game.halted ? 0 : input.intent.move.x,
            },
            game.halted ? NO_LOOK : input.look,
            "drone",
          );
          return;
        }
        const car = cars?.mine?.body;
        const view = player.view(game.between);
        // In a drift the view looks more to where the car goes than to where its nose looks.
        const aside = car ? car.view(game.between).slip * 0.6 : 0;
        camera.frame(
          Math.min(seconds, 0.1),
          {
            at: { ...view.at, y: view.at.y + game.afloat },
            heading: view.heading - aside,
            speed: car ? Math.abs(car.speed) : player.speed,
            lift: player.lift(game.between),
            rush: car ? car.boost * 0.8 : player.rush * 0.7 + player.flash * 0.7,
            eyes: cars?.eyes(game.between),
          },
          game.halted ? NO_LOOK : input.look,
          cars?.boards
            ? "boards"
            : car
              ? "car"
              : rest.holds
                ? "seat"
                : game.cabin
                  ? "cabin"
                  : game.where
                    ? "indoors"
                    : "outdoors",
        );
      }
    },

    /** What the visitor can do at this place. */
    get offer() {
      if (game.halted) return null;
      const { at, heading } = player.view();
      // Who sees through their own eyes means what they look at, wherever they walk.
      return bestOffer(offers(), { at, heading: camera.first ? camera.heading : heading });
    },
    interact() {
      const { offer } = game;
      if (!offer) return;
      if (cars?.holds || rest.holds || drones?.holds) return offer.act();
      player.interact(headingTo(player.view().at, offer.at));
      offer.act();
    },
    /** The exhibit that the visitor is reading. They stand still and see it from the front. */
    reading: null as Exhibit | null,
    open(id: string) {
      game.reading = exhibits.find(id);
      opened = game.reading?.machine.version ?? 0;
      game.halted = game.reading !== null;
      camera.focus(game.reading);
    },
    close() {
      game.reading = null;
      game.halted = false;
      camera.focus(null);
    },
    /** Opens the list of floors, or closes it. */
    choose(yes: boolean) {
      game.choosing = yes && game.where !== null;
    },
    /** Shows the way to a room of this building. */
    goTo(room: string) {
      game.choosing = false;
      return finder.go(game.where, room);
    },
    /** The robot of the building that the visitor is in, or the one that is still talking to them. */
    get guide() {
      return (
        guides.find(({ isVisited }) => isVisited) ??
        guides.find(({ speech }) => speech.busy) ??
        null
      );
    },
    /** The district to which a light on the ground leads, because the visitor chose it at a model. */
    get lit(): DistrictId | null {
      for (const { content, machine } of exhibits.all) {
        const { show } = content;
        if (show?.type !== "object-with-callouts") continue;
        const leads = show.callouts[machine.pick]?.leads;
        if (leads) return leads;
      }
      return null;
    },
    /** The elevator that the visitor stands in. */
    get cabin() {
      const { at } = player.view();
      return elevators.find((elevator) => elevator.holds(at)) ?? null;
    },

    /** Puts the visitor somewhere else, never under the ground. */
    teleport(to: { at: Vec3; heading: number }) {
      cars?.drop();
      rest.drop();
      drones?.drop();
      flew = false;
      const lowest = world.land ? floorAt(world.land, to.at.x, to.at.z) : -Infinity;
      player.teleport({ ...to, at: { ...to.at, y: Math.max(to.at.y, lowest) } });
      camera.reset(to.heading);
    },

    dispose: () => world.dispose(),
  };
  return game;
}

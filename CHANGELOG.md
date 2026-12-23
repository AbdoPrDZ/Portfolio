# Changelog

What changed for visitors and for people who work on Pr's Land. The form follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the numbers follow [Semantic Versioning](https://semver.org/). Before 1.0.0 anything can still change.

## [Unreleased]

### Changed

- Replaced the browser icon with the supplied monogram.

## [0.1.0] - 2026-12-23

The first version. It is complete enough to walk through. The site is not online yet.

### Added

**The city**

- A city of six districts around a plaza, with streets, a ring road, squares, signs, and a line on the ground to every door.
- The outside of all 24 buildings. Seven are open: the Welcome Pavilion, the four buildings of Enterprise Systems, and the two of
  Robotics & Embedded.
- Hills, mountains, trees, a fountain, and a lake with a waterfall. Visitors can swim.
- Sun, moon, sky and shadows that follow the visitor's local time. Any hour of the day can be chosen.
- Robots who live in the city: they walk, sit, look around and talk to each other.

**Moving around**

- Walking, running and jumping by keyboard, mouse and touch. After one click the view follows the mouse, until Escape.
- Seven cars to drive, with boost and drift. They can also take the visitor to a district by themselves.
- Stairs and elevators in every building. Nothing can lock a visitor in.

**Inside the buildings**

- One robot for each building. It leads a tour or follows, with subtitles, a voice and a menu.
- Eleven types of exhibits, and two of the four special ones: a module that is installed, and a test track with a model of the
  autonomous car of 2019.
- Every exhibit says what it is based on: real data, a simulation or a concept.

**Sound**

- Engine, water, birds, wind, steps, doors, elevators and voices without words. Sound starts only after the visitor's first
  action, and one key turns it off.

**Normal pages**

- `/portfolio` with 39 projects, career, skills and contact, readable without JavaScript and by keyboard.
- `/credits` with everything that somebody else made.

**For the work on it**

- The licence: GNU General Public License, version 3.
- The city, its buildings and all texts are data, checked at every build.
- 753 unit tests, 200 automated visits and 48 browser tests, a check for private names, and `npm run measure`.

### Known limits

- 17 buildings are closed. There is no map, no search and no saved progress yet.
- The texts have not been read completely by the owner, and nobody has judged the sounds by ear.
- On the test computer (Intel UHD 630, 1920 x 1080) a typical picture takes 13.0 ms; the goal is 12.5 ms. The times of the last
  change have to be measured again.
- The city was tested only in Chromium. Phones work with touch, but are not tuned yet.
- English only.

[Unreleased]: https://github.com/AbdoPrDZ/Portfolio/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/AbdoPrDZ/Portfolio/releases/tag/v0.1.0

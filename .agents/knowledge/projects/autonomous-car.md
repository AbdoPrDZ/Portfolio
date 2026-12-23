# Autonomous car with Arduino (2019)

A small car that drives itself and avoids walls, documented as a complete build guide in Arabic.

| | |
|---|---|
| Field | Robotics and embedded |
| Repository | https://github.com/AbdoPrDZ/Auto-car-objects-.stl- (public, no licence) |
| Date | 2019-10-20 to 2019-10-22 |
| Content | 9-page Arabic guide (PDF), 12 STL parts (about 39 MB). No `.ino` file: the code is in the guide's screenshots |
| Publish | show for the project. The STL files are not used: their origin is not confirmed |
| Source | The PDF and the file list, read 2026-12-22 |

## Parts

Arduino Uno, breadboard, two wheels with DC motors, caster wheel, 9 V battery, chassis, potentiometer, L298N motor
driver, HC-SR04 ultrasonic sensor, SG90 180° servo that turns the sensor.

## Wiring

| Part | Pin |
|---|---|
| Ultrasonic trigger / echo | 13 / 12 |
| Servo | 9 |
| Potentiometer | A0 |
| Motor 1 back / forward | 2 / 3 |
| Motor 2 forward / back | 4 / 5 |

## How it is put together

From the pictures on page 9 of the guide: a violet plate with a round nose. The battery is at the back. The Arduino lies
lengthwise behind the middle, with its USB socket backward. The breadboard is before it and carries the red motor driver, with the
knob at its left front. The blue servo is at the front, and holds the sensor on a blue arm. The two wheels are yellow.

## How it drives

1. Measure the distance ahead: `distance = duration * 0.034 / 2` (cm).
2. Read the stop distance from the potentiometer: `((analogRead(A0) + 115) * 50) / 1023`, about 6 to 56 cm.
3. Path clear: drive forward. Otherwise: stop and scan.
4. Scan: turn the sensor to 45° (right), then 135° (left), and turn toward the side with more room.
5. Neither side has room: drive backward for two seconds, then try again.

In the code this is `GetDistance` (page 6), the main loop (page 5) and `ScanAllSides` (page 7). Before and after each look the
program waits for one second; the comments in the code say "1min". A turn lasts two seconds.

Known flaw: the guide compares with `Right>Left>distancestop`, which in C does not mean what it says. `Right>Left` gives 1 or 0, and
the stop distance is never below 5: so the answer is always no, for both sides. The exhibit follows the intended logic and
shows the flaw as a lesson.

The program has no memory. In a dead end the car drives back and tries the same way again, until somebody takes a wall away.

## Exhibition

**The strongest interactive idea in the city.** A test track where a model of the car runs this exact logic. Visitors
turn the potentiometer, place walls and watch the sensor sweep. Beside it: an exploded view of the parts, the wiring
table and the original guide.

The model is built in code from the parts and wiring above. The owner has no other Arduino material (2026-12-22): no
sketch, photos or video, and no other project.

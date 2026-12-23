import type { Project } from "../schema.ts";

export const robotics: Project[] = [
  {
    id: "autonomous-car",
    name: "Autonomous Arduino car",
    summary:
      "A small car that drives itself and avoids walls, with a complete build guide in Arabic.",
    field: "robotics",
    visibility: "show",
    lead: true,
    years: { from: 2019 },
    stack: ["Arduino Uno", "C++", "Ultrasonic sensor", "Servo", "L298N motor driver"],
    origin: "own",
    sections: [
      {
        title: "How it drives",
        points: [
          {
            title: "Look",
            text: "An ultrasonic sensor measures the distance ahead from the time an echo takes to return.",
          },
          {
            title: "Compare",
            text: "A knob sets the stop distance, from about 6 to 56 cm. If the path is clear, the car drives on.",
          },
          {
            title: "Scan",
            text: "Otherwise it stops, turns the sensor to the right and then to the left, and measures both sides.",
          },
          {
            title: "Choose",
            text: "It turns toward the side with more room. If neither side has room, it backs up for two seconds and tries again.",
          },
        ],
      },
      {
        title: "What it is made of",
        text: "An Arduino Uno and a breadboard, two wheels with DC motors, a caster wheel, a 9 V battery, a chassis, a potentiometer, an L298N motor driver, an HC-SR04 ultrasonic sensor and an SG90 servo that turns it.",
      },
      {
        title: "A lesson in the code",
        text: "The guide compares three values in one line: Right>Left>distancestop. In C this does not mean what it says. The first comparison gives 0 or 1, and that number is then compared with the distance.",
      },
      {
        title: "The guide",
        text: "Nine pages in Arabic, with the parts, the wiring and the code.",
      },
    ],
    links: [
      {
        label: "The guide on GitHub",
        url: "https://github.com/AbdoPrDZ/Auto-car-objects-.stl-",
      },
    ],
    credits: [],
  },
  {
    id: "rlc-circuit-tool",
    name: "RLC circuit tool",
    summary: "A desktop tool that draws the graphs and the Fresnel diagram of an RLC circuit.",
    field: "robotics",
    visibility: "limited",
  },
];

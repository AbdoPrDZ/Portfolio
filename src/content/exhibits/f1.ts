import type { ExhibitTexts } from "../schema.ts";

/** The guide from 2019. The code in it is only in its pictures, so it was copied from there by hand. */
const guide = (page: number) => `Auto-car-objects-.stl-, the guide, page ${page}`;
const language = "Arduino C++";

export const f1: ExhibitTexts = {
  "f1.0.reception.car": {
    title: "The car, taken apart",
    text: "The parts of the car from 2019 float in the air, each one over its place. Walk around it, and ask a part for its name.",
    show: {
      type: "object-with-callouts",
      object: "car",
      callouts: [
        {
          at: [-0.36, 1.36, -0.5],
          title: "Arduino Uno",
          text: "The only part that decides. It repeats one short program, again and again.",
        },
        {
          at: [0.1, 1.92, 0.14],
          title: "Motor driver, L298N",
          text: "It feeds the two motors, and can turn each of them forward or backward.",
        },
        {
          at: [1.06, 1.78, 1.5],
          title: "Ultrasonic sensor, HC-SR04",
          text: "Two eyes that hear: one sends out a sound, the other one waits for its echo.",
        },
        {
          at: [0.42, 1.3, 0.86],
          title: "Servo, SG90",
          text: "It turns the sensor: to the right, to the left, and back to the front.",
        },
        {
          at: [0.77, 1.68, 0.04],
          title: "Knob",
          text: "A resistor that can be turned. It sets how close the car may come to a wall.",
        },
        {
          at: [0.4, 1.1, 0.62],
          title: "Breadboard",
          text: "It carries the small parts and joins their wires.",
        },
        {
          at: [-1.12, 0.36, 0.86],
          title: "Motors and wheels",
          text: "One wheel forward and one backward: so the car turns on the spot.",
        },
        {
          at: [-0.82, 1.16, -1.29],
          title: "Battery",
          text: "Nine volts for all parts. The small wheel below it keeps the car level.",
        },
      ],
    },
  },
  "f1.0.track.drive": {
    title: "The test track",
    text: "A model of the car, five times as large, drives with the logic of 2019. Turn its knob, and put walls in its way.",
    show: {
      type: "autonomous-car",
      situations: {
        open: {
          title: "An open field",
          text: "Nothing is in the way, only the edge of the track. The car drives until it hears that edge.",
        },
        wall: {
          title: "One wall",
          text: "The simplest case. It stops, listens to both sides, and turns to the side with more room.",
        },
        corner: {
          title: "A corner",
          text: "No way ahead, and none on the right. Watch what the sensor hears on each side.",
        },
        "dead-end": {
          title: "A dead end",
          text: "It drives back for two seconds, and tries the same way again: it has no memory. It needs you. Take a wall away.",
        },
        maze: {
          title: "Many walls",
          text: "All cases together. Turn the knob while it drives: with another distance it chooses another way.",
        },
      },
    },
  },
  "f1.1.sensor.echo": {
    title: "Seeing with sound",
    text: "A sound goes out, an echo comes back, and the time between them gives the distance.",
    show: {
      type: "flow-line",
      travels: "A sound, and its echo",
      loop: true,
      stations: [
        {
          title: "Look ahead",
          text: "The servo holds the sensor at 90 degrees. That is straight ahead.",
        },
        {
          title: "Send a sound",
          text: "The Arduino gives a sign of ten microseconds, and the sensor sends a tone too high for our ears.",
        },
        {
          title: "Wait for the echo",
          text: "The tone meets a wall and comes back. The Arduino measures how long that takes.",
        },
        {
          title: "Time to distance",
          text: "Sound travels 340 metres in a second. Half of the time is the way to the wall.",
        },
        {
          title: "Compare",
          text: "More room than the knob asks for? Then it drives on. Less? Then it stops.",
        },
        {
          title: "Look to both sides",
          text: "After a stop the servo turns to 45 and to 135 degrees, and a new sound asks on each side.",
        },
      ],
    },
  },
  "f1.2.build.code": {
    title: "The code of the car",
    text: "Three parts of the program: an echo becomes centimetres, the knob becomes a distance, and the sensor looks around.",
    show: {
      type: "code-wall",
      samples: [
        {
          title: "From an echo to a distance",
          language,
          source: guide(6),
          code: `void GetDistance()
{
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  duration = pulseIn(echoPin, HIGH);
  distance = duration*0.034/2;
}`,
          marks: [9, 10],
          note: "The sound goes to the wall and back again, so the result is divided by two.",
        },
        {
          title: "From the knob to a distance",
          language,
          source: guide(5),
          code: `distancestop = ((analogRead(resistancevar)+115)*50)/1023;

// comparing the distance with distancestop
if(distance>distancestop)
{
  // forward the car
  digitalWrite(Motor1F, HIGH); // Motor1 forward
  digitalWrite(Motor2F, HIGH); // Motor2 forward
  digitalWrite(Motor1B, LOW);
  digitalWrite(Motor2B, LOW);
  delay(50); // wait
}`,
          marks: [1, 4],
          note: "The knob gives 0 to 1023. The 115 makes sure that the distance is never zero: it is about 6 to 56 cm.",
        },
        {
          title: "Looking to both sides",
          language,
          source: guide(7),
          code: `// get the distance on Right side
servo1.write(45); // rotate the Servo on Right side (45°)
delay(1000); // wait 1min
GetDistance(); // start scan for get a distance
Right = distance;
delay(1000); // wait 1min
// get the distance on Left side
servo1.write(135); // rotate the Servo on Left side (135°)
delay(1000); // wait 1min
GetDistance(); // start scan for get a distance
Left = distance;`,
          marks: [2, 5, 8, 11],
          note: "Turn, wait, listen, remember. The comments say a minute, but 1000 is one second.",
        },
      ],
    },
  },
  "f1.2.build.guide": {
    title: "The guide, in Arabic",
    text: "Everything that somebody needs to build this car: the parts, the program and the wiring.",
    show: {
      type: "story-wall",
      panels: [
        {
          title: "Nine pages from 2019",
          text: "Written in Arabic in October 2019. It begins with what an Arduino is, and ends with the finished car.",
        },
        {
          title: "Wiring: to see",
          text: "The sensor sends on pin 13 and listens on pin 12. The servo is on pin 9, and the knob on A0.",
        },
        {
          title: "Wiring: to drive",
          text: "Motor 1 goes back with pin 2 and forward with pin 3. Motor 2 goes forward with pin 4 and back with pin 5.",
        },
        {
          title: "Putting it together",
          text: "First the plate, then the boards and wheels, at last the wires. One advice: take many colours, so nobody mixes them up.",
        },
      ],
    },
  },
  "f1.2.build.condition": {
    title: "What does Right>Left>distancestop ask?",
    text: "One line of the guide decides whether the car turns to the right. How does the computer read it?",
    show: {
      type: "decision-wall",
      options: [
        {
          title: "Is right the largest, and left above stop?",
          text: "This is how a person reads it, and nearly what was meant.",
        },
        {
          title: "Is a 1 or a 0 above stop?",
          text: "First right > left. The answer is 1 or 0, and only that number is compared with stop.",
        },
        {
          title: "Nothing. It is a mistake, and stops it",
          text: "The computer refuses the line, and the program never starts.",
        },
      ],
      chosen: 1,
      reason:
        "The stop distance is never below 5, so the answer is always no. The car should turn to the side with more room, if there is enough. The model on the track follows what was meant.",
    },
  },
};

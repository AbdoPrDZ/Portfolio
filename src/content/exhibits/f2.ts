import type { ExhibitTexts } from "../schema.ts";

export const f2: ExhibitTexts = {
  "f2.0.reception.circuit": {
    title: "The giant circuit",
    text: "A circuit so large that you can walk along it: from the source through the resistor, the coil and the capacitor.",
    show: {
      type: "flow-line",
      travels: "The current",
      loop: true,
      stations: [
        {
          title: "Source",
          part: "source",
          text: "It pushes the current around the circuit, first one way and then the other.",
        },
        {
          title: "Resistor",
          part: "resistor",
          text: "It lets less through and becomes warm. Current and voltage rise and fall together.",
        },
        {
          title: "Coil",
          part: "coil",
          text: "It holds against every change. So the current comes later than the voltage.",
        },
        {
          title: "Capacitor",
          part: "capacitor",
          text: "It fills and becomes empty again. Here the current comes first, and the voltage later.",
        },
      ],
    },
  },
  "f2.1.circuits.learning": {
    title: "What comes next",
    text: "Subjects that AbdoPrDZ is learning now. Learning, not mastered: no project here proves them yet.",
    show: {
      type: "story-wall",
      panels: [
        {
          title: "Learning: SCADA",
          text: "How a few people in a control room see a whole plant: its values, its alarms and its switches.",
        },
        {
          title: "Learning: OPC UA",
          text: "A common language, so machines from different makers can say what they measure and what it means.",
        },
        {
          title: "Learning: Modbus TCP",
          text: "A simple way to ask a device for its numbers, over a normal network.",
        },
      ],
    },
  },
};

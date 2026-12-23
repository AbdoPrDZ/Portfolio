import type { ExhibitTexts } from "../schema.ts";

export const b3: ExhibitTexts = {
  "b3.0.reception.sockets": {
    title: "Plugs and sockets",
    text: "In this hall a contract between two systems has three parts. Plug them in, one after the other. Only when all of them fit, the two can talk.",
    show: {
      type: "switchboard",
      choose: "many",
      nothing: "Nothing is plugged in. Two systems, two languages, and silence.",
      options: [
        {
          title: "The address",
          result:
            "One system knows where the other can be asked. Without it, no request ever arrives.",
        },
        {
          title: "The language",
          result:
            "Both write their data in the same form, for example JSON. Now each can read the other.",
        },
        {
          title: "The key",
          result: "It shows who is asking. So the other side can decide what this one may do.",
        },
        {
          title: "The connection",
          result: "Address, language and key fit. The plug goes in, and the two systems talk.",
          needs: [0, 1, 2],
        },
      ],
    },
  },
  "b3.1.clients.good-api": {
    title: "What makes a good API?",
    text: "An API is the part of a system that other programs use. These four things make it pleasant to work with.",
    show: {
      type: "story-wall",
      panels: [
        {
          title: "Clear names",
          text: "An address says what it is about: “orders” gives orders. Nobody has to guess, and nobody has to ask.",
        },
        {
          title: "The same shape",
          text: "Every answer is built in the same way. A program that can read the first one can read all of them.",
        },
        {
          title: "Errors that help",
          text: "“Something went wrong” helps nobody. A good error says what is missing and what to do next.",
        },
        {
          title: "Kept promises",
          text: "What works today still works after the next update. A big change gets a new version, and the old one stays for a while.",
        },
      ],
    },
  },
  "b3.2.messages.event": {
    title: "An event crosses the room",
    text: "Press start at one end, and a light goes on at the other. Nobody on the way has to ask again and again whether something happened.",
    show: {
      type: "flow-line",
      travels: "One event",
      stations: [
        {
          title: "The button",
          text: "Somebody presses it. In a real app this could be a new message, or an order that changed.",
        },
        {
          title: "The application",
          text: "It runs on the server, for example with Laravel. It says what happened, and in which channel.",
        },
        {
          title: "Redis",
          text: "It passes the news on at once, to every program on the server that is listening.",
        },
        {
          title: "The channel",
          text: "A socket server sends it to all who follow this channel. A private one first checks who they are.",
        },
        {
          title: "The client",
          text: "The phone has kept its connection open, so it hears the news immediately. The light goes on.",
        },
      ],
    },
  },
};

import type { ExhibitTexts } from "../schema.ts";

export const a3: ExhibitTexts = {
  "a3.0.reception.phones": {
    title: "A wall of phones",
    text: "A wall of phones that wakes up as the visitor walks past. Each phone names one thing that has to work before an app can be used.",
  },
  "a3.1.control.release": {
    title: "Sending a release",
    text: "The control room of a private app store. The visitor sends a version to the testers first, then to everyone, and domains decide who sees which app.",
  },
  "a3.2.clients.rollback": {
    title: "The update that breaks",
    text: "The visitor sends a broken update on purpose. Each phone notices that the app does not start, and goes back to the version that worked.",
  },
  "a3.2.store.store": {
    title: "OTAStore",
    text: "The store on the phone: the apps a person may install, and an app that receives an update.",
  },
  "a3.3.7isab.pages": {
    title: "The pages of 7isab",
    text: "The first page, prayers, tasks and the wallet, and the app in Arabic from right to left.",
  },
  "a3.3.7isab.story": {
    title: "Private and offline",
    text: "Prayer times, a Quran reader, tasks and a wallet, in three languages. Records are encrypted on the phone before they are stored or sent. In development.",
  },
  "a3.4.ussd.command": {
    title: "The path of a USSD command",
    text: "A small web server runs on the phone. A command arrives from its page or from another program, and the phone runs it with the chosen SIM card.",
  },
  "a3.4.chat.message": {
    title: "The path of a message",
    text: "A chat message is encrypted, sent through the server and Pusher, and appears on the other phone.",
  },
};

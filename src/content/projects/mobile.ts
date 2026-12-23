import type { Project } from "../schema.ts";

export const mobile: Project[] = [
  {
    id: "otacenter",
    name: "OTACenter",
    summary:
      "A self-hosted platform that delivers apps and over-the-air updates for React Native and Expo.",
    field: "mobile",
    maturity: "released",
    visibility: "show",
    lead: true,
    years: { from: 2026 },
    stack: ["Laravel", "React", "TypeScript", "Kotlin", "React Native", "Expo", "LDAP", "Docker"],
    origin: "own",
    sections: [
      {
        title: "The problem",
        text: "Teams that ship internal apps need a private store, and a way to fix an app without a full store release.",
      },
      {
        title: "What it does",
        points: [
          {
            title: "A store of your own",
            text: "Publishes apps and versions. People install them from a public or private store, a link or a QR code.",
          },
          {
            title: "Updates over the air",
            text: "Sends new JavaScript to installed apps, as an optional or a forced update.",
          },
          {
            title: "Controlled access",
            text: "People sign in with LDAP or a local account. Domains decide who sees which app.",
          },
          { title: "Statistics", text: "Per app, version, user and device." },
        ],
      },
      {
        title: "The family",
        points: [
          {
            title: "react-ota-client",
            text: "The Android update engine for React Native, in Kotlin: download, verify, swap.",
          },
          {
            title: "expo-ota-client",
            text: "The same for Expo on Android and iOS, built on expo-updates.",
          },
          { title: "OTAStore", text: "The app store for phones, in React Native." },
        ],
      },
      {
        title: "Decisions",
        points: [
          {
            title: "A bad update undoes itself",
            text: "A bundle that fails to start is rolled back automatically, so it cannot break an installed app.",
          },
          {
            title: "Testers first, then everyone",
            text: "A demo release goes to testers. The same build is then promoted to everyone.",
          },
        ],
      },
    ],
    links: [
      {
        label: "OTACenter on GitHub",
        url: "https://github.com/AbdoPrDZ/OTACenter",
        licence: "GPL-3.0",
      },
      {
        label: "react-ota-client",
        url: "https://github.com/AbdoPrDZ/react-ota-client",
        licence: "MIT",
      },
      {
        label: "expo-ota-client",
        url: "https://github.com/AbdoPrDZ/expo-ota-client",
        licence: "MIT",
      },
      { label: "OTAStore", url: "https://github.com/AbdoPrDZ/OTAStore", licence: "GPL-3.0" },
    ],
    credits: [],
  },
  {
    id: "7isab",
    name: "7isab",
    summary:
      "An end-to-end encrypted app for prayers, Quran, tasks and a wallet, which works offline.",
    field: "mobile",
    maturity: "in development",
    visibility: "show",
    lead: false,
    years: { from: 2026 },
    stack: ["Expo", "React Native", "TypeScript", "Laravel", "PostgreSQL"],
    origin: "own",
    sections: [
      {
        title: "Where it stands",
        text: "The app is being tested on real devices.",
      },
      {
        title: "What it does",
        points: [
          {
            title: "Prayers and Quran",
            text: "Prayer times are calculated on the phone, and the Quran can be read in the app.",
          },
          { title: "Tasks", text: "Daily, weekly, monthly or yearly, with reminders." },
          {
            title: "Wallet",
            text: "Accounts in several currencies, budgets, savings plans, debts and zakat.",
          },
          {
            title: "Three languages",
            text: "Arabic from right to left, English and French.",
          },
        ],
      },
      {
        title: "Decisions",
        points: [
          {
            title: "The server cannot read it",
            text: "Records are encrypted on the phone before they are stored or sent. The server keeps encrypted records, ids, types and times, and nothing it could read.",
          },
        ],
      },
    ],
    links: [{ label: "7isab on GitHub", url: "https://github.com/AbdoPrDZ/7isab" }],
    credits: [],
  },
  {
    id: "ussd-command",
    name: "USSDCommand",
    summary: "An Android app that runs USSD commands sent to it through a small local server.",
    field: "mobile",
    visibility: "show",
    lead: false,
    years: { from: 2025 },
    stack: ["Kotlin", "Android", "Redis"],
    origin: "own",
    sections: [
      {
        title: "How it works",
        points: [
          { text: "The phone runs a small web server with a page of its own." },
          { text: "The page, or another program, sends a USSD command, and the phone runs it." },
          { text: "The SIM card can be chosen when the phone has more than one." },
          { text: "Commands can also arrive through Redis." },
        ],
      },
    ],
    links: [{ label: "USSDCommand on GitHub", url: "https://github.com/AbdoPrDZ/USSDCommand" }],
    credits: [],
  },
  {
    id: "chat-app",
    name: "Real-time Chat App",
    summary: "A chat app with encrypted messages, built with Laravel, Flutter and Pusher.",
    field: "mobile",
    visibility: "show",
    lead: false,
    stack: ["Laravel", "Flutter", "Pusher"],
    origin: "own",
    sections: [{ title: "The code", text: "It has no public repository." }],
    links: [],
    credits: [],
  },
  {
    id: "assets-review-app",
    name: "Assets Review App",
    summary: "An app that helps field teams inspect assets.",
    field: "mobile",
    visibility: "limited",
  },
  {
    id: "sale-order-preparation-app",
    name: "Sale Order Preparation App",
    summary: "An app that helps warehouse teams prepare orders.",
    field: "mobile",
    visibility: "limited",
  },
];

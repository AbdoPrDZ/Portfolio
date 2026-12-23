import type { Project } from "../schema.ts";

export const openSource: Project[] = [
  {
    id: "realtime-packages",
    name: "Real-time and storage packages",
    summary:
      "Five open-source packages for Flutter, Laravel and Node.js: live messages and local storage.",
    field: "open-source",
    maturity: "released",
    visibility: "show",
    lead: false,
    years: { from: 2022, to: 2026 },
    stack: [
      "Dart",
      "Flutter",
      "Kotlin",
      "TypeScript",
      "Laravel Echo",
      "Socket.IO",
      "Pusher",
      "Redis",
    ],
    origin: "builds on others",
    sections: [
      {
        title: "The packages",
        points: [
          {
            title: "pusher_client_socket",
            text: "A Pusher client for every Flutter platform, with public, private, encrypted and presence channels. It reconnects by itself.",
          },
          {
            title: "laravel_echo_null",
            text: "A Laravel Echo client for Flutter, with Socket.IO and Pusher.",
          },
          {
            title: "storage_database",
            text: "A local storage database for Flutter, with sources that can be replaced.",
          },
          {
            title: "pusher_client_fixed",
            text: "A Pusher client for Flutter with an error of the Kotlin SDK fixed.",
          },
          {
            title: "fixed-laravel-echo-server",
            text: "The Laravel Echo server, updated to a current Socket.IO. It is on npm.",
          },
        ],
      },
      {
        title: "Continuing other people’s work",
        text: "Three of the five pick up packages that others began, and keep them working. Their authors are credited on this page.",
      },
    ],
    links: [
      {
        label: "pusher_client_socket",
        url: "https://github.com/AbdoPrDZ/pusher_client_socket",
        licence: "Unlicense",
      },
      {
        label: "laravel_echo_null",
        url: "https://github.com/AbdoPrDZ/laravel_echo_null",
        licence: "MIT",
      },
      {
        label: "storage_database",
        url: "https://github.com/AbdoPrDZ/storage_database",
        licence: "Unlicense",
      },
      {
        label: "pusher_client_fixed",
        url: "https://github.com/AbdoPrDZ/pusher_client_fixed",
        licence: "MIT",
      },
      {
        label: "fixed-laravel-echo-server",
        url: "https://github.com/AbdoPrDZ/fixed-laravel-echo-server",
        licence: "MIT",
      },
    ],
    credits: [
      { name: "Kakajan SH", work: "Author of laravel_echo, continued as laravel_echo_null" },
      {
        name: "Romario Chinloy",
        work: "Author of pusher_client, continued as pusher_client_fixed",
      },
      {
        name: "Thiery Laverdure",
        work: "Author of laravel-echo-server, continued as fixed-laravel-echo-server",
      },
    ],
  },
  {
    id: "pusher-client-cpp",
    name: "pusher_client_cpp",
    summary: "A C++ library that connects a program to Pusher and handles its live events.",
    field: "open-source",
    visibility: "show",
    lead: false,
    years: { from: 2023 },
    stack: ["C++17", "Boost", "WebSocket"],
    origin: "own",
    sections: [
      {
        title: "What it does",
        points: [
          { text: "Connects to Pusher over a WebSocket." },
          { text: "Subscribes to channels, and handles one event or all of them." },
          { text: "Authenticates channels through a function the program supplies." },
        ],
      },
    ],
    links: [
      {
        label: "pusher_client_cpp on GitHub",
        url: "https://github.com/AbdoPrDZ/pusher_client_cpp",
        licence: "BSL-1.0",
      },
    ],
    credits: [],
  },
  {
    id: "codesecretary",
    name: "CodeSecretary",
    summary: "Automatic time tracking for developers that keeps the raw activity private.",
    field: "open-source",
    maturity: "in development",
    visibility: "show",
    lead: false,
    years: { from: 2026 },
    stack: ["Rust", "Python", "PostgreSQL", "React", "TypeScript", "Keycloak"],
    origin: "own",
    sections: [
      {
        title: "How it works",
        points: [
          {
            title: "Collect",
            text: "A local agent notes activity in the editor and in Git. It hides credentials before anything leaves the computer.",
          },
          {
            title: "Calculate",
            text: "An engine with fixed rules turns that evidence into work sessions per project.",
          },
          {
            title: "Share",
            text: "Teammates see only the totals that a person submits.",
          },
        ],
      },
      {
        title: "Decisions",
        points: [
          {
            title: "Never the content",
            text: "It does not collect what is in a file, what is typed, the clipboard or screenshots.",
          },
          {
            title: "AI never sets a duration",
            text: "The same evidence always gives the same result, and each session can be explained.",
          },
        ],
      },
      {
        title: "Planned, not built",
        text: "Collectors for the browser and the shell, a raw archive, AI features and an Android app.",
      },
    ],
    links: [{ label: "CodeSecretary on GitHub", url: "https://github.com/AbdoPrDZ/CodeSecretary" }],
    credits: [],
  },
  {
    id: "digital-clock",
    name: "Digital-Clock",
    summary: "A transparent desktop clock that stays above the other windows.",
    field: "open-source",
    visibility: "show",
    lead: false,
    years: { from: 2025 },
    stack: ["Python", "Tkinter"],
    origin: "own",
    sections: [
      {
        title: "What it does",
        points: [
          { text: "Shows the time and the date, and moves by dragging." },
          { text: "Takes its font, colours and sizes from a settings file." },
          { text: "Runs on Windows, macOS and Linux." },
        ],
      },
    ],
    links: [{ label: "Digital-Clock on GitHub", url: "https://github.com/AbdoPrDZ/Digital-Clock" }],
    credits: [],
  },
];

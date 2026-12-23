import type { Project } from "../schema.ts";

export const backend: Project[] = [
  {
    id: "stock-management",
    name: "Stock Management System",
    summary: "Inventory, brands and orders, with dashboards. Built with Laravel.",
    field: "backend",
    visibility: "show",
    lead: false,
    years: { from: 2025 },
    stack: ["Laravel", "PHP", "Livewire"],
    origin: "own",
    sections: [
      {
        title: "What it does",
        text: "It keeps products and their brands, and turns a cart into an order. Dashboards show where things stand.",
      },
    ],
    links: [],
    credits: [],
  },
  {
    id: "smart-proxy-pass",
    name: "Smart Proxy Pass",
    summary: "A gateway that checks who is asking before it passes a request on.",
    field: "backend",
    visibility: "limited",
  },
  {
    id: "sawa9ly-api",
    name: "sawa9ly-api",
    summary: "An unofficial client for an online shop that has no public API.",
    field: "backend",
    visibility: "limited",
  },
  {
    id: "kaizen-exchange",
    name: "Kaizen Exchange",
    summary: "An exchange app with its own server.",
    field: "backend",
    visibility: "limited",
  },
  {
    id: "service-electronic",
    name: "Service Electronic",
    summary: "A mobile app with its own server.",
    field: "backend",
    visibility: "limited",
  },
  {
    id: "transfer-tracking",
    name: "Transfer tracking",
    summary: "A backend for tracking transfers.",
    field: "backend",
    visibility: "limited",
  },
];

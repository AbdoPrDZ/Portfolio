import type { Profile } from "./schema.ts";

export const profile: Profile = {
  name: "Abderrahmane GUERGUER",
  handle: "AbdoPrDZ",
  titles: ["Software Developer", "Full-Stack Developer", "ERP Developer"],
  tagline: "Engineering Ideas Into Digital Reality",
  introduction:
    "Business systems, mobile apps, AI tools and a car that drives itself. Freelance from 2019 to 2025, and Software Engineer at SARL Broad Technology since 2025.",
  country: "Algeria",
  timeZone: "UTC+1",
  languages: [
    { name: "Arabic", level: "native" },
    { name: "English", level: "professional" },
    { name: "French", level: "intermediate" },
  ],
  links: [
    { label: "LinkedIn", url: "https://linkedin.com/in/abdoprdz" },
    { label: "GitHub", url: "https://github.com/AbdoPrDZ" },
  ],
};

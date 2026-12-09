/**
 * Single source of truth for the project's name, authors and links.
 * Metadata, JSON-LD, the nav, the footer and the People page all read from here.
 */

function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercelProd) return `https://${vercelProd}`;
  return "http://localhost:3000";
}

export const site = {
  name: "Patient-Tap",
  shortName: "Patient-Tap",
  tagline: "Tap a card. The board reads it. The page shows it.",
  description:
    "Patient-Tap is a Logic Design and Microprocessors (LDAM) course project: an RC522 NFC reader on an Arduino Uno, with 74153 and 74138 logic chips and a buzzer, that reads an encrypted emergency medical ID card and shows it live on this website.",
  url: resolveSiteUrl(),
  locale: "en_IN",
  themeColor: "#191919",

  course: "Logic Design and Microprocessors (LDAM)",
  institute: "Vishwakarma Institute of Technology, Pune",
  academicYear: "AY 2026-27",

  links: {
    github: "https://github.com/viralala/Patient-Tap",
  },

  /** Authors, exactly as in the paper. Add a `role` to show it under a name. */
  team: [
    { name: "Viral Dhoka", dept: "Computer Engineering", role: "" },
    { name: "Tanaya Thorat", dept: "Computer Engineering", role: "" },
    { name: "Samarth Dhage", dept: "Computer Engineering", role: "" },
    { name: "Vyanktesh Yeole", dept: "Computer Engineering", role: "" },
    { name: "Samruddhi Wankhede", dept: "Computer Engineering", role: "" },
    { name: "Vedant Patil", dept: "Information Technology", role: "" },
  ],

  updated: "2026-12-09",
} as const;

export function absoluteUrl(path = "/"): string {
  return `${site.url}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Every public page: feeds the sitemap and keeps nav/footer links honest. */
export const PUBLIC_ROUTES = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/hardware", priority: 0.9, changeFrequency: "weekly" },
  { path: "/app", priority: 0.8, changeFrequency: "monthly" },
  { path: "/research", priority: 0.8, changeFrequency: "monthly" },
  { path: "/people", priority: 0.6, changeFrequency: "monthly" },
] as const;

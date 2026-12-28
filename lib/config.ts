// Change the name, dates or links here and every page and email follows.
export const site = {
  name: "Ball Knowledge",
  // Vercel tells us its own address, so SITE_URL is only needed for a custom domain.
  url: (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, ""),
  contactEmail: process.env.CONTACT_EMAIL || "ballknowledge@wmars.live",
  xHandle: process.env.X_HANDLE ?? "",
};
export const holdHours = 48;
/** Club totals stay hidden until this many people have confirmed. */
export const raceMinimum = Number(process.env.RACE_MINIMUM ?? 50);
export const displayUrl = site.url.replace(/^https?:\/\//, "");

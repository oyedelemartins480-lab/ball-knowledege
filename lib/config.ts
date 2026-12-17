// Change the name, dates or links here and every page and email follows.
export const site = {
  name: "Ball Knowledge",
  url: (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  contactEmail: process.env.CONTACT_EMAIL ?? "[CONTACT EMAIL]",
  xHandle: process.env.X_HANDLE ?? "",
  betaDay: "19 December",
  openDay: "20 December",
  cupDay: "26 December",
};
export const holdHours = 48;
/** Club totals stay hidden until this many people have confirmed. */
export const raceMinimum = Number(process.env.RACE_MINIMUM ?? 50);
export const displayUrl = site.url.replace(/^https?:\/\//, "");

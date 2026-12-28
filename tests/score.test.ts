import assert from "node:assert/strict";
import { test } from "node:test";
import { degreeLevel, grid, liveStreak, nextStreak, points, rankProgress, ratingChanges, tierOf, xpFor } from "../lib/score";
import { addDays, lagosDay, lagosTime, weekOf } from "../lib/time";

test("points: 500 for right, up to 500 for speed, 100 from the third in a row", () => {
  assert.equal(points(true, 0, 1), 1000); assert.equal(points(true, 15000, 1), 500); assert.equal(points(true, 7500, 1), 750);
  assert.equal(points(true, 0, 3), 1100); assert.equal(points(false, 0, 9), 0); assert.equal(points(true, 99999, 1), 500);
});
test("ranks change exactly on the line", () => {
  assert.equal(tierOf(0).name, "Grassroots"); assert.equal(tierOf(499).name, "Grassroots"); assert.equal(tierOf(500).name, "Academy"); assert.equal(tierOf(1e9).name, "Legend");
  assert.equal(rankProgress(400).left, 100); assert.equal(rankProgress(50000).next, undefined);
});
test("XP: a game with no answers earns nothing, practice is halved and capped", () => {
  const g = { kind: "public" as const, score: 6000, answered: 10, place: 5, field: 10, soloToday: 0 };
  assert.equal(xpFor(g), 320); assert.equal(xpFor({ ...g, answered: 0 }), 0); assert.equal(xpFor({ ...g, place: 1 }), 420); assert.equal(xpFor({ ...g, place: 1, field: 2 }), 320);
  assert.equal(xpFor({ ...g, kind: "solo" }), 160); assert.equal(xpFor({ ...g, kind: "solo", soloToday: 950 }), 50); assert.equal(xpFor({ ...g, kind: "solo", soloToday: 1000 }), 0); assert.equal(xpFor({ ...g, kind: "daily", place: 1 }), 370);
});
test("streaks: same day, next day, a freeze, a break, and an earned freeze", () => {
  const s = { streak: 3, longest: 6, last: "2026-12-30", freezes: 0 };
  assert.deepEqual(nextStreak(s, "2026-12-30"), { ...s, event: "same" });
  assert.equal(nextStreak(s, "2026-12-31").streak, 4);
  assert.equal(nextStreak({ ...s, streak: 4 }, "2026-12-31").freezes, 1, "the fifth day earns a freeze");
  const saved = nextStreak({ ...s, freezes: 1 }, "2027-01-01");
  assert.equal(saved.event, "saved"); assert.equal(saved.streak, 4); assert.equal(saved.freezes, 0); assert.equal(saved.frozenDay, "2026-12-31");
  const lost = nextStreak(s, "2027-01-01"); assert.equal(lost.event, "lost"); assert.equal(lost.streak, 1); assert.equal(lost.longest, 6);
  assert.equal(nextStreak({ ...s, freezes: 1 }, "2027-01-02").event, "lost", "a freeze covers one day, not two");
  assert.equal(nextStreak({ streak: 0, longest: 0, last: null, freezes: 0 }, "2027-01-01").event, "started");
  assert.equal(liveStreak(s, "2026-12-31"), 3); assert.equal(liveStreak(s, "2027-01-01"), 0); assert.equal(liveStreak({ ...s, freezes: 1 }, "2027-01-01"), 3);
});
test("ratings: an upset moves more, a win over equals is even, and one player alone moves nothing", () => {
  const p = (id: string, rating: number, place: number, games = 20) => ({ id, rating, place, games });
  const even = ratingChanges([p("a", 1200, 1), p("b", 1200, 2)]); assert.equal(even.get("a"), 16); assert.equal(even.get("b"), -16);
  const upset = ratingChanges([p("a", 1000, 1), p("b", 1400, 2)]); assert.ok(upset.get("a")! > 25);
  assert.equal(ratingChanges([p("a", 1200, 1, 0), p("b", 1200, 2)]).get("a"), 32, "new players move faster"); assert.equal(ratingChanges([p("a", 1200, 1)]).get("a"), 0);
  assert.equal(ratingChanges([p("a", 1200, 1), p("b", 1200, 1)]).get("a"), 0, "a draw between equals changes nothing");
});
test("degrees need the count, the accuracy and the hard questions", () => {
  assert.equal(degreeLevel({ answered: 100, correct: 24, hard: 0 }), 0); assert.equal(degreeLevel({ answered: 200, correct: 25, hard: 0 }), 1);
  assert.equal(degreeLevel({ answered: 200, correct: 100, hard: 0 }), 1); assert.equal(degreeLevel({ answered: 150, correct: 100, hard: 0 }), 2);
  assert.equal(degreeLevel({ answered: 400, correct: 300, hard: 29 }), 2); assert.equal(degreeLevel({ answered: 400, correct: 300, hard: 30 }), 3); assert.equal(degreeLevel({ answered: 900, correct: 750, hard: 150 }), 4);
});
test("Lagos days and weeks", () => {
  assert.equal(lagosDay(new Date("2026-12-31T23:30:00Z")), "2027-01-01"); assert.equal(+lagosTime("2027-01-01", 20), Date.parse("2027-01-01T19:00:00Z"));
  assert.equal(weekOf("2027-01-03"), "2026-12-28"); assert.equal(weekOf("2027-01-04"), "2027-01-04"); assert.equal(addDays("2026-12-31", 1), "2027-01-01"); assert.equal(grid([true, false, null]), "🟩🟥⬛");
});

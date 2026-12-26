const test = require("node:test");
const assert = require("node:assert/strict");
const World = require("../src/world.js");
const Summary = require("../src/summary.js");

const settings = { ...World.defaults(), seed: 495 };
const month = World.makeMonth(settings);
const at = World.layout(settings);
const file = () => ({ opening: { ...month.opening }, days: month.paper.map((day) => day.slice()) });

test("a week is the sum of its days", () => {
  const days = [0, 1, 2, 3, 4, 5, 6];
  const week = Summary.totals(settings, file(), days);
  for (const key of ["planned", "cooked", "trays", "delivered", "kept", "served", "families"]) {
    assert.equal(
      week[key],
      days.reduce((sum, d) => sum + Summary.totals(settings, file(), [d])[key], 0),
    );
  }
  assert.equal(week.trays, week.delivered + week.kept + week.unwritten);
});

test("the dashboard follows a changed number", () => {
  const typed = file();
  const before = Summary.totals(settings, typed, [19]);
  typed.days[19][at.camps[6]] -= 300;
  const after = Summary.totals(settings, typed, [19]);
  assert.equal(after.delivered, before.delivered - 300);
  assert.equal(after.unwritten, before.unwritten + 300);
  assert.equal(after.served, before.served - 100); // three trays for each family
});

test("a camp is never served more families than it has", () => {
  const typed = file();
  typed.days[3][at.camps[0]] = 99999;
  const row = Summary.camps(settings, typed, [3])[0];
  assert.equal(row.missed, 0);
  assert.ok(Summary.totals(settings, typed, [3]).served <= settings.camps.reduce((a, b) => a + b, 0));
});

test("a number that was never typed is unknown, not zero", () => {
  const typed = file();
  typed.days[5][at.camps[1]] = null;
  const row = Summary.camps(settings, typed, [5])[1];
  assert.equal(row.blank, 1);
  assert.equal(row.cover, null);
  assert.equal(row.missed, 0);
  assert.equal(Summary.totals(settings, typed, [5]).blank, 1);
});

test("the store runs out on the day when the plan needs more than is left", () => {
  const typed = file();
  const need = [1, 2, 3].map((n) => World.planNeeds(settings, 19 + n, "rice"));
  typed.days[19][at.store.rice.left] = Math.round(need[0] + need[1] + need[2] / 2);
  const rice = Summary.outlook(settings, typed, 19).find((o) => o.item === "rice");
  assert.equal(rice.runsOut, 22);
  assert.ok(Math.abs(rice.days[2].cover - 0.5) < 0.01);
  assert.ok(rice.order > 0);

  typed.days[19][at.store.rice.left] = 1e6;
  const full = Summary.outlook(settings, typed, 19).find((o) => o.item === "rice");
  assert.equal(full.runsOut, null);
  assert.equal(full.order, 0);
});

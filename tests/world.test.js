const test = require("node:test");
const assert = require("node:assert/strict");
const World = require("../src/world.js");

const sum = (day, list) => list.reduce((total, i) => total + day[i], 0);

test("the same seed always gives the same month", () => {
  const settings = { ...World.defaults(), seed: 12 };
  assert.deepEqual(World.makeMonth(settings), World.makeMonth(settings));
  assert.notDeepEqual(World.makeMonth(settings).paper, World.makeMonth({ ...settings, seed: 13 }).paper);
});

test("the paper adds up on every day, except where a loss is listed", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const settings = { ...World.defaults(), seed };
    const at = World.layout(settings);
    const { paper, opening, events } = World.makeMonth(settings);
    paper.forEach((day, d) => {
      assert.ok(day.every((v) => Number.isInteger(v) && v >= 0));
      const lost = (kind, key, value) =>
        events
          .filter((e) => e.day === d && e.kind === kind && (key === null || e[key] === value))
          .reduce((a, e) => a + e.amount, 0);
      assert.equal(day[at.trays], sum(day, at.camps) + day[at.kept] + lost("camp", null));
      for (const item of World.ITEMS) {
        const s = at.store[item];
        const start = d > 0 ? paper[d - 1][s.left] : opening[item];
        const gap = start + day[s.received] - day[s.used] - lost("store", "item", item) - day[s.left];
        assert.ok(Math.abs(gap) <= 6, `seed ${seed}, day ${d + 1}, ${item}: ${gap}`); // the scale is read within 3 kg, twice
      }
    });
  }
});

test("the plan, the camps and the trays change the month", () => {
  const settings = World.defaults();
  const cooked = (s) => World.makeMonth(s).paper.reduce((total, day) => total + sum(day, World.layout(s).rounds), 0);
  const smaller = { ...settings, plan: settings.plan.map((p) => ({ ...p, pots: 300 })) };
  assert.ok(cooked(smaller) < 0.6 * cooked(settings));

  const at = World.layout(settings);
  const camps = settings.camps.map((tents, c) => (c === 0 ? 1000 : tents));
  assert.ok(
    World.makeMonth({ ...settings, camps }).paper[0][at.camps[0]] > 5 * World.makeMonth(settings).paper[0][at.camps[0]],
  );
});

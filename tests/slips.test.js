const test = require("node:test");
const assert = require("node:assert/strict");
const World = require("../src/world.js");
const Slips = require("../src/slips.js");

test("every slip that can be made can be undone", () => {
  const rng = World.random(1);
  for (const script of ["eastern", "western"]) {
    for (const kind of ["swapped", "lookalike", "nearkey", "missing", "doubled", "sacks"]) {
      let made = 0;
      while (made < 2000) {
        const value = rng.integer(1, 9999) * (kind === "sacks" ? 25 : 1);
        const slip = Slips.make(kind, value, { rng, script, unit: "kg" });
        if (!slip || slip.typed === value) continue;
        made++;
        const back = Slips.undo(slip.typed, { script, unit: "kg" });
        assert.ok(
          back.some((x) => x.value === value),
          `${kind}: ${value} was typed as ${slip.typed}`,
        );
      }
    }
  }
});

test("digits are confused as they look on the paper", () => {
  const rng = World.random(2);
  const seen = (value, script) =>
    new Set(Array.from({ length: 50 }, () => Slips.make("lookalike", value, { rng, script }).typed));
  assert.deepEqual(seen(5, "eastern"), new Set([0])); // ٥ is read as 0
  assert.deepEqual(seen(6, "eastern"), new Set([7])); // ٦ is read as 7
  assert.deepEqual(seen(1, "western"), new Set([7]));
});

test("typing a month leaves the paper as it was", () => {
  const settings = World.defaults();
  const month = World.makeMonth(settings);
  const before = JSON.stringify(month.paper);
  const file = Slips.typeOut(month, World.layout(settings).lines, { rng: World.random(3) });
  assert.equal(JSON.stringify(month.paper), before);
  for (const s of file.slips) {
    assert.equal(month.paper[s.d][s.i], s.value);
    assert.equal(file.days[s.d][s.i], s.typed);
    assert.notEqual(s.typed, s.value);
  }
});

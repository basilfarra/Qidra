const test = require("node:test");
const assert = require("node:assert/strict");
const World = require("../src/world.js");
const Rules = require("../src/rules.js");
const Balances = require("../experiments/balances.js");
const Fewest = require("../experiments/fewest.js");
const Measured = require("../experiments/measured.js");

test("the balance rules see one typing error, and no more", () => {
  for (const [a, b] of [
    ["944", "494"],
    ["944", "94"],
    ["944", "9444"],
    ["944", "934"],
  ]) {
    assert.ok(Balances.oneErrorApart(a, b), `${a} ${b}`);
    assert.ok(Balances.oneErrorApart(b, a), `${b} ${a}`);
  }
  for (const [a, b] of [
    ["944", "944"],
    ["944", "449"],
    ["944", "9"],
    ["1234", "4321"],
  ]) {
    assert.ok(!Balances.oneErrorApart(a, b), `${a} ${b}`);
  }
});

const settings = { ...World.defaults(), seed: 4, events: false };
const month = World.makeMonth(settings);
const register = Rules.kitchen(settings);
const { at } = register;
const rightFile = () => ({ opening: month.opening, days: month.paper.map((day) => day.slice()) });

test("the balance rules find a slip that breaks a balance", () => {
  const i = at.camps[5];
  const file = rightFile();
  const truth = String(file.days[9][i]);
  file.days[9][i] = Number(truth + truth.at(-1));
  const [first] = Balances.order(register, file, 9).candidates;
  assert.equal(first.i, i);
  assert.equal(first.value, Number(truth));
});

test("the fewest changes: one line that mends every rule, and no word for a real loss", () => {
  const order = (file) => Fewest.order(register, file, 9, World.random(1));
  assert.deepEqual(order(rightFile()), { broken: 0, candidates: [], lines: [] });

  const mistyped = rightFile();
  mistyped.days[9][at.trays] = Math.round(mistyped.days[9][at.trays] * 0.6);
  assert.deepEqual(order(mistyped).candidates, [at.trays]);

  const lost = rightFile();
  lost.days[9][at.camps[5]] -= 300;
  assert.deepEqual(order(lost).candidates, [at.camps[5]]);
});

test("the other typist makes every kind of slip, and only whole numbers", () => {
  const rng = World.random(6);
  for (const kind of Object.keys(Measured.KINDS)) {
    let made = 0;
    for (let n = 0; n < 500; n++) {
      const value = rng.integer(10, 9999);
      const slip = Measured.make(kind, value, { rng });
      if (!slip) continue;
      made++;
      assert.ok(Number.isInteger(slip.typed) && slip.typed >= 0 && slip.typed !== value, `${kind} ${value}`);
    }
    assert.ok(made > 100, kind);
  }
});

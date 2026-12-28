const test = require("node:test");
const assert = require("node:assert/strict");
const World = require("../src/world.js");
const Rules = require("../src/rules.js");
const Check = require("../src/check.js");
const Balances = require("../experiments/balances.js");
const Fewest = require("../experiments/fewest.js");
const Measured = require("../experiments/measured.js");
const Review = require("../experiments/review.js");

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

test("the machine makes the mistakes that were counted, digit by digit", () => {
  const { counts, digits, read_correctly: right } = require("../experiments/handwriting/confusion.json");
  assert.equal(
    counts.flat().reduce((a, b) => a + b),
    digits,
  );
  assert.equal(
    counts.reduce((sum, row, digit) => sum + row[digit], 0),
    right,
  );
  const shown = month.paper.flat().map(String);
  const wrongly = (digit) => 1 - counts[digit][digit] / counts[digit].reduce((a, b) => a + b);
  const expected = shown.join("").split("").map(wrongly);
  const rng = World.random(3);
  let wrong = 0;
  for (let n = 0; n < 30; n++) {
    Review.machine(month, rng)
      .days.flat()
      .forEach((value, i) => {
        const read = String(value).padStart(shown[i].length, "0"); // 0384 was read as 384
        wrong += [...read].filter((digit, k) => digit !== shown[i][k]).length;
      });
  }
  const ratio = wrong / 30 / expected.reduce((a, b) => a + b);
  assert.ok(ratio > 0.85 && ratio < 1.15, `${ratio}`);
});

test("a review puts the file right, and a right file needs none", () => {
  const { Qidra } = Review.WAYS;
  const file = Review.machine(month, World.random(3));
  const wrong = () => file.days.flat().filter((typed, n) => typed !== month.paper.flat()[n]).length;
  const before = wrong();
  const read = Review.review(register, file, month.paper, Qidra);
  assert.ok(wrong() < 0.6 * before);
  assert.ok(read.size < 3 * month.paper.length);
  assert.deepEqual(Check.check(register, file, { trusted: read }), { slips: [], gaps: [] });
  assert.equal(Review.review(register, rightFile(), month.paper, Qidra).size, 0);
});

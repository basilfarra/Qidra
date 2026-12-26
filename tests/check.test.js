const test = require("node:test");
const assert = require("node:assert/strict");
const World = require("../src/world.js");
const Slips = require("../src/slips.js");
const Check = require("../src/check.js");

const copy = (month) => ({ opening: { ...month.opening }, days: month.paper.map((day) => day.slice()) });

/** The month that the page opens on. */
function opening() {
  const settings = { ...World.defaults(), seed: 495 };
  const month = World.makeMonth(settings);
  const at = World.layout(settings);
  const file = Slips.typeOut(month, at.lines, { rng: World.random(495 + 5000) });
  return { settings, month, at, file, day: 19 };
}

/** A month without losses, typed without slips. */
function clean(seed = 4) {
  const settings = { ...World.defaults(), seed, events: false };
  const month = World.makeMonth(settings);
  return { settings, month, at: World.layout(settings), file: copy(month), day: 9 };
}

test("two short camps on one day: one is a typing slip, one is a real loss", () => {
  const { settings, month, at, file, day } = opening();
  const result = Check.check(settings, file);
  const slips = result.slips.filter((s) => s.d === day);
  const gaps = result.gaps.filter((g) => g.d === day);

  assert.equal(slips.length, 1);
  assert.equal(slips[0].i, at.camps[6]);
  assert.equal(slips[0].typed, 494);
  assert.equal(slips[0].value, 944);
  assert.equal(slips[0].kind, "swapped");
  assert.equal(month.paper[day][at.camps[6]], 944);

  assert.equal(gaps.length, 1);
  assert.equal(gaps[0].team, "distribution");
  assert.deepEqual(gaps[0].camps, [9]);
  assert.equal(gaps[0].gap, -502);
  assert.ok(month.events.some((e) => e.day === day && e.camp === 9 && e.amount === 502));
});

test("a page typed correctly sends nobody back to the paper", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const { settings, file } = clean(seed);
    assert.deepEqual(Check.check(settings, file).slips, []);
  }
});

test("when the paper says the same, the slip becomes a question for the team", () => {
  const { settings, at, file, day } = opening();
  const result = Check.check(settings, file, { trusted: new Set([day + ":" + at.camps[6]]) });
  assert.deepEqual(
    result.slips.filter((s) => s.d === day),
    [],
  );
  const gaps = result.gaps.filter((g) => g.d === day);
  assert.equal(gaps.length, 1);
  assert.deepEqual(gaps[0].camps, [6, 9]);
});

test("an empty line is pointed at and estimated, not read as zero", () => {
  const { settings, at, file, day } = clean();
  const i = at.camps[2];
  const truth = file.days[day][i];
  file.days[day][i] = null;
  const [slip, ...others] = Check.check(settings, file).slips;
  assert.deepEqual(others, []);
  assert.equal(slip.i, i);
  assert.equal(slip.kind, "blank");
  assert.ok(Math.abs(slip.value - truth) <= 3);
});

test("a page that was never typed raises no questions", () => {
  const { settings, file, day } = clean();
  const size = file.days[day].length;
  file.days[day].fill(null);
  const result = Check.check(settings, file);
  assert.equal(result.slips.length, size);
  assert.ok(result.slips.every((s) => s.d === day && s.kind === "blank"));
  assert.deepEqual(result.gaps, []);
});

test("more trays delivered than filled cannot be right, even when no common slip fits", () => {
  const { settings, at, file, day } = clean();
  const i = at.camps[0];
  file.days[day][i] += 5133;
  const [slip] = Check.check(settings, file).slips;
  assert.equal(slip.d, day);
  assert.equal(slip.i, i);
  assert.equal(slip.kind, "wrong");
});

test("missing food is a question for the store", () => {
  const { settings, at, file, day } = clean();
  for (let d = day; d < file.days.length; d++) file.days[d][at.store.rice.left] -= 333;
  const result = Check.check(settings, file);
  assert.deepEqual(result.slips, []);
  assert.equal(result.gaps.length, 1);
  assert.equal(result.gaps[0].team, "store");
  assert.equal(result.gaps[0].item, "rice");
  assert.ok(Math.abs(result.gaps[0].gap + 333) <= 6);
});

test("the checker leaves the typed file as it was", () => {
  const { settings, file } = opening();
  const before = JSON.stringify(file);
  Check.check(settings, file);
  assert.equal(JSON.stringify(file), before);
});

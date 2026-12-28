const test = require("node:test");
const assert = require("node:assert/strict");
const World = require("../src/world.js");
const Slips = require("../src/slips.js");
const Rules = require("../src/rules.js");
const Check = require("../src/check.js");

const check = (settings, file, options) => Check.check(Rules.kitchen(settings), file, options);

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
  const result = check(settings, file);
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
  assert.deepEqual(gaps[0].lines, [at.camps[9]]);
  assert.equal(gaps[0].gap, -502);
  assert.ok(month.events.some((e) => e.day === day && e.camp === 9 && e.amount === 502));
});

test("a page typed correctly sends nobody back to the paper", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const { settings, file } = clean(seed);
    assert.deepEqual(check(settings, file).slips, []);
  }
});

test("when the paper says the same, the slip becomes a question for the team", () => {
  const { settings, at, file, day } = opening();
  const result = check(settings, file, { trusted: new Set([day + ":" + at.camps[6]]) });
  assert.deepEqual(
    result.slips.filter((s) => s.d === day),
    [],
  );
  const gaps = result.gaps.filter((g) => g.d === day);
  assert.equal(gaps.length, 1);
  assert.deepEqual(gaps[0].lines, [at.camps[6], at.camps[9]]);
});

test("an empty line is pointed at and estimated, not read as zero", () => {
  const { settings, at, file, day } = clean();
  const i = at.camps[2];
  const truth = file.days[day][i];
  file.days[day][i] = null;
  const [slip, ...others] = check(settings, file).slips;
  assert.deepEqual(others, []);
  assert.equal(slip.i, i);
  assert.equal(slip.kind, "blank");
  assert.ok(Math.abs(slip.value - truth) <= 3);
});

test("an empty line does not hide another slip on the same page", () => {
  const { settings, at, file, day } = clean();
  const i = at.camps[4];
  const truth = file.days[day][i];
  file.days[day][at.camps[7]] = null;
  file.days[day][i] = truth * 10 + (truth % 10); // the last digit twice
  const { slips } = check(settings, file);
  assert.deepEqual(
    slips.map((s) => [s.i, s.kind]),
    [
      [i, "doubled"],
      [at.camps[7], "blank"],
    ],
  );
  assert.equal(slips[0].value, truth);
});

test("a page that was never typed raises no questions", () => {
  const { settings, file, day } = clean();
  const size = file.days[day].length;
  file.days[day].fill(null);
  const result = check(settings, file);
  assert.equal(result.slips.length, size);
  assert.ok(result.slips.every((s) => s.d === day && s.kind === "blank"));
  assert.deepEqual(result.gaps, []);
});

test("more trays delivered than filled cannot be right, even when no common slip fits", () => {
  const { settings, at, file, day } = clean();
  const i = at.camps[0];
  file.days[day][i] += 5133;
  const [slip] = check(settings, file).slips;
  assert.equal(slip.d, day);
  assert.equal(slip.i, i);
  assert.equal(slip.kind, "wrong");
});

test("a number that breaks several rules is wrong, even when no common slip fits", () => {
  const { settings, at, file, day } = clean();
  const i = at.rounds[1];
  file.days[day][i] -= 58; // the pots no longer fit the trays, nor the food that was used
  const [slip, ...others] = check(settings, file).slips;
  assert.deepEqual(others, []);
  assert.equal(slip.i, i);
  assert.equal(slip.kind, "wrong");
});

test("missing food is a question for the store", () => {
  const { settings, at, file, day } = clean();
  for (let d = day; d < file.days.length; d++) file.days[d][at.store.rice.left] -= 333;
  const result = check(settings, file);
  assert.deepEqual(result.slips, []);
  assert.equal(result.gaps.length, 1);
  assert.equal(result.gaps[0].team, "store");
  assert.deepEqual(result.gaps[0].lines, [at.store.rice.left]);
  assert.deepEqual(result.gaps[0].behind, [at.store.rice.received, at.store.rice.used]);
  assert.ok(Math.abs(result.gaps[0].gap + 333) <= 6);
});

test("when a difference belongs to no camp, the camp where it fits best is read first", () => {
  const { settings, at, file } = clean();
  let asked = 0;
  for (let day = 5; day < 15; day++) {
    for (const i of at.camps) {
      const right = file.days[day][i];
      file.days[day][i] = right - 70;
      const { slips, gaps } = check(settings, file);
      if (!slips.length && !gaps[0].lines.length) {
        asked++;
        assert.equal(gaps[0].behind[0], i);
        assert.ok(gaps[0].behind.length <= 3);
        // When that camp was read and is right, others are named.
        const [next] = check(settings, file, { trusted: new Set([day + ":" + i]) }).gaps;
        assert.ok(next.behind.length && !next.behind.includes(i));
      }
      file.days[day][i] = right;
    }
  }
  assert.ok(asked > 30, `${asked} questions`);
});

test("camps are still checked when nobody typed how many trays were filled", () => {
  const { settings, at, file, day } = clean();
  file.days[day][at.trays] = null;
  file.days[day][at.camps[9]] = 612;
  const { slips, gaps } = check(settings, file);
  assert.deepEqual(
    slips.map((s) => s.kind),
    ["blank"],
  );
  assert.equal(gaps.length, 1);
  assert.deepEqual(gaps[0].lines, [at.camps[9]]);
});

test("another register needs other rules, and the same checker", () => {
  // A water point: tanks of 1000 litres, cans of 20 litres filled at three taps, and what is left.
  const names = ["tanks", "litres", "tap 1", "tap 2", "tap 3", "left"];
  const lines = names.map((name, index) => ({ index, name, unit: "", above: index ? index - 1 : null }));
  const uses = (...list) => list.map((i) => ({ d: 0, i }));
  const rules = [
    {
      d: 0,
      name: "tanks",
      team: "driver",
      uses: uses(0, 1),
      about: 1,
      test: ({ days: [x] }) => ({ gap: x[1] - 1000 * x[0], tolerance: 10 }),
    },
    {
      d: 0,
      name: "cans",
      team: "taps",
      uses: uses(1, 2, 3, 4, 5),
      about: 5,
      test: ({ days: [x] }) => ({ gap: 20 * (x[2] + x[3] + x[4]) + x[5] - x[1], tolerance: 10 }),
    },
  ];
  const paper = [12, 12000, 187, 214, 176, 460];
  const typed = [12, 12000, 187, 241, 176, 460];
  assert.deepEqual(Check.check({ at: { lines }, rules }, { days: [paper] }), { slips: [], gaps: [] });
  const [slip] = Check.check({ at: { lines }, rules }, { days: [typed] }).slips;
  assert.equal(lines[slip.i].name, "tap 2");
  assert.equal(slip.value, 214);
});

test("the checker leaves the typed file as it was", () => {
  const { settings, file } = opening();
  const before = JSON.stringify(file);
  check(settings, file);
  assert.equal(JSON.stringify(file), before);
});

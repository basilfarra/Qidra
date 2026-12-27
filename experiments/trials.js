/* What the experiments share: a page with one slip, and the order in which lines are read again. */
const World = require("../src/world.js");
const Slips = require("../src/slips.js");
const Rules = require("../src/rules.js");
const Check = require("../src/check.js");
const Measured = require("./measured.js");

const LARGE = 0.05; // a slip that changes the number by at least this share

// An empty line is left out: anybody can see it.
const { blank, ...KINDS } = Slips.KINDS;
// The first typist makes the slips that the checker knows, the second those of a study.
const TYPISTS = [
  { KINDS, make: Slips.make },
  { KINDS: Measured.KINDS, make: Measured.make },
];

const sizeOf = (slip) => (slip.typed === null ? 1 : Math.abs(slip.typed - slip.value) / slip.value);
const clone = (month) => ({ opening: month.opening, days: month.paper.map((day) => day.slice()) });

/** A month without losses in which exactly one number was typed wrongly. */
function onePage(settings, typist, rng, { lines = null, least = 0 } = {}) {
  const month = World.makeMonth(settings);
  const at = World.layout(settings);
  for (;;) {
    const kind = Slips.pickKind(typist.KINDS, rng);
    const d = rng.integer(1, settings.days - 2);
    const i = lines ? rng.pick(lines) : rng.integer(0, at.size - 1);
    const value = month.paper[d][i];
    if (value === 0) continue;
    const made = typist.make(kind, value, { rng, script: "eastern", ...Slips.around(month.paper[d], at.lines[i]) });
    if (!made || made.typed === value) continue;
    const slip = { d, i, kind, value, typed: made.typed };
    if (sizeOf(slip) < least) continue;
    const file = clone(month);
    file.days[d][i] = slip.typed;
    return { file, slip, at };
  }
}

/** Lines that the page of this project shows for one day: slips, then questions, then what is behind them. */
function shownLines(result, d) {
  const slips = result.slips.filter((s) => s.d === d).sort((a, b) => b.belief - a.belief);
  const gaps = result.gaps.filter((g) => g.d === d);
  return [...slips.map((s) => s.i), ...gaps.flatMap((g) => g.lines), ...gaps.flatMap((g) => g.behind)];
}

/** Lines in the order in which red formulas send a careful person back to the paper. */
function alertLines({ rules }, file, d) {
  const red = rules
    .filter((rule) => rule.d === d)
    .map((rule) => ({ rule, r: rule.test(file) }))
    .filter(({ r }) => r)
    .map(({ rule, r }) => ({
      z: Math.abs((r.plain === undefined ? r.gap : r.plain) / (r.room || r.tolerance)),
      about: rule.about,
      lines: rule.uses.filter((use) => use.d === d).map((use) => use.i),
    }))
    .filter(({ z }) => z > Check.BROKEN)
    .sort((a, b) => a.lines.length - b.lines.length || b.z - a.z);
  return red.flatMap(({ about, lines }) => lines.sort((a, b) => (b === about) - (a === about) || a - b));
}

/** How many lines are read until the wrong one is found. After the hints the page is read from the top. */
const readsUntil = (hints, wrong, size) => [...new Set([...hints, ...Array(size).keys()])].indexOf(wrong) + 1;

const mean = (list) => list.reduce((a, b) => a + b, 0) / (list.length || 1);
const share = (list, test) => list.filter(test).length / (list.length || 1);
const percent = (x) => Math.round(100 * x) + "%";

module.exports = {
  LARGE,
  TYPISTS,
  World,
  Slips,
  Rules,
  Check,
  sizeOf,
  clone,
  onePage,
  shownLines,
  alertLines,
  readsUntil,
  mean,
  share,
  percent,
};

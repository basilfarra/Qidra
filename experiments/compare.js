/*
 * Does the checker help? Three questions, answered on invented months.
 *
 * 1. One slip on one page: how many lines must be read again before it is found?
 *      top to bottom   read the page again from its first line;
 *      formula alerts  the usual spreadsheet way: the same rules turn red, and the
 *                      lines behind each red rule are read. The rule with the
 *                      fewest lines comes first, and in it the line it is about;
 *      Qidra           read the lines that the checker shows, then the rest.
 * 2. Whole months with slips and real losses together: what is pointed at, how often
 *    is a correct line pointed at, and how often is a team asked about nothing?
 * 3. Months without a slip or a loss: is anybody troubled for nothing?
 *
 * Run: node experiments/compare.js [pages]
 */
const World = require("../src/world.js");
const Slips = require("../src/slips.js");
const Check = require("../src/check.js");

const LARGE = 0.05; // a slip that changes the number by at least this share
const median = (list) => list.slice().sort((a, b) => a - b)[Math.floor(list.length / 2)];
const mean = (list) => list.reduce((a, b) => a + b, 0) / (list.length || 1);
const share = (list, test) => list.filter(test).length / (list.length || 1);
const clone = (month) => ({ opening: month.opening, days: month.paper.map((day) => day.slice()) });
const sizeOf = (slip) => (slip.typed === null ? 1 : Math.abs(slip.typed - slip.value) / slip.value);

/** Runs `work` in a kitchen whose use of food is `spread` times as irregular as the checker expects. */
function irregular(spread, work) {
  const usual = { ...World.SPREAD };
  for (const item of World.ITEMS) World.SPREAD[item] = usual[item] * spread;
  try {
    return work();
  } finally {
    Object.assign(World.SPREAD, usual);
  }
}

/** One slip on one page. Empty lines are left out: anybody can see them. */
function onePage(settings, rng, script) {
  const month = World.makeMonth(settings);
  const at = World.layout(settings);
  const kinds = Object.entries(Slips.KINDS).filter(([kind]) => kind !== "blank");
  const all = kinds.reduce((sum, [, weight]) => sum + weight, 0);
  for (;;) {
    let x = rng() * all;
    const [kind] = kinds.find(([, weight]) => (x -= weight) < 0) || kinds[0];
    const d = rng.integer(1, settings.days - 2);
    const i = rng.integer(0, at.size - 1);
    const value = month.paper[d][i];
    if (value === 0) continue;
    const slip = Slips.make(kind, value, {
      rng,
      script,
      above: i > 0 ? month.paper[d][i - 1] : null,
      unit: at.lines[i].unit,
    });
    if (!slip || slip.typed === value) continue;
    const file = clone(month);
    file.days[d][i] = slip.typed;
    return { file, d, i, kind, value, typed: slip.typed, at };
  }
}

const complete = (order, size) => [...new Set([...order, ...Array(size).keys()])];

/** Lines in the order in which red formulas send a careful person back to the paper. */
function alertOrder(settings, file, d) {
  const { at, rules } = Check.prepare(settings, file.days.length);
  const red = rules
    .filter((rule) => rule.d === d)
    .map((rule) => ({ rule, r: rule.test(file), lines: rule.uses.filter((use) => use.d === d).map((use) => use.i) }))
    .filter(({ r }) => r)
    .map((x) => ({ ...x, z: Math.abs((x.r.plain === undefined ? x.r.gap : x.r.plain) / x.r.tolerance) }))
    .filter(({ z }) => z > Check.BROKEN)
    .sort((a, b) => a.lines.length - b.lines.length || b.z - a.z);
  return complete(
    red.flatMap(({ rule, lines }) => lines.sort((a, b) => (b === rule.about) - (a === rule.about) || a - b)),
    at.size,
  );
}

/** Lines in the order in which the page of this project shows them. */
function qidraOrder(result, d, at) {
  const slips = result.slips
    .filter((s) => s.d === d)
    .sort((a, b) => b.belief - a.belief)
    .map((s) => s.i);
  const about = (g) =>
    g.item
      ? [at.store[g.item][g.rule === "used" ? "used" : "left"]]
      : g.camps.length
        ? g.camps.map((c) => at.camps[c])
        : [at.trays];
  return complete([...slips, ...result.gaps.filter((g) => g.d === d).flatMap(about)], at.size);
}

function pages(count, { seed = 7, script = "eastern", spread = 1 } = {}) {
  const rng = World.random(seed);
  const rows = [];
  for (let n = 0; n < count; n++) {
    const settings = { ...World.defaults(), days: 6, seed: seed * 100000 + n, events: false };
    const t = irregular(spread, () => onePage(settings, rng, script));
    const result = Check.check(settings, t.file, { script });
    const shown = result.slips.filter((s) => s.d === t.d);
    rows.push({
      kind: t.kind,
      large: sizeOf(t) >= LARGE,
      page: t.i + 1,
      alerts: alertOrder(settings, t.file, t.d).indexOf(t.i) + 1,
      qidra: qidraOrder(result, t.d, t.at).indexOf(t.i) + 1,
      exact: shown.some((s) => s.i === t.i && s.value === t.value),
    });
  }
  return rows;
}

function months(count, { seed = 500000, events = true, slips = true, script = "eastern" } = {}) {
  const sum = {
    pages: 0,
    slips: 0,
    large: 0,
    found: 0,
    foundLarge: 0,
    pointed: 0,
    right: 0,
    losses: 0,
    told: 0,
    asked: 0,
    idle: 0,
    beside: 0,
  };
  for (let n = 0; n < count; n++) {
    const settings = { ...World.defaults(), seed: seed + n, events };
    const month = World.makeMonth(settings);
    const { lines } = World.layout(settings);
    const file = slips
      ? Slips.typeOut(month, lines, { rng: World.random(seed + 70000 + n), script })
      : { ...clone(month), slips: [] };
    const result = Check.check(settings, file, { script });
    const seen = new Set(result.slips.map((s) => s.d + ":" + s.i));
    const wrong = new Set(file.slips.map((s) => s.d + ":" + s.i));
    const found = file.slips.filter((s) => seen.has(s.d + ":" + s.i));
    sum.pages += settings.days;
    sum.slips += file.slips.length;
    sum.large += file.slips.filter((s) => sizeOf(s) >= LARGE).length;
    sum.found += found.length;
    sum.foundLarge += found.filter((s) => sizeOf(s) >= LARGE).length;
    sum.pointed += seen.size;
    const right = result.slips.filter((s) => !wrong.has(s.d + ":" + s.i));
    sum.right += right.length;
    sum.beside += right.filter((s) =>
      month.events.some((e) => e.day === s.d || (e.kind === "store" && Math.abs(e.day - s.d) === 1)),
    ).length;
    sum.losses += month.events.length;
    const same = (g, e) => g.d === e.day && (e.kind === "store" ? g.item === e.item : g.camps.includes(e.camp));
    sum.told += month.events.filter((e) => result.gaps.some((g) => same(g, e))).length;
    sum.asked += result.gaps.length;
    sum.idle += result.gaps.filter((g) => !month.events.some((e) => same(g, e))).length;
  }
  return sum;
}

const pc = (x) => Math.round(100 * x) + "%";
const row = (cells) =>
  cells
    .map((c, i) => (i ? String(c).padStart(11) : String(c).padEnd(26)))
    .join("")
    .trimEnd();

/** The report as text. The README shows this text, and a test keeps the two the same. */
function report(count) {
  const rows = pages(count);
  const large = rows.filter((r) => r.large);
  const rough = pages(count, { seed: 11, spread: 2 });
  const line = (name, key, list, extra) =>
    row([
      name,
      median(list.map((r) => r[key])),
      mean(list.map((r) => r[key])).toFixed(1),
      pc(share(list, (r) => r[key] === 1)),
      extra,
    ]);
  const some = Math.round(count / 10);
  const both = months(some);
  const clean = months(some, { seed: 800000, events: false, slips: false });
  return [
    `1. ONE SLIP ON A PAGE OF 33 LINES (${count} pages)`,
    row(["lines read until found", "median", "average", "at once", "exact"]),
    line("top to bottom", "page", rows, "-"),
    line("formula alerts", "alerts", rows, "-"),
    line("Qidra", "qidra", rows, pc(share(rows, (r) => r.exact))),
    "",
    `Only slips of ${pc(LARGE)} or more (${large.length} pages)`,
    line("formula alerts", "alerts", large, "-"),
    line("Qidra", "qidra", large, pc(share(large, (r) => r.exact))),
    "",
    "A kitchen twice as irregular as the checker expects",
    line("formula alerts", "alerts", rough, "-"),
    line("Qidra", "qidra", rough, pc(share(rough, (r) => r.exact))),
    "",
    `2. WHOLE MONTHS WITH SLIPS AND REAL LOSSES (${some} months, ${both.pages} pages)`,
    `slips made                ${both.slips}, of which ${both.large} change the number by ${pc(LARGE)} or more`,
    `slips pointed at          ${both.found} (${pc(both.found / both.slips)}), of the larger ones ${both.foundLarge} (${pc(both.foundLarge / both.large)})`,
    `pointed at for nothing    ${both.right} of ${both.pointed} (${pc(both.right / both.pointed)}), ${both.beside} of them beside a real loss`,
    `real losses               ${both.losses}, told as a question for the team ${both.told} (${pc(both.told / both.losses)})`,
    `questions with no loss    ${both.idle} of ${both.asked} (${pc(both.idle / both.asked)})`,
    "",
    `3. MONTHS WITHOUT A SLIP OR A LOSS (${some} months, ${clean.pages} pages)`,
    `lines pointed at          ${clean.pointed}`,
    `questions asked           ${clean.asked}`,
  ].join("\n");
}

console.log(report(Number(process.argv[2]) || 3000));

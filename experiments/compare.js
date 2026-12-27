/*
 * Does it help? Four tests on invented months.
 *
 * 1. One slip on one page. A person reads lines again until the wrong one is found:
 *      from top to bottom  the whole page, from its first line;
 *      balance rules       undo a simple typing error (balances.js), then the lines of
 *                          the broken balances;
 *      formula alerts      what a good spreadsheet does with all the rules: the broken
 *                          ones turn red. The rule with the fewest lines comes first,
 *                          and in it the line that the rule is about;
 *      fewest changes      the usual method of official statistics (fewest.js), then the
 *                          lines of the broken rules;
 *      Qidra               the lines that its page shows.
 *    After the hints, the rest of the page is read from the top.
 * 2. One real loss on a page on which every number was typed correctly. What is said first?
 * 3. Whole months with slips and real losses together.
 * 4. Whole months without either: is anybody troubled for nothing?
 *
 * The slips come from two typists. One makes the slips that the checker has on its
 * list. The other makes the slips that Wiseman, Cairns and Cox (2011) counted, and most
 * of those are not on the list (measured.js).
 *
 * The months of this run were not used while the checker was being built.
 *
 * Run: node experiments/compare.js [pages]
 */
const Balances = require("./balances.js");
const Fewest = require("./fewest.js");
const T = require("./trials.js");
const { World, Slips, Rules, Check, LARGE, TYPISTS, mean, share, percent } = T;

/** Runs `work` in a kitchen whose use of food is `spread` times as irregular as the rules expect. */
function irregular(spread, work) {
  const usual = { ...World.SPREAD };
  for (const item of World.ITEMS) World.SPREAD[item] = usual[item] * spread;
  try {
    return work();
  } finally {
    Object.assign(World.SPREAD, usual);
  }
}

function pages(count, typist, { seed, spread = 1 }) {
  const rng = World.random(seed);
  const chance = World.random(seed + 1000);
  return Array.from({ length: count }, (_, n) => {
    const settings = { ...World.defaults(), days: 6, seed: seed * 100000 + n, events: false };
    const { file, slip, at } = irregular(spread, () => T.onePage(settings, typist, rng));
    const register = Rules.kitchen(settings);
    const result = Check.check(register, file);
    const balances = Balances.order(register, file, slip.d);
    const reads = (hints) => T.readsUntil(hints, slip.i, at.size);
    const right = (guess) => Boolean(guess) && guess.i === slip.i && guess.value === slip.value;
    return {
      large: T.sizeOf(slip) >= LARGE,
      top: reads([]),
      balances: reads(balances.lines),
      alerts: reads(T.alertLines(register, file, slip.d)),
      fewest: reads(Fewest.order(register, file, slip.d, chance).lines),
      qidra: reads(T.shownLines(result, slip.d)),
      balancesExact: right(balances.candidates[0]),
      qidraExact: result.slips.some((s) => s.d === slip.d && right(s)),
    };
  });
}

const key = ({ d, i }) => d + ":" + i;
const lineOf = (at, loss) => (loss.kind === "store" ? at.store[loss.item].left : at.camps[loss.camp]);

/** Pages with one real loss and no slip, from `count` months: what is said first? */
function lossPages(count, { seed }) {
  const chance = World.random(seed);
  const kinds = {};
  for (const kind of ["store", "camp"]) kinds[kind] = { pages: 0, fewest: 0, read: 0, ask: 0, then: 0 };
  for (let n = 0; n < count; n++) {
    const settings = { ...World.defaults(), seed: seed + n };
    const register = Rules.kitchen(settings);
    const month = World.makeMonth(settings);
    const file = T.clone(month);
    const result = Check.check(register, file);
    for (const loss of month.events) {
      const d = loss.day;
      if (month.events.filter((e) => e.day === d).length > 1) continue;
      const i = lineOf(register.at, loss);
      const asks = ({ gaps }) => gaps.some((g) => g.d === d && g.lines.includes(i));
      const [doubt] = result.slips.filter((s) => s.d === d).sort((a, b) => b.belief - a.belief);
      const sum = kinds[loss.kind];
      sum.pages++;
      if (Fewest.order(register, file, d, chance).broken) sum.fewest++;
      if (doubt) sum.read++;
      else if (asks(result)) sum.ask++;
      // The person reads the line, finds it right, and says so.
      const after = doubt ? Check.check(register, file, { trusted: new Set([key(doubt)]) }) : result;
      if (asks(after)) sum.then++;
    }
  }
  return [kinds.store, kinds.camp];
}

function months(count, typist, { seed, events = true }) {
  const sum = { slips: 0, found: 0, asked: 0, pointed: 0, idlePointed: 0, losses: 0, told: 0, gaps: 0, idleGaps: 0 };
  for (let n = 0; n < count; n++) {
    const settings = { ...World.defaults(), seed: seed + n, events };
    const register = Rules.kitchen(settings);
    const month = World.makeMonth(settings);
    const { at } = register;
    const rng = World.random(seed + 70000 + n);
    const file = typist ? Slips.typeOut(month, at.lines, { rng, typist }) : { ...T.clone(month), slips: [] };
    const result = Check.check(register, file);

    const wrong = new Set(file.slips.map(key));
    const pointed = new Set(result.slips.map(key));
    const asked = new Set(result.gaps.flatMap((g) => g.lines.map((i) => key({ d: g.d, i }))));
    const large = file.slips.filter((s) => T.sizeOf(s) >= LARGE);
    sum.slips += large.length;
    sum.found += large.filter((s) => pointed.has(key(s))).length;
    sum.asked += large.filter((s) => !pointed.has(key(s)) && asked.has(key(s))).length;
    sum.pointed += pointed.size;
    sum.idlePointed += [...pointed].filter((k) => !wrong.has(k)).length;

    const losses = month.events.map((loss) => key({ d: loss.day, i: lineOf(at, loss) }));
    sum.losses += losses.length;
    sum.told += losses.filter((k) => asked.has(k)).length;
    sum.gaps += result.gaps.length;
    sum.idleGaps += result.gaps.filter((g) => !g.lines.some((i) => losses.includes(key({ d: g.d, i })))).length;
  }
  return sum;
}

const row = (name, cells) => (name.padEnd(40) + cells.map((c) => String(c).padStart(17)).join("")).trimEnd();

/** The report as text. The README shows parts of it, and a test keeps the two the same. */
function report(count) {
  const some = Math.round(count / 10);
  const one = TYPISTS.map((typist) => pages(count, typist, { seed: 401 }));
  const rough = TYPISTS.map((typist) => pages(count, typist, { seed: 402, spread: 2 }).filter((r) => r.large));
  const large = one.map((rows) => rows.filter((r) => r.large));
  const lost = lossPages(some, { seed: 64000000 });
  const both = TYPISTS.map((typist) => months(some, typist, { seed: 61000000 }));
  const clean = months(some, null, { seed: 62000000, events: false });
  const each = (list, work) => list.map(work);
  const first = (key) => (rows) => percent(share(rows, (r) => r[key] === 1));
  const reads = (key) => (rows) => mean(rows.map((r) => r[key])).toFixed(1);
  const part = (a, b) => (s) => percent(s[a] / s[b]);
  return [
    row("", ["slips it", "slips counted"]),
    row("", ["knows", "in a study"]),
    "",
    `1. ONE SLIP ON A PAGE OF 33 LINES`,
    row(
      "pages with a slip of 5% or more",
      each(large, (rows) => rows.length),
    ),
    "the first line read is the mistyped one",
    row("  from top to bottom", each(large, first("top"))),
    row("  balance rules (Scholtus)", each(large, first("balances"))),
    row("  formula alerts, all rules", each(large, first("alerts"))),
    row("  fewest changes (Fellegi, Holt)", each(large, first("fewest"))),
    row("  Qidra", each(large, first("qidra"))),
    row("  Qidra, kitchen twice as irregular", each(rough, first("qidra"))),
    "lines read on average until it is found",
    row("  from top to bottom", each(large, reads("top"))),
    row("  balance rules (Scholtus)", each(large, reads("balances"))),
    row("  formula alerts, all rules", each(large, reads("alerts"))),
    row("  fewest changes (Fellegi, Holt)", each(large, reads("fewest"))),
    row("  Qidra", each(large, reads("qidra"))),
    "the right number is suggested",
    row(
      "  balance rules (Scholtus)",
      each(large, (rows) => percent(share(rows, (r) => r.balancesExact))),
    ),
    row(
      "  Qidra",
      each(large, (rows) => percent(share(rows, (r) => r.qidraExact))),
    ),
    "",
    row(
      "pages with any slip, however small",
      each(one, (rows) => rows.length),
    ),
    "the first line read is the mistyped one",
    row("  formula alerts, all rules", each(one, first("alerts"))),
    row("  fewest changes (Fellegi, Holt)", each(one, first("fewest"))),
    row("  Qidra", each(one, first("qidra"))),
    "",
    `2. ONE REAL LOSS ON A PAGE, EVERY NUMBER TYPED CORRECTLY`,
    row("", ["food lost", "trays lost"]),
    row("", ["from the store", "on the road"]),
    row(
      "pages with one loss",
      each(lost, (s) => s.pages),
    ),
    "what is said first",
    row("  fewest changes: a number is wrong", each(lost, part("fewest", "pages"))),
    row("  Qidra: read a line again", each(lost, part("read", "pages"))),
    row("  Qidra: ask the team", each(lost, part("ask", "pages"))),
    "after one line was read again",
    row("  Qidra: ask the team", each(lost, part("then", "pages"))),
    "",
    `3. WHOLE MONTHS WITH SLIPS AND REAL LOSSES (${some} months)`,
    row(
      "slips of 5% or more",
      each(both, (s) => s.slips),
    ),
    row("  pointed at", each(both, part("found", "slips"))),
    row("  turned into a question", each(both, part("asked", "slips"))),
    row(
      "lines pointed at",
      each(both, (s) => s.pointed),
    ),
    row("  had been typed correctly", each(both, part("idlePointed", "pointed"))),
    row(
      "real losses",
      each(both, (s) => s.losses),
    ),
    row("  told as a question", each(both, part("told", "losses"))),
    row(
      "questions asked",
      each(both, (s) => s.gaps),
    ),
    row("  had no loss behind them", each(both, part("idleGaps", "gaps"))),
    "",
    `4. WHOLE MONTHS WITHOUT EITHER (${some} months, ${some * 28} pages)`,
    row("lines pointed at", [clean.pointed]),
    row("questions asked", [clean.gaps]),
  ].join("\n");
}

console.log(report(Number(process.argv[2]) || 3000));

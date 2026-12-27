/*
 * What should the paper ask for? Five of the 33 numbers on the page could be calculated
 * from the others: the trays filled, and what is left of each item in the store. Whoever
 * tidies up the form would remove them. This experiment removes them and looks at what
 * can still be found.
 *
 * Every form gets the same pages with the same slips, all of 5% or more and all in the
 * 28 lines that every form has. The losses come from months that were typed without a slip.
 * The usual method of official statistics (fewest.js) reads the same pages, to see whether
 * the answer depends on the checker.
 *
 * Run: node experiments/form.js [pages]
 */
const Fewest = require("./fewest.js");
const T = require("./trials.js");
const { World, Rules, Check, LARGE, TYPISTS, share, percent } = T;

const at = World.layout(World.defaults());
const left = World.ITEMS.map((item) => at.store[item].left);
const FORMS = [
  { head: ["whole", "page"], without: [] },
  { head: ["without the", "trays filled"], without: [at.trays] },
  { head: ["without what", "is left"], without: left },
  { head: ["without", "both"], without: [at.trays, ...left] },
];
const common = at.lines.map((line) => line.index).filter((i) => i !== at.trays && !left.includes(i));

/** The same file as if some lines were not on the form at all. */
const shorten = (file, without) => ({
  ...file,
  days: file.days.map((day) => day.map((value, i) => (without.includes(i) ? null : value))),
});

/** Checks such a file. A line that the form does not have is not an empty line. */
function checkForm(settings, file, without) {
  const trusted = new Set(file.days.flatMap((_, d) => without.map((i) => d + ":" + i)));
  return Check.check(Rules.kitchen(settings), shorten(file, without), { trusted });
}

function pages(count, typist, seed) {
  const rng = World.random(seed);
  const chance = World.random(seed + 1000);
  const rows = FORMS.map(() => []);
  for (let n = 0; n < count; n++) {
    const settings = { ...World.defaults(), days: 6, seed: seed * 100000 + n, events: false };
    const { file, slip } = T.onePage(settings, typist, rng, { lines: common, least: LARGE });
    FORMS.forEach(({ without }, f) => {
      const result = checkForm(settings, file, without);
      const suggested = result.slips.find((s) => s.d === slip.d && s.i === slip.i);
      const usual = Fewest.order(Rules.kitchen(settings), shorten(file, without), slip.d, chance);
      rows[f].push({
        first: T.shownLines(result, slip.d)[0] === slip.i,
        exact: Boolean(suggested) && suggested.value === slip.value,
        usual: usual.lines[0] === slip.i,
      });
    });
  }
  return rows;
}

function losses(count, seed) {
  const rows = FORMS.map(() => ({ store: [], camp: [] }));
  for (let n = 0; n < count; n++) {
    const settings = { ...World.defaults(), seed: seed + n };
    const month = World.makeMonth(settings);
    FORMS.forEach(({ without }, f) => {
      const { gaps } = checkForm(settings, T.clone(month), without);
      for (const e of month.events) {
        const line = e.kind === "store" ? at.store[e.item].left : at.camps[e.camp];
        rows[f][e.kind].push(gaps.some((g) => g.d === e.day && g.lines.includes(line)));
      }
    });
  }
  return rows;
}

const row = (name, cells) => (name.padEnd(32) + cells.map((c) => String(c).padStart(14)).join("")).trimEnd();

/** The report as text. The README shows parts of it, and a test keeps the two the same. */
function report(count) {
  const [listed, measured] = TYPISTS.map((typist) => pages(count, typist, 403));
  const months = Math.round(count / 10);
  const lost = losses(months, 63000000);
  const each = (rows, test) => FORMS.map((_, f) => percent(share(rows[f], test)));
  return [
    "WHAT SHOULD THE PAPER ASK FOR?",
    "",
    row(
      "",
      FORMS.map(({ head }) => head[0]),
    ),
    row(
      "",
      FORMS.map(({ head }) => head[1]),
    ),
    row(
      "lines to write",
      FORMS.map(({ without }) => at.size - without.length),
    ),
    "",
    `one slip of 5% or more on a page (${count} pages)`,
    "the first line read is the mistyped one",
    row(
      "  slips it knows",
      each(listed, (r) => r.first),
    ),
    row(
      "  slips counted in a study",
      each(measured, (r) => r.first),
    ),
    "the same with the usual method, fewest changes",
    row(
      "  slips Qidra knows",
      each(listed, (r) => r.usual),
    ),
    row(
      "  slips counted in the study",
      each(measured, (r) => r.usual),
    ),
    "the right number is suggested",
    row(
      "  slips it knows",
      each(listed, (r) => r.exact),
    ),
    row(
      "  slips counted in a study",
      each(measured, (r) => r.exact),
    ),
    "",
    `real losses told as a question (${months} months)`,
    row(
      "  losses in the store",
      each(
        lost.map((l) => l.store),
        Boolean,
      ),
    ),
    row(
      "  losses on the road",
      each(
        lost.map((l) => l.camp),
        Boolean,
      ),
    ),
  ].join("\n");
}

console.log(report(Number(process.argv[2]) || 2000));

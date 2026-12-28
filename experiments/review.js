/*
 * The whole job: months with mistakes and real losses, and a person who follows every hint.
 *
 * The person reads the line that is named on the paper, puts it right if it is wrong, and
 * looks at the page again, until no line is left to read. A question that is still open
 * then is a loss, as far as the paper can tell. The person of this test never misreads
 * the paper. Two ways to work are compared:
 *   formula alerts  read every line of every formula that is red (see compare.js);
 *   Qidra           read the lines that its page names or marks.
 *
 * The file is made in two ways:
 *   typed by a person  with the slips of the study (measured.js), in about 1% of the numbers;
 *   read by a machine  every digit goes through the mistakes that a small network made
 *                      on 10,000 handwritten digits (handwriting/).
 *
 * The usual method, fewest changes, is not here. It blames a number every time, so it
 * never ends with a question.
 *
 *   node experiments/review.js [months]
 */
const T = require("./trials.js");
const { counts, read_correctly: right, digits: tested } = require("./handwriting/confusion.json");
const { World, Rules, Check, Slips, LARGE, TYPISTS, sizeOf, clone } = T;

const key = ({ d, i }) => d + ":" + i;
const percent = (part, all) => ((100 * part) / all).toFixed(0) + "%";

/** A month as the machine reads it, digit by digit. */
function machine(month, rng) {
  const digit = (shown) => {
    const row = counts[shown];
    let x = rng.integer(
      1,
      row.reduce((a, b) => a + b, 0),
    );
    return row.findIndex((count) => (x -= count) <= 0);
  };
  const number = (value) => Number([...String(value)].map(digit).join(""));
  return { opening: month.opening, days: month.paper.map((page) => page.map(number)) };
}
const person = (month, rng, at) => Slips.typeOut(month, at.lines, { rng, typist: TYPISTS[1] });
const FILES = { "typed by a person": person, "read by a machine": machine };

/** The lines that each way of working still wants to see, the most doubtful first. */
const WAYS = {
  "formula alerts": (register, file) =>
    file.days.flatMap((page, d) => {
      const empty = page.flatMap((value, i) => (value === null ? [i] : []));
      return [...empty, ...T.alertLines(register, file, d)].map((i) => ({ d, i }));
    }),
  Qidra: (register, file, read) => {
    const { slips, gaps } = Check.check(register, file, { trusted: read });
    return [
      ...slips.sort((a, b) => b.belief - a.belief),
      ...gaps.flatMap(({ d, lines, behind }) => [...lines, ...behind].map((i) => ({ d, i }))),
    ];
  },
};

/** Reads and corrects until nothing is left to read. Returns the lines that were read. */
function review(register, file, paper, way) {
  const read = new Set();
  for (;;) {
    const next = way(register, file, read).find((line) => !read.has(key(line)));
    if (!next) return read;
    read.add(key(next));
    file.days[next.d][next.i] = paper[next.d][next.i];
  }
}

/** How many pages hold a wrong number, and how many one that is off by 5% or more. */
function look(file, paper) {
  const off = (test) => paper.filter((page, d) => page.some((value, i) => test(value, file.days[d][i]))).length;
  return {
    wrong: off((value, typed) => value !== typed),
    large: off((value, typed) => value !== typed && value !== 0 && sizeOf({ value, typed }) >= LARGE),
  };
}

function months(count, fill, { seed }) {
  const sum = { pages: 0, wrong: 0, large: 0, losses: 0 };
  const after = Object.fromEntries(
    Object.keys(WAYS).map((name) => [name, { read: 0, wrong: 0, large: 0, told: 0, idle: 0, asked: 0 }]),
  );
  for (let n = 0; n < count; n++) {
    const settings = { ...World.defaults(), seed: seed + n };
    const register = Rules.kitchen(settings);
    const { at } = register;
    const month = World.makeMonth(settings);
    const first = fill(month, World.random(seed + 70000 + n), at);
    const before = look(first, month.paper);
    sum.pages += month.paper.length;
    sum.wrong += before.wrong;
    sum.large += before.large;
    const lines = month.events.map((e) =>
      key({ d: e.day, i: e.kind === "store" ? at.store[e.item].left : at.camps[e.camp] }),
    );
    sum.losses += lines.length;
    for (const [name, way] of Object.entries(WAYS)) {
      const file = { opening: first.opening, days: first.days.map((page) => page.slice()) };
      const read = review(register, file, month.paper, way);
      const left = look(file, month.paper);
      const { gaps } = Check.check(register, file, { trusted: read });
      const asked = new Set(gaps.flatMap((g) => g.lines.map((i) => key({ d: g.d, i }))));
      const s = after[name];
      s.read += read.size;
      s.wrong += left.wrong;
      s.large += left.large;
      s.told += lines.filter((line) => asked.has(line)).length;
      s.asked += gaps.length;
      s.idle += gaps.filter((g) => !g.lines.some((i) => lines.includes(key({ d: g.d, i })))).length;
    }
  }
  return { ...sum, after };
}

function report(count) {
  const runs = Object.values(FILES).map((fill) => months(count, fill, { seed: 86000000 }));
  const row = (name, cells = []) => (name.padEnd(42) + cells.map((c) => String(c).padStart(20)).join("")).trimEnd();
  const ways = (before, work) =>
    ["Qidra", "formula alerts"].map((name) =>
      row(
        `  ${before}${name}`,
        runs.map((run) => work(run.after[name], run)),
      ),
    );
  const pages = (name, kind) => [
    row(
      name,
      runs.map((run) => percent(run[kind], run.pages)),
    ),
    ...ways("after the review, ", (s, run) => percent(s[kind], run.pages)),
  ];
  return [
    `A PERSON FOLLOWS EVERY HINT (${count} months, ${runs[0].pages} pages of 33 lines, ${runs[0].losses} real losses)`,
    `The machine of the right column read ${right} of ${tested} digits correctly.`,
    "",
    row("", Object.keys(FILES)),
    ...pages("pages with a number off by 5% or more", "large"),
    ...pages("pages with any wrong number", "wrong"),
    "lines read again on a page",
    ...ways("", (s, run) => (s.read / run.pages).toFixed(1)),
    "real losses left as a question",
    ...ways("", (s, run) => `${s.told} of ${run.losses}`),
    "questions without a loss behind them",
    ...ways("", (s) => `${s.idle} of ${s.asked}`),
  ].join("\n");
}

module.exports = { machine, review, WAYS };
if (require.main === module) console.log(report(Number(process.argv[2]) || 100));

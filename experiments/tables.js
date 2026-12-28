/*
 * Does it work on other registers, when nobody tells it the rules?
 *
 * Five kinds of table are invented, as people keep them on paper and type them into a
 * spreadsheet. They have 10 to 60 rows. find.js looks for their rules, and check.js uses
 * what it found. In a short stock card nothing may have been received. Then nothing can
 * tell what that column is for, and the rule without it is counted as not found.
 *
 * Each table is tried twice: with one slip, and with a real loss of 5 to 30 % of a balance.
 * `loss` says which columns a loss makes smaller: in its own row (`here`), and in the rows
 * after it (`later`).
 *
 *   node experiments/tables.js [tables of each kind]
 */
const Table = require("../src/table.js");
const Find = require("../src/find.js");
const T = require("./trials.js");
const { World, Check, Slips, LARGE, TYPISTS, share, percent } = T;

const sum = (list) => list.reduce((a, b) => a + b, 0);
const cents = (x) => Math.round(100 * x) / 100;
const rowsOf = (rng, row) => Array.from({ length: rng.integer(10, 60) }, row);

/** The kinds: the headings, how a table is filled, and the rules that it follows. */
const KINDS = {
  "stock card, 4 columns": {
    names: ["Opening", "Received", "Issued", "Left"],
    rules: ["Left = Opening + Received - Issued", "Opening = Left above"],
    loss: { here: 3, later: [0, 3] },
    fill(rng) {
      let left = rng.integer(200, 900);
      return rowsOf(rng, () => {
        const opening = left;
        const received = opening < 300 || rng() < 0.15 ? rng.integer(8, 40) * 25 : 0;
        const issued = rng.integer(5, Math.min(120, opening + received));
        left = opening + received - issued;
        return [opening, received, issued, left];
      });
    },
  },
  "stock card, 3 columns": {
    names: ["Received", "Issued", "Left"],
    rules: ["Left = Left above + Received - Issued"],
    loss: { here: 2, later: [2] },
    fill: (rng) => KINDS["stock card, 4 columns"].fill(rng).map((row) => row.slice(1)),
  },
  "stock list, a row for each item": {
    names: ["Opening", "Received", "Issued", "Damaged", "Closing"],
    rules: ["Closing = Opening + Received - Issued - Damaged"],
    loss: { here: 4, later: [] },
    fill: (rng) =>
      rowsOf(rng, () => {
        const opening = rng.integer(0, 3000);
        const received = rng() < 0.6 ? rng.integer(1, 800) : 0;
        const damaged = rng() < 0.3 ? Math.min(rng.integer(1, 20), opening) : 0;
        const issued = rng.integer(0, opening + received - damaged);
        return [opening, received, issued, damaged, opening + received - issued - damaged];
      }),
  },
  "water points, totals on both sides": {
    names: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Total"],
    rules: ["Total = Mon + Tue + Wed + Thu + Fri + Sat", "last row adds up"],
    fill(rng) {
      const rows = rowsOf(rng, () => {
        const size = rng.integer(60, 400);
        const days = Array.from({ length: 6 }, () => Math.round(size * (0.7 + 0.6 * rng())));
        return [...days, sum(days)];
      });
      return [...rows, rows[0].map((_, i) => sum(rows.map((row) => row[i])))];
    },
  },
  "cash book, with decimals": {
    names: ["In", "Out", "Balance"],
    rules: ["Balance = Balance above + In - Out"],
    loss: { here: 2, later: [2] },
    fill(rng) {
      let balance = rng.integer(300, 2000);
      return rowsOf(rng, () => {
        const income = balance < 400 || rng() < 0.3 ? cents(rng.integer(100, 900) + rng.integer(0, 99) / 100) : 0;
        const spent = income ? 0 : cents(rng.integer(5, 200) + rng.integer(0, 99) / 100);
        balance = cents(balance + income - spent);
        return [income, spent, balance];
      });
    },
  },
};

/** A rule in words, the way it stands in the lists above. */
function inWords({ names }, rule) {
  if (rule.kind === "total") return "last row adds up";
  if (rule.kind === "ratio")
    return `${names[rule.target]} is about ${rule.times.toFixed(2)} x ${names[rule.terms[0].i]}`;
  const parts = rule.terms.map(({ i, lag, sign }) => (sign < 0 ? "- " : "+ ") + names[i] + (lag ? " above" : ""));
  return `${names[rule.target]} = ${parts.join(" ").replace(/^\+ /, "")}`;
}
/** The same rule, with its terms in any order. */
const same = (a, b) => {
  const terms = (rule) =>
    rule
      .replaceAll(" - ", " + -")
      .split(/ [=+] /)
      .sort()
      .join();
  return terms(a) === terms(b);
};

const paste = (kind, rows) => Table.read([kind.names, ...rows].map((row) => row.join("\t")).join("\n"));

function check(table, trusted) {
  const found = Find.find(table);
  const { slips, gaps } = Check.check(Find.register(table, found), { days: table.rows }, { trusted });
  slips.sort((a, b) => b.belief - a.belief);
  return { slips, gaps, words: found.rules.map((rule) => inWords(table, rule)) };
}

/** Types a table with one slip, pastes it as text, and checks it. */
function slipTrial(kind, typist, rng) {
  const paper = kind.fill(rng);
  let slip = null;
  while (!slip) {
    const d = rng.integer(0, paper.length - 1);
    const i = rng.integer(0, kind.names.length - 1);
    const value = paper[d][i];
    const whole = Number.isInteger(value) ? 1 : 100; // the digits of 12.50 are typed as 1250
    const made =
      value &&
      typist.make(Slips.pickKind(typist.KINDS, rng), Math.round(value * whole), { rng, above: null, unit: "" });
    if (!made || made.typed === value * whole) continue;
    const typed = made.typed / whole;
    if (Math.abs(typed - value) / value >= LARGE) slip = { d, i, value, typed };
  }
  const typed = paper.map((row, d) => row.map((value, i) => (d === slip.d && i === slip.i ? slip.typed : value)));
  const { slips, gaps, words } = check(paste(kind, typed));
  // What is said first: the number that is named, or else the difference that is asked about.
  const [first] = [...slips, ...gaps.map(({ d, lines }) => ({ d, i: lines[0] })), { d: -9 }];
  const right = check(paste(kind, paper));
  return {
    rules: kind.rules.every((rule) => words.some((said) => same(said, rule))),
    number: first.d === slip.d && first.i === slip.i,
    row: first.d === slip.d || first.d === slip.d + 1, // a balance is carried to the next row
    idle: right.slips.length + right.gaps.length > 0,
  };
}

/** A table in which something was really lost, and every number was typed correctly. */
function lossTrial(kind, rng) {
  const { here, later } = kind.loss;
  for (;;) {
    const rows = kind.fill(rng);
    const d = rng.integer(1, rows.length - 1);
    const balance = rows[d][here];
    const lost = cents(balance * (0.05 + 0.25 * rng()));
    const amount = rows.flat().every(Number.isInteger) ? Math.round(lost) : lost;
    const least = Math.min(...rows.slice(d + 1).flatMap((row) => later.map((i) => row[i])));
    if (amount < 5 || amount > least) continue; // no balance falls below zero
    rows[d][here] = cents(balance - amount);
    for (const row of rows.slice(d + 1)) for (const i of later) row[i] = cents(row[i] - amount);

    // The person reads every number that is named, and finds it right.
    const table = paste(kind, rows);
    const read = new Set();
    for (;;) {
      const { slips, gaps } = check(table, read);
      if (slips.length) read.add(slips[0].d + ":" + slips[0].i);
      else return { looks: read.size, asked: gaps.length === 1 && gaps[0].d === d };
    }
  }
}

function report(count) {
  const row = (name, cells) => (name.padEnd(46) + cells.map((c) => c.padStart(18)).join("")).trimEnd();
  const many = (work) => Array.from({ length: count }, work);
  return [
    `OTHER REGISTERS (${count} tables of each kind, 10 to 60 rows)`,
    "Nobody tells the rules. They are looked for in the numbers.",
    "",
    row("one slip of 5% or more", ["slips it knows", "slips of a study"]),
    ...Object.entries(KINDS).flatMap(([name, kind], k) => {
      const runs = TYPISTS.map((typist, t) => {
        const rng = World.random(71000 + 10 * k + t);
        return many(() => slipTrial(kind, typist, rng));
      });
      const each = (test) => runs.map((tables) => percent(share(tables, test)));
      return [
        name,
        row(
          "  all its rules are found",
          each((r) => r.rules),
        ),
        row(
          "  it points at the right row, or the one after",
          each((r) => r.row),
        ),
        row(
          "  it points at the mistyped number first",
          each((r) => r.number),
        ),
        row(
          "  the same table without the slip is marked",
          each((r) => r.idle),
        ),
      ];
    }),
    "",
    row("one real loss, every number typed correctly", ["asked at once", "after the looks"]),
    ...Object.entries(KINDS)
      .filter(([, kind]) => kind.loss)
      .map(([name, kind], k) => {
        const rng = World.random(72000 + k);
        const tables = many(() => lossTrial(kind, rng));
        return row(name, [percent(share(tables, (r) => r.asked && !r.looks)), percent(share(tables, (r) => r.asked))]);
      }),
  ].join("\n");
}

module.exports = { KINDS, inWords, same };
if (require.main === module) console.log(report(Number(process.argv[2]) || 1000));

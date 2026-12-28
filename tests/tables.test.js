const test = require("node:test");
const assert = require("node:assert/strict");
const Table = require("../src/table.js");
const Find = require("../src/find.js");
const Check = require("../src/check.js");
const { KINDS, inWords, same } = require("../experiments/tables.js");
const World = require("../src/world.js");

const paste = (rows) => rows.map((row) => row.join("\t")).join("\n");
const rulesOf = (table) => Find.find(table).rules.map((rule) => inWords(table, rule));
const check = (table) => Check.check(Find.register(table, Find.find(table)), { days: table.rows });

test("numbers are read as people write them", () => {
  const cases = {
    494: 494,
    "٤٩٤": 494,
    "1,234": 1234,
    "١٬٢٣٤": 1234,
    "12.50": 12.5,
    "12,5": 12.5,
    "(30)": -30,
    " 7 ": 7,
  };
  for (const [text, value] of Object.entries(cases)) assert.equal(Table.number(text), value, text);
  for (const text of ["", "-", "12/11", "2026-11-05", "7 kg", "1.2.3"]) assert.equal(Table.number(text), null, text);
});

test("a pasted table keeps its headings, its row names and its empty cells", () => {
  const text = 'No\tDate\tIn\tOut\n1\t"1 May"\t٥\t\n2\t2 May\t7\t3\n3\t3 May\t9\t4\n4\t4 May\t\t2\n5\t5 May\t1\t6';
  const table = Table.read(text);
  assert.deepEqual(table.names, ["In", "Out"]);
  assert.deepEqual(table.labels, ["1 May", "2 May", "3 May", "4 May", "5 May"]);
  assert.deepEqual(table.rows[0], [5, null]);
  const rows = table.rows.map((row) => row.slice());
  rows[1][1] = 30;
  const [before, after] = [table.rows, rows].map((x) => Table.write(table, x).split("\n"));
  assert.equal(before[1], "1\t1 May\t٥\t");
  assert.equal(after[2], "2\t2 May\t7\t30");
  assert.deepEqual(after.filter((line, n) => line !== before[n]).length, 1);
});

test("the rules of a table are found in its numbers, also when some are wrong", () => {
  for (const [name, kind] of Object.entries(KINDS)) {
    const rows = kind.fill(World.random(12));
    rows[4][1] += 370;
    const said = rulesOf(Table.read(paste([kind.names, ...rows])));
    for (const rule of kind.rules)
      assert.ok(
        said.some((other) => same(other, rule)),
        `${name}: ${rule} in ${said}`,
      );
  }
});

test("the kitchen's own rules are found without being told", () => {
  const settings = { ...World.defaults(), events: false };
  const { lines, trays, camps, kept, store } = World.layout(settings);
  const table = { names: lines.map((_, i) => String(i)), rows: World.makeMonth(settings).paper };
  const { rules } = Find.find(table);
  const total = rules.find((rule) => rule.kind === "sum");
  assert.equal(total.target, trays);
  assert.deepEqual(
    total.terms.map((term) => term.i),
    [...camps, kept],
  );
  for (const { received, used, left } of Object.values(store)) {
    const rule = rules.find((r) => r.target === left);
    const terms = rule.terms.map(({ i, lag, sign }) => [i, lag, sign]).sort((a, b) => a[0] - b[0]);
    assert.deepEqual(terms, [
      [received, 0, 1],
      [used, 0, -1],
      [left, 1, 1],
    ]);
  }
});

test("columns that have nothing in common give no rule, also when their numbers are small", () => {
  const rng = World.random(8);
  for (const [top, count] of [
    [60, 20],
    [9, 9],
    [500, 6],
  ])
    for (let n = 0; n < 30; n++) {
      const rows = Array.from({ length: count }, () => Array.from({ length: 6 }, () => rng.integer(0, top)));
      assert.deepEqual(Find.find({ rows, names: rows[0] }).rules, [], `${count} rows, 0 to ${top}`);
    }
});

test("a delivery in one row only is enough to see what its column is for", () => {
  const rows = [["Received", "Issued", "Left"]];
  let left = 400;
  [31, 18, 42, 25, 37, 12, 29, 33].forEach((issued, n) => {
    const received = n === 4 ? 200 : 0;
    left += received - issued;
    rows.push([received, issued, left]);
  });
  const table = Table.read(paste(rows));
  assert.deepEqual(rulesOf(table), ["Left = Left above + Received - Issued"]);
  assert.deepEqual(check(table), { slips: [], gaps: [] });
});

test("a slip in a stock card is named, and a loss is asked about", () => {
  const rows = [
    ["Day", "Opening", "Received", "Issued", "Left"],
    ["a", 420, 0, 36, 384],
    ["b", 384, 0, 52, 332],
    ["c", 332, 250, 47, 535],
    ["d", 535, 0, 63, 472],
    ["e", 472, 0, 84, 424], // 48 on the paper
    ["f", 424, 0, 55, 369],
    ["g", 369, 0, 41, 293], // 35 are missing
    ["h", 293, 0, 57, 236],
    ["i", 236, 300, 44, 492],
  ];
  const { slips, gaps } = check(Table.read(paste(rows)));
  assert.deepEqual(
    slips.map(({ d, i, typed, value, kind }) => [d, i, typed, value, kind]),
    [[4, 2, 84, 48, "swapped"]],
  );
  assert.deepEqual(
    gaps.map(({ d, lines, gap }) => [d, lines, gap]),
    [[6, [3], -35]],
  );
});

test("where the totals of the rows and of the columns are both off, their crossing is wrong", () => {
  const rows = [
    ["", "Mon", "Tue", "Wed", "Total"],
    ["Tap 1", 120, 95, 140, 355],
    ["Tap 2", 80, 77, 91, 248],
    ["Tap 3", 210, 180, 333, 563], // 173 on the paper
    ["Tap 4", 64, 58, 70, 192],
    ["Tap 5", 150, 149, 162, 461],
    ["Total", 624, 559, 636, 1819],
  ];
  const table = Table.read(paste(rows));
  const { slips, gaps } = check(table);
  assert.deepEqual(
    slips.map((s) => [table.labels[s.d], table.names[s.i], s.value]),
    [["Tap 3", "Wed", 173]],
  );
  assert.deepEqual(gaps, []);
});

test("amounts with decimals are checked as well", () => {
  let balance = 500;
  const paid = [12.5, 45.1, 7.95, 33.33, 21.4, 60, 18.75, 9.2];
  const rows = paid.map((out, n) => {
    const income = n % 3 === 1 ? 80.25 : 0;
    balance = Math.round(100 * (balance + income - out)) / 100;
    if (n === 6) balance = Math.round(100 * (balance - 12.5)) / 100; // 12.50 are missing
    return [income, out, balance];
  });
  rows[4][1] = 24.1; // 21.40 on the paper
  const { slips, gaps } = check(Table.read(paste([["In", "Out", "Balance"], ...rows])));
  assert.deepEqual(
    slips.map(({ d, i, value, kind }) => [d, i, value, kind]),
    [[4, 1, 21.4, "swapped"]],
  );
  assert.deepEqual(
    gaps.map(({ d, lines, gap }) => [d, lines, gap]),
    [[6, [2], -12.5]],
  );
});

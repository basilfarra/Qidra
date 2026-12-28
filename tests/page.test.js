const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { languages, fill } = require("../src/text.js");
const World = require("../src/world.js");
const Slips = require("../src/slips.js");
const Rules = require("../src/rules.js");
const Check = require("../src/check.js");
const Table = require("../src/table.js");
const Find = require("../src/find.js");

const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8").replace(/\r\n/g, "\n");
const flat = (texts, before = "") =>
  Object.entries(texts).flatMap(([key, value]) =>
    typeof value === "object" ? flat(value, before + key + ".") : [[before + key, value]],
  );
const blanks = (text) => (text.match(/\{\w+\}/g) || []).sort().join();

test("the two languages say the same things", () => {
  const en = new Map(flat(languages.en));
  const ar = new Map(flat(languages.ar));
  assert.deepEqual([...en.keys()], [...ar.keys()]);
  for (const [key, text] of en) assert.equal(blanks(text), blanks(ar.get(key)), key);
  assert.equal(fill("Camp {n}", { n: 7 }), "Camp 7");
});

test("the page opens by double-click: no build step, no server, nothing from other sites", () => {
  const html = read("index.html") + read("copy.html") + read("own.html");
  const css = read("styles.css");
  assert.doesNotMatch(html, /type="module"/);
  const files = [...html.matchAll(/(?:src|href)="([^"]+)"/g), ...css.matchAll(/url\("(?!data:)([^"]+)"\)/g)].map(
    (m) => m[1],
  );
  assert.ok(files.length > 8);
  for (const name of files) {
    assert.doesNotMatch(name, /^(https?:)?\/\//);
    assert.ok(fs.existsSync(path.join(root, name)), name);
  }
});

test("the README and the results page quote the printed reports", () => {
  const cells = (line) => line.trim().split(/ {2,}/);
  const [compare, form, review, tables] = ["compare", "form", "review", "tables"].map((name) =>
    read(`experiments/${name}.txt`).split("\n").map(cells),
  );
  const under = (report, heading, name) =>
    report
      .slice(report.findIndex((row) => row[0] === heading) + 1)
      .find((row) => row[0] === name)
      .slice(1);
  const readme = read("README.md").replaceAll("**", "");
  const results = read("docs/results.md").replaceAll("**", "");
  const quoted = (text) => [...text.matchAll(/^\| ([^|]+) \| (\d[^|]*) \| (\d[^|]*) \|$/gm)].map((m) => m.slice(1));

  // The review stands in both, the other tables only on the results page.
  const [large, off] = ["pages with a number off by 5% or more", "questions without a loss behind them"];
  const reviewed = [
    [large, ...review.find((row) => row[0] === large).slice(1)],
    ["the same after the review", ...under(review, large, "after the review, Qidra")],
    ["lines read again on a page", ...under(review, "lines read again on a page", "Qidra")],
    ["lines read again with formula alerts", ...under(review, "lines read again on a page", "formula alerts")],
    ["real losses left as a question", ...under(review, "real losses left as a question", "Qidra")],
    [off, ...under(review, off, "Qidra")],
  ];
  assert.deepEqual(quoted(readme), [...reviewed.slice(0, 3), ...reviewed.slice(4)]);
  const rows = quoted(results);
  assert.deepEqual(rows.slice(0, 6), reviewed);
  assert.equal(rows.length, 6 + 4 + 4);
  for (const [name, a, b] of rows.slice(6)) {
    const known = compare.some((row) => row.join("|") === [name, a, b].join("|"));
    const ofForm = form.some((row) => row[0] === name && row[1] === a && row[4] === b); // the whole page, without both
    assert.ok(known || ofForm, `${name}: ${a}, ${b}`);
  }

  // The numbers in the sentences.
  const says = (text, ...parts) => parts.forEach((part) => assert.ok(text.includes(part), part));
  const number = (cell) => parseInt(cell, 10);
  const first = (name) => number(under(compare, "the first line read is the mistyped one", name)[1]);
  const alerts = under(review, "lines read again on a page", "formula alerts");
  const wrong = review.find((row) => row[0] === "pages with any wrong number");
  const still = under(review, wrong[0], "after the review, Qidra").map(number);
  const store = form.find((row) => row[0] === "losses in the store").map(number);
  const [asked, then] = ["what is said first", "after one line was read again"].map((when) =>
    under(compare, when, "Qidra: ask the team").map(number),
  );
  const tried = (name) => tables.filter((row) => row[0] === name).map((row) => row.slice(1).map(number));
  const rules = Math.min(...tried("all its rules are found").flat());
  const place = Math.min(...tried("it points at the right row, or the one after").flat());
  const named = tried("it points at the mistyped number first").map((row) => row[1]);
  assert.equal(Math.max(...named), 100); // the water points, where two totals cross
  const inBalance = named.filter((n) => n < 100);
  assert.equal(Math.max(...tried("the same table without the slip is marked").flat()), 0);
  const losses = tables
    .slice(tables.findIndex((row) => /^one real loss/.test(row[0])) + 1)
    .filter((row) => row.length === 3);
  assert.equal(losses.length, 4);
  const atOnce = Math.min(...losses.map((row) => number(row[1])));
  assert.ok(losses.every((row) => row[2] === "100%"));
  says(
    readme,
    `takes ${alerts.join(" and ")} lines on a page`,
    `the mistyped one ${first("Qidra")} times in 100`,
    `official statistics reaches ${first("fewest changes (Fellegi, Holt)")}.`,
    `${number(wrong[2])} of 100 pages came out with a wrong number`,
    `fall from ${store[1]} of 100 to none`,
    `at least ${rules} of 100 tables`,
    `at the right place in at least ${place} of 100.`,
  );
  assert.equal(store[4], 0);
  says(
    results,
    `${number(wrong[2])} of 100 pages came out with a wrong number`,
    `${still[0]} of 100 typed pages and ${still[1]} of 100 pages read by the machine`,
    `about ${asked[0]} of 100 losses from the store and ${asked[1]} of 100 on the road`,
    `about ${then[0]} and ${then[1]} of 100`,
    `at least ${rules} of 100 tables`,
    `at least ${place} of 100 tables`,
    `at once in at least ${atOnce} of 100 tables`,
    `in ${Math.min(...inBalance)} to ${Math.max(...inBalance)} of 100 tables`,
  );
  assert.ok(compare.some((row) => row[0] === "fewest changes: a number is wrong" && row[1] === "100%"));
});

test("the example in the README is the day on which the page opens", () => {
  const readme = read("README.md");
  const app = read("src/app.js");
  const seed = Number(app.match(/seed: (\d+)/)[1]);
  const d = Number(app.match(/day: (\d+)/)[1]);
  const settings = { ...World.defaults(), seed };
  const register = Rules.kitchen(settings);
  const { at } = register;
  const month = World.makeMonth(settings);
  const file = Slips.typeOut(month, at.lines, { rng: World.random(seed + 5000) });
  const page = file.days[d];
  const n = (number) => number.toLocaleString("en-US");
  const add = (lines) => lines.reduce((sum, i) => sum + page[i], 0);

  const trays = page[at.trays];
  const received = add([...at.camps, at.kept]);
  const pots = add(at.rounds);
  const { used, left } = at.store.rice;
  for (const text of [
    `${n(trays)} trays were filled, and ${trays - received} of them are in nobody's line`,
    `${pots} pots make about ${n(pots * settings.traysPerPot)} trays, and ${n(trays)} were filled`,
    `about ${n(pots * 4)} kg of rice, and ${n(page[used])} kg were used`,
    `${n(file.days[d - 1][left])} kg less ${n(page[used])} kg leave ${n(page[left])} kg`,
    `add up to ${n(received)}: ${trays - received} trays are missing`,
  ])
    assert.ok(readme.includes(text), text);

  const shares = World.shareTrays(settings, trays - World.TRAYS_KEPT);
  const rows = [...readme.matchAll(/^\| Camp (\d+) \| (\d+) \| about ([\d,]+) \| (\d+) \|$/gm)];
  assert.equal(rows.length, 2);
  for (const [, camp, tents, share, typed] of rows) {
    assert.equal(settings.camps[camp - 1], Number(tents));
    assert.ok(Math.abs(shares[camp - 1] - Number(share.replace(",", ""))) < 5, `the share of Camp ${camp}`);
    assert.equal(page[at.camps[camp - 1]], Number(typed));
  }

  // Camp 7 is a slip, and Camp 10 is a loss: no slip leads from its share to its number.
  const [seven, ten] = [at.camps[6], at.camps[9]];
  const { slips, gaps } = Check.check(register, file);
  assert.deepEqual(
    slips.filter((s) => s.d === d).map(({ i, typed, value, kind }) => ({ i, typed, value, kind })),
    [{ i: seven, typed: 494, value: 944, kind: "swapped" }],
  );
  assert.deepEqual(
    gaps.filter((g) => g.d === d).map(({ team, lines }) => ({ team, lines })),
    [{ team: "distribution", lines: [ten] }],
  );
  assert.equal(month.paper[d][seven], 944);
  assert.equal(month.paper[d][ten], 612);
  assert.deepEqual(
    month.events.filter((e) => e.day === d).map((e) => e.camp),
    [9],
  );
  const meant = Slips.undo(612, Slips.around(page, at.lines[ten]));
  assert.ok(meant.length > 20);
  assert.ok(meant.every(({ value }) => Math.abs(value - shares[9]) > 100));
});

test("the example table holds one slip and one loss, as the picture in the README says", () => {
  const example = read("src/own.js").match(/EXAMPLE = (\[[\s\S]+?\]);/)[1];
  const table = Table.read(
    [languages.en.own.headings.slice(1), ...JSON.parse(example.replace(/,\s*\]/g, "]"))]
      .map((row) => row.join("\t"))
      .join("\n"),
  );
  const { slips, gaps } = Check.check(Find.register(table, Find.find(table)), { days: table.rows });
  assert.deepEqual(
    slips.map(({ d, i, typed, value, kind }) => [d + 1, table.names[i], typed, value, kind]),
    [[5, "Issued", 84, 48, "swapped"]],
  );
  assert.deepEqual(
    gaps.map(({ d, lines, gap }) => [d + 1, table.names[lines[0]], gap]),
    [[8, "Left", -35]],
  );
  for (const text of [
    "Issued on 5/11 is marked: 84 was typed, 48 would fit",
    "On 8/11 the stock that is left is 35 less",
  ])
    assert.ok(read("README.md").includes(text), text);
});

test("each mistake and each loss leaves the trace that docs/method.md shows", () => {
  const settings = { ...World.defaults(), seed: 4, events: false };
  const month = World.makeMonth(settings);
  const { at, rules } = Rules.kitchen(settings);
  const d = 10; // a day with a delivery
  const rice = at.store.rice;
  const traceOf = (change) => {
    const file = { opening: month.opening, days: month.paper.map((day) => day.slice()) };
    change(file.days);
    const broken = rules.filter((rule) => {
      const r = !rule.soft && rule.test(file);
      if (!r) return false;
      return Math.abs(r.plain === undefined ? r.gap : r.plain) > Check.BROKEN * (r.room || r.tolerance);
    });
    return [...new Set(broken.map((rule) => rule.name + (rule.d > d ? " tomorrow" : "")))].sort();
  };
  const wrongly = (i) => traceOf((days) => (days[d][i] = Math.round(days[d][i] * 0.6)));
  const traces = {
    "a cooking round typed wrongly": wrongly(at.rounds[1]),
    "the trays filled typed wrongly": wrongly(at.trays),
    "the food used typed wrongly": wrongly(rice.used),
    "what is left typed wrongly": wrongly(rice.left),
    "the food received typed wrongly": wrongly(rice.received),
    "food lost from the store": traceOf((days) => days.slice(d).forEach((day) => (day[rice.left] -= 300))),
    "a camp typed wrongly": wrongly(at.camps[6]),
    "trays lost on the road": traceOf((days) => (days[d][at.camps[6]] -= 400)),
  };
  const columns = [["filled"], ["used"], ["stock"], ["delivered", "share"]];
  const shown = [
    ...read("docs/method.md")
      .replaceAll("**", "")
      .matchAll(/^\| (\w[^|]+) \|(.*●.*)\|$/gm),
  ];
  const said = shown.map(([, name, cells]) => [
    name,
    cells
      .split("|")
      .flatMap((cell, n) =>
        (cell.includes("●") ? columns[n] : []).concat(cell.includes("tomorrow") ? "stock tomorrow" : []),
      )
      .sort(),
  ]);
  assert.deepEqual(Object.fromEntries(said), traces);
});

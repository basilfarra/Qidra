const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { languages, fill } = require("../src/text.js");
const World = require("../src/world.js");
const Slips = require("../src/slips.js");
const Rules = require("../src/rules.js");
const Check = require("../src/check.js");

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
  const html = read("index.html") + read("copy.html");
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

test("the README quotes the printed reports", () => {
  const cells = (line) => line.trim().split(/ {2,}/);
  const compare = read("experiments/compare.txt").split("\n").map(cells);
  const form = read("experiments/form.txt").split("\n").map(cells);
  const quoted = [
    ...read("README.md")
      .replaceAll("**", "")
      .matchAll(/^\| ([^|]+) \| (\d+%) \| (\d+%) \|$/gm),
  ].map((m) => m.slice(1));
  assert.equal(quoted.length, 11);
  for (const [name, a, b] of quoted) {
    const known = compare.some((row) => row.join("|") === [name, a, b].join("|"));
    const ofForm = form.some((row) => row[0] === name && row[1] === a && row[4] === b); // the whole page, without both
    assert.ok(known || ofForm, `${name}: ${a}, ${b}`);
  }
  assert.ok(compare.some((row) => row[0] === "had no loss behind them" && row[2] === "18%"));

  // The short version near the top of the README.
  const percent = (name, column) => parseInt(compare.find((row) => row[0] === name)[column], 10);
  const short = read("README.md");
  assert.ok(short.includes(`the right one on ${percent("Qidra", 2)} of 100 pages`));
  const [store, road] = [1, 2].map((column) => percent("Qidra: ask the team", column));
  assert.ok(short.includes(`in ${store} of 100 losses from the store and ${road} of 100 on the road`));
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

test("each mistake and each loss leaves the trace that the README shows", () => {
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
  assert.deepEqual(wrongly(at.rounds[1]), ["filled", "used"]);
  assert.deepEqual(wrongly(at.trays), ["delivered", "filled", "share"]);
  assert.deepEqual(wrongly(rice.used), ["stock", "used"]);
  assert.deepEqual(wrongly(rice.left), ["stock", "stock tomorrow"]);
  assert.deepEqual(wrongly(rice.received), ["stock"]);
  assert.deepEqual(wrongly(at.camps[6]), ["delivered", "share"]);
  const lostFood = traceOf((days) => days.slice(d).forEach((day) => (day[rice.left] -= 300)));
  assert.deepEqual(lostFood, ["stock"]);
  assert.deepEqual(
    traceOf((days) => (days[d][at.camps[6]] -= 400)),
    ["delivered", "share"],
  );
});

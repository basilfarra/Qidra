const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { languages, fill } = require("../src/text.js");
const World = require("../src/world.js");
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

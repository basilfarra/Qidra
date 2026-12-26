const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { languages, fill } = require("../src/text.js");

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
  const html = read("index.html");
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

test("the README shows the result of the experiment as it was printed", () => {
  assert.ok(read("README.md").includes(read("experiments/result.txt").trim()));
});

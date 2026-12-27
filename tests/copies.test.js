const test = require("node:test");
const assert = require("node:assert/strict");
const World = require("../src/world.js");
const Copies = require("../src/copies.js");
const { report, interval } = require("../experiments/copies.js");

const page = Copies.openPage({ seed: 11, day: 9, script: "eastern" });
const at = page.register.at;
const copy = (changes) => page.paper.map((value, i) => (i in changes ? changes[i] : value));

test("a page copied without a slip is left in peace", () => {
  assert.deepEqual(Copies.judge(page, copy({})), { wrong: [], idle: [] });
});

test("every slip of a person is named, and so is what the checker made of it", () => {
  const text = String(page.paper[at.camps[4]]);
  const swapped = Number(text[1] + text[0] + text.slice(2));
  const { wrong } = Copies.judge(
    page,
    copy({ [at.camps[4]]: swapped, [at.camps[7]]: null, [at.trays]: page.paper[at.trays] + 4 }),
  );
  const seen = Object.fromEntries(wrong.map((w) => [w.i, [w.kind, w.noticed]]));
  assert.deepEqual(seen[at.camps[4]], ["swapped", "pointed"]);
  assert.deepEqual(seen[at.camps[7]], ["blank", "pointed"]);
  assert.equal(seen[at.trays][0], "other");
  assert.equal(wrong.length, 3);
});

test("a saved sitting comes back as it was", () => {
  const typed = copy({ [at.camps[4]]: null, [at.store.rice.left]: 5 });
  const log = typed.map((_, i) => ({ first: 1000 * i, last: 1000 * i + 500, deletions: 0 }));
  const text = Copies.toCsv("abc", { input: "keyboard", writes: "eastern", copies: "often" }, [{ page, typed, log }]);
  assert.equal(text.trim().split("\n").length, 1 + page.paper.length);
  const [back, ...others] = Copies.fromCsv(text);
  assert.deepEqual(others, []);
  assert.deepEqual(back.typed, typed);
  assert.equal(back.session, "abc");
  assert.match(report([back]), /typed wrongly +2 +0/);
  assert.throws(() => Copies.fromCsv("some,other,file"));
});

test("half of the pages are written in each kind of digits", () => {
  const list = Copies.digitsFor(10, World.random(1));
  assert.equal(list.filter((digits) => digits === "eastern").length, 5);
});

test("the range around a share is the one in the textbooks", () => {
  const [low, high] = interval(3, 330);
  assert.ok(Math.abs(low - 0.0031) < 0.0002 && Math.abs(high - 0.0264) < 0.0002, `${low} ${high}`);
});

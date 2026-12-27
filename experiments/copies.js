/*
 * What happened when real people copied pages (copy.html)? Reads every .csv file in
 * data/copies and counts the slips, separately for registers written in ٠١٢٣ and 0123.
 *
 * Run: node experiments/copies.js [folder]
 */
const fs = require("node:fs");
const path = require("node:path");
const Copies = require("../src/copies.js");

/** The range that holds the true share in 95 of 100 such samples (Wilson). */
function interval(hits, n) {
  const z = 1.96;
  const p = hits / n;
  const middle = p + (z * z) / (2 * n);
  const half = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [middle - half, middle + half].map((x) => Math.max(0, x / (1 + (z * z) / n)));
}

const one = (x) => (100 * x).toFixed(1) + "%";
const row = (name, cells) => (name.padEnd(34) + cells.map((c) => String(c).padStart(16)).join("")).trimEnd();
const count = (list) => {
  const counts = new Map();
  for (const x of list) counts.set(x, (counts.get(x) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).map(([name, n]) => `${name} ${n}`);
};

function report(copies) {
  if (!copies.length) return "No pages have been copied yet. The plan is in docs/study.md.";
  const groups = ["eastern", "western"].map((digits) => copies.filter((c) => c.page.script === digits));
  const numbers = groups.map((list) => list.reduce((sum, c) => sum + c.typed.length, 0));
  const judged = groups.map((list) => list.map((c) => Copies.judge(c.page, c.typed)));
  const wrong = judged.map((list) => list.flatMap((j) => j.wrong));
  const noticed = (how) => wrong.map((list) => list.filter((w) => w.noticed === how).length);
  const people = new Set(copies.map((c) => c.session)).size;
  return [
    `COPIED BY HAND (${people} sittings, ${copies.length} pages)`,
    "",
    row("", ["written in ٠١٢٣", "written in 0123"]),
    row("numbers", numbers),
    row(
      "typed wrongly",
      wrong.map((list) => list.length),
    ),
    row(
      "  share",
      wrong.map((list, g) => (numbers[g] ? one(list.length / numbers[g]) : "-")),
    ),
    row(
      "  true share is probably within",
      wrong.map((list, g) => (numbers[g] ? interval(list.length, numbers[g]).map(one).join(" to ") : "-")),
    ),
    row("  Qidra pointed at", noticed("pointed")),
    row("  Qidra asked about", noticed("asked")),
    row("  not noticed", noticed("missed")),
    row(
      "right numbers pointed at",
      judged.map((list) => list.reduce((sum, j) => sum + j.idle.length, 0)),
    ),
    row(
      "seconds for one number",
      groups.map((list, g) =>
        numbers[g] ? (list.reduce((sum, c) => sum + c.seconds, 0) / numbers[g]).toFixed(1) : "-",
      ),
    ),
    "",
    "kinds of slip",
    `  written in ٠١٢٣  ${count(wrong[0].map((w) => w.kind)).join(", ") || "none"}`,
    `  written in 0123  ${count(wrong[1].map((w) => w.kind)).join(", ") || "none"}`,
  ].join("\n");
}

function readFolder(folder) {
  if (!fs.existsSync(folder)) return [];
  const files = fs
    .readdirSync(folder)
    .filter((name) => name.endsWith(".csv"))
    .sort();
  return files.flatMap((name) => Copies.fromCsv(fs.readFileSync(path.join(folder, name), "utf8")));
}

module.exports = { report, interval };

if (require.main === module) console.log(report(readFolder(process.argv[2] || path.join(__dirname, "../data/copies"))));

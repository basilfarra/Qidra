/*
 * A page that a person copies by hand, and what came of it.
 *
 * newPage() invents a page and openPage() makes the same page again from its seed.
 * judge() compares what was typed with the paper, names every slip, and asks the
 * checker, which sees only the typing. toCsv() and fromCsv() keep the results in a
 * plain file with one row for each number.
 */
(function (root, make) {
  if (typeof module === "object" && module.exports)
    module.exports = make(require("./world.js"), require("./slips.js"), require("./rules.js"), require("./check.js"));
  else root.QidraCopies = make(root.QidraWorld, root.QidraSlips, root.QidraRules, root.QidraCheck);
})(typeof self !== "undefined" ? self : this, function (World, Slips, Rules, Check) {
  const COLUMNS = [
    "session", // one sitting of one person; a random name
    "page", // 1, 2, 3, ...
    "seed", // the page can be made again from its seed and its day
    "day",
    "digits", // how the paper was written: eastern (٠١٢٣) or western (0123)
    "line",
    "name",
    "paper",
    "typed", // empty when nothing was typed
    "first_ms", // first and last key in this line, from the start of the page
    "last_ms",
    "deletions", // how often something was deleted in this line
    "input", // keyboard or touch
    "writes", // the digits this person writes by hand: eastern, western, both, or not said
    "copies", // how often this person copies numbers: often, sometimes, rarely, or not said
  ];

  function openPage({ seed, day, script }) {
    const settings = { ...World.defaults(), seed, days: day + 1, events: false };
    const month = World.makeMonth(settings);
    return { seed, day, script, month, paper: month.paper[day], register: Rules.kitchen(settings) };
  }

  const newPage = (rng, script) => openPage({ seed: rng.integer(1, 99999), day: rng.integer(7, 13), script });

  /** As many pages in one kind of digits as in the other, in a random order. */
  function digitsFor(count, rng) {
    const list = Array.from({ length: count }, (_, n) => (n % 2 ? "western" : "eastern"));
    for (let n = count - 1; n > 0; n--) {
      const m = rng.integer(0, n);
      [list[n], list[m]] = [list[m], list[n]];
    }
    return list;
  }

  /** The kind of slip that leads from the number on the paper to the typed one. */
  function kindOf({ paper, register, script }, i, typed) {
    if (typed === null) return "blank";
    const { above, unit } = Slips.around(paper, register.at.lines[i]);
    const known = Slips.undo(typed, { script, unit }).find((c) => c.value === paper[i]);
    if (known) return known.kind;
    return typed === above ? "lineabove" : "other";
  }

  /**
   * Returns `wrong`, the numbers that differ from the paper, each with the way in which
   * the checker noticed it: "pointed" at the line, "asked" about it, or "missed" it.
   * `idle` are the right numbers that the checker pointed at.
   */
  function judge(page, typed) {
    const file = { opening: page.month.opening, days: [...page.month.paper.slice(0, page.day), typed] };
    const result = Check.check(page.register, file, { script: page.script });
    const pointed = new Set(result.slips.filter((s) => s.d === page.day).map((s) => s.i));
    const asked = new Set(result.gaps.filter((g) => g.d === page.day).flatMap((g) => [...g.lines, ...g.behind]));
    const lines = typed.map((_, i) => i);
    return {
      wrong: lines
        .filter((i) => typed[i] !== page.paper[i])
        .map((i) => ({
          i,
          paper: page.paper[i],
          typed: typed[i],
          kind: kindOf(page, i, typed[i]),
          noticed: pointed.has(i) ? "pointed" : asked.has(i) ? "asked" : "missed",
        })),
      idle: lines.filter((i) => typed[i] === page.paper[i] && pointed.has(i)),
    };
  }

  const nameOf = ({ page, name, column }) =>
    page === "store" ? `${name} ${column}` : page === "camps" && name !== "kept" ? `camp ${name}` : name;

  /** `copy` is { page, typed, log }, and `log` has { first, last, deletions } for each line. */
  function toCsv(session, about, copies) {
    const rows = copies.flatMap(({ page, typed, log }, n) =>
      page.register.at.lines.map((line, i) => [
        session,
        n + 1,
        page.seed,
        page.day,
        page.script,
        i + 1,
        nameOf(line),
        page.paper[i],
        typed[i] === null ? "" : typed[i],
        log[i].first,
        log[i].last,
        log[i].deletions,
        about.input,
        about.writes,
        about.copies,
      ]),
    );
    return [COLUMNS, ...rows].map((row) => row.join(",")).join("\n") + "\n";
  }

  /** The pages of a file: [{ session, page, typed, seconds, ... }]. */
  function fromCsv(text) {
    const [head, ...lines] = text
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .filter(Boolean);
    if (head !== COLUMNS.join(",")) throw new Error("This file does not have the columns of a copied page.");
    const pages = new Map();
    for (const line of lines) {
      const row = Object.fromEntries(line.split(",").map((value, n) => [COLUMNS[n], value]));
      const name = row.session + " " + row.page;
      if (!pages.has(name)) {
        const page = openPage({ seed: Number(row.seed), day: Number(row.day), script: row.digits });
        const { session, input, writes, copies } = row;
        pages.set(name, { session, input, writes, copies, page, typed: [], seconds: 0 });
      }
      const copy = pages.get(name);
      const i = Number(row.line) - 1;
      if (copy.page.paper[i] !== Number(row.paper)) throw new Error("This page can no longer be made from its seed.");
      copy.typed[i] = row.typed === "" ? null : Number(row.typed);
      copy.seconds = Math.max(copy.seconds, Number(row.last_ms) / 1000);
    }
    return [...pages.values()];
  }

  return { COLUMNS, openPage, newPage, digitsFor, judge, toCsv, fromCsv };
});

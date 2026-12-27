/*
 * Reads the typed file and finds the number that does not fit.
 *
 * It is given a register: its lines, and the rules that its numbers must follow
 * (see rules.js). It works like a spelling checker. For every number it asks: is
 * there a common typing slip that, once undone, makes the rules agree again? If yes,
 * it says which line to read again.
 *
 * If a rule stays broken and no slip explains it, the difference may be real, and it
 * says which team to ask. Two cases are never real, even when no common slip fits:
 *   - more left a place than could have been there;
 *   - one number breaks several rules at once. A loss breaks one.
 *
 * It only ever sees the typed file. It never sees the paper.
 */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make(require("./slips.js"));
  else root.QidraCheck = make(root.QidraSlips);
})(typeof self !== "undefined" ? self : this, function (Slips) {
  const SLIP_RATE = 0.01; // how often a typed number is wrong
  const ODD_VALUE = 1e-4; // chance of a wrong number that no usual slip explains
  const MOST_PER_RULE = 12; // one broken rule cannot prove more than this
  const SURE = 1; // log odds from which a slip is reported
  const BROKEN = 4; // a rule is broken beyond this many tolerances

  /** How strongly a rule speaks against the file. */
  function cost(rule, file) {
    const r = rule.test(file);
    if (!r) return 0;
    const z = r.gap / r.tolerance;
    return Math.min((z * z) / 2, MOST_PER_RULE) * (rule.weight || 1);
  }
  const total = (rules, file) => rules.reduce((sum, rule) => sum + cost(rule, file), 0);

  /** The rules that are broken, and those among them that can never be broken in truth. */
  function broken(rules, file) {
    const list = rules
      .filter((rule) => !rule.soft)
      .map((rule) => ({ rule, r: rule.test(file) }))
      .filter(({ r }) => r && Math.abs(r.gap) > BROKEN * r.tolerance);
    return { count: list.length, never: list.some(({ rule, r }) => rule.never && r.gap > 0) };
  }

  /** Tries `value` in place of one number and returns what `measure` says about it. */
  function trying(file, d, i, value, measure) {
    const typed = file.days[d][i];
    file.days[d][i] = value;
    const answer = measure();
    file.days[d][i] = typed;
    return answer;
  }

  /** The values that would satisfy each rule exactly, for a number that looks wrong or is missing. */
  function implied(rules, file, d, i) {
    const from = file.days[d][i] || 0;
    const gapAt = (rule, value) => {
      const r = trying(file, d, i, value, () => rule.test(file));
      return r && (r.plain === undefined ? r.gap : r.plain);
    };
    const values = [];
    for (const rule of rules) {
      const a = gapAt(rule, from);
      const b = gapAt(rule, from + 1000);
      if (a === null || b === null || a === b) continue;
      const value = Math.round(from - (a * 1000) / (b - a));
      if (value >= 0) values.push(value);
    }
    return values;
  }

  /** What an empty line should hold, as far as the other numbers tell. */
  function estimate(rules, file, d, i) {
    const against = (value) => trying(file, d, i, value, () => total(rules, file));
    const values = implied(rules, file, d, i).sort((a, b) => against(a) - against(b));
    return { d, i, typed: null, kind: "blank", value: values.length ? values[0] : null, belief: Infinity };
  }

  /** The best explanation for one number: a slip undone, or no slip at all. */
  function explain(register, file, d, i, script) {
    const rules = register.rulesOf(d, i);
    const typed = file.days[d][i];
    const before = total(rules, file);
    if (before < 2) return null; // the rules agree well enough: nothing to explain
    let best = null;
    const weigh = (value, kind, chance) => {
      const after = trying(file, d, i, value, () => total(rules, file));
      const belief = before - after + Math.log((SLIP_RATE * chance) / (1 - SLIP_RATE));
      if (!best || belief > best.belief) best = { d, i, typed, kind, value, belief };
    };
    for (const c of Slips.undo(typed, { script, unit: register.at.lines[i].unit })) weigh(c.value, c.kind, c.chance);

    const now = broken(rules, file);
    const { above } = register.at.lines[i];
    const sameAsAbove = above !== null && file.days[d][above] === typed;
    for (const value of implied(rules, file, d, i)) {
      if (value === typed) continue;
      if (sameAsAbove) weigh(value, "lineabove", Slips.KINDS.lineabove);
      else {
        const then = trying(file, d, i, value, () => broken(rules, file));
        const impossible = (now.never && !then.never) || now.count - then.count >= 2;
        weigh(value, impossible ? "wrong" : "other", ODD_VALUE);
      }
    }
    return best;
  }

  /** The numbers of the given days that seem worth reading again. */
  function doubtful(register, file, days, script) {
    const list = [];
    for (const d of days) {
      for (let i = 0; i < register.at.lines.length; i++) {
        const e = file.days[d][i] === null ? null : explain(register, file, d, i, script);
        if (e && e.kind !== "other" && e.belief > SURE) list.push(e);
      }
    }
    return list;
  }

  /**
   * The differences that no slip explains, as questions for a team: what each is about
   * (`lines`), and the other lines of that day that lead to it (`behind`).
   */
  function questions(rules, file) {
    const list = [];
    const told = new Set(); // lines that are already part of a question
    for (const rule of rules) {
      const r = !rule.soft && rule.test(file);
      if (!r || told.has(rule.d + ":" + rule.about)) continue;
      const gap = r.plain === undefined ? r.gap : r.plain;
      if (Math.abs(gap) < BROKEN * (r.room || r.tolerance)) continue;
      const lines = r.lines || [rule.about];
      for (const i of lines) told.add(rule.d + ":" + i);
      const read = rule.behind || rule.uses.filter((use) => use.d === rule.d).map((use) => use.i);
      const behind = read.filter((i) => !lines.includes(i));
      list.push({ d: rule.d, rule: rule.name, team: rule.team, lines, behind, gap: Math.round(gap) });
    }
    return list;
  }

  /**
   * Checks the whole file. Returns
   *   slips  numbers to read again on the paper, with the value that would fit
   *   gaps   differences that no slip explains, with the team to ask
   * The kinds of slip are those of slips.js, and "wrong" for a number that cannot be
   * right although no common slip leads to it.
   * `trusted` holds "day:line" for numbers already read again and found correct.
   */
  function check({ at, rules }, file, { script = "eastern", trusted = new Set() } = {}) {
    const touching = new Map();
    for (const rule of rules) {
      for (const { d, i } of rule.uses) {
        const key = d + ":" + i;
        if (!touching.has(key)) touching.set(key, []);
        touching.get(key).push(rule);
      }
    }
    const register = { at, rulesOf: (d, i) => touching.get(d + ":" + i) || [] };

    // The checker works on a copy. In it, the most doubtful number is set right first,
    // and the days that share a rule with it are looked at again. An empty line stays
    // empty, and the rules that need it stay silent.
    const work = { opening: file.opening, days: file.days.map((day) => day.slice()) };
    const settled = new Set(trusted);
    const slips = [];
    let open = [];
    let days = work.days.map((_, d) => d);
    for (;;) {
      open = open.filter((e) => !days.includes(e.d)).concat(doubtful(register, work, days, script));
      open = open.filter((e) => !settled.has(e.d + ":" + e.i)).sort((a, b) => b.belief - a.belief);
      if (!open.length) break;
      const { d, i, value } = open[0];
      slips.push(open[0]);
      settled.add(d + ":" + i);
      work.days[d][i] = value;
      days = [d - 1, d, d + 1].filter((x) => x >= 0 && x < work.days.length);
    }
    work.days.forEach((day, d) =>
      day.forEach((value, i) => {
        if (value === null && !settled.has(d + ":" + i)) slips.push(estimate(register.rulesOf(d, i), work, d, i));
      }),
    );
    slips.sort((a, b) => a.d - b.d || a.i - b.i);
    return { slips, gaps: questions(rules, work) };
  }

  return { check, BROKEN };
});

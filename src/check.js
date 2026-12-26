/*
 * Reads the typed file and finds the number that does not fit.
 *
 * The numbers of a kitchen depend on each other: pots need rice, pots fill
 * trays, trays reach camps, and what leaves the store must be missing from the
 * shelf. Each of these is a rule with a tolerance. For every number, the checker
 * asks: is there a common typing slip that, once undone, makes the rules agree
 * again? If yes, it says which line to read again. If a rule stays broken and no
 * slip explains it, the difference may be real, and it says which team to call.
 * One case is never real: more trays cannot leave than were filled, and the shelf
 * cannot hold more than came in. Then a number is wrong even when no slip fits.
 *
 * It only ever sees the typed file, the weekly plan and the camp list.
 */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make(require("./world.js"), require("./slips.js"));
  else root.QidraCheck = make(root.QidraWorld, root.QidraSlips);
})(typeof self !== "undefined" ? self : this, function (World, Slips) {
  const { ITEMS, SPREAD, TRAYS_KEPT } = World;

  const SLIP_RATE = 0.01; // how often a typed number is wrong
  const ODD_VALUE = 1e-4; // chance of a wrong number that no usual slip explains
  const MOST_PER_RULE = 12; // one broken rule cannot prove more than this
  const SURE = 1; // log odds from which a slip is reported
  const BROKEN = 4; // a rule is broken beyond this many tolerances

  const penalty = (z) => Math.min((z * z) / 2, MOST_PER_RULE);

  /**
   * The rules of one day. Each has the numbers it reads, the line it is about
   * (if it is about one), and a function that returns the difference and its
   * tolerance, or null when a number is missing.
   */
  function rulesOf(settings, at, d) {
    const plan = World.planFor(settings, d);
    const recipe = World.recipeFor(settings, d);
    const here = (i) => ({ d, i });
    const read = (file, i) => file.days[d][i];
    const sum = (file, list) => {
      let total = 0;
      for (const i of list) {
        const v = read(file, i);
        if (v === null) return null;
        total += v;
      }
      return total;
    };
    const rules = [];
    const add = (name, team, uses, test, extra) => rules.push({ d, name, team, uses, test, ...extra });

    add(
      "filled",
      "kitchen",
      [...at.rounds, at.trays].map(here),
      (file) => {
        const pots = sum(file, at.rounds);
        const trays = read(file, at.trays);
        if (pots === null || trays === null) return null;
        const expected = pots * settings.traysPerPot * 0.996;
        return { gap: trays - expected, tolerance: 0.004 * expected + 5 };
      },
      { about: at.trays, never: true },
    );
    add(
      "planned",
      "kitchen",
      at.rounds.map(here),
      (file) => {
        const pots = sum(file, at.rounds);
        return pots === null ? null : { gap: pots - plan.pots, tolerance: 0.02 * plan.pots + 2 };
      },
      { weight: 0.25 },
    );
    for (const i of at.rounds) {
      add(
        "round",
        "kitchen",
        at.rounds.map(here),
        (file) => {
          const pots = sum(file, at.rounds);
          return pots === null ? null : { gap: read(file, i) - pots / 3, tolerance: 0.03 * pots + 2 };
        },
        { weight: 0.5, about: i },
      );
    }
    for (const item of ITEMS) {
      const s = at.store[item];
      add(
        "used",
        "kitchen",
        [...at.rounds, s.used].map(here),
        (file) => {
          const pots = sum(file, at.rounds);
          const used = read(file, s.used);
          if (pots === null || used === null) return null;
          const expected = pots * recipe[item];
          return { gap: used - expected, tolerance: SPREAD[item] * expected + 4 };
        },
        { item, about: s.used },
      );
      const before = d > 0 ? [{ d: d - 1, i: s.left }] : [];
      add(
        "stock",
        "store",
        [...before, here(s.received), here(s.used), here(s.left)],
        (file) => {
          const start = d > 0 ? file.days[d - 1][s.left] : file.opening[item];
          const received = read(file, s.received);
          const used = read(file, s.used);
          const left = read(file, s.left);
          if (start === null || received === null || used === null || left === null) return null;
          return { gap: left - (start + received - used), tolerance: 5 };
        },
        { item, about: s.left, never: true },
      );
    }
    const parts = World.shareTrays(settings, 1);
    const shareOf = (trays, camp) => {
      const expected = Math.max(0, trays - TRAYS_KEPT) * parts[camp];
      return { expected, tolerance: 0.015 * expected + 3 };
    };
    // A loss on the road leaves two signs: trays in nobody's line, and a camp below
    // its share. It is one event, so the trays that a short camp explains are not
    // counted against the page a second time.
    add(
      "delivered",
      "distribution",
      [here(at.trays), ...at.camps.map(here), here(at.kept)],
      (file) => {
        const trays = read(file, at.trays);
        const out = sum(file, at.camps);
        const kept = read(file, at.kept);
        if (trays === null || out === null || kept === null) return null;
        const plain = out + kept - trays;
        if (plain >= 0) return { gap: plain, plain, tolerance: 3, short: [], explained: 0 };
        const short = [];
        let explained = 0;
        let tolerance = 3;
        at.camps.forEach((i, camp) => {
          const share = shareOf(trays, camp);
          const less = share.expected - read(file, i);
          if (less < BROKEN * share.tolerance) return;
          short.push(camp);
          explained += less;
          tolerance += share.tolerance;
        });
        return { gap: Math.min(0, plain + explained), plain, tolerance, short, explained };
      },
      { never: true },
    );
    add(
      "kept",
      "distribution",
      [here(at.kept)],
      (file) => {
        const kept = read(file, at.kept);
        return kept === null ? null : { gap: kept - TRAYS_KEPT, tolerance: 60 };
      },
      { weight: 0.75, about: at.kept },
    );
    at.camps.forEach((i, camp) => {
      add(
        "share",
        "distribution",
        [here(at.trays), here(i)],
        (file) => {
          const trays = read(file, at.trays);
          const got = read(file, i);
          if (trays === null || got === null) return null;
          const share = shareOf(trays, camp);
          return { gap: got - share.expected, tolerance: share.tolerance };
        },
        { camp, about: i },
      );
    });
    return rules;
  }

  function prepare(settings, count) {
    const at = World.layout(settings);
    const rules = [];
    for (let d = 0; d < count; d++) rules.push(...rulesOf(settings, at, d));
    const touching = new Map();
    for (const rule of rules) {
      for (const { d, i } of rule.uses) {
        const key = d * at.size + i;
        if (!touching.has(key)) touching.set(key, []);
        touching.get(key).push(rule);
      }
    }
    return { at, rules, touching };
  }

  const cost = (rule, file) => {
    const r = rule.test(file);
    return r ? penalty(r.gap / r.tolerance) * (rule.weight || 1) : 0;
  };
  const total = (rules, file) => rules.reduce((sum, rule) => sum + cost(rule, file), 0);

  /** Tries `value` in place of one number and returns what `measure` says about it. */
  function trying(file, d, i, value, measure) {
    const typed = file.days[d][i];
    file.days[d][i] = value;
    const answer = measure();
    file.days[d][i] = typed;
    return answer;
  }

  /** The values that would satisfy each rule exactly, for a number that looks wrong or is missing. */
  function implied(rules, file, d, i, typed) {
    const from = typed === null ? 0 : typed;
    const values = [];
    const gapAt = (rule, value) => {
      const r = trying(file, d, i, value, () => rule.test(file));
      return r === null ? null : r.plain === undefined ? r.gap : r.plain;
    };
    for (const rule of rules) {
      const a = gapAt(rule, from);
      const b = gapAt(rule, from + 1000);
      if (a === null || b === null || a === b) continue;
      const value = Math.round(from - (a * 1000) / (b - a));
      if (value >= 0) values.push(value);
    }
    return values;
  }

  /** The best explanation for one number: a slip undone, or no slip at all. */
  function explain(context, file, d, i, script) {
    const rules = context.touching.get(d * context.at.size + i) || [];
    const typed = file.days[d][i];
    const unit = context.at.lines[i].unit;
    if (typed === null) {
      let best = null;
      for (const value of implied(rules, file, d, i, null)) {
        const left = trying(file, d, i, value, () => total(rules, file));
        if (!best || left < best.left) best = { value, left };
      }
      return { d, i, typed, kind: "blank", value: best ? best.value : null, belief: 50 };
    }
    const before = total(rules, file);
    if (before < 2) return null; // the rules agree well enough: nothing to explain
    let best = null;
    const weigh = (value, kind, chance) => {
      const after = trying(file, d, i, value, () => total(rules, file));
      const belief = before - after + Math.log((SLIP_RATE * chance) / (1 - SLIP_RATE));
      if (!best || belief > best.belief) best = { d, i, typed, kind, value, belief };
    };
    for (const c of Slips.undo(typed, { script, unit })) weigh(c.value, c.kind, c.chance);
    const above = i > 0 ? file.days[d][i - 1] : null;
    const never = () =>
      rules.some((rule) => {
        const r = rule.never && rule.test(file);
        return r && r.gap > BROKEN * r.tolerance;
      });
    const cannotBe = never();
    for (const value of implied(rules, file, d, i, typed)) {
      if (value === typed) continue;
      if (above !== null && above === typed) weigh(value, "lineabove", Slips.KINDS.lineabove);
      else weigh(value, cannotBe && !trying(file, d, i, value, never) ? "wrong" : "other", ODD_VALUE);
    }
    return best;
  }

  /** The explanations for every number of the given days that seems worth reading again. */
  function doubtful(context, file, days, script) {
    const list = [];
    for (const d of days) {
      for (let i = 0; i < context.at.size; i++) {
        const e = explain(context, file, d, i, script);
        if (e && e.kind !== "other" && e.belief > SURE) list.push(e);
      }
    }
    return list;
  }

  /**
   * Checks the whole file. Returns
   *   slips: numbers to read again on the paper, with the value that would fit;
   *   gaps:  differences no slip explains, with the team to ask.
   * The kinds of slip are those of slips.js, and "wrong" for a number that cannot
   * be right although no common slip leads to it.
   * `trusted` holds "day:line" for numbers already read again and found correct.
   */
  function check(settings, file, { script = "eastern", trusted = new Set() } = {}) {
    // The checker works on a copy. In it, the most doubtful number is set right first,
    // and the days that share a rule with it are looked at again.
    const work = { opening: file.opening, days: file.days.map((day) => day.slice()) };
    const context = prepare(settings, work.days.length);
    const settled = new Set(trusted);
    const slips = [];
    let open = [];
    let days = work.days.map((_, d) => d);
    for (;;) {
      open = open.filter((e) => !days.includes(e.d)).concat(doubtful(context, work, days, script));
      open = open.filter((e) => !settled.has(e.d + ":" + e.i)).sort((a, b) => b.belief - a.belief);
      if (!open.length) break;
      const { d, i, value } = open[0];
      slips.push(open[0]);
      settled.add(d + ":" + i);
      work.days[d][i] = value; // still null when nothing is known about an empty line
      days = [d - 1, d, d + 1].filter((x) => x >= 0 && x < work.days.length);
    }

    const gaps = [];
    const told = new Set(); // camps whose missing trays are already part of a day's loss
    for (const rule of context.rules) {
      if (["planned", "round", "kept"].includes(rule.name)) continue;
      const r = rule.test(work);
      if (!r) continue;
      const gap = {
        d: rule.d,
        rule: rule.name,
        team: rule.team,
        item: rule.item,
        camps: rule.camp === undefined ? [] : [rule.camp],
        gap: Math.round(r.gap),
      };
      if (rule.name === "delivered") {
        if (Math.abs(r.plain) < BROKEN * 3) continue;
        gap.gap = r.plain;
        // The short camps belong to this loss when they miss about as many trays.
        if (Math.abs(r.plain + r.explained) < 0.25 * Math.abs(r.plain) + 10) {
          gap.camps = r.short;
          for (const camp of r.short) told.add(rule.d + ":" + camp);
        }
      } else if (Math.abs(r.gap / r.tolerance) < BROKEN || told.has(rule.d + ":" + rule.camp)) continue;
      gaps.push(gap);
    }
    slips.sort((a, b) => a.d - b.d || a.i - b.i);
    return { slips, gaps };
  }

  return { check, prepare, BROKEN };
});

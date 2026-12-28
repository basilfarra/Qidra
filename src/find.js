/*
 * Finds the rules of a table by itself.
 *
 * A paper register repeats itself: a total, a balance that is carried to the next row,
 * two numbers that grow together. find() looks for such rules in the numbers alone. A
 * few mistakes do not hide a rule, because it only has to hold in most of the rows.
 *
 *   sum      total = a + b + c
 *   mixed    left = opening + received - used
 *   carry    opening = left in the row above
 *   total    the last row adds up the rows above it
 *   ratio    trays are about 25 times the pots
 *
 * register() turns the rules into the form that check.js reads.
 */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make();
  else root.QidraFind = make();
})(typeof self !== "undefined" ? self : this, function () {
  const HOLDS = 0.7; // share of the rows in which a rule must hold
  const EQUAL = 0.85; // the same for two columns that are said to be equal
  const ROWS = 5; // rows that a rule needs to be believed
  const LUCK = 0.01; // chance that one of the rules that were tried holds so often by accident
  const NOISE = 0.02; // a rule may miss by this share of what it explains
  const TERMS = 5; // columns on the right side of an exact rule
  const LOOSE = 3; // the same for a rule that only holds roughly
  const NEAR = 8; // in a wide table, how far apart the columns of a rule may stand
  const PROBES = 12; // rows for a first look, before a rule is tested on all of them

  const median = (list) => {
    const s = list.slice().sort((a, b) => a - b);
    return s.length ? s[Math.floor(s.length / 2)] : 0;
  };
  const spreadOf = (list) => {
    const middle = median(list);
    return median(list.map((x) => Math.abs(x - middle)));
  };

  /** A dozen of them, spread over the whole list. */
  const some = (list) => {
    const step = Math.max(1, Math.floor(list.length / PROBES));
    return list.filter((_, n) => n % step === 0).slice(0, PROBES);
  };

  /** The logarithm of the chance that at least `holds` of `of` rows agree by accident. */
  function luck(holds, of, each) {
    let ways = 0;
    for (let n = 0; n < of - holds; n++) ways += Math.log((of - n) / (n + 1));
    return ways + holds * Math.log(each);
  }

  /**
   * How well `target = terms` holds: how far it misses, and in how many rows it holds.
   * `tried` says how many rules were tried before this one was found.
   */
  function test(rows, target, terms, unit, tried) {
    const carried = terms.some((term) => term.lag);
    const gaps = [];
    const moves = [];
    for (let d = carried ? 1 : 0; d < rows.length; d++) {
      const y = rows[d][target];
      const parts = terms.map((term) => rows[d - term.lag][term.i]);
      if (y === null || parts.includes(null)) continue;
      const from = carried ? parts[terms.findIndex((term) => term.lag)] : 0;
      // Where nothing happened, there is nothing that the rule could explain.
      if (terms.length > 1 && y === from && terms.every((term, n) => term.lag || parts[n] === 0)) continue;
      gaps.push(Math.abs(terms.reduce((sum, term, n) => sum - term.sign * parts[n], y)));
      moves.push(carried && d ? Math.abs(y - rows[d - 1][target]) : y);
    }
    if (gaps.length < ROWS - 1) return null;
    const miss = median(gaps);
    const exact = miss < unit / 2;
    const explains = carried ? median(moves) : spreadOf(moves);
    const tolerance = exact ? 0.2 * unit : 1.5 * miss;
    const holds = gaps.filter((gap) => gap <= 4 * tolerance).length;
    const least = terms.length > 1 || carried ? HOLDS : EQUAL;
    const byAccident = luck(holds, gaps.length, 1 / (1 + explains / Math.max(unit, tolerance))) + Math.log(tried);
    const good = holds >= least * gaps.length && byAccident < Math.log(LUCK) && (exact || miss <= NOISE * explains);
    return { good, exact, tolerance, holds, of: gaps.length };
  }

  /** Every term must matter: without it, the rule holds in fewer rows. */
  function needed(rows, target, terms, { exact, holds, tolerance }) {
    const holdsWith = (rest) =>
      rows.filter((row, d) => {
        if (!d && terms.some((term) => term.lag)) return false;
        const parts = rest.map((term) => rows[d - term.lag][term.i]);
        if (row[target] === null || parts.includes(null)) return false;
        return Math.abs(rest.reduce((sum, term, n) => sum - term.sign * parts[n], row[target])) <= 4 * tolerance;
      }).length;
    const all = holdsWith(terms);
    return (
      terms.length < 2 || terms.every((term) => all - holdsWith(terms.filter((x) => x !== term)) >= (exact ? 1 : 2))
    );
  }

  /** The simplest rules: neighbouring columns that add up to `target`, and a column carried into it. */
  function simplest(width, target) {
    const list = [];
    for (let a = 0; a < width; a++) {
      for (let b = a + 1; b < width && !(a <= target && target <= b); b++)
        list.push(Array.from({ length: b - a + 1 }, (_, n) => ({ i: a + n, lag: 0, sign: 1 })));
      if (a !== target && Math.abs(a - target) <= NEAR) list.push([{ i: a, lag: 1, sign: 1 }]);
    }
    return list;
  }

  /**
   * Looks for rules that give `target` in at least half of a dozen rows. It tries the simplest
   * rules, and then every way to add and subtract a few near columns and the target's own
   * value in the row above. Returns the lists that it tried, with how many rules each had.
   */
  function search(rows, target, unit) {
    const probes = some(rows.map((_, d) => d).filter((d) => d && rows[d][target] !== null));
    const half = probes.length / 2;
    const room = probes.map((d) => NOISE * Math.abs(rows[d][target]) + unit);
    const left = (terms, d) => terms.reduce((sum, { i, lag }) => sum - (rows[d - lag][i] || 0), rows[d][target]);
    const promising = (terms) => probes.filter((d, n) => Math.abs(left(terms, d)) <= room[n]).length >= half;
    const all = simplest(rows[0].length, target);

    const places = [{ i: target, lag: 1 }];
    rows[0].forEach((_, i) => i !== target && Math.abs(i - target) <= NEAR && places.push({ i, lag: 0 }));
    const values = places.map(({ i, lag }) => Float64Array.from(probes, (d) => rows[d - lag][i] || 0));
    // rest[n] is what is left to explain when n columns have been taken.
    const rest = Array.from({ length: TERMS + 1 }, () => Float64Array.from(probes, (d) => rows[d][target]));
    const taken = [];
    const exact = [];
    const loose = [];
    let tried = 0;
    const add = (first, depth) => {
      const before = rest[depth];
      const after = rest[depth + 1];
      for (let p = first; p < places.length; p++) {
        const value = values[p];
        for (let sign = 1; sign >= (places[p].lag ? 1 : -1); sign -= 2) {
          let exactly = 0;
          let roughly = 0;
          for (let n = 0; n < value.length; n++) {
            after[n] = before[n] - sign * value[n];
            if (Math.abs(after[n]) < unit / 2) exactly++;
            if (Math.abs(after[n]) <= room[n]) roughly++;
          }
          tried++;
          taken[depth] = [p, sign];
          const terms = () => taken.slice(0, depth + 1).map(([at, by]) => ({ ...places[at], sign: by }));
          if (exactly >= half) exact.push(terms());
          else if (roughly >= half && depth > 0 && depth < LOOSE) loose.push(terms());
          if (depth + 1 < TERMS) add(p + 1, depth + 1);
        }
      }
    };
    add(0, 0);
    return [
      { list: all.filter(promising), tried: all.length },
      { list: exact, tried },
      { list: loose, tried },
    ];
  }

  /** A rule as a vector over this row and the row above, to see whether it follows from others. */
  function vector({ target, terms }, width, shift = 0) {
    const v = Array(2 * width).fill(0);
    v[target + shift * width] -= 1;
    for (const { i, lag, sign } of terms) v[i + (lag + shift) * width] += sign;
    return v;
  }
  function follows(rule, accepted, width) {
    const base = [];
    const reduce = (v) => {
      for (const { pivot, row } of base) {
        const times = v[pivot] / row[pivot];
        if (times) v = v.map((x, n) => x - times * row[n]);
      }
      return v;
    };
    const add = (v) => {
      const rest = reduce(v);
      const pivot = rest.findIndex((x) => Math.abs(x) > 1e-9);
      if (pivot >= 0) base.push({ pivot, row: rest });
      return pivot >= 0;
    };
    for (const other of accepted) {
      add(vector(other, width));
      if (!other.terms.some((term) => term.lag)) add(vector(other, width, 1));
    }
    return !add(vector(rule, width));
  }

  /** A rule that says a part of another one: `left = left above - issued` forgets what was received. */
  const places = ({ target, terms }) => [target + ":0", ...terms.map(({ i, lag }) => i + ":" + lag)];
  const partOf = (rule, other) => places(rule).every((place) => places(other).includes(place));

  const minus = ({ terms }) => terms.filter((term) => term.sign < 0).length;
  const lags = ({ terms }) => terms.filter((term) => term.lag).length;

  /** The last row, when it adds up the rows above it: the columns for which it does so. */
  function totals(rows, labels) {
    const last = rows[rows.length - 1];
    if (rows.length <= ROWS) return [];
    const given = last.map((value, i) => i).filter((i) => last[i]);
    const sum = (i) => rows.slice(0, -1).reduce((s, row) => s + (row[i] || 0), 0);
    const right = given.filter((i) => Math.abs(last[i] - sum(i)) < 1e-6 * sum(i) + 0.001);
    const said = /total|sum|مجموع|إجمالي|اجمالي/i.test(labels[labels.length - 1] || "");
    return (said && right.length) || (right.length >= 2 && right.length >= HOLDS * given.length) ? given : [];
  }

  /** Two columns that grow together: `target` is about `times` times the other one. */
  function ratio(rows, target, i) {
    const pairs = rows.map((row) => [row[target], row[i]]).filter(([y, x]) => y > 0 && x > 0);
    if (pairs.length < 2 * ROWS || pairs.length < HOLDS * rows.length) return null;
    const quick = some(pairs).map(([y, x]) => y / x);
    if (spreadOf(quick) > 0.1 * median(quick)) return null;
    const times = median(pairs.map(([y, x]) => y / x));
    const loose = 1.5 * median(pairs.map(([y, x]) => Math.abs(y / x - times) / times));
    const own = (1.5 * spreadOf(pairs.map(([y]) => y))) / median(pairs.map(([y]) => y));
    if (loose > 0.08 || loose > 0.4 * own) return null;
    const holds = pairs.filter(([y, x]) => Math.abs(y / x - times) <= 4 * Math.max(loose, 0.005) * times).length;
    if (holds < HOLDS * pairs.length) return null;
    return { kind: "ratio", target, terms: [{ i, lag: 0, sign: 1 }], times, loose, holds, of: pairs.length };
  }

  /**
   * Returns the rules of a table as [{ kind, target, terms, holds, of, ... }], and whether
   * its last row holds totals.
   */
  function find({ rows, labels = [], decimals = 0 }) {
    if (rows.length < ROWS || !rows[0].length) return { rules: [], totalRow: false };
    const unit = 10 ** -decimals;
    const width = rows[0].length;
    const last = totals(rows, labels);
    const body = last.length ? rows.slice(0, -1) : rows;
    const found = [];
    for (let target = 0; target < width; target++) {
      if (new Set(body.map((row) => row[target])).size < 3) continue; // a column that never changes
      for (const { list, tried } of search(body, target, unit)) {
        // A rule that holds roughly is only wanted where none holds exactly.
        const known = found.some((rule) => rule.target === target && rule.exact);
        for (const terms of list) {
          const result = test(body, target, terms, unit, tried);
          if (!result || !result.good || (known && !result.exact)) continue;
          if (!needed(body, target, terms, result)) continue;
          found.push({ kind: terms.length === 1 && terms[0].lag ? "carry" : "sum", target, terms, ...result });
        }
      }
    }
    // The clearest first: it is exact and holds in most rows, where a few rows more or less
    // do not count. It needs no row above. It is a plain sum, or its result stands at the end.
    const missed = (r) => Math.floor((r.of - r.holds) / Math.max(3, 0.05 * r.of));
    const place = (r) => {
      const others = r.terms.filter((term) => !term.lag).map((term) => term.i);
      if (others.every((i) => i < r.target)) return 0;
      return others.every((i) => i > r.target) ? 1 : 2;
    };
    const order = (r) => [
      r.exact ? 0 : 1,
      missed(r),
      lags(r),
      minus(r) ? 1 : 0,
      place(r),
      minus(r),
      r.terms.length,
      -r.target,
    ];
    found.sort((a, b) => order(a).reduce((sign, x, n) => sign || x - order(b)[n], 0));
    const share = (r) => r.holds / r.of;
    const forgets = (rule) =>
      found.some(
        (other) =>
          rule.exact === other.exact &&
          other.terms.length > rule.terms.length &&
          partOf(rule, other) &&
          share(other) > share(rule),
      );
    const accepted = [];
    for (const rule of found) {
      if (forgets(rule)) continue;
      if (accepted.some((other) => other.target === rule.target || partOf(rule, other))) continue;
      if (follows(rule, accepted, width)) continue;
      accepted.push(rule.kind === "sum" && (minus(rule) || lags(rule)) ? { ...rule, kind: "mixed" } : rule);
    }
    // Of the columns that a number grows with, a total is the most natural one to name.
    const sums = accepted.filter((rule) => rule.kind === "sum").map((rule) => rule.target);
    const loose = (rule) => rule.loose * (sums.includes(rule.terms[0].i) ? 0.6 : 1);
    const pairs = new Set(accepted.filter((r) => r.terms.length === 1).map((r) => r.target + ":" + r.terms[0].i));
    const running = accepted
      .filter(lags)
      .flatMap((rule) => [rule.target, ...rule.terms.filter((t) => t.lag).map((t) => t.i)]);
    const steady = Array.from({ length: width }, (_, i) => i).filter((i) => !running.includes(i));
    for (const target of steady) {
      if (sums.includes(target)) continue;
      const [best] = steady
        .filter((i) => i !== target && !pairs.has(target + ":" + i) && !pairs.has(i + ":" + target))
        .map((i) => ratio(body, target, i))
        .filter(Boolean)
        .sort((a, b) => loose(a) - loose(b));
      if (!best) continue;
      pairs.add(target + ":" + best.terms[0].i);
      accepted.push(best);
    }
    const columns = last.filter((i) => !running.includes(i));
    if (columns.length) accepted.push({ kind: "total", columns });
    return { rules: accepted, totalRow: last.length > 0 };
  }

  /** The table and its rules in the form that check.js reads. Every row of the table is a day. */
  function register({ names, rows, decimals = 0 }, { rules, totalRow }) {
    const unit = 10 ** -decimals;
    const end = rows.length - 1;
    const list = [];
    for (const rule of rules) {
      if (rule.kind === "total") {
        for (const i of rule.columns)
          list.push({
            d: end,
            name: rule,
            about: i,
            uses: rows.map((_, d) => ({ d, i })),
            behind: [],
            test: ({ days }) => {
              if (days.some((day) => day[i] === null)) return null;
              const sum = days.slice(0, end).reduce((s, day) => s + day[i], 0);
              return { gap: days[end][i] - sum, tolerance: 0.2 * unit };
            },
          });
        continue;
      }
      const { target, terms } = rule;
      const carried = terms.some((term) => term.lag);
      for (let d = carried ? 1 : 0; d < rows.length; d++) {
        if (totalRow && d === end && (carried || rule.kind === "ratio")) continue;
        list.push({
          d,
          name: rule,
          about: target,
          soft: rule.kind === "ratio",
          uses: [{ d, i: target }, ...terms.map(({ i, lag }) => ({ d: d - lag, i }))],
          test: ({ days }) => {
            const y = days[d][target];
            const parts = terms.map(({ i, lag }) => days[d - lag][i]);
            if (y === null || parts.includes(null)) return null;
            if (rule.kind === "ratio") {
              const meant = rule.times * parts[0];
              return { gap: y - meant, tolerance: Math.max(rule.loose, 0.005) * Math.abs(meant) + unit };
            }
            return { gap: terms.reduce((sum, { sign }, n) => sum - sign * parts[n], y), tolerance: rule.tolerance };
          },
        });
      }
    }
    const lines = names.map((name, index) => ({ index, name, unit: "", above: null }));
    return { at: { lines, table: true, unit }, rules: list };
  }

  return { find, register };
});

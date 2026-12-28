/*
 * How a number changes on its way from the paper to the file, and how to undo it.
 *
 * make(kind, value, ...) types a number wrongly. undo(typed, ...) goes the other
 * way: it lists the numbers the person may have meant, with how likely each is.
 * docs/method.md explains how the kinds are used. The look-alike digits cover a
 * register written in ٠١٢٣٤٥٦٧٨٩ and typed as 0123456789.
 */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make();
  else root.QidraSlips = make();
})(typeof self !== "undefined" ? self : this, function () {
  // digit on paper -> digits it can be taken for
  const LOOKS_LIKE = {
    eastern: { 5: "0", 6: "7", 2: "3", 3: "2", 7: "8", 8: "7" },
    western: { 1: "7", 7: "1", 3: "8", 8: "3", 5: "6", 6: "5", 4: "9", 9: "4", 0: "6" },
  };
  // neighbours on the number pad of a keyboard
  const NEAR_KEY = {
    0: "12",
    1: "0245",
    2: "01356",
    3: "256",
    4: "1578",
    5: "2468",
    6: "3589",
    7: "458",
    8: "5790",
    9: "568",
  };
  const SACK = 25;

  // Share of each kind. Assumed, not measured: see "Limits" in the README.
  const KINDS = {
    swapped: 0.22,
    lookalike: 0.2,
    nearkey: 0.13,
    missing: 0.13,
    doubled: 0.08,
    sacks: 0.06,
    lineabove: 0.08,
    blank: 0.1,
  };

  const digitsOf = (n) => String(Math.round(n));
  const swapAt = (s, i) => s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2);
  const putAt = (s, i, digit) => s.slice(0, i) + digit + s.slice(i + 1);
  const dropAt = (s, i) => s.slice(0, i) + s.slice(i + 1);
  const valid = (s) => s.length > 0 && !(s.length > 1 && s[0] === "0");

  /** All the ways one kind of slip can change the text of a number. */
  function ways(kind, s, script) {
    const out = [];
    for (let i = 0; i < s.length; i++) {
      if (kind === "swapped" && i + 1 < s.length && s[i] !== s[i + 1]) out.push(swapAt(s, i));
      if (kind === "lookalike") for (const x of LOOKS_LIKE[script][s[i]] || "") out.push(putAt(s, i, x));
      if (kind === "nearkey") for (const x of NEAR_KEY[s[i]]) out.push(putAt(s, i, x));
      if (kind === "missing" && s.length > 1) out.push(dropAt(s, i));
      if (kind === "doubled") out.push(s.slice(0, i + 1) + s.slice(i));
    }
    return out.filter(valid);
  }

  /** Types `value` with one slip of the given kind. Returns null when that slip is impossible. */
  function make(kind, value, { rng, script = "eastern", above = null, unit = "kg" }) {
    if (kind === "blank") return { typed: null };
    if (kind === "lineabove") return above === null || above === value ? null : { typed: above };
    if (kind === "sacks") return unit === "kg" && value >= SACK && value % SACK === 0 ? { typed: value / SACK } : null;
    const options = ways(kind, digitsOf(value), script).filter((s) => Number(s) !== value);
    return options.length ? { typed: Number(rng.pick(options)) } : null;
  }

  /** Numbers that a slip could have turned into `typed`: [{ value, kind, chance }]. */
  function undo(typed, { script = "eastern", unit = "kg" } = {}) {
    // The sign and the decimal point stay where they are, and the digits are looked at alone.
    const places = (String(typed).split(".")[1] || "").length;
    if (places || typed < 0) {
      const scale = (typed < 0 ? -1 : 1) * 10 ** places;
      const digits = undo(Math.round(typed * scale), { script, unit: "" });
      return digits.map((c) => ({ ...c, value: c.value / scale }));
    }
    const s = digitsOf(typed);
    const found = new Map();
    const consider = (text, kind) => {
      if (!valid(text)) return;
      const value = Number(text);
      if (value === typed) return;
      const all = ways(kind, text, script);
      const hits = all.filter((x) => Number(x) === typed).length;
      if (!hits) return;
      const chance = (KINDS[kind] * hits) / all.length;
      const known = found.get(value);
      if (!known || known.chance < chance) found.set(value, { value, kind, chance });
    };
    for (let i = 0; i < s.length; i++) {
      if (i + 1 < s.length) consider(swapAt(s, i), "swapped");
      for (let digit = 0; digit <= 9; digit++) {
        consider(putAt(s, i, String(digit)), "lookalike");
        consider(putAt(s, i, String(digit)), "nearkey");
      }
      if (i + 1 < s.length && s[i] === s[i + 1]) consider(dropAt(s, i), "doubled");
    }
    for (let i = 0; i <= s.length; i++)
      for (let digit = 0; digit <= 9; digit++) consider(s.slice(0, i) + digit + s.slice(i), "missing");
    if (unit === "kg" && typed > 0)
      found.set(typed * SACK, { value: typed * SACK, kind: "sacks", chance: KINDS.sacks });
    return [...found.values()];
  }

  /** What make() needs to know about one line of a page. */
  const around = (page, line) => ({ above: line.above === null ? null : page[line.above], unit: line.unit });

  /** Picks a kind of slip in the shares given by `kinds`. */
  function pickKind(kinds, rng) {
    let x = rng() * Object.values(kinds).reduce((sum, share) => sum + share, 0);
    return Object.keys(kinds).find((kind) => (x -= kinds[kind]) < 0) || Object.keys(kinds)[0];
  }

  /**
   * Copies the paper register into a file, with a slip here and there. The typist makes
   * the slips of this file, unless another one is given.
   */
  function typeOut(month, lines, { rng, rate = 0.012, script = "eastern", typist = { KINDS, make } }) {
    const slips = [];
    const days = month.paper.map((paper, d) => {
      const typed = paper.slice();
      paper.forEach((value, i) => {
        if (rng() >= rate || value === 0) return;
        const kind = pickKind(typist.KINDS, rng);
        const slip = typist.make(kind, value, { rng, script, ...around(paper, lines[i]) });
        if (!slip || slip.typed === value) return;
        typed[i] = slip.typed;
        slips.push({ d, i, kind, value, typed: slip.typed });
      });
      return typed;
    });
    return { opening: { ...month.opening }, days, slips };
  }

  return { KINDS, NEAR_KEY, make, undo, around, pickKind, typeOut };
});

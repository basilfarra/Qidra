/*
 * What must agree in a relief kitchen: pots need food, pots fill trays, trays reach
 * camps, and what leaves the store must be missing from the shelf.
 *
 * kitchen(settings, count) describes a register of `count` days:
 *   at     where each line sits on a page (see layout in world.js)
 *   rules  the rules of every day. A rule has
 *     d      its day
 *     name   what it is called, and `team` who can answer when it is broken
 *     uses   the numbers it reads: [{ d, i }]
 *     about  the line it is about, if it is about one
 *     behind the other lines worth reading when it is broken, if not all that it uses
 *     never  true when too much cannot happen: more trays cannot leave than were
 *            filled, and the shelf cannot hold more than came in
 *     soft   true when a difference is a hint, and not worth a question
 *     weight how much it counts, 1 when left out
 *     test   takes the file and returns { gap, tolerance }, or null when a number
 *            that it needs is missing
 *
 * check.js finds the wrong number and knows nothing about kitchens. Another
 * register needs another file like this one.
 */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make(require("./world.js"));
  else root.QidraRules = make(root.QidraWorld);
})(typeof self !== "undefined" ? self : this, function (World) {
  const { ITEMS, SPREAD, TRAYS_KEPT } = World;
  const SHORT = 4; // a camp is short when it misses this many tolerances

  function rulesOf(settings, at, d) {
    const plan = World.planFor(settings, d);
    const recipe = World.recipeFor(settings, d);
    const parts = World.shareTrays(settings, 1);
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

    // A few trays are lost between the pot and the lid.
    const fromPots = (file) => {
      const pots = sum(file, at.rounds);
      if (pots === null) return null;
      const trays = pots * settings.traysPerPot * 0.996;
      return { trays, tolerance: 0.004 * trays + 5 };
    };
    // The trays that were filled. When that line is empty, the pots tell nearly as much.
    const filled = (file) => {
      const trays = read(file, at.trays);
      return trays === null ? fromPots(file) : { trays, tolerance: 0 };
    };
    // What the pots need of one item.
    const needed = (file, item) => {
      const pots = sum(file, at.rounds);
      if (pots === null) return null;
      const amount = pots * recipe[item];
      return { amount, tolerance: SPREAD[item] * amount + 4 };
    };

    add(
      "filled",
      "kitchen",
      [...at.rounds, at.trays].map(here),
      (file) => {
        const trays = read(file, at.trays);
        const pots = fromPots(file);
        return trays === null || !pots ? null : { gap: trays - pots.trays, tolerance: pots.tolerance };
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
      { weight: 0.25, soft: true },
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
        { weight: 0.5, about: i, soft: true },
      );
    }

    for (const item of ITEMS) {
      const s = at.store[item];
      add(
        "used",
        "kitchen",
        [...at.rounds, s.used].map(here),
        (file) => {
          const used = read(file, s.used);
          const need = needed(file, item);
          return used === null || !need ? null : { gap: used - need.amount, tolerance: need.tolerance };
        },
        { about: s.used },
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
          if (start === null || received === null || left === null) return null;
          if (used !== null) return { gap: left - (start + received - used), tolerance: 5 };
          const need = needed(file, item);
          return need && { gap: left - (start + received - need.amount), tolerance: 5 + need.tolerance };
        },
        { about: s.left, never: true },
      );
    }

    const shareOf = (from, camp) => {
      const expected = Math.max(0, from.trays - TRAYS_KEPT) * parts[camp];
      return { expected, tolerance: 0.015 * expected + 3 + from.tolerance * parts[camp] };
    };
    // A loss on the road leaves two signs: trays in nobody's line, and a camp below its
    // share. It is one event, so the trays that a short camp explains are not counted
    // against the page a second time. `plain` is the difference with nothing explained and
    // `room` its tolerance. `lines` are the camps that show the same event.
    add(
      "delivered",
      "distribution",
      [here(at.trays), ...at.camps.map(here), here(at.kept)],
      (file) => {
        const from = filled(file);
        const out = sum(file, at.camps);
        const kept = read(file, at.kept);
        if (!from || out === null || kept === null) return null;
        const plain = Math.round(out + kept - from.trays);
        const room = 3 + from.tolerance;
        const result = { gap: plain, plain, tolerance: room, room, lines: [] };
        if (plain >= 0) return result;
        let explained = 0;
        at.camps.forEach((i, camp) => {
          const share = shareOf(from, camp);
          const less = share.expected - read(file, i);
          if (less < SHORT * share.tolerance) return;
          result.lines.push(i);
          explained += less;
          result.tolerance += share.tolerance;
        });
        result.gap = Math.min(0, plain + explained);
        // The camps belong to this loss only when they miss about as many trays.
        if (Math.abs(plain + explained) >= 0.25 * Math.abs(plain) + 10) result.lines = [];
        return result;
      },
      { never: true, behind: [at.trays, at.kept] },
    );
    add(
      "kept",
      "distribution",
      [here(at.kept)],
      (file) => {
        const kept = read(file, at.kept);
        return kept === null ? null : { gap: kept - TRAYS_KEPT, tolerance: 60 };
      },
      { weight: 0.75, about: at.kept, soft: true },
    );
    at.camps.forEach((i, camp) => {
      add(
        "share",
        "distribution",
        [here(at.trays), here(i)],
        (file) => {
          const from = filled(file);
          const got = read(file, i);
          if (!from || got === null) return null;
          const share = shareOf(from, camp);
          return { gap: got - share.expected, tolerance: share.tolerance };
        },
        { about: i },
      );
    });
    return rules;
  }

  function kitchen(settings, count = settings.days) {
    const at = World.layout(settings);
    const rules = [];
    for (let d = 0; d < count; d++) rules.push(...rulesOf(settings, at, d));
    return { at, rules };
  }

  return { kitchen };
});

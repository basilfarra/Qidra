/*
 * Invents one month in a relief kitchen: a fixed weekly plan, a store, pots,
 * trays and the camps that receive them. Every number here is made up.
 *
 * A day is a plain array of numbers in the order of the paper register:
 *   three cooking rounds (pots), trays filled,
 *   for each item: received, used, left,
 *   trays delivered to each camp, trays kept.
 */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make();
  else root.QidraWorld = make();
})(typeof self !== "undefined" ? self : this, function () {
  const ITEMS = ["rice", "vegetables", "pulses", "oil"];

  // What one pot needs. Kilograms, and litres for oil.
  const DISHES = {
    chickpeas: { rice: 4.5, vegetables: 1.5, pulses: 1.5, oil: 0.7 },
    vegetables: { rice: 5.0, vegetables: 3.0, pulses: 0.0, oil: 0.7 },
    lentils: { rice: 4.0, vegetables: 1.0, pulses: 2.0, oil: 0.9 },
    peas: { rice: 5.0, vegetables: 3.5, pulses: 0.0, oil: 0.6 },
  };

  // How much one pot really uses, compared with the recipe (standard deviation).
  const SPREAD = { rice: 0.015, vegetables: 0.04, pulses: 0.02, oil: 0.03 };
  const SACK = { rice: 25, vegetables: 10, pulses: 25, oil: 20 };

  const TENTS = [100, 140, 180, 220, 260, 300, 320, 340, 360, 380, 400, 420, 360, 340, 440, 440];

  // The week starts on Saturday.
  const PLAN = [
    { dish: "chickpeas", pots: 600 },
    { dish: "vegetables", pots: 620 },
    { dish: "lentils", pots: 600 },
    { dish: "peas", pots: 580 },
    { dish: "vegetables", pots: 620 },
    { dish: "lentils", pots: 600 },
    { dish: "chickpeas", pots: 580 },
  ];
  const DELIVERY_DAYS = [0, 3];
  const TRAYS_KEPT = 40;

  function defaults() {
    return {
      seed: 1,
      days: 28,
      traysPerPot: 25,
      mealsPerTray: 2,
      traysPerFamily: 3,
      plan: PLAN.map((d) => ({ ...d })),
      camps: TENTS.slice(),
      events: true,
    };
  }

  /** Small repeatable random generator, so that a seed always gives the same month. */
  function random(seed) {
    let a = (seed * 2654435761) >>> 0;
    const next = function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.between = (lo, hi) => lo + (hi - lo) * next();
    next.integer = (lo, hi) => Math.floor(next.between(lo, hi + 1));
    next.normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
    next.pick = (list) => list[Math.floor(next() * list.length)];
    return next;
  }

  /**
   * Where each number sits in a day, and what it is called. On the paper the camps
   * stand in two columns, and `above` is the line whose number is right above.
   */
  function layout(settings) {
    const lines = [];
    const add = (page, name, column, unit, team) =>
      lines.push({ index: lines.length, page, name, column, unit, team, above: null }) - 1;
    const rounds = [1, 2, 3].map((n) => add("kitchen", "round" + n, "pots", "pots", "kitchen"));
    const trays = add("kitchen", "trays", "trays", "trays", "kitchen");
    const store = {};
    for (const item of ITEMS) {
      const unit = item === "oil" ? "litres" : "kg";
      store[item] = {
        received: add("store", item, "received", unit, "store"),
        used: add("store", item, "used", unit, "store"),
        left: add("store", item, "left", unit, "store"),
      };
    }
    const camps = settings.camps.map((_, i) => add("camps", i + 1, "trays", "trays", "distribution"));
    const kept = add("camps", "kept", "trays", "trays", "distribution");

    const half = Math.ceil(camps.length / 2);
    const columns = [
      [rounds[0], rounds[2]],
      [rounds[1], trays],
      ...["received", "used", "left"].map((column) => ITEMS.map((item) => store[item][column])),
      [...camps.slice(0, half), kept],
      camps.slice(half),
    ];
    for (const column of columns) column.forEach((i, n) => (lines[i].above = n > 0 ? column[n - 1] : null));
    return { lines, rounds, trays, store, camps, half, kept, size: lines.length };
  }

  const planFor = (settings, day) => settings.plan[day % settings.plan.length];
  const recipeFor = (settings, day) => DISHES[planFor(settings, day).dish];

  /** What the fixed plan needs of one item on one day. */
  const planNeeds = (settings, day, item) => planFor(settings, day).pots * recipeFor(settings, day)[item];

  /** Trays that every camp should get when all families receive their share. */
  const campNeeds = (settings) => settings.camps.map((tents) => tents * settings.traysPerFamily);

  /** Shares a number of trays between the camps in proportion to their needs. */
  function shareTrays(settings, trays) {
    const needs = campNeeds(settings);
    const total = needs.reduce((a, b) => a + b, 0) || 1;
    return needs.map((need) => (Math.max(0, trays) * need) / total);
  }

  /**
   * Writes the paper register for the whole month.
   * `events` lists the days on which the register itself shows a real loss:
   * trays that never reached a camp, or food that left the store unrecorded.
   */
  function makeMonth(settings) {
    const rng = random(settings.seed);
    const at = layout(settings);
    const average = {};
    for (const item of ITEMS) {
      let sum = 0;
      for (let d = 0; d < settings.plan.length; d++) sum += planNeeds(settings, d, item);
      average[item] = sum / settings.plan.length;
    }
    const opening = {};
    for (const item of ITEMS) opening[item] = Math.round(average[item] * rng.between(2.2, 3.2));

    const stock = { ...opening };
    const lateBefore = {}; // a delivery is never late twice in a row
    const paper = [];
    const events = [];
    for (let d = 0; d < settings.days; d++) {
      const day = new Array(at.size).fill(0);
      const plan = planFor(settings, d);
      const recipe = DISHES[plan.dish];

      for (const item of ITEMS) {
        let received = 0;
        const due = DELIVERY_DAYS.includes(d % 7);
        const late = due && settings.events && !lateBefore[item] && rng() < 0.05;
        if (due) lateBefore[item] = late;
        if (due && !late) {
          const wanted = Math.max(0, average[item] * 6.5 - stock[item]) * rng.between(0.88, 1);
          received = Math.round(wanted / SACK[item]) * SACK[item];
        }
        day[at.store[item].received] = received;
        stock[item] += received;
      }

      let possible = Infinity;
      for (const item of ITEMS)
        if (recipe[item] > 0) possible = Math.min(possible, stock[item] / (recipe[item] * 1.04));
      const pots = Math.max(0, Math.floor(Math.min(plan.pots - rng.integer(0, 6), possible)));
      const part = (most) => Math.min(most, Math.max(0, Math.round(pots / 3 + rng.normal() * 0.025 * pots)));
      const first = part(pots);
      const second = part(pots - first);
      day[at.rounds[0]] = first;
      day[at.rounds[1]] = second;
      day[at.rounds[2]] = pots - first - second;
      const trays = Math.round(pots * settings.traysPerPot * (1 - rng.between(0.002, 0.006)));
      day[at.trays] = trays;

      let spoiled = null;
      if (settings.events && rng() < 0.08) spoiled = { item: rng.pick(ITEMS), share: rng.between(0.06, 0.15) };
      for (const item of ITEMS) {
        const wanted = pots * recipe[item] * (1 + rng.normal() * SPREAD[item]);
        const inSacks = item === "rice" || item === "pulses"; // these leave the store in whole sacks
        const used = Math.min(stock[item], inSacks ? Math.round(wanted / SACK[item]) * SACK[item] : Math.round(wanted));
        stock[item] -= used;
        day[at.store[item].used] = used;
        if (spoiled && spoiled.item === item) {
          const lost = Math.min(stock[item], Math.round(average[item] * spoiled.share));
          stock[item] -= lost;
          if (lost > 0) events.push({ day: d, kind: "store", item, amount: lost });
        }
        day[at.store[item].left] = Math.max(0, stock[item] + rng.integer(-3, 3));
      }

      const shares = shareTrays(settings, trays - TRAYS_KEPT).map((s) =>
        Math.max(0, Math.round(s * (1 + rng.normal() * 0.008))),
      );
      let kept = trays - shares.reduce((a, b) => a + b, 0);
      if (kept < 0 && shares.length) {
        const biggest = shares.indexOf(Math.max(...shares));
        shares[biggest] += kept;
        kept = 0;
      }
      if (settings.events && rng() < 0.1 && shares.length) {
        const camp = rng.integer(0, shares.length - 1);
        const lost = Math.round(shares[camp] * rng.between(0.25, 0.6));
        shares[camp] -= lost;
        if (lost > 0) events.push({ day: d, kind: "camp", camp, amount: lost });
      }
      shares.forEach((s, i) => (day[at.camps[i]] = s));
      day[at.kept] = kept;
      paper.push(day);
    }
    return { paper, opening, events };
  }

  return {
    ITEMS,
    DISHES,
    SPREAD,
    SACK,
    TRAYS_KEPT,
    defaults,
    random,
    layout,
    planFor,
    recipeFor,
    planNeeds,
    campNeeds,
    shareTrays,
    makeMonth,
  };
});

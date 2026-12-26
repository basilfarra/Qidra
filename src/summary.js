/*
 * Turns the typed file into what the dashboard shows: totals for a day, a week
 * or the month, what every camp received, and how far the stock carries the plan.
 * A number that was never typed stays unknown. It is not counted as zero.
 */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make(require("./world.js"));
  else root.QidraSummary = make(root.QidraWorld);
})(typeof self !== "undefined" ? self : this, function (World) {
  const add = (day, list) => list.reduce((sum, i) => sum + (day[i] || 0), 0);
  const families = (trays, settings) => Math.floor(trays / Math.max(1, settings.traysPerFamily));

  function totals(settings, file, days) {
    const at = World.layout(settings);
    const t = { planned: 0, cooked: 0, trays: 0, delivered: 0, kept: 0, needed: 0, served: 0, families: 0, blank: 0 };
    for (const d of days) {
      const day = file.days[d];
      t.planned += World.planFor(settings, d).pots;
      t.cooked += add(day, at.rounds);
      t.trays += day[at.trays] || 0;
      t.delivered += add(day, at.camps);
      t.kept += day[at.kept] || 0;
      t.blank += day.filter((v) => v === null).length;
      settings.camps.forEach((tents, c) => {
        t.families += tents;
        t.needed += tents * settings.traysPerFamily;
        t.served += Math.min(tents, families(day[at.camps[c]] || 0, settings));
      });
    }
    t.unwritten = t.trays - t.delivered - t.kept;
    return t;
  }

  /** What every camp received over the given days, compared with its need. */
  function camps(settings, file, days) {
    const at = World.layout(settings);
    return settings.camps.map((tents, c) => {
      const row = { camp: c + 1, tents, need: 0, delivered: 0, missed: 0, blank: 0 };
      for (const d of days) {
        const got = file.days[d][at.camps[c]];
        if (got === null) {
          row.blank += 1;
          continue;
        }
        row.need += tents * settings.traysPerFamily;
        row.delivered += got;
        row.missed += Math.max(0, tents - families(got, settings));
      }
      row.cover = row.need > 0 ? row.delivered / row.need : null;
      return row;
    });
  }

  /** From the evening of `d`: which of the next seven planned days can the store still carry? */
  function outlook(settings, file, d, ahead = 7) {
    const at = World.layout(settings);
    return World.ITEMS.map((item) => {
      const left = file.days[d][at.store[item].left];
      let rest = left === null ? 0 : left;
      let total = 0;
      const days = [];
      for (let n = 1; n <= ahead; n++) {
        const need = World.planNeeds(settings, d + n, item);
        const given = Math.min(need, Math.max(0, rest));
        rest -= need;
        total += need;
        days.push({ d: d + n, need, cover: need === 0 ? null : given / need });
      }
      const short = days.find((x) => x.cover !== null && x.cover < 1);
      return { item, left, days, runsOut: short ? short.d : null, order: Math.max(0, Math.ceil(total - (left || 0))) };
    });
  }

  return { totals, camps, outlook };
});

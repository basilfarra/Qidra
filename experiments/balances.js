/*
 * A known method for typing errors, for comparison: undo a simple one so that a balance
 * holds again. It follows the description of correct_typos in the R package `deductive`,
 * after Scholtus (2009). It uses only the rules that are true balances:
 *   trays filled = trays delivered + trays kept
 *   left yesterday + received - used = left today
 * A number is a candidate when one typing error away from it there is a number that
 * makes a broken balance hold.
 */
const ROOM = { delivered: 0, stock: 6 }; // the scale is read within 3 kg, twice

/** One digit put in, left out or changed, or two neighbours exchanged. */
function oneErrorApart(a, b) {
  if (a === b) return false;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
  return (
    a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  );
}

/** Returns the lines of day `d` in the order in which the method would have them read. */
function order({ rules }, file, d) {
  const balances = rules.filter((rule) => rule.name in ROOM && rule.uses.some((use) => use.d === d));
  const gapOf = (rule) => {
    const r = rule.test(file);
    return r.plain === undefined ? r.gap : r.plain;
  };
  const holds = (rule) => Math.abs(gapOf(rule)) <= ROOM[rule.name];
  const broken = balances.filter((rule) => !holds(rule));
  const intact = balances.filter(holds);
  const day = file.days[d];
  const put = (i, value, measure) => {
    const typed = day[i];
    day[i] = value;
    const answer = measure();
    day[i] = typed;
    return answer;
  };

  const best = new Map();
  for (const rule of broken) {
    for (const { i } of rule.uses.filter((use) => use.d === d)) {
      const typed = day[i];
      const sign = Math.sign(put(i, typed + 1000, () => gapOf(rule)) - gapOf(rule));
      const exact = typed - sign * gapOf(rule);
      for (let off = 0; off <= ROOM[rule.name]; off++) {
        const value = [exact - off, exact + off].find((v) => v >= 0 && oneErrorApart(String(typed), String(v)));
        if (value === undefined) continue;
        const solved = put(i, value, () => broken.filter(holds).length - intact.filter((q) => !holds(q)).length);
        if (solved > 0 && !(best.has(i) && best.get(i).solved >= solved)) best.set(i, { i, value, solved });
        break;
      }
    }
  }
  const candidates = [...best.values()].sort((a, b) => b.solved - a.solved || a.i - b.i);
  const rest = broken.flatMap((rule) => rule.uses.filter((use) => use.d === d).map((use) => use.i));
  return { candidates, lines: [...candidates.map((c) => c.i), ...rest.sort((a, b) => a - b)] };
}

module.exports = { order, oneErrorApart };

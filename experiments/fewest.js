/*
 * The usual method of official statistics, for comparison: change the fewest numbers so
 * that every rule holds (Fellegi and Holt, 1976). On a page with one mistake that is one
 * number, and this file looks for every line that could be it.
 *
 * A rule holds when its gap is at most ROOM times its tolerance. The method also gets the
 * soft rules. Of the settings that were tried on practice months, these two gave it the
 * best result.
 *
 * When several lines would do, the method has no reason to prefer one of them. It takes
 * one by chance.
 */
const ROOM = 3;

const gapOf = (r) => (r.plain === undefined ? r.gap : r.plain);
const roomOf = (r) => ROOM * (r.room || r.tolerance);

/** The lowest and the highest value of line `i` for which a rule holds. */
function range(rule, file, d, i) {
  const day = file.days[d];
  const typed = day[i];
  const at = (value) => {
    day[i] = value;
    const r = rule.test(file);
    day[i] = typed;
    return { gap: gapOf(r), room: roomOf(r) };
  };
  // The gap and its room both change evenly with the number, so two values tell everything.
  const here = at(typed);
  const there = at(typed + 1000);
  const gap = (there.gap - here.gap) / 1000;
  const room = (there.room - here.room) / 1000;
  const ends = [(here.room - here.gap) / (gap - room), (-here.room - here.gap) / (gap + room)];
  return ends.map((step) => typed + step).sort((a, b) => a - b);
}

/** Returns the lines of day `d` in the order in which the method would have them read. */
function order({ rules }, file, d, rng) {
  const linesOf = (rule) => rule.uses.filter((use) => use.d === d).map((use) => use.i);
  const mine = rules
    .map((rule) => ({ rule, lines: linesOf(rule), r: rule.test(file) }))
    .filter(({ lines, r }) => lines.length && r);
  const broken = mine.filter(({ r }) => Math.abs(gapOf(r)) > roomOf(r));
  const behind = [...new Set(broken.flatMap(({ lines }) => lines))].sort((a, b) => a - b);
  const candidates = behind.filter((i) => {
    if (file.days[d][i] === null || !broken.every(({ lines }) => lines.includes(i))) return false;
    const ranges = mine.filter(({ lines }) => lines.includes(i)).map(({ rule }) => range(rule, file, d, i));
    const lowest = Math.max(0, ...ranges.map(([low]) => low));
    const highest = Math.min(...ranges.map(([, high]) => high));
    return Math.ceil(lowest) <= Math.floor(highest);
  });
  for (let n = candidates.length - 1; n > 0; n--) {
    const m = rng.integer(0, n);
    [candidates[n], candidates[m]] = [candidates[m], candidates[n]];
  }
  return { broken: broken.length, candidates, lines: [...candidates, ...behind] };
}

module.exports = { order };

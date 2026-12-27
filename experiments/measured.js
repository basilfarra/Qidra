/*
 * A typist who makes other slips than the ones that the checker knows.
 *
 * Wiseman, Cairns and Cox (2011) collected 350 errors that 20 people made when they
 * typed numbers, and counted the kinds in their Table 1. The kinds below are those that
 * can happen to a whole number, with their counts. Kinds that need a decimal point, and
 * the four rarest, are left out. The paper describes most kinds by an example, so what
 * each one does here is my reading of it.
 *
 * Their people remembered the numbers or heard them. They did not copy them from paper.
 */
const { NEAR_KEY } = require("../src/slips.js");

const KINDS = {
  "no clear reason": 59, // another number of the same length
  "digit wrong": 48,
  anagram: 57, // two digits exchanged, also far apart (43), and wrong use of a pattern (14)
  "digit missing": 23,
  "digit added": 19,
  "order of magnitude": 12, // a zero too many, or the last digit left out
  "out by one": 12, // one digit
  "out by one key": 10,
  "within ten": 5,
};

function make(kind, value, { rng }) {
  const s = String(value);
  const i = rng.integer(0, s.length - 1);
  const put = (text, at, digit) => text.slice(0, at) + digit + text.slice(at + 1);
  const sign = () => (rng() < 0.5 ? -1 : 1);
  let typed = null;
  if (kind === "no clear reason") typed = String(rng.integer(10 ** (s.length - 1), 10 ** s.length - 1));
  if (kind === "digit wrong") typed = put(s, i, String(rng.integer(0, 9)));
  if (kind === "anagram") {
    const j = rng.integer(0, s.length - 1);
    typed = put(put(s, i, s[j]), j, s[i]);
  }
  if (kind === "digit missing") typed = s.slice(0, i) + s.slice(i + 1);
  if (kind === "digit added") {
    const j = rng.integer(0, s.length);
    typed = s.slice(0, j) + rng.integer(0, 9) + s.slice(j);
  }
  if (kind === "order of magnitude") typed = rng() < 0.5 ? s + "0" : s.slice(0, -1);
  if (kind === "out by one") {
    const digit = Number(s[i]) + sign();
    typed = digit < 0 || digit > 9 ? null : put(s, i, String(digit));
  }
  if (kind === "out by one key") typed = put(s, i, rng.pick([...NEAR_KEY[s[i]]]));
  if (kind === "within ten") typed = String(value + sign() * rng.integer(1, 10));

  const looksRight = typed && !typed.startsWith("-") && !(typed.length > 1 && typed[0] === "0");
  return looksRight && Number(typed) !== value ? { typed: Number(typed) } : null;
}

module.exports = { KINDS, make };

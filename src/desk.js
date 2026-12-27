/*
 * The working desk of one day: the typed file, the review before the report is
 * sent, and the paper register beside them.
 *
 * Every function gets the same description of the day, made by today() in app.js.
 */
(function (root) {
  const World = root.QidraWorld;
  const { languages, fill } = root.QidraText;
  const { el, show, button } = root.QidraDom;

  const DIGITS = "٠١٢٣٤٥٦٧٨٩";
  const eastern = (text) => String(text).replace(/\d/g, (x) => DIGITS[x]);
  const western = (text) => String(text).replace(/[٠-٩]/g, (x) => DIGITS.indexOf(x));

  /** What a line of the page is called. */
  function lineName({ at, t }, i) {
    const { page, name, column } = at.lines[i];
    if (page === "store") return fill(t.storeLine, { item: t[name], column: t.inText[column] });
    if (page === "camps") return name === "kept" ? t.kept : fill(t.camp, { n: name });
    return name === "trays" ? t.filled : fill(t.round, { n: name.slice(5) });
  }

  /** The camps two by two, as they stand on the page: 1 beside 9, 2 beside 10, ... */
  const campPairs = ({ camps, half }) =>
    camps.slice(0, half).map((i, r) => (r + half < camps.length ? [i, camps[r + half]] : [i]));

  // ------------------------------------------------------------- the typed file

  function drawFile(day) {
    const { at, t, change } = day;
    const head = (text) => el("div", { class: "head" }, text);
    const name = (...parts) => el("div", { class: "name" }, ...parts);
    const sheet = (title, kind, ...cells) =>
      el("div", { class: "block" }, el("b", {}, title), el("div", { class: "sheet " + kind }, ...cells));
    const cell = (i) => {
      const oninput = (event) => {
        const digits = western(event.target.value).replace(/\D/g, "").slice(0, 7);
        change(i, digits === "" ? null : Number(digits), event);
      };
      const about = { "aria-label": lineName(day, i), "data-line": i };
      const input = el("input", { type: "text", inputmode: "numeric", autocomplete: "off", ...about, oninput });
      return el("label", { class: "cell", id: "cell" + i }, input);
    };

    const columns = ["received", "used", "left"];
    show(
      "file",
      el("p", { class: "note" }, `${day.title}. ${day.date}`),
      sheet(
        t.kitchen,
        "four",
        ...[...at.rounds, at.trays].map((i) => head(lineName(day, i))),
        ...[...at.rounds, at.trays].map(cell),
      ),
      sheet(
        t.store,
        "storegrid",
        head(""),
        ...columns.map((column) => head(t[column])),
        ...World.ITEMS.flatMap((item) => [
          name(t[item], el("small", {}, item === "oil" ? t.litres : t.kg)),
          ...columns.map((column) => cell(at.store[item][column])),
        ]),
      ),
      sheet(
        t.camps,
        "pairs",
        ...campPairs(at).flatMap((pair) => pair.flatMap((i) => [name(lineName(day, i)), cell(i)])),
        ...(at.camps.length % 2 ? [] : [name(t.kept), cell(at.kept), name(), name()]),
        ...(at.camps.length % 2 ? [name(t.kept), cell(at.kept)] : []),
      ),
    );
  }

  /** Puts the numbers and the red pencil on the sheet, without disturbing the cell that is being typed in. */
  function markFile({ typed, slips, gaps, isMine }) {
    const read = new Set(slips.map((s) => s.i));
    const ask = new Set(gaps.flatMap((gap) => gap.lines));
    const behind = new Set(gaps.flatMap((gap) => gap.behind));
    for (const input of document.querySelectorAll("#file input")) {
      const i = Number(input.dataset.line);
      const text = typed[i] === null ? "" : String(typed[i]);
      if (western(input.value) !== text) input.value = text;
      const marks = input.parentElement.classList;
      marks.toggle("read", read.has(i));
      marks.toggle("ask", ask.has(i) && !read.has(i));
      marks.toggle("behind", behind.has(i) && !ask.has(i) && !read.has(i));
      marks.toggle("mine", isMine(i));
    }
  }

  // ------------------------------------------------------------- the review

  /** One line to read again. */
  function slipCard(day, slip) {
    const { t, change, trust } = day;
    // A number worked out from the other lines is only near the truth. It is shown
    // as a hint, and the person types what the paper says.
    const estimate = ["blank", "lineabove", "wrong"].includes(slip.kind);
    const empty = slip.typed === null;
    const sentence = empty ? (slip.value === null ? t.blankOnly : t.blankFits) : estimate ? t.typedAbout : t.typedFits;
    const goThere = () => document.querySelector(`#cell${slip.i} input`).select();
    const correct = () => change(slip.i, slip.value);
    const main = { class: "main" };
    return el(
      "div",
      { class: "finding" },
      el("p", { class: "where" }, t.readAgain),
      el("h3", {}, lineName(day, slip.i)),
      el("p", {}, `${fill(sentence, slip)} ${t.slip[slip.kind]}`.trim()),
      el(
        "div",
        { class: "row" },
        estimate ? button(t.typeIt, goThere, main) : button(fill(t.correct, slip), correct, main),
        empty ? null : button(fill(t.same, slip), () => trust(slip.i)),
      ),
    );
  }

  function gapText({ at, t, number }, gap) {
    const names = gap.lines.map((i) => at.lines[i].name);
    const camps = names.slice();
    const last = camps.pop();
    const values = {
      n: number(Math.abs(gap.gap)),
      item: t.inText[names[0]],
      unit: names[0] === "oil" ? t.litres : t.kg,
      camp: last,
      camps: camps.join(t.comma) + t.and + last,
    };
    const text = fill(t.gap[gap.rule + (gap.gap < 0 ? "Less" : "More")], values);
    if (gap.rule !== "delivered" || !last) return text;
    return `${text} ${fill(camps.length ? t.gap.deliveredCamps : t.gap.deliveredCamp, values)}`;
  }

  /** The questions for the teams: one card for a team, and one more when its numbers are too high. */
  function gapCards(day) {
    const { t, gaps } = day;
    // Less than expected may be a loss. More than expected means that something was not written down.
    const isLoss = (gap) => (gap.rule === "used" ? gap.gap > 0 : gap.gap < 0);
    const cards = new Map();
    for (const gap of gaps) {
      const name = gap.team + isLoss(gap);
      cards.set(name, [...(cards.get(name) || []), gap]);
    }
    return [...cards.values()].map((list) =>
      el(
        "div",
        { class: "finding ask" },
        el("p", { class: "where" }, t.ask[list[0].team]),
        ...list.map((gap) => el("h3", {}, gapText(day, gap))),
        el("p", { class: "note" }, isLoss(list[0]) ? t.noSlip : t.noSlipMore),
      ),
    );
  }

  function drawReview(day) {
    const { t, slips, gaps, copyReport } = day;
    const fine = slips.length + gaps.length === 0;
    document.querySelector(".review").classList.toggle("fine", fine);
    show(
      "review",
      ...(fine ? [el("p", { class: "good" }, t.fine), el("p", { class: "note" }, t.fineMore)] : []),
      ...slips.map((slip) => slipCard(day, slip)),
      ...gapCards(day),
      el("div", { class: "row" }, button(t.copy, copyReport)),
    );
  }

  // ------------------------------------------------------------- the paper

  /** The register is always in Arabic. Only its digits can be changed. */
  function drawPaper(day) {
    const { at, paper, typed, slips, gaps, script, compare } = day;
    const w = languages.ar;
    const read = new Set(slips.map((s) => s.i));
    const ask = new Set(gaps.flatMap((gap) => [...gap.lines, ...gap.behind]));
    const differ = new Set(compare ? at.lines.map((line) => line.index).filter((i) => paper[i] !== typed[i]) : []);

    const word = (text) => el("span", {}, eastern(text));
    const num = (i) => {
      const marks = ["pnum", read.has(i) ? "read" : ask.has(i) ? "ask" : "", differ.has(i) ? "differs" : ""];
      return el("span", { class: marks.join(" ").trim() }, script === "eastern" ? eastern(paper[i]) : String(paper[i]));
    };
    const line = (kind, ...parts) => el("div", { class: "pline " + kind }, ...parts);
    const [first, second, third] = at.rounds;

    document.getElementById("paper").className = script;
    show(
      "paper",
      el("div", { class: "title" }, eastern(`${w.kitchen}، ${day.dateOnPaper}`)),
      line("p2", word("الدفعة 1"), num(first), word("الدفعة 2"), num(second)),
      line("p2", word("الدفعة 3"), num(third), word("صواني"), num(at.trays)),
      line("p4 phead", word(w.store), word("وارد"), word("مصروف"), word("باقي")),
      ...World.ITEMS.map((item) => {
        const { received, used, left } = at.store[item];
        return line("p4", word(w[item]), num(received), num(used), num(left));
      }),
      line("p2 phead", word("التوزيع")),
      ...campPairs(at).map((pair) => line("p2", ...pair.flatMap((i) => [word(`مخيم ${at.lines[i].name}`), num(i)]))),
      line("p2", word("محفوظ"), num(at.kept)),
      el("div", { class: "blank" }),
    );
  }

  /** The button under the paper that shows which numbers of the file differ from it. */
  function drawCompare({ t, paper, typed, slips, compare, toggleCompare }) {
    const differ = typed.map((_, i) => i).filter((i) => paper[i] !== typed[i]);
    const found = differ.filter((i) => slips.some((s) => s.i === i)).length;
    show(
      "compare",
      button(t.compare, toggleCompare, { "aria-pressed": String(compare) }),
      compare ? el("p", {}, fill(t.compared, { n: differ.length, found })) : null,
    );
  }

  root.QidraDesk = { lineName, drawFile, markFile, drawReview, drawPaper, drawCompare };
})(self);

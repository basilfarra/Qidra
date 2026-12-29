/* Somebody's own table is pasted, its rules are found, and its numbers are checked. */
(function () {
  const Table = self.QidraTable;
  const Find = self.QidraFind;
  const Check = self.QidraCheck;
  const { languages, fill } = self.QidraText;
  const { el, show, button, copyText } = self.QidraDom;

  const $ = (id) => document.getElementById(id);
  const wanted = location.hash.slice(1) || navigator.language.slice(0, 2);
  let lang = wanted === "ar" ? "ar" : "en";
  let t;

  const MOST = 600; // rows that are checked at once

  let table = null; // what was pasted
  let found = null; // the rules that were found in it
  let off = new Set(); // rules that were switched off
  let rows = []; // the numbers as they stand now
  let trusted = new Set(); // "row:column" of the numbers that the paper confirms
  let result = { slips: [], gaps: [] };

  const words = (id) => (id in t.own ? t.own[id] : t[id]);
  const key = (d, i) => d + ":" + i;
  const text = (value) => (value === null ? "" : String(value));

  // An invented stock card. In one row the issued number was typed wrongly. In another
  // row 35 are really missing.
  const EXAMPLE = [
    [420, 0, 36, 384],
    [384, 0, 52, 332],
    [332, 250, 47, 535],
    [535, 0, 63, 472],
    [472, 0, 84, 424],
    [424, 0, 55, 369],
    [369, 0, 41, 328],
    [328, 0, 57, 236],
    [236, 300, 44, 492],
    [492, 0, 61, 431],
    [431, 0, 39, 392],
    [392, 0, 58, 334],
    [334, 0, 46, 288],
    [288, 0, 53, 235],
  ];

  function drawWords() {
    t = languages[lang];
    document.documentElement.lang = lang;
    document.documentElement.dir = t.dir;
    document.title = `Qidra: ${t.own.open}`;
    for (const node of document.querySelectorAll("[data-text]")) node.textContent = words(node.dataset.text);
    $("language").textContent = t.other;
    $("language").lang = t.dir === "rtl" ? "en" : "ar";
    $("back").href = "index.html#" + lang;
    if (table) draw();
  }

  // ------------------------------------------------------------- reading and checking

  function start() {
    table = Table.read($("text").value);
    const problem =
      table.names.length < 2 || table.rows.length < 5 ? t.own.few : table.rows.length > MOST ? t.own.many : "";
    $("problem").textContent = fill(problem, { n: MOST });
    $("work").hidden = Boolean(problem);
    if (problem) return (table = null);
    found = Find.find(table);
    off = new Set();
    trusted = new Set();
    rows = table.rows.map((row) => row.slice());
    look();
    $("work").scrollIntoView({ block: "start" });
  }

  function look() {
    const rules = found.rules.filter((_, n) => !off.has(n));
    const register = Find.register({ ...table, rows }, { rules, totalRow: found.totalRow });
    result = Check.check(register, { days: rows }, { script: $("script").value, trusted });
    // A cell that was pasted empty is only worth a word when its rule tells what belongs there.
    result.slips = result.slips.filter((slip) => slip.typed !== null || slip.value !== null);
    draw();
  }

  function change(d, i, value) {
    rows[d][i] = value;
    trusted.delete(key(d, i));
    look();
  }

  // ------------------------------------------------------------- words

  const name = (i) => table.names[i];

  function ruleText(rule) {
    if (rule.kind === "total") return t.own.addsUp;
    const [first] = rule.terms;
    if (rule.kind === "ratio")
      return fill(t.own.about, { a: name(rule.target), b: name(first.i), n: rule.times.toPrecision(3) });
    const parts = rule.terms.map(({ i, lag, sign }, n) => {
      const word = lag ? fill(t.own.above, { a: name(i) }) : name(i);
      return (sign < 0 ? " − " : n ? " + " : "") + word;
    });
    // A long sum is named by its ends.
    const long = parts.length > 6 ? [...parts.slice(0, 2), " + …", parts[parts.length - 1]] : parts;
    return `${name(rule.target)} = ${long.join("")}`;
  }

  // ------------------------------------------------------------- the page

  function draw() {
    drawTable();
    drawReview();
    drawRules();
  }

  function drawTable() {
    const mark = new Map();
    for (const { d, lines, behind } of result.gaps) {
      for (const i of behind) mark.set(key(d, i), "behind");
      for (const i of lines) mark.set(key(d, i), "ask");
    }
    for (const { d, i } of result.slips) mark.set(key(d, i), "read");
    const cell = (value, d, i) => {
      const changed = value !== table.rows[d][i];
      const kind = [mark.get(key(d, i)), changed ? "mine" : ""].filter(Boolean).join(" ");
      const open = () => edit(d, i);
      const node = el("td", { class: kind || null, id: `c${d}-${i}`, onclick: open }, text(value));
      if (!mark.has(key(d, i))) return node;
      node.tabIndex = 0;
      node.setAttribute("aria-label", `${table.labels[d]}, ${name(i)}: ${text(value)}`);
      node.addEventListener("keydown", (event) => {
        if (event.target === node && event.key === "Enter") {
          event.preventDefault();
          open();
        }
      });
      return node;
    };
    const head = el("tr", {}, el("td"), ...table.names.map((x) => el("th", { scope: "col" }, x)));
    const body = rows.map((row, d) =>
      el("tr", {}, el("th", { scope: "row" }, table.labels[d]), ...row.map((x, i) => cell(x, d, i))),
    );
    show("table", el("table", { class: "own" }, el("thead", {}, head), el("tbody", {}, ...body)));
    show("after", button(t.own.copy, copyTable));
  }

  /** Puts a box in the place of a number. */
  function edit(d, i) {
    const node = $(`c${d}-${i}`);
    if (node.querySelector("input")) return;
    const box = el("input", {
      value: text(rows[d][i]),
      inputmode: "decimal",
      "aria-label": `${table.labels[d]}, ${name(i)}`,
    });
    let open = true;
    const close = (keep) => {
      if (!open) return;
      open = false;
      const value = box.value.trim() === "" ? null : Table.number(box.value);
      if (keep && value !== rows[d][i] && (value !== null || box.value.trim() === "")) change(d, i, value);
      else drawTable();
    };
    box.addEventListener("blur", () => close(true));
    box.addEventListener("keydown", (event) => {
      if (event.key === "Enter") close(true);
      if (event.key === "Escape") close(false);
    });
    node.replaceChildren(box);
    box.focus();
    box.select();
  }

  function goTo(d, i) {
    const node = $(`c${d}-${i}`);
    node.scrollIntoView({ block: "center", inline: "center" });
    node.focus({ preventScroll: true });
  }

  function slipCard(slip) {
    const { d, i, typed, value, kind } = slip;
    const near = ["blank", "lineabove", "wrong"].includes(kind);
    const sentence = typed === null ? t.blankFits : near ? t.typedAbout : t.typedFits;
    return el(
      "div",
      { class: "finding" },
      el("p", { class: "where" }, t.own.readAgain),
      el("h3", {}, `${table.labels[d]}${t.pause} ${name(i)}`),
      el("p", {}, `${fill(sentence, slip)} ${t.slip[kind]}`.trim()),
      el(
        "div",
        { class: "row" },
        button(fill(t.correct, slip), () => change(d, i, value), { class: "main" }),
        typed === null ? null : button(fill(t.same, slip), () => (trusted.add(key(d, i)), look())),
        button(t.own.show, () => goTo(d, i)),
      ),
    );
  }

  function gapCard({ d, rule, lines, gap }) {
    const [i] = lines;
    const values = { a: name(i), n: Math.abs(gap) };
    const said = fill(rule.kind === "total" ? t.own.totalOff : gap < 0 ? t.own.less : t.own.more, values);
    return el(
      "div",
      { class: "finding ask" },
      el("p", { class: "where" }, t.own.ask),
      el("h3", {}, `${table.labels[d]}${t.pause} ${said}`),
      rule.kind === "total" ? null : el("p", {}, ruleText(rule)),
      el("p", { class: "note" }, t.own.noSlip),
      el(
        "div",
        { class: "row" },
        button(t.own.show, () => goTo(d, i)),
      ),
    );
  }

  function drawReview() {
    const { slips, gaps } = result;
    const quiet = !found.rules.length;
    document.querySelector(".review").classList.toggle("fine", !slips.length && !gaps.length && !quiet);
    show(
      "review",
      quiet ? el("p", {}, t.own.none) : null,
      !quiet && !slips.length && !gaps.length ? el("p", { class: "good" }, t.own.fine) : null,
      ...slips.map(slipCard),
      ...gaps.map(gapCard),
    );
  }

  function drawRules() {
    const line = (rule, n) => {
      const box = el("input", {
        type: "checkbox",
        checked: !off.has(n),
        onchange: () => (off[off.has(n) ? "delete" : "add"](n), look()),
      });
      const held = rule.kind === "total" ? "" : fill(t.own.holds, { n: rule.holds, all: rule.of });
      return el("label", { class: "rule" }, box, el("span", {}, ruleText(rule), held ? el("small", {}, held) : null));
    };
    show("rules", ...found.rules.map(line));
  }

  async function copyTable(event) {
    const pressed = event.currentTarget;
    await copyText(Table.write(table, rows));
    pressed.textContent = t.copied;
    setTimeout(() => (pressed.textContent = t.own.copy), 1600);
  }

  // ------------------------------------------------------------- the start

  $("language").addEventListener("click", () => {
    lang = lang === "ar" ? "en" : "ar";
    history.replaceState(null, "", "#" + lang);
    drawWords();
  });
  $("check").addEventListener("click", () => {
    $("invented").hidden = true;
    start();
  });
  $("script").addEventListener("change", () => table && look());
  $("example").addEventListener("click", () => {
    const day = (n) => `${n + 1}/11`;
    $("text").value = [t.own.headings, ...EXAMPLE.map((row, n) => [day(n), ...row])]
      .map((row) => row.join("\t"))
      .join("\n");
    $("invented").hidden = false;
    start();
  });
  drawWords();
})();

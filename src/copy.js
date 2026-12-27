/*
 * A person copies pages of an invented register. The typing stays in this browser:
 * finished pages are kept there, so that a closed window does not lose them.
 */
(function () {
  const World = self.QidraWorld;
  const Copies = self.QidraCopies;
  const Desk = self.QidraDesk;
  const { languages, fill } = self.QidraText;
  const { el, show, copyText } = self.QidraDom;

  const $ = (id) => document.getElementById(id);
  const wanted = location.hash.slice(1) || navigator.language.slice(0, 2);
  let lang = wanted === "ar" ? "ar" : "en";
  let t;

  let session = ""; // a random name for this sitting
  let copies = []; // { page, typed, log } for each page
  let now = 0; // the page on the desk
  let began = 0; // when it was put there

  const words = (id) => (id in t.copying ? t.copying[id] : t[id]);

  const KEPT = "qidra-copies";

  /** Keeps the finished pages. A page can be made again from its seed, so only the seed is kept. */
  function keep() {
    const pages = copies.map(({ page: { seed, day, script }, typed, log }) => ({ seed, day, script, typed, log }));
    const about = { writes: $("writes").value, copies: $("copies").value };
    try {
      localStorage.setItem(KEPT, JSON.stringify({ session, now, about, pages }));
    } catch {
      // Without storage the pages last as long as the window.
    }
  }

  function kept() {
    try {
      return JSON.parse(localStorage.getItem(KEPT));
    } catch {
      return null;
    }
  }

  function drawWords() {
    t = languages[lang];
    document.documentElement.lang = lang;
    document.documentElement.dir = t.dir;
    document.title = `Qidra: ${t.copying.open}`;
    for (const node of document.querySelectorAll("[data-text]")) node.textContent = words(node.dataset.text);
    $("language").textContent = t.other;
    $("language").lang = t.dir === "rtl" ? "en" : "ar";
    $("back").href = "index.html#" + lang;
    const earlier = kept();
    $("continue").hidden = !earlier;
    if (earlier) $("continue").textContent = fill(t.copying.goOn, { n: earlier.now, all: earlier.pages.length });
    if (!$("work").hidden) drawDesk();
    if (!$("result").hidden) drawResult();
  }

  // ------------------------------------------------------------- copying

  const emptyPage = (page) => ({
    page,
    typed: page.paper.map(() => null),
    log: page.paper.map(() => ({ first: "", last: "", deletions: 0 })),
  });

  function start() {
    const rng = World.random(Math.floor(Math.random() * 1e9));
    session = rng.integer(36 ** 5, 36 ** 6 - 1).toString(36);
    copies = Copies.digitsFor(Number($("pages").value), rng).map((digits) => emptyPage(Copies.newPage(rng, digits)));
    now = 0;
    openDesk();
  }

  /** Goes on where an earlier sitting ended. A page that was not finished starts again. */
  function goOn() {
    const earlier = kept();
    ({ session, now } = earlier);
    $("writes").value = earlier.about.writes;
    $("copies").value = earlier.about.copies;
    copies = earlier.pages.map(({ typed, log, ...of }, n) => {
      const page = Copies.openPage(of);
      return n < now ? { page, typed, log } : emptyPage(page);
    });
    openDesk();
  }

  function finishPage() {
    now++;
    keep();
    openDesk();
  }

  function openDesk() {
    const done = now === copies.length;
    $("intro").hidden = true;
    $("work").hidden = done;
    $("result").hidden = !done;
    if (done) return drawResult();
    began = performance.now();
    drawDesk();
    window.scrollTo(0, 0);
    document.querySelector("#file input").focus();
  }

  function type(i, value, event) {
    const { typed, log } = copies[now];
    const time = Math.round(performance.now() - began);
    typed[i] = value;
    if (log[i].first === "") log[i].first = time;
    log[i].last = time;
    if (event.inputType.startsWith("delete")) log[i].deletions++;
    drawEmpty();
  }

  function drawDesk() {
    const { page, typed } = copies[now];
    const { at } = page.register;
    const dateIn = (w) => fill(w.pageOf, { w: Math.floor(page.day / 7) + 1, day: w.weekdays[page.day % 7] });
    const title = fill(t.copying.page, { n: now + 1, all: copies.length });
    const day = { at, t, title, date: dateIn(t), dateOnPaper: dateIn(languages.ar), paper: page.paper, typed };
    const nothing = { slips: [], gaps: [], isMine: () => false, compare: false };
    $("progress").textContent = title;
    Desk.drawFile({ ...day, change: type });
    Desk.markFile({ ...day, ...nothing });
    Desk.drawPaper({ ...day, ...nothing, script: page.script });
    drawEmpty();
  }

  function drawEmpty() {
    const n = copies[now].typed.filter((value) => value === null).length;
    $("empty").textContent = n ? fill(t.copying.empty, { n }) : "";
  }

  /** Enter goes to the next number, and after the last one to the button. */
  function onEnter(event) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const inputs = [...$("file").querySelectorAll("input")];
    (inputs[inputs.indexOf(event.target) + 1] || $("finish")).focus();
  }

  // ------------------------------------------------------------- the result

  function drawResult() {
    const c = t.copying;
    const judged = copies.map(({ page, typed }) => Copies.judge(page, typed));
    const wrong = judged.flatMap((j, n) => j.wrong.map((w) => ({ ...w, page: n })));
    const idle = judged.reduce((sum, j) => sum + j.idle.length, 0);
    const numbers = copies.reduce((sum, { typed }) => sum + typed.filter((value) => value !== null).length, 0);
    const time = copies.reduce((sum, { log }) => sum + Math.max(0, ...log.map((l) => l.last || 0)), 0) / 1000;
    const found = wrong.filter((w) => w.noticed === "pointed").length;

    const nameOf = (w) => {
      const at = copies[w.page].page.register.at;
      return `${fill(c.page, { n: w.page + 1, all: copies.length })}${t.pause} ${Desk.lineName({ at, t }, w.i)}`;
    };
    const kinds = { ...t.slip, other: c.other, blank: c.blank };
    const heads = [c.line, c.onPaper, c.youTyped, c.kind, c.checker];
    const cell = (text, kind) => el("td", { class: kind }, text);
    const rows = wrong.map((w) =>
      el(
        "tr",
        {},
        cell(nameOf(w)),
        cell(String(w.paper), "n"),
        cell(w.typed === null ? "" : String(w.typed), "n"),
        cell(kinds[w.kind], "wrap"),
        cell(c.noticed[w.noticed], w.noticed),
      ),
    );
    show(
      "found",
      el("p", {}, fill(c.typed, { n: numbers, seconds: numbers ? (time / numbers).toFixed(1) : 0 })),
      el(
        "p",
        { class: wrong.length ? null : "good" },
        wrong.length ? fill(c.wrong, { n: wrong.length, found }) : c.none,
      ),
      idle ? el("p", {}, fill(c.idle, { n: idle })) : null,
      wrong.length
        ? el(
            "div",
            { class: "wide", tabindex: 0, role: "group", "aria-labelledby": "resultTitle" },
            el(
              "table",
              { class: "slips" },
              el(
                "thead",
                {},
                el("tr", {}, ...heads.map((h, i) => el("th", { class: i === 1 || i === 2 ? "n" : null }, h))),
              ),
              el("tbody", {}, ...rows),
            ),
          )
        : null,
    );
  }

  function results() {
    const input = matchMedia("(pointer: coarse)").matches ? "touch" : "keyboard";
    return Copies.toCsv(session, { input, writes: $("writes").value, copies: $("copies").value }, copies);
  }

  function save() {
    const address = URL.createObjectURL(new Blob([results()], { type: "text/csv" }));
    el("a", { href: address, download: `qidra-copy-${session}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(address), 1000);
  }

  $("start").addEventListener("click", start);
  $("again").addEventListener("click", start);
  $("continue").addEventListener("click", goOn);
  $("finish").addEventListener("click", finishPage);
  $("file").addEventListener("keydown", onEnter);
  $("save").addEventListener("click", save);
  $("save").hidden = window !== window.top; // a page inside another page may not save files
  $("copy").addEventListener("click", async (event) => {
    await copyText(results());
    const pressed = event.target;
    pressed.textContent = t.copied;
    setTimeout(() => (pressed.textContent = t.copying.copy), 1500);
  });
  $("language").addEventListener("click", () => {
    lang = lang === "ar" ? "en" : "ar";
    try {
      history.replaceState(null, "", "#" + lang);
    } catch {
      // Some places that show the page do not allow its address to change.
    }
    drawWords();
  });

  drawWords();
})();

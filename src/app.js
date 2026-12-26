/* Holds what the person has chosen and changed, and keeps the whole page in step with it. */
(function () {
  const World = self.QidraWorld;
  const Slips = self.QidraSlips;
  const Check = self.QidraCheck;
  const Summary = self.QidraSummary;
  const Desk = self.QidraDesk;
  const Board = self.QidraBoard;
  const { languages, fill } = self.QidraText;
  const { el, show, button, number } = self.QidraDom;

  const $ = (id) => document.getElementById(id);
  const key = (d, i) => d + ":" + i;

  // The address can end in #en or #ar. Without either, the browser's language decides.
  const wanted = location.hash.slice(1) || navigator.language.slice(0, 2);

  const state = {
    // The page opens on a day with a typing slip and a real loss that look alike.
    settings: { ...World.defaults(), seed: 495 },
    day: 19,
    view: "day",
    lang: wanted === "ar" ? "ar" : "en",
    script: "eastern",
    compare: false, // whether the differences from the paper are shown
    trusted: new Set(), // lines that were read again and found correct
    mine: new Set(), // lines that the person has changed
  };
  let at; // where each number sits on a page
  let month; // the paper register
  let copied; // the file as it was first typed
  let file; // the file as it is now
  let result; // what the checker says about it
  let t = languages[state.lang];

  // ------------------------------------------------------------- the data

  /** A new month is lived, written on paper and typed into the file. */
  function liveMonth() {
    at = World.layout(state.settings);
    month = World.makeMonth(state.settings);
    copied = Slips.typeOut(month, at.lines, { rng: World.random(state.settings.seed + 5000), script: state.script });
    undoChanges();
  }

  function undoChanges() {
    file = { opening: copied.opening, days: copied.days.map((day) => day.slice()) };
    state.trusted.clear();
    state.mine.clear();
    check();
  }

  function check() {
    result = Check.check(state.settings, file, { script: state.script, trusted: state.trusted });
  }

  function change(i, value) {
    const line = key(state.day, i);
    file.days[state.day][i] = value;
    state.trusted.delete(line);
    if (value === copied.days[state.day][i]) state.mine.delete(line);
    else state.mine.add(line);
    check();
    drawNumbers();
  }

  function trust(i) {
    state.trusted.add(key(state.day, i));
    check();
    drawNumbers();
  }

  /** Types one number of this page wrongly, the way people do. */
  function mistype() {
    const rng = World.random(Date.now() % 1e9);
    const paper = month.paper[state.day];
    const kinds = Object.keys(Slips.KINDS).filter((kind) => kind !== "blank" && kind !== "sacks");
    for (let tries = 0; tries < 200; tries++) {
      const i = rng.integer(0, at.size - 1);
      if (paper[i] < 30 || file.days[state.day][i] !== paper[i]) continue;
      const about = { rng, script: state.script, above: i > 0 ? paper[i - 1] : null, unit: at.lines[i].unit };
      const slip = Slips.make(rng.pick(kinds), paper[i], about);
      if (slip && Math.abs(slip.typed - paper[i]) > 0.03 * paper[i]) return change(i, slip.typed);
    }
  }

  // ------------------------------------------------------------- what the parts of the page are given

  const dayName = (d) => `${fill(t.dayNumber, { n: d + 1 })}, ${t.weekdays[d % 7]}`.replace(",", t.pause);
  const dateIn = (words) =>
    fill(words.pageOf, { w: Math.floor(state.day / 7) + 1, day: words.weekdays[state.day % 7] });

  const today = () => ({
    at,
    t,
    number,
    title: fill(t.dayNumber, { n: state.day + 1 }),
    date: dateIn(t),
    dateOnPaper: dateIn(languages.ar),
    paper: month.paper[state.day],
    typed: file.days[state.day],
    slips: result.slips.filter((s) => s.d === state.day),
    gaps: result.gaps.filter((g) => g.d === state.day),
    isMine: (i) => state.mine.has(key(state.day, i)),
    script: state.script,
    compare: state.compare,
    change,
    trust,
    copyReport,
    toggleCompare: () => {
      state.compare = !state.compare;
      Desk.drawPaper(today());
    },
  });

  const now = () => {
    const week = Math.floor(state.day / 7);
    const all = file.days.map((_, d) => d);
    const days = { day: [state.day], week: all.filter((d) => Math.floor(d / 7) === week), month: all }[state.view];
    return {
      t,
      settings: state.settings,
      file,
      day: state.day,
      days,
      totals: Summary.totals(state.settings, file, days),
      slips: result.slips.filter((s) => days.includes(s.d)),
      gaps: result.gaps.filter((g) => days.includes(g.d)),
      dayName,
      chooseDay,
      setTents: (camp, tents) => replan(() => (state.settings.camps[camp] = tents)),
      setPlan: (d, parts) => replan(() => Object.assign(World.planFor(state.settings, d), parts)),
    };
  };

  async function copyReport(event) {
    const { slips, gaps } = today();
    const s = Summary.totals(state.settings, file, [state.day]);
    const shown = Object.fromEntries(Object.entries(s).map(([name, value]) => [name, number(value)]));
    const text = [
      fill(t.report, { ...shown, n: state.day + 1, filled: shown.trays, camps: state.settings.camps.length }),
      slips.length ? fill(t.reportRead, { n: slips.length }) : "",
      gaps.length ? fill(t.reportAsk, { n: gaps.length }) : "",
    ];
    await copyText(text.filter(Boolean).join("\n"));
    const pressed = event.target;
    pressed.textContent = t.copied;
    setTimeout(() => (pressed.textContent = t.copy), 1500);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Browsers refuse the clipboard to a page that was opened by double-click.
      const area = el("textarea", { style: "position:fixed;opacity:0" });
      area.value = text;
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
  }

  // ------------------------------------------------------------- drawing

  /** After a number was changed. */
  function drawNumbers() {
    const day = today();
    drawStrip();
    Desk.markFile(day);
    Desk.drawReview(day);
    Desk.drawPaper(day);
    $("undo").hidden = state.mine.size + state.trusted.size === 0;
    Board.draw(now());
  }

  /** After another day, month or language was chosen. */
  function drawPage() {
    t = languages[state.lang];
    document.documentElement.lang = state.lang;
    document.documentElement.dir = t.dir;
    for (const node of document.querySelectorAll("[data-text]")) node.textContent = t[node.dataset.text];
    $("language").lang = t.dir === "rtl" ? "en" : "ar";
    $("perFamily").value = state.settings.traysPerFamily;
    $("perPot").value = state.settings.traysPerPot;
    drawViews();
    Desk.drawFile(today());
    drawNumbers();
  }

  function drawViews() {
    const choose = (view) => {
      state.view = view;
      drawViews();
      Board.draw(now());
    };
    const pressed = (view) => ({ "aria-pressed": String(state.view === view) });
    show("view", ...["day", "week", "month"].map((view) => button(t.view[view], () => choose(view), pressed(view))));
  }

  /** The days of the month, with a mark on those that need a second look. */
  function drawStrip() {
    const dot = (kind) => el("i", { class: kind });
    const dayButton = (d) => {
      const read = result.slips.filter((s) => s.d === d).length;
      const ask = result.gaps.filter((g) => g.d === d).length;
      const label = [dayName(d), read && `${read} ${t.toRead}`, ask && `${ask} ${t.toAsk}`].filter(Boolean).join(". ");
      const about = { "aria-pressed": String(d === state.day), "aria-label": label, title: label };
      const node = button(String(d + 1), () => chooseDay(d), about);
      node.append(el("em", {}, read ? dot("read") : null, ask ? dot("ask") : null));
      return node;
    };
    const weeks = [];
    for (let d = 0; d < file.days.length; d += 7) {
      const days = file.days.slice(d, d + 7).map((_, k) => dayButton(d + k));
      weeks.push(el("div", { class: "weekrow" }, el("span", {}, fill(t.week, { n: d / 7 + 1 })), ...days));
    }
    const keyOf = (kind, text) => el("span", {}, dot(kind), text);
    show("month", ...weeks, el("div", { class: "key" }, keyOf("read", t.toRead), keyOf("ask", t.toAsk)));

    // On a narrow screen the chosen day comes into view.
    const strip = $("month").getBoundingClientRect();
    const chosen = $("month").querySelector('[aria-pressed="true"]').getBoundingClientRect();
    if (chosen.left < strip.left || chosen.right > strip.right)
      $("month").scrollBy({ left: chosen.left + chosen.width / 2 - strip.left - strip.width / 2 });
  }

  // ------------------------------------------------------------- what the person can do

  function chooseDay(d) {
    state.day = d;
    drawPage();
  }

  /** After the plan, the camps or the trays were changed, the same month is lived again. */
  function replan(edit) {
    edit();
    liveMonth();
    drawPage();
  }

  const between = (low, high, value) => Math.max(low, Math.min(high, Math.round(Number(value) || low)));
  const on = (id, event, act) => $(id).addEventListener(event, act);

  on("language", "click", () => {
    state.lang = state.lang === "ar" ? "en" : "ar";
    try {
      history.replaceState(null, "", "#" + state.lang);
    } catch {
      // Some places that show the page do not allow its address to change.
    }
    drawPage();
  });
  on("another", "click", () => replan(() => (state.settings.seed = 1 + Math.floor(Math.random() * 99999))));
  on("script", "change", (event) => replan(() => (state.script = event.target.value)));
  on("perFamily", "change", (event) =>
    replan(() => (state.settings.traysPerFamily = between(1, 9, event.target.value))),
  );
  on("perPot", "change", (event) => replan(() => (state.settings.traysPerPot = between(5, 60, event.target.value))));
  on("mistype", "click", mistype);
  on("undo", "click", () => {
    undoChanges();
    drawNumbers();
  });

  let wait;
  addEventListener("resize", () => {
    clearTimeout(wait);
    wait = setTimeout(() => Board.draw(now()), 120);
  });

  liveMonth();
  drawPage();
})();

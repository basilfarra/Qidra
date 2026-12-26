/*
 * The dashboard: what was cooked and delivered, where the trays went, how far
 * the store carries the plan, and the month as lines.
 *
 * Every function gets the same description, made by now() in app.js.
 */
(function (root) {
  const World = root.QidraWorld;
  const Summary = root.QidraSummary;
  const { fill } = root.QidraText;
  const { el, show, number: n } = root.QidraDom;

  const LOW = 0.9; // a camp below this share of its need is marked

  /** A number field that keeps to its limits and tells the page when it was changed. */
  function field(value, { max, step = 1, label, change }) {
    const onchange = (event) => change(Math.max(0, Math.min(max, Math.round(Number(event.target.value) || 0))));
    return el("input", { type: "number", min: 0, max, step, value, "aria-label": label, onchange });
  }

  const row = (...cells) => el("tr", {}, ...cells);
  const cell = (text, kind) => el("td", { class: kind }, text);

  function drawStats({ t, days, totals, slips, gaps }) {
    const stat = (name, value, more) =>
      el("div", { class: "stat" }, el("span", {}, name), el("b", {}, n(value)), el("small", {}, more));
    const families = days.length > 1 ? t.ofFamilyDays : t.ofFamilies;
    show(
      "stats",
      stat(t.potsCooked, totals.cooked, fill(t.ofPlanned, { n: n(totals.planned) })),
      stat(t.traysDelivered, totals.delivered, fill(t.ofFilled, { n: n(totals.trays) })),
      stat(t.familiesServed, totals.served, fill(families, { n: n(totals.families) })),
      stat(t.linesToRead, slips.length, fill(t.andAsk, { n: gaps.length })),
    );
  }

  /** The trays that were filled, split by where they went. */
  function drawFlow({ t, totals }) {
    const over = Math.max(0, -totals.unwritten); // delivered more than filled: one of the numbers is wrong
    const parts = [
      { name: t.delivered, value: totals.delivered, size: Math.max(0, totals.delivered - over), colour: "var(--blue)" },
      { name: t.keptPart, value: totals.kept, size: totals.kept, colour: "var(--rest)" },
    ];
    if (totals.unwritten > 0) parts.push({ name: t.nobody, value: totals.unwritten, colour: "var(--red)" });
    if (over > 0) parts.push({ name: t.over, value: over, colour: "var(--red)" });
    const inWords = parts.map((p) => `${p.name} ${n(p.value)}`);
    show(
      "flow",
      el(
        "div",
        { class: "bar", role: "img", "aria-label": inWords.join(", ") },
        ...parts.map(({ value, size = value, colour }, i) =>
          size > 0 ? el("div", { style: `flex:${size} 1 0;background:${colour}`, title: inWords[i] }) : null,
        ),
      ),
      el(
        "div",
        { class: "legend" },
        ...parts.map((p) =>
          el("span", {}, el("i", { style: `background:${p.colour}` }), `${p.name} `, el("b", {}, n(p.value))),
        ),
      ),
    );
  }

  function campRow({ t, setTents }, { camp, tents, need, delivered, cover, missed, blank }) {
    const name = fill(t.camp, { n: camp });
    const low = cover !== null && cover < LOW;
    const meter = () =>
      el(
        "div",
        { class: low ? "meter low" : "meter" },
        el("div", {}, el("i", { style: `width:${Math.min(100, 100 * cover)}%` })),
        el("span", {}, Math.round(100 * cover) + "%"),
      );
    const change = (value) => setTents(camp - 1, value);
    return el(
      "tr",
      { class: low ? "low" : null },
      cell(name),
      cell(field(tents, { max: 5000, label: `${name}, ${t.tents}`, change }), "n"),
      cell(n(need), "n"),
      cell(blank && !delivered ? t.noNumber : n(delivered), "n"),
      cell(cover === null ? "" : meter()),
      cell(n(missed), "n missed"),
    );
  }

  function drawCamps(now) {
    const { t, settings, file, days } = now;
    const rows = Summary.camps(settings, file, days).map((camp) => campRow(now, camp));
    const wide = matchMedia("(min-width: 1161px)").matches;
    const half = wide ? Math.ceil(rows.length / 2) : rows.length;
    const heads = [t.campName, t.tents, t.need, t.got, t.cover, t.missed];
    const table = (part) =>
      el(
        "table",
        {},
        el(
          "thead",
          {},
          row(...heads.map((text) => el("th", { class: [t.campName, t.cover].includes(text) ? null : "n" }, text))),
        ),
        el("tbody", {}, ...part),
      );
    show(
      "camps",
      el("div", { class: "twotables" }, ...[rows.slice(0, half), rows.slice(half)].filter((p) => p.length).map(table)),
    );
  }

  /** The next seven days of the plan against what is on the shelf this evening. */
  function drawStock({ t, settings, file, day, setPlan }) {
    const look = Summary.outlook(settings, file, day);
    const ahead = look[0].days.map(({ d }) => ({ d, name: t.weekdays[d % 7], plan: World.planFor(settings, d) }));
    document.getElementById("stockNote").textContent = fill(t.stockNote, { day: t.weekdays[day % 7] });

    const dishes = ahead.map(({ d, name, plan }) => {
      const onchange = (event) => setPlan(d, { dish: event.target.value });
      const options = Object.keys(World.DISHES).map((dish) =>
        el("option", { value: dish, selected: plan.dish === dish }, t.dish[dish]),
      );
      const select = el("select", { "aria-label": `${name}, ${t.riceWith}`, onchange }, ...options);
      return el("th", {}, name, el("br"), select);
    });
    const pots = ahead.map(({ d, name, plan }) => {
      const change = (value) => setPlan(d, { pots: value });
      return cell(field(plan.pots, { max: 2000, step: 10, label: `${name}, ${t.planned}`, change }));
    });

    const rows = look.map(({ item, left, days, runsOut, order }) => {
      const unit = item === "oil" ? t.litres : t.kg;
      const amount = left === null ? t.noNumber : `${n(left)} ${unit}`;
      const verdict =
        runsOut === null
          ? [t.lasts]
          : [
              el("b", {}, fill(t.runsOut, { day: t.weekdays[runsOut % 7] })),
              el("small", {}, fill(t.order, { n: n(order), unit })),
            ];
      return row(
        el("td", {}, t[item], el("small", {}, amount)),
        el("td", {}, ...verdict),
        ...days.map(({ cover }) => {
          if (cover === null) return cell(t.notNeeded, "skip");
          if (cover >= 1) return cell(t.enough, "ok");
          const percent = Math.floor(100 * cover);
          return percent > 0 ? cell(fill(t.part, { p: percent }), "some") : cell(t.none, "no");
        }),
      );
    });
    show(
      "stock",
      el(
        "table",
        { class: "plan" },
        el("thead", {}, row(el("th", {}, t.onShelf), el("th", {}, t.riceWith), ...dishes)),
        el("tbody", {}, row(cell(""), cell(t.planned), ...pots), ...rows),
      ),
    );
  }

  function drawMonth({ t, settings, file, day, days, dayName, chooseDay }) {
    const month = file.days.map((_, d) => Summary.totals(settings, file, [d]));
    const series = [
      { name: t.filled, colour: "var(--turmeric)", values: month.map((d) => d.trays) },
      { name: t.delivered, colour: "var(--blue)", values: month.map((d) => d.delivered) },
    ];
    const box = document.getElementById("chart");
    const chart = root.QidraChart.lines(box, {
      series,
      highest: 1.2 * Math.max(...settings.plan.map((p) => p.pots)) * settings.traysPerPot,
      shade: days.length < month.length ? [days[0], days[days.length - 1]] : null,
      day,
      names: { title: t.monthTitle, week: (w) => fill(t.week, { n: w }), day: dayName },
      rtl: t.dir === "rtl",
      onPick: chooseDay,
    });
    const legend = series.map((s) =>
      el("span", {}, el("i", { class: "line", style: `background:${s.colour}` }), s.name),
    );
    show("chart", el("div", { class: "legend" }, ...legend), chart);

    const heads = [t.day, t.potsCooked, t.filled, t.delivered, t.nobody];
    show(
      "table",
      el(
        "table",
        {},
        el("thead", {}, row(...heads.map((text, i) => el("th", { class: i ? "n" : null }, text)))),
        el(
          "tbody",
          {},
          ...month.map((d, i) =>
            row(cell(dayName(i)), ...[d.cooked, d.trays, d.delivered, d.unwritten].map((value) => cell(n(value), "n"))),
          ),
        ),
      ),
    );
  }

  function draw(now) {
    drawStats(now);
    drawFlow(now);
    drawCamps(now);
    drawStock(now);
    drawMonth(now);
  }

  root.QidraBoard = { draw };
})(self);

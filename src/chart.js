/* The month as lines: one point a day, with the exact numbers on hover, touch or keyboard. */
(function (root) {
  const { el, svg, number } = root.QidraDom;

  const HEIGHT = 250;
  const EDGE = { axis: 44, end: 14, top: 12, bottom: 26 };

  /** A round step that needs at most five grid lines. */
  const stepFor = (highest) => [1000, 2000, 2500, 5000, 10000, 20000, 50000].find((s) => highest / s <= 5) || 100000;

  /**
   * series   [{ name, colour, values }], one value for each day
   * highest  the largest value that has to fit
   * shade    [first day, last day] to set off, or null
   * day      the chosen day
   * names    { title, week(n), day(d) }
   * rtl      the month runs from right to left
   * onPick   called with the day that was clicked
   */
  function lines(box, { series, highest, shade, day, names, rtl, onPick }) {
    const count = series[0].values.length;
    const width = Math.max(300, box.clientWidth);
    const span = width - EDGE.axis - EDGE.end;
    const gap = span / Math.max(1, count - 1);
    const step = stepFor(highest);
    const top = Math.max(step, Math.ceil(highest / step) * step);
    const x = (d) => (rtl ? width - EDGE.axis - d * gap : EDGE.axis + d * gap);
    const y = (v) => HEIGHT - EDGE.bottom - (v / top) * (HEIGHT - EDGE.top - EDGE.bottom);

    const parts = [];
    if (shade) {
      const [from, to] = shade.map(x);
      const left = Math.min(from, to) - gap / 2;
      const size = { x: left, y: EDGE.top, width: Math.abs(to - from) + gap, height: y(0) - EDGE.top };
      parts.push(svg("rect", { ...size, fill: "var(--ink)", opacity: 0.07 }));
    }
    for (let v = 0; v <= top; v += step) {
      const [from, to] = [x(0), rtl ? EDGE.end : width - EDGE.end];
      const label = {
        x: rtl ? from + 8 : from - 8,
        y: y(v) + 4,
        "text-anchor": rtl ? "start" : "end",
        direction: "ltr",
      };
      parts.push(svg("line", { x1: from, x2: to, y1: y(v), y2: y(v), stroke: "var(--line)" }));
      parts.push(svg("text", label, v ? v / 1000 + "K" : "0"));
    }
    for (let d = 0; d < count; d += 7) parts.push(svg("text", { x: x(d), y: HEIGHT - 6 }, names.week(d / 7 + 1)));
    // A mistyped number can be a hundred times too large. The line then leaves the chart at the top.
    parts.push(
      svg("clipPath", { id: "plot" }, svg("rect", { y: EDGE.top - 4, width, height: y(0) - EDGE.top + 8 })),
      ...series.map((s) =>
        svg("polyline", {
          points: s.values.map((v, d) => `${x(d).toFixed(1)},${y(v).toFixed(1)}`).join(" "),
          class: "stroke",
          stroke: s.colour,
          "clip-path": "url(#plot)",
        }),
      ),
    );
    const cross = svg("line", { y1: EDGE.top, y2: y(0), stroke: "var(--soft)", visibility: "hidden" });
    parts.push(cross);

    const tip = document.getElementById("tip");
    const within = (d) => Math.max(0, Math.min(count - 1, d));
    let current = day;
    const point = (d) => {
      current = within(d);
      for (const end of ["x1", "x2"]) cross.setAttribute(end, x(current));
      cross.setAttribute("visibility", "visible");
      tip.replaceChildren(
        el("div", {}, names.day(current)),
        ...series.map((s) =>
          el(
            "div",
            {},
            el("i", { style: `background:${s.colour}` }),
            el("b", {}, number(s.values[current])),
            ` ${s.name}`,
          ),
        ),
      );
      tip.hidden = false;
      const place = chart.getBoundingClientRect();
      const at = place.left + (x(current) / width) * place.width;
      const left = at > innerWidth / 2 ? at - tip.offsetWidth - 14 : at + 14;
      tip.style.top = `${place.top + scrollY + 14}px`;
      tip.style.left = `${Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, left))}px`;
    };
    const leave = () => {
      cross.setAttribute("visibility", "hidden");
      tip.hidden = true;
    };
    const pick = (d) => {
      leave();
      onPick(within(d));
    };
    const nearest = (event) => {
      const place = chart.getBoundingClientRect();
      const p = ((event.clientX - place.left) / place.width) * width;
      return Math.round((rtl ? width - EDGE.axis - p : p - EDGE.axis) / gap);
    };
    const keys = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 };
    const chart = svg(
      "svg",
      {
        viewBox: `0 0 ${width} ${HEIGHT}`,
        tabindex: 0,
        role: "img",
        "aria-label": names.title,
        onpointermove: (event) => point(nearest(event)),
        onpointerleave: leave,
        onblur: leave,
        onclick: (event) => pick(nearest(event)),
        onkeydown: (event) => {
          if (event.key === "Enter") pick(current);
          if (!keys[event.key]) return;
          event.preventDefault();
          point(current + keys[event.key]);
        },
      },
      ...parts,
    );
    return chart;
  }

  root.QidraChart = { lines };
})(self);

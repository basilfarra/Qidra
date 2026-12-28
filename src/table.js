/*
 * Turns text copied from a spreadsheet into a table of numbers, and back into text.
 *
 * It reads ٠١٢٣ and 0123, thousands separators and decimals. Columns of words and dates
 * are left out. The first of them names the rows.
 */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make();
  else root.QidraTable = make();
})(typeof self !== "undefined" ? self : this, function () {
  const western = (text) =>
    text
      .replace(/[\u0660-\u0669]/g, (c) => c.charCodeAt(0) - 0x0660)
      .replace(/[\u06f0-\u06f9]/g, (c) => c.charCodeAt(0) - 0x06f0)
      .replace(/\u066b/g, ".")
      .replace(/\u066c/g, ",");

  /** The number in a cell, or null when it holds none. */
  function number(text) {
    let s = western(text).replace(/\s/g, "");
    if (/^\(.+\)$/.test(s)) s = "-" + s.slice(1, -1);
    if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
    else if (/^[-+]?\d+,\d+$/.test(s)) s = s.replace(",", ".");
    return /^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(s) ? Number(s) : null;
  }

  /** Splits the text into cells. A cell in quotation marks may hold the separator or a line break. */
  function split(text) {
    const separator = text.includes("\t") ? "\t" : text.includes(";") ? ";" : ",";
    const rows = [[""]];
    let quoted = false;
    const s = text.replace(/\r\n?/g, "\n");
    for (let n = 0; n < s.length; n++) {
      const c = s[n];
      const row = rows[rows.length - 1];
      if (quoted) {
        if (c !== '"') row[row.length - 1] += c;
        else if (s[n + 1] === '"') row[row.length - 1] += s[n++];
        else quoted = false;
      } else if (c === '"' && row[row.length - 1] === "") quoted = true;
      else if (c === separator) row.push("");
      else if (c === "\n") rows.push([""]);
      else row[row.length - 1] += c;
    }
    const full = rows.filter((row) => row.some((cell) => cell.trim() !== ""));
    const width = Math.max(0, ...full.map((row) => row.length));
    return full.map((row) => [...row, ...Array(width - row.length).fill("")].map((cell) => cell.trim()));
  }

  /** 1, 2, 3, ... are the numbers of the rows. They count nothing. */
  const counts = (list) =>
    list.length > 3 && Number.isInteger(list[0]) && list.every((x, n) => !n || x === list[n - 1] + 1);

  /**
   * Reads pasted text. Returns { cells, first, columns, names, labels, rows, decimals }:
   * `rows` are the numbers, `columns` says where each of them stands in `cells`, and
   * `first` is the first row of `cells` that is not a heading.
   */
  function read(text) {
    const cells = split(text);
    const width = cells.length ? cells[0].length : 0;
    const share = (row) => row.filter((cell) => number(cell) !== null).length / (row.filter(Boolean).length || 1);
    let first = 0;
    while (
      first < Math.min(3, cells.length - 1) &&
      share(cells[first]) < 0.34 &&
      share(cells[first + 1]) >= share(cells[first])
    )
      first++;
    const body = cells.slice(first);
    const column = (c) => body.map((row) => row[c]).filter(Boolean);
    const isNumeric = (c) => {
      const values = column(c).map(number);
      const numbers = values.filter((x) => x !== null);
      return numbers.length >= 3 && numbers.length >= 0.6 * values.length && !counts(numbers);
    };
    const all = Array.from({ length: width }, (_, c) => c);
    const columns = all.filter(isNumeric);
    const names = all.filter((c) => !columns.includes(c) && column(c).length >= body.length / 2);
    const word = names.find((c) => column(c).some((cell) => number(cell) === null)) ?? names[0];
    const heading = (c) => (first ? cells[first - 1][c] : "") || "";
    const rows = body.map((row) => columns.map((c) => number(row[c])));
    const places = (cell) => (number(cell) === null ? 0 : (String(number(cell)).split(".")[1] || "").length);
    return {
      cells,
      first,
      columns,
      names: columns.map((c, n) => heading(c) || String(n + 1)),
      labels: body.map((row, n) => (word === undefined ? "" : row[word]) || String(n + 1)),
      rows,
      decimals: Math.min(3, Math.max(0, ...body.flatMap((row) => columns.map((c) => places(row[c]))))),
    };
  }

  /** The table as text for a spreadsheet, with `rows` in place of the numbers that were pasted. */
  function write({ cells, first, columns }, rows) {
    const out = cells.map((row) => row.slice());
    rows.forEach((row, d) =>
      row.forEach((value, i) => {
        const cell = out[first + d][columns[i]];
        if (value !== number(cell)) out[first + d][columns[i]] = value === null ? "" : String(value);
      }),
    );
    const quote = (cell) => (/[\t\n"]/.test(cell) ? '"' + cell.replace(/"/g, '""') + '"' : cell);
    return out.map((row) => row.map(quote).join("\t")).join("\n");
  }

  return { number, read, write };
});

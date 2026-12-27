/* Small helpers for building the page. */
(function (root) {
  function build(node, attributes, children) {
    for (const [name, value] of Object.entries(attributes)) {
      if (value === null || value === undefined || value === false) continue;
      if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
      else node.setAttribute(name, value === true ? "" : value);
    }
    node.append(...children.filter((child) => child !== null && child !== undefined));
    return node;
  }

  /** el("p", { class: "note" }, "text", child, ...). An attribute that starts with "on" is a listener. */
  const el = (tag, attributes = {}, ...children) => build(document.createElement(tag), attributes, children);
  const svg = (tag, attributes = {}, ...children) =>
    build(document.createElementNS("http://www.w3.org/2000/svg", tag), attributes, children);

  /** Fills a box again and leaves the keyboard where it was. */
  function show(id, ...children) {
    const box = document.getElementById(id);
    const stops = () => [...box.querySelectorAll("button, input, select, [tabindex]")];
    const spot = stops().indexOf(document.activeElement);
    box.replaceChildren(...children.filter(Boolean));
    const again = spot >= 0 && stops()[spot];
    if (again) again.focus({ preventScroll: true });
  }

  const button = (text, onclick, attributes = {}) => el("button", { type: "button", onclick, ...attributes }, text);
  const number = (value) => Math.round(value).toLocaleString("en-US");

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

  root.QidraDom = { el, svg, show, button, number, copyText };
})(self);

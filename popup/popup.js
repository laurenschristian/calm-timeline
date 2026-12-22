const { groups, links, defaults, clean } = globalThis.Calm;
const $ = (id) => document.getElementById(id);
let state = { ...defaults };

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

const save = async (patch) => {
  Object.assign(state, patch);
  $("groups").classList.toggle("off", !state.enabled);
  await chrome.storage.local.set(patch);
  setTimeout(showStatus, 150);
};

const text = (item) => {
  const span = el("span", { textContent: item.label });
  if (item.hint) span.append(el("span", { className: "hint", textContent: item.hint }));
  return span;
};

const toggle = (item, className) => {
  const input = el("input", { type: "checkbox", id: item.id, className, checked: state[item.id] });
  input.addEventListener("change", () => save({ [item.id]: input.checked }));
  return input;
};

const row = (item) => {
  if (item.type === "range") {
    const value = el("span", { className: "value", textContent: state[item.id] + item.unit });
    const input = el("input", { type: "range", id: item.id, min: item.min, max: item.max, step: item.step });
    input.value = state[item.id];
    input.addEventListener("input", () => {
      value.textContent = input.value + item.unit;
      save({ [item.id]: Number(input.value) });
    });
    return el("label", { className: "range" }, el("span", { className: "row" }, text(item), value), input);
  }
  if (item.type === "choice") {
    const choice = el("div", { className: "choice", role: "radiogroup", ariaLabel: item.label });
    for (const option of item.options) {
      const input = el("input", { type: "radio", name: item.id, value: option, checked: state[item.id] === option });
      input.addEventListener("change", () => save({ [item.id]: option }));
      choice.append(el("label", {}, input, el("span", { textContent: option })));
    }
    return el("div", { className: "row" }, text(item), choice);
  }
  return el("label", { className: "row" }, text(item), toggle(item, "switch"));
};

const sideLinks = () => {
  const known = links.map(([key]) => key);
  const all = [...links, ...state.removed.filter((key) => !known.includes(key)).map((key) => [key, key])];
  const chips = all.map(([key, label]) => {
    const input = el("input", { type: "checkbox", checked: !state.removed.includes(key) });
    input.addEventListener("change", () =>
      save({ removed: input.checked ? state.removed.filter((k) => k !== key) : [...state.removed, key] }),
    );
    return el("label", {}, input, el("span", { textContent: label }));
  });
  return [el("p", { className: "chips-label", textContent: "Side links to show" }), el("div", { className: "chips" }, ...chips)];
};

const render = () => {
  const open = new Set([...document.querySelectorAll("details[open]")].map((d) => d.id));
  const first = !$("groups").childElementCount;
  $("enabled").checked = state.enabled;
  $("groups").classList.toggle("off", !state.enabled);
  $("groups").replaceChildren(
    ...groups.map((group) => {
      const rows = el("div", { className: "rows" }, ...group.items.map(row));
      if (group.links) rows.append(...sideLinks());
      const isOpen = first ? !!group.open : open.has(group.title);
      return el("details", { id: group.title, open: isOpen }, el("summary", { textContent: group.title }), rows);
    }),
    customCss(open.has("css")),
  );
};

const customCss = (open) => {
  const area = el("textarea", { value: state.customCss, spellcheck: false, ariaLabel: "Custom CSS" });
  area.addEventListener("input", () => save({ customCss: area.value }));
  return el("details", { id: "css", open }, el("summary", { textContent: "Custom CSS" }), el("div", { className: "rows" }, area));
};

const showStatus = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const report = tab && (await chrome.tabs.sendMessage(tab.id, "status").catch(() => null));
  $("status").textContent = !report
    ? "Open x.com, or reload its tab, to see changes"
    : !state.enabled
      ? "Paused"
      : !report.known
        ? "X changed its layout. Some options may not work."
        : report.ads
          ? `Active. Ads hidden on this page: ${report.ads}`
          : "Active on this tab";
};

$("enabled").addEventListener("change", (e) => save({ enabled: e.target.checked }));

$("reset").addEventListener("click", async () => {
  if (!confirm("Reset all settings, including custom CSS?")) return;
  state = { ...defaults };
  await save(state);
  render();
});

$("export").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }));
  el("a", { href: url, download: "calm-timeline.json" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$("import").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", async (e) => {
  try {
    await save(clean(JSON.parse(await e.target.files[0].text())));
    render();
  } catch {
    $("status").textContent = "That file is not a Calm Timeline export";
  }
  e.target.value = "";
});

chrome.storage.local.get(null).then((stored) => {
  state = { ...defaults, ...clean(stored) };
  render();
  showStatus();
});

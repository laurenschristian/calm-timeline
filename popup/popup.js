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
  document.body.classList.toggle("off", !state.enabled);
  preview();
  await chrome.storage.local.set(patch);
  setTimeout(showStatus, 150);
};

const text = (item) => {
  const span = el("span", { textContent: item.label });
  if (item.hint) span.append(el("span", { className: "hint", textContent: item.hint }));
  return span;
};

// The lowest step of an "off at min" slider means off, stored as 0.
const read = (input, item) => (item.offAtMin && Number(input.value) === item.min ? 0 : Number(input.value));
const shown = (value, item) => (item.offAtMin && value === 0 ? "Browser default" : value + item.unit);

const toggle = (item, className) => {
  const input = el("input", { type: "checkbox", id: item.id, className, checked: state[item.id] });
  input.addEventListener("change", () => save({ [item.id]: input.checked }));
  return input;
};

const row = (item) => {
  if (item.type === "range") {
    const value = el("span", { className: "value", textContent: shown(state[item.id], item) });
    const input = el("input", { type: "range", id: item.id, min: item.min, max: item.max, step: item.step });
    input.value = state[item.id];
    input.addEventListener("input", () => {
      value.textContent = shown(read(input, item), item);
      if (item.id !== "zoom") save({ [item.id]: Number(input.value) });
    });
    // Zoom moves the page under the user, so it waits until the slider is released.
    if (item.id === "zoom") input.addEventListener("change", () => save({ zoom: read(input, item) }));
    return el("label", { className: "range" }, el("span", { className: "row" }, text(item), value), input);
  }
  if (item.type === "choice") {
    const choice = el("div", { className: "choice", role: "radiogroup", ariaLabel: item.label });
    for (const option of item.options) {
      const input = el("input", { type: "radio", name: item.id, value: option, checked: state[item.id] === option });
      input.addEventListener("change", () => save({ [item.id]: option }));
      choice.append(el("label", {}, input, el("span", { textContent: option.replace("-", " ") })));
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

const customCss = () => {
  const area = el("textarea", { value: state.customCss, spellcheck: false, placeholder: "main { font-size: 17px }", ariaLabel: "Custom CSS" });
  area.addEventListener("input", () => save({ customCss: area.value }));
  return [el("p", { className: "chips-label", textContent: "Custom CSS" }), area];
};

let active = localStorage.tab ?? groups[0].title;

const select = (title) => {
  active = localStorage.tab = title;
  render();
};

const preview = () => {
  const { enabled, center, labels } = state;
  const on = (id) => enabled && state[id];
  const box = $("preview");
  box.classList.toggle("center", enabled && center);
  box.classList.toggle("wide-rail", !enabled || labels === "always");
  box.classList.toggle("rail-middle", on("nav-center"));
  box.classList.toggle("no-side", on("hide-sidebar") && !state["keep-trends"]);
  box.classList.toggle("no-lines", on("hide-post-borders"));
  box.classList.toggle("no-tabs", on("hide-tabs"));
  box.classList.toggle("zen", on("zen"));
  box.style.setProperty("--column", (enabled && center ? state.width : 600) / 1500);
  box.querySelector(".rail").replaceChildren(
    ...links.slice(0, 9).filter(([key]) => !enabled || !state.removed.includes(key)).map(() => el("b")),
  );
  box.querySelector(".column").replaceChildren(...Array.from({ length: 5 }, () => el("b")));
};

const render = () => {
  $("enabled").checked = state.enabled;
  document.body.classList.toggle("off", !state.enabled);
  $("tabs").replaceChildren(
    ...groups.map(({ title }) => {
      const tab = el("button", { type: "button", role: "tab", textContent: title, ariaSelected: String(title === active) });
      tab.addEventListener("click", () => {
        select(title);
        $("tabs").querySelector('[aria-selected="true"]').focus();
      });
      return tab;
    }),
  );
  const group = groups.find((g) => g.title === active) ?? groups[0];
  $("panel").replaceChildren(...group.items.map(row), ...(group.links ? sideLinks() : []), ...(group.title === "Page" ? customCss() : []));
  preview();
};

$("tabs").addEventListener("keydown", (e) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!step) return;
  const at = groups.findIndex((g) => g.title === active);
  select(groups[(at + step + groups.length) % groups.length].title);
  $("tabs").querySelector('[aria-selected="true"]').focus();
});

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

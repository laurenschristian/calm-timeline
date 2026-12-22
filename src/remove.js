// Hover an item at the side of the page to get a remove button.
(() => {
  const { getState, itemKey } = globalThis.Calm;

  const TARGETS = [
    ["[data-rail-overflow] nav > :is(a, button)", (el) => ({ removed: [...getState().removed, itemKey(el)] })],
    ["#sidebar-compose-post", () => ({ "hide-post-button": true })],
    ["div:has(> [data-rail-overflow]) > :first-child a", () => ({ "hide-logo": true })],
    ['main ~ aside form[role="search"]', () => ({ "hide-search": true })],
  ];

  const host = document.createElement("calm-remove");
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = `
    <style>
      :host { all: initial; }
      button { font: 600 13px/1 system-ui, sans-serif; color: #fff; border: 0; cursor: pointer; }
      button:focus-visible { outline: 2px solid #fff; outline-offset: -3px; }
      #x { position: fixed; z-index: 2147483647; width: 18px; height: 18px; padding: 0; background: #1e3a8a; }
      #x:hover { background: #b42318; }
      #toast { position: fixed; z-index: 2147483647; left: 16px; bottom: 16px; display: flex; align-items: center; gap: 14px;
        padding: 10px 14px; background: #1e3a8a; color: #fff; font: 13px/1.4 system-ui, sans-serif; }
      #undo { padding: 6px 10px; background: #fff; color: #1e3a8a; }
      [hidden] { display: none !important; }
    </style>
    <button id="x" type="button" hidden>\u00d7</button>
    <div id="toast" role="status" hidden><span></span><button id="undo" type="button">Undo</button></div>`;
  const x = shadow.getElementById("x");
  const toast = shadow.getElementById("toast");

  let current = null;
  let undo = null;
  let timer;

  const nameOf = (el) => (el.getAttribute("aria-label") ?? "Item").replace(/\s*\(.*\)$/, "");
  const hide = () => {
    current = null;
    x.hidden = true;
  };

  addEventListener(
    "pointerover",
    (e) => {
      if (e.target === host) return;
      const { enabled, "remove-buttons": on } = getState();
      const match = enabled && on && TARGETS.map(([s, patch]) => [e.target.closest?.(s), patch]).find(([el]) => el);
      if (!match) return hide();
      const [el, patch] = match;
      if (!host.isConnected) document.documentElement.append(host);
      const box = el.getBoundingClientRect();
      current = { el, patch };
      x.setAttribute("aria-label", `Remove ${nameOf(el)}`);
      x.title = `Remove ${nameOf(el)}`;
      x.style.left = `${Math.max(0, box.left - 6)}px`;
      x.style.top = `${Math.max(0, box.top)}px`;
      x.hidden = false;
    },
    { passive: true },
  );
  addEventListener("scroll", hide, { passive: true });

  x.addEventListener("click", async () => {
    if (!current) return;
    const patch = current.patch(current.el);
    const state = getState();
    undo = Object.fromEntries(Object.keys(patch).map((id) => [id, state[id]]));
    toast.firstElementChild.textContent = `${nameOf(current.el)} removed`;
    hide();
    await chrome.storage.local.set(patch);
    toast.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => (toast.hidden = true), 6000);
  });

  shadow.getElementById("undo").addEventListener("click", () => {
    toast.hidden = true;
    if (undo) chrome.storage.local.set(undo);
    undo = null;
  });
})();

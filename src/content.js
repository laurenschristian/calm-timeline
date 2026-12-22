(() => {
  const { defaults, clean, tokens, removedCss } = globalThis.Calm;
  const root = document.documentElement;
  let state = { ...defaults, enabled: false };

  globalThis.Calm.getState = () => state;

  const AD =
    'main li[data-index]:is(:has([id$="-promoted"]), :has(article div > a:not([href*="/status/"]) + button[data-slot="xds-menu-trigger"]))';
  const LAYOUT = "[data-rail-overflow] nav";

  const setAttr = (name, value) => {
    if (root.getAttribute(name) !== value) root.setAttribute(name, value);
  };

  const apply = () => {
    setAttr("data-calm", tokens(state));
    setAttr("data-calm-page", location.pathname === "/home" ? "home" : "other");
    const width = `${state.width}px`;
    if (root.style.getPropertyValue("--calm-width") !== width) root.style.setProperty("--calm-width", width);
  };

  const applyStyles = () => {
    let style = document.getElementById("calm-custom");
    const css = state.enabled ? [removedCss(state.removed), state.customCss].filter(Boolean).join("\n") : "";
    if (!css) return style?.remove();
    if (!style) {
      style = Object.assign(document.createElement("style"), { id: "calm-custom" });
      (document.head ?? root).append(style);
    }
    if (style.textContent !== css) style.textContent = css;
  };

  // X ignores clicks until it is ready, so retry until the chosen timeline is active.
  // A real click or key press by the user ends this: their choice wins.
  let tries = 0;
  let startDone = false;
  const openStart = () => {
    if (startDone || !state.enabled || location.pathname !== "/home") return;
    const tab = document.querySelector(`main header [data-pinned-timeline="${state.start}"]`);
    if (tab?.getAttribute("aria-selected") === "true" || tries >= 20) {
      startDone = true;
      return;
    }
    if (tab) {
      tries++;
      tab.click();
    }
    setTimeout(openStart, 400);
  };
  for (const type of ["pointerdown", "keydown"]) {
    addEventListener(type, (e) => (startDone ||= e.isTrusted), { capture: true, passive: true });
  }

  // X restores its own title at once, so a rewrite loops forever. The browser shows the first <title>,
  // so ours goes in front and X keeps full control of its own.
  let ours = null;
  const cleanTitle = () => {
    const theirs = [...document.querySelectorAll("head > title")].find((t) => t !== ours);
    if (!state.enabled || !state["hide-title-count"] || !theirs) return void (ours = ours?.remove());
    ours ??= document.createElement("title");
    const text = theirs.textContent.replace(/^\(\d+\+?\) /, "");
    if (ours.textContent !== text) ours.textContent = text;
    if (document.querySelector("head > title") !== ours) document.head.prepend(ours);
  };

  let queued = false;
  const tick = () => {
    if (queued) return;
    queued = true;
    setTimeout(() => {
      queued = false;
      apply();
      cleanTitle();
    }, 100);
  };

  const refresh = () => {
    apply();
    applyStyles();
    tick();
  };

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    for (const [id, { newValue }] of Object.entries(changes)) {
      Object.assign(state, newValue === undefined ? { [id]: defaults[id] } : clean({ [id]: newValue }));
    }
    refresh();
    if (("zoom" in changes || "enabled" in changes) && !document.hidden) chrome.runtime.sendMessage("zoom").catch(() => {});
  });

  chrome.runtime.onMessage.addListener((message, _sender, reply) => {
    if (message !== "status") return;
    reply({ known: !!document.querySelector(LAYOUT), ads: state["hide-ads"] ? document.querySelectorAll(AD).length : 0 });
  });

  chrome.storage.local.get(null).then((stored) => {
    state = { ...defaults, ...clean(stored) };
    refresh();
    chrome.runtime.sendMessage("zoom").catch(() => {});
    openStart();
    new MutationObserver(tick).observe(root, { childList: true, subtree: true });
  });
})();

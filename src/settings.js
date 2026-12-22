// Shared by the content script and the popup. A boolean that is on becomes a token in <html data-calm>.
(() => {
  // Side links by path. Profile and More have no fixed path, so they get a name.
  const links = [
    ["/home", "Home"],
    ["/explore", "Explore"],
    ["/notifications", "Notifications"],
    ["/i/chat", "Chat"],
    ["/i/calls", "Calls"],
    ["/i/grok", "Grok"],
    ["/i/money", "Money"],
    ["/i/history", "History"],
    ["/i/jf/creators/studio", "Creator Studio"],
    ["/compose/articles", "Articles"],
    ["/i/premium_sign_up", "Premium"],
    ["/follower_requests", "Follower requests"],
    ["profile", "Profile"],
    ["more", "More"],
  ];

  const PROFILE = 'a:has(svg[data-icon="icon-person"]):not([href="/follower_requests"])';
  const itemKey = (el) => (el.matches("button") ? "more" : el.matches(PROFILE) ? "profile" : el.getAttribute("href"));
  const validKey = (key) => typeof key === "string" && /^(profile|more|\/[\w/-]+)$/.test(key);
  const removedCss = (keys) =>
    keys
      .map((key) => (key === "profile" ? PROFILE : key === "more" ? "button" : `a[href="${key}"]`))
      .map((selector) => `[data-rail-overflow] nav > ${selector} { display: none !important; }`)
      .join("\n");

  const groups = [
    {
      title: "Timeline",
      items: [
        { id: "center", label: "Center the timeline", value: true },
        { id: "width", label: "Timeline width", type: "range", min: 600, max: 1000, step: 50, unit: "px", value: 700 },
        { id: "start", label: "Open on", type: "choice", options: ["for-you", "following"], value: "following" },
        { id: "hide-ads", label: "Hide ads", value: true },
        { id: "hide-suggestions", label: "Hide follow and topic suggestions", value: true },
        { id: "hide-tabs", label: "Hide timeline tabs", value: false },
        { id: "unstick-header", label: "Let the header scroll away", value: false },
        { id: "hide-column-borders", label: "Hide column borders", value: false },
        { id: "hide-post-borders", label: "Hide lines between posts", value: false },
        { id: "zen", label: "Zen writer", hint: "Home shows only the composer", value: false },
      ],
    },
    {
      title: "Filter",
      items: [
        { id: "no-reposts", label: "Hide reposts", hint: "On Home", value: false },
        { id: "no-replies", label: "Hide replies", hint: "On Home", value: false },
        { id: "no-videos", label: "Hide posts with video or GIF", hint: "On Home, quoted posts too", value: false },
        {
          id: "mutedWords",
          label: "Mute words",
          hint: "One per line. Matches names and quoted posts. End with * to match longer words.",
          type: "text",
          placeholder: "crypto\nworld cup\n@someone\npolitic*",
          value: "",
        },
      ],
    },
    {
      title: "Posts",
      items: [
        { id: "hide-views", label: "Hide view counts", value: true },
        { id: "hide-replies", label: "Hide reply counts", value: false },
        { id: "hide-reposts", label: "Hide repost counts", value: false },
        { id: "hide-likes", label: "Hide like counts", value: false },
        { id: "hide-grok-posts", label: "Hide the Grok button", value: true },
        { id: "hide-follows", label: "Hide follower counts", value: false },
      ],
    },
    {
      title: "Sidebar",
      items: [
        { id: "hide-sidebar", label: "Hide the sidebar", value: true },
        { id: "keep-trends", label: "Keep trends", hint: "Needs a window of 1265 px or more", value: false },
        { id: "hide-search", label: "Hide search", value: false },
      ],
    },
    {
      title: "Links",
      items: [
        { id: "labels", label: "Labels", type: "choice", options: ["always", "hover", "never"], value: "hover" },
        { id: "nav-center", label: "Center vertically", value: true },
        { id: "remove-buttons", label: "Remove buttons on hover", hint: "Point at a side item, then click the ×", value: true },
        { id: "hide-logo", label: "Hide the X logo", value: false },
        { id: "hide-badges", label: "Hide unread badges", value: false },
        { id: "hide-post-button", label: "Hide the Post button", value: false },
      ],
      links: true,
    },
    {
      title: "Page",
      items: [
        { id: "zoom", label: "Page zoom", type: "range", min: 75, max: 300, step: 25, unit: "%", offAtMin: true, value: 0 },
        { id: "hide-grok-dock", label: "Hide the Grok launcher", value: true },
        { id: "hide-chat-dock", label: "Hide the chat launcher", value: true },
        { id: "hide-title-count", label: "Hide the count in the tab title", value: false },
        { id: "customCss", label: "Custom CSS", type: "text", code: true, placeholder: "main { font-size: 17px }", value: "" },
      ],
    },
  ];

  const items = groups.flatMap((g) => g.items);
  const defaults = { enabled: true, removed: [], ...Object.fromEntries(items.map((i) => [i.id, i.value])) };

  const valid = (id, value) => {
    if (id === "enabled") return typeof value === "boolean";
    if (id === "removed") return Array.isArray(value) && value.every(validKey);
    const item = items.find((i) => i.id === id);
    if (!item) return false;
    if (item.offAtMin && value === 0) return true;
    if (item.type === "range") return Number.isFinite(value) && value >= item.min && value <= item.max;
    if (item.type === "text") return typeof value === "string";
    if (item.type === "choice") return item.options.includes(value);
    return typeof value === "boolean";
  };

  const clean = (raw) => Object.fromEntries(Object.entries(raw ?? {}).filter(([id, value]) => valid(id, value)));

  // Whole words, any case. JavaScript's \\b only knows ASCII, so the edges use Unicode letters and digits.
  const wordFilter = (text) => {
    const words = text.normalize("NFC").split("\n").map((w) => w.trim().replace(/\s+/g, " ")).filter((w) => /[^\s*]/.test(w));
    if (!words.length) return null;
    const patterns = words.map((word) => {
      const open = word.endsWith("*");
      const body = word.replace(/\*+$/, "").replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
      return open ? body : `${body}(?![\\p{L}\\p{N}_])`;
    });
    return new RegExp(`(?<![\\p{L}\\p{N}_])(?:${patterns.join("|")})`, "iu");
  };

  const tokens = (s) =>
    s.enabled ? ["on", ...items.filter((i) => s[i.id] === true).map((i) => i.id), `labels-${s.labels}`].join(" ") : "";

  globalThis.Calm = { groups, links, defaults, clean, tokens, itemKey, removedCss, wordFilter };
})();

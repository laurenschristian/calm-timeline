// Shared by the content script and the popup. A boolean that is on becomes a token in <html data-calm>.
(() => {
  const nav = (id, label) => ({ id, label, type: "chip", value: false });

  const groups = [
    {
      title: "Timeline",
      open: true,
      items: [
        { id: "center", label: "Center the timeline", value: true },
        { id: "width", label: "Timeline width", type: "range", min: 600, max: 1000, step: 50, unit: "px", value: 700 },
        { id: "following", label: "Open on Following", value: true },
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
      title: "Posts",
      open: true,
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
      title: "Right sidebar",
      items: [
        { id: "hide-sidebar", label: "Hide the sidebar", value: true },
        { id: "keep-trends", label: "Keep trends", hint: "Needs a window of 1265 px or more", value: false },
        { id: "hide-search", label: "Hide search", value: false },
      ],
    },
    {
      title: "Navigation",
      items: [
        { id: "labels", label: "Labels", type: "choice", options: ["always", "hover", "never"], value: "hover" },
        { id: "nav-center", label: "Center vertically", value: false },
        { id: "hide-logo", label: "Hide the X logo", value: false },
        { id: "hide-badges", label: "Hide unread badges", value: false },
        { id: "hide-post-button", label: "Hide the Post button", value: false },
      ],
      chipsLabel: "Hide these links",
      chips: [
        nav("nav-home", "Home"),
        nav("nav-explore", "Explore"),
        nav("nav-notifications", "Notifications"),
        nav("nav-chat", "Chat"),
        nav("nav-grok", "Grok"),
        nav("nav-premium", "Premium"),
        nav("nav-bookmarks", "History and bookmarks"),
        nav("nav-calls", "Calls"),
        nav("nav-money", "Money"),
        nav("nav-articles", "Articles"),
        nav("nav-studio", "Creator Studio"),
        nav("nav-profile", "Profile"),
      ],
    },
    {
      title: "Page",
      items: [
        { id: "hide-grok-dock", label: "Hide the Grok launcher", value: true },
        { id: "hide-chat-dock", label: "Hide the chat launcher", value: true },
        { id: "hide-title-count", label: "Hide the count in the tab title", value: false },
      ],
    },
  ];

  const items = groups.flatMap((g) => [...g.items, ...(g.chips ?? [])]);
  const defaults = { enabled: true, customCss: "", ...Object.fromEntries(items.map((i) => [i.id, i.value])) };

  const valid = (id, value) => {
    if (id === "enabled") return typeof value === "boolean";
    if (id === "customCss") return typeof value === "string";
    const item = items.find((i) => i.id === id);
    if (!item) return false;
    if (item.type === "range") return Number.isFinite(value) && value >= item.min && value <= item.max;
    if (item.type === "choice") return item.options.includes(value);
    return typeof value === "boolean";
  };

  const clean = (raw) => Object.fromEntries(Object.entries(raw ?? {}).filter(([id, value]) => valid(id, value)));

  const tokens = (s) =>
    s.enabled ? ["on", ...items.filter((i) => s[i.id] === true).map((i) => i.id), `labels-${s.labels}`].join(" ") : "";

  globalThis.Calm = { groups, items, defaults, clean, tokens };
})();

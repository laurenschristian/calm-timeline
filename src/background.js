chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "toggle") return;
  const { enabled = true } = await chrome.storage.local.get("enabled");
  await chrome.storage.local.set({ enabled: !enabled });
});

// The browser keeps zoom per site. Set it once per change, so Ctrl and +/- still work afterwards.
const applyZoom = async (tabId) => {
  const { zoom = 0, enabled = true, appliedZoom = 0 } = await chrome.storage.local.get(["zoom", "enabled", "appliedZoom"]);
  const wanted = enabled ? zoom : 0;
  if (wanted === appliedZoom) return;
  await chrome.tabs.setZoom(tabId, wanted / 100);
  await chrome.storage.local.set({ appliedZoom: wanted });
};

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message === "zoom" && sender.tab) applyZoom(sender.tab.id);
});

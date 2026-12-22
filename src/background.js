chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "toggle") return;
  const { enabled = true } = await chrome.storage.local.get("enabled");
  await chrome.storage.local.set({ enabled: !enabled });
});

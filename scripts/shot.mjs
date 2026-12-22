import { chromium } from "playwright-core";
const root = process.cwd();
const context = await chromium.launchPersistentContext("", {
  executablePath: process.env.CHROMIUM,
  channel: process.env.CHROMIUM ? undefined : "chromium",
  colorScheme: process.argv[2] ?? "dark",
  deviceScaleFactor: 2,
  viewport: { width: 360, height: 600 },
  args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`],
});
const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
const page = await context.newPage();
await page.goto(worker.url().replace("src/background.js", "popup/popup.html"));
await page.waitForTimeout(300);
await page.evaluate(() => (document.getElementById("status").textContent = "Active on this tab"));
if (process.argv[4]) await page.evaluate(() => { document.querySelectorAll("details").forEach((d) => (d.open = d.id === "Navigation")); });
await page.waitForTimeout(200);
await page.screenshot({ path: process.argv[3] ?? "popup.png" });
await context.close();

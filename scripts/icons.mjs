import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
const svg = readFileSync("icons/icon.svg", "utf8");
const browser = await chromium.launch({ channel: "chromium", executablePath: process.env.CHROMIUM });
for (const size of [16, 32, 48, 128]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({ path: `icons/${size}.png`, omitBackground: true });
}
await browser.close();

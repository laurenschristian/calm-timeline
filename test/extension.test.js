import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("..", import.meta.url));
const fixture = readFileSync(new URL("fixture.html", import.meta.url), "utf8");
let context, worker, page, defaults;

const set = async (patch) => {
  await worker.evaluate((p) => chrome.storage.local.set(p), patch);
  await page.waitForTimeout(250);
};
const visible = (selector) => page.locator(selector).first().isVisible();
const height = (selector) => page.locator(selector).evaluate((e) => e.offsetHeight);

before(async () => {
  context = await chromium.launchPersistentContext("", {
    executablePath: process.env.CHROMIUM,
    channel: process.env.CHROMIUM ? undefined : "chromium",
    viewport: { width: 1500, height: 900 },
    args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`],
  });
  await context.route("https://x.com/**", (route) => route.fulfill({ contentType: "text/html; charset=utf-8", body: fixture }));
  worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  const popup = await context.newPage();
  await popup.goto(worker.url().replace("src/background.js", "popup/popup.html"));
  defaults = await popup.evaluate(() => globalThis.Calm.defaults);
  await popup.close();
  page = await context.newPage();
});

beforeEach(async () => {
  await worker.evaluate((d) => chrome.storage.local.set(d), defaults);
  await page.goto("https://x.com/home");
  await page.waitForTimeout(300);
});

after(() => context?.close());

test("defaults hide ads and clutter but keep posts", async () => {
  assert.equal(await height("#ad-label"), 1);
  assert.equal(await height("#ad-link"), 1);
  assert.equal(await height("#who"), 1);
  assert.ok((await height("#post")) > 20);
  for (const s of ["#views", "#grok-post", "#trends", "#upsell", "#grok-dock", "#chat-dock"]) assert.equal(await visible(s), false, s);
  assert.equal(await visible("form[role=search]"), true);
});

test("Following opens once X is ready, and the user can switch back", async () => {
  const following = page.locator('[data-pinned-timeline="following"][aria-selected="true"]');
  await following.waitFor({ timeout: 4000 });
  await page.waitForTimeout(500);
  await page.click('[data-pinned-timeline="for-you"]');
  await page.waitForTimeout(1000);
  assert.equal(await following.count(), 0);
});

test("For you stays open when it is the chosen start", async () => {
  await set({ start: "for-you" });
  await page.reload();
  await page.waitForTimeout(1800);
  assert.equal(await page.locator('[data-pinned-timeline="for-you"]').getAttribute("aria-selected"), "true");
});

test("the timeline is centered at the chosen width", async () => {
  for (const width of [600, 700, 900]) {
    await set({ width });
    const box = await page.locator("main").boundingBox();
    assert.equal(Math.round(box.width), width);
    assert.ok(Math.abs(box.x + width / 2 - 750) < 12, `center at ${box.x + width / 2}`);
  }
});

test("options apply live, without a reload", async () => {
  const cases = {
    "hide-tabs": "[role=tablist]",
    "hide-replies": '[data-engagement-action="reply"] span',
    "hide-likes": '[data-engagement-action="like"] span',
    "hide-search": "form[role=search]",
    "hide-post-button": "#sidebar-compose-post",
    zen: "#post",
  };
  for (const [id, selector] of Object.entries(cases)) {
    assert.equal(await visible(selector), true, `${id} before`);
    await set({ [id]: true });
    assert.equal(await visible(selector), false, `${id} on`);
    await set({ [id]: false });
    assert.equal(await visible(selector), true, `${id} off`);
  }
});

test("side items can be removed on the page, and undone", async () => {
  for (const selector of ['nav a[href="/i/money"]', 'nav a[href="/i/new_thing"]', 'nav a[href="/someone"]', "nav button"]) {
    await page.hover(selector);
    await page.click("calm-remove #x");
    await page.waitForTimeout(250);
    assert.equal(await visible(selector), false, selector);
  }
  assert.deepEqual((await worker.evaluate(() => chrome.storage.local.get("removed"))).removed, ["/i/money", "/i/new_thing", "profile", "more"]);
  assert.equal(await visible('nav a[href="/home"]'), true);
  await page.click("calm-remove #undo");
  await page.waitForTimeout(250);
  assert.equal(await visible("nav button"), true);
  await page.hover("form[role=search]");
  await page.click("calm-remove #x");
  await page.waitForTimeout(250);
  assert.equal(await visible("form[role=search]"), false);
});

test("the title count is hidden without a rewrite loop", async () => {
  await set({ "hide-title-count": true });
  assert.equal(await page.title(), "Home / X");
  await page.evaluate(() => {
    window.changes = 0;
    new MutationObserver((m) => (window.changes += m.length)).observe(document.head, { childList: true, subtree: true, characterData: true });
  });
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => window.changes), 0);
  await set({ "hide-title-count": false });
  assert.equal(await page.title(), "(3) Home / X");
});

test("reposts, replies and videos can be hidden on Home only", async () => {
  const cases = { "no-reposts": "#repost", "no-replies": "#reply", "no-videos": "#video" };
  for (const [id, selector] of Object.entries(cases)) {
    assert.ok((await height(selector)) > 1, `${id} before`);
    await set({ [id]: true });
    assert.equal(await height(selector), 1, id);
  }
  assert.ok((await height("#post")) > 1);
  await page.goto("https://x.com/someone");
  await page.waitForTimeout(300);
  for (const selector of Object.values(cases)) assert.ok((await height(selector)) > 1, `${selector} on a profile`);
});

test("muted words match whole words, phrases, names and accents", async () => {
  const cases = { cup: 1, "WORLD  cup": 1, "@catlee": 1, "politic*": 1, "été": 1, "well-known": 0, "is on.": 1, politic: 0, "@cat": 0, "ét": 0, "c.p": 0, "*": 0, "": 0 };
  for (const [mutedWords, hit] of Object.entries(cases)) {
    await set({ mutedWords });
    assert.equal((await height("#word")) === 1, !!hit, `"${mutedWords}"`);
  }
  await set({ mutedWords: "nothing\ngarden" });
  assert.equal(await height("#repost"), 1);
  await page.evaluate(() => {
    const li = document.querySelector("#word").cloneNode(true);
    Object.assign(li, { id: "late" }).querySelector("[id$='-text']").textContent = "A garden";
    document.querySelector("ul").append(li);
    return new Promise((done) => requestAnimationFrame(() => done((window.first = li.offsetHeight))));
  });
  assert.equal(await page.evaluate(() => window.first), 1, "muted before the first paint");
  await set({ enabled: false });
  assert.ok((await height("#repost")) > 1);
});

test("an opened post stays visible even when it has a muted word", async () => {
  await set({ mutedWords: "cup" });
  await page.goto("https://x.com/a/status/7");
  await page.waitForTimeout(300);
  assert.ok((await height("#word")) > 1);
});

test("page zoom applies once and leaves later changes alone", async () => {
  const zoom = () => worker.evaluate(async () => chrome.tabs.getZoom((await chrome.tabs.query({ active: true }))[0].id));
  await page.bringToFront();
  await set({ zoom: 200 });
  assert.equal(await zoom(), 2);
  await worker.evaluate(async () => chrome.tabs.setZoom((await chrome.tabs.query({ active: true }))[0].id, 1.5));
  await page.reload();
  await page.waitForTimeout(400);
  assert.equal(await zoom(), 1.5);
  await set({ zoom: 0 });
  assert.equal(await zoom(), 1);
});

test("custom CSS applies, and pause restores the page", async () => {
  await set({ customCss: "#post { opacity: 0.5 }" });
  const opacity = () => page.locator("#post").evaluate((e) => getComputedStyle(e).opacity);
  assert.equal(await opacity(), "0.5");
  await set({ enabled: false });
  assert.equal(await opacity(), "1");
  assert.ok((await height("#ad-label")) > 1);
  assert.equal(await visible("#chat-dock"), true);
});

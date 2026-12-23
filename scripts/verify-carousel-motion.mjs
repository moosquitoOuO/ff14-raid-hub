import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import puppeteer from "puppeteer-core";

const base = (process.env.PREVIEW_URL || "http://127.0.0.1:4173").replace(/\/+$/, "");
const chrome = process.env.CHROME_PATH || ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(existsSync);
if (!chrome) throw new Error("Set CHROME_PATH to Chrome/Chromium.");
const screenshotDir = process.env.CAROUSEL_SCREENSHOT_DIR;
if (screenshotDir) mkdirSync(screenshotDir, { recursive: true });
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const ult = '[data-category="ultimate"] .raid-carousel';
const savage = '[data-category="savage"] .raid-carousel';
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.setViewport({ width: 1440, height: 960 });
  const home = async () => { await page.goto(`${base}/#/`, { waitUntil: "domcontentloaded" }); await page.waitForSelector(`${ult} .carousel-panel--active .raid-card`); };
  const current = selector => page.$eval(selector, el => el.dataset.current);
  const rest = async (selector, id) => {
    await page.waitForFunction((selector,id) => {
      const el = document.querySelector(selector);
      return el?.dataset.current === id && el.dataset.sliding === "false" && el.querySelectorAll(".raid-card").length === 1;
    }, { timeout: 12000 }, selector, id);
  };
  const movement = async (direction, id, capture = false) => {
    await page.waitForFunction((selector,direction,id) => {
      const el = document.querySelector(selector);
      if (el?.dataset.sliding !== "true" || el.dataset.direction !== direction || el.dataset.current !== id) return false;
      const outgoing = el.querySelector(".carousel-panel--outgoing"), active = el.querySelector(".carousel-panel--active"), view = el.querySelector(".carousel-viewport");
      if (!outgoing || !active || !view) return false;
      const r = view.getBoundingClientRect(), o = outgoing.getBoundingClientRect(), a = active.getBoundingClientRect();
      const mid = direction === "next" ? o.right > r.left+10 && a.left > r.left+10 && a.left < r.right-10 : a.right > r.left+10 && o.left > r.left+10 && o.left < r.right-10;
      const seam = direction === "next" ? Math.abs(o.right-a.left) : Math.abs(a.right-o.left);
      return mid && seam < 3 && !!outgoing.inert && outgoing.getAttribute("aria-hidden") === "true" && el.querySelectorAll(".raid-card").length === 2;
    }, { timeout: 10000, polling: "raf" }, ult, direction, id);
    if (capture && screenshotDir) {
      const theme = await page.$eval("html", el => el.dataset.theme);
      await page.screenshot({ path: join(screenshotDir, `${page.viewport()?.width}-${theme}-${direction}-${id}.png`) });
    }
    await rest(ult,id);
  };

  await home();
  await page.mouse.move(0,0);
  const ids = await page.$$eval(`${ult} .carousel-dots button`, buttons => buttons.map(b => b.getAttribute("aria-label")));
  assert(ids.length >= 2);
  const first = await current(ult);
  assert.equal(first, "tea");
  await rest(savage, "arcadion");
  assert.equal(await page.$(`${savage} .carousel-edge`), null);
  assert.equal(await page.$(".home-page .phase-count, .home-page .hero-facts"), null);
  // Actual automatic advance produces a contiguous horizontal seam and two visible panels.
  await movement("next", "uwu", true);
  assert.equal(await current(savage), "arcadion");
  await page.hover(`${ult} .carousel-edge--next`);
  await page.waitForFunction(selector => document.querySelector(selector).dataset.paused === "true", {}, ult);
  const edgeOpacity = await page.$eval(`${ult} .carousel-edge--next svg`, el => Number(getComputedStyle(el).opacity));
  assert(edgeOpacity > 0 || await page.waitForFunction(selector => Number(getComputedStyle(document.querySelector(selector)).opacity) > 0.5, {}, `${ult} .carousel-edge--next svg`));
  await sleep(7200);
  assert.equal(await current(ult), "uwu", "hover should hold autoplay");
  await page.click(`${ult} .carousel-edge--prev`);
  await movement("previous", first, true);
  await page.mouse.move(0,0);
  await page.focus(`${ult} .carousel-edge--prev`);
  await sleep(7200);
  assert.equal(await current(ult), first, "keyboard focus should hold autoplay");
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction((selector,first) => document.querySelector(selector).dataset.current !== first, {}, ult, first);
  const last = await current(ult);
  await movement("previous", last);
  await page.keyboard.press("ArrowRight");
  await movement("next", first); // wrap next from last to first
  await page.focus(`${ult} .carousel-panel--active .raid-card`);
  await page.keyboard.press("ArrowRight");
  await movement("next", "uwu");
  assert.equal(await page.$eval(`${ult} .carousel-panel--active .raid-card`, el => document.activeElement === el), true);
  // Dot navigation keeps exactly one active panel and wraps without a backwards jump.
  await page.click(`${ult} .carousel-dots button:last-child`);
  await rest(ult, last);
  await page.mouse.move(0,0);
  await page.evaluate(() => document.activeElement.blur());
  await movement("next", first); // auto wrap
  await page.click(".theme-toggle");
  await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
  await page.click(`${ult} .carousel-edge--next`);
  await movement("next", "uwu", true);
  await page.click(`${ult} .carousel-edge--prev`);
  await movement("previous", first, true);

  // Reduced motion disables autoplay and makes manual movement immediate.
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await home();
  await rest(ult, first);
  await sleep(7200);
  assert.equal(await current(ult), first);
  await page.click(`${ult} .carousel-edge--next`);
  await rest(ult, "uwu");
  assert.equal(await page.$(`${ult} .carousel-panel--outgoing`), null);

  // Mobile real CDP touch swipe; do not navigate even when the swipe started on the link.
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await home();
  await page.$eval(`${ult} .carousel-viewport`, el => el.scrollIntoView({ block: "center" }));
  const bounds = await (await page.$(`${ult} .carousel-viewport`)).boundingBox();
  const client = await page.createCDPSession();
  const y = bounds.y + bounds.height*0.5, x = bounds.x + bounds.width*0.75;
  await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x,y }] });
  for (let i=1;i<=4;i++) await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x:x-i*32,y }] });
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await movement("next", "uwu", true);
  assert.equal(new URL(page.url()).hash, "#/");
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.click(`${ult} .carousel-edge--prev`);
  await movement("previous", first);
  // Category overview remains a stacked list, not a carousel.
  await page.click(".raid-dropdown-trigger");
  await page.click('.header-nav a[href="#/category/ultimate"]');
  await page.waitForSelector('[data-category="ultimate"] .raid-list');
  assert.equal(await page.$(".raid-carousel"), null);
  await page.click(".raid-dropdown-trigger");
  await page.click('.header-nav a[href="#/category/savage"]');
  await page.waitForSelector('[data-category="savage"] .raid-list');
  assert.equal(await page.$(".raid-carousel"), null);
  assert.deepEqual(errors, []);
  console.log("PASS actual horizontal outgoing/incoming movement, autoplay+wrap, edge hover+focus pause, keyboard+focus, dots, reduced motion, touch swipe, mobile layout, single series, category lists");
} finally { await browser.close(); }

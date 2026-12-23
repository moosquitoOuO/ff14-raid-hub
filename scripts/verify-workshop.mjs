import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import puppeteer from "puppeteer-core";

const base = (process.env.PREVIEW_URL || "http://127.0.0.1:4173").replace(/\/+$/, "");
const executablePath = process.env.CHROME_PATH ||
  ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(existsSync);
if (!executablePath) throw new Error("Set CHROME_PATH to Chrome/Chromium.");
const screenshotDir = process.env.WORKSHOP_SCREENSHOT_DIR;
if (screenshotDir) mkdirSync(screenshotDir, { recursive: true });

const browser = await puppeteer.launch({
  executablePath, headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const navigate = async path => {
    await page.goto(`${base}/#${path}`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".site-header");
  };
  const expectRoute = path => page.waitForFunction(
    path => location.hash === "#" + path, {}, path);
  const toggleTheme = async expected => {
    if (await page.evaluate(() => document.documentElement.dataset.theme) !== expected) {
      await page.click(".theme-toggle");
      await page.waitForFunction(theme => document.documentElement.dataset.theme === theme, {}, expected);
    }
  };
  const fits = async label => {
    const result = await page.evaluate(() => {
      const bad = [...document.querySelectorAll(".site-header,.header-nav,.home-workshop-entry,.workshop-card,.workshop-game-shell,.workshop-game-frame,.workshop-instructions")]
        .filter(el => el.getBoundingClientRect().width > 0)
        .filter(el => el.getBoundingClientRect().left < -1 || el.getBoundingClientRect().right > innerWidth + 1)
        .map(el => el.className);
      return { bad, scroll: document.documentElement.scrollWidth, width: innerWidth };
    });
    assert.deepEqual(result.bad, [], label + ": overflow nodes");
    assert(result.scroll <= result.width + 1, label + ": page overflow " + JSON.stringify(result));
  };
  for (const width of [1440, 760, 390, 320]) {
    await page.setViewport({ width, height: 900, isMobile: width < 600, hasTouch: width < 600 });
    for (const theme of ["dark", "light"]) {
      const label = width + " " + theme;
      await navigate("/");
      await toggleTheme(theme);
      await page.waitForSelector(".home-workshop-entry", { visible: true });
      assert.equal(await page.$eval(".home-workshop-entry", el => el.getAttribute("href")), "#/workshop");
      assert.equal(await page.$$eval(".cinematic-categories > .raid-category", els => els.length), 2);
      assert.equal(await page.$$eval(".cinematic-categories .carousel-panel--active .raid-card", els => els.length), 2);
      await fits(label + " home");
      if (screenshotDir && [1440,390].includes(width)) await page.screenshot({ path: join(screenshotDir, `home-${width}-${theme}.png`), fullPage: true });
      await page.click(".home-workshop-entry");
      await expectRoute("/workshop");
      await page.waitForSelector(".workshop-card", { visible: true });
      assert.equal(await page.$eval(".workshop-page h1", el => el.textContent), "璃娜的工作坊");
      assert.equal(await page.$eval(".header-nav a[href='#/workshop']", el => el.getAttribute("aria-current")), "page");
      assert.equal(await page.$(".raid-category,.raid-card,.raid-carousel"), null);
      await fits(label + " catalog");
      if (screenshotDir && [1440,390].includes(width)) await page.screenshot({ path: join(screenshotDir, `workshop-${width}-${theme}.png`), fullPage: true });
      await page.click(".workshop-card");
      await expectRoute("/workshop/tea1211-3d");
      await page.waitForSelector(".workshop-game-frame", { visible: true });
      const frameElement = await page.$(".workshop-game-frame");
      const frame = await frameElement.contentFrame();
      assert(frame, label + ": missing frame");
      await frame.waitForSelector("canvas", { visible: true, timeout: 30000 });
      const frameUrl = new URL(frame.url());
      assert.equal(frameUrl.origin, new URL(base).origin);
      assert(frameUrl.pathname.endsWith("/workshop/tea1211-3d/index.html"));
      assert.equal(frameUrl.searchParams.get("theme"), theme);
      assert.equal(await page.$eval(".header-nav a[href='#/workshop']", el => el.getAttribute("aria-current")), "page");
      const embeddedSource = await frameElement.evaluate(el => el.getAttribute("src"));
      await toggleTheme(theme === "dark" ? "light" : "dark");
      assert.equal(await frameElement.evaluate(el => el.getAttribute("src")), embeddedSource, "theme changed iframe source/reset the session");
      await toggleTheme(theme);
      assert.equal(await page.$eval(".workshop-game-toolbar a", el => new URL(el.href).searchParams.get("theme")), theme);
      assert.equal(await page.$eval(".workshop-game-toolbar a", el => el.getAttribute("target")), "_blank");
      await fits(label + " trainer");
      if (screenshotDir && [1440,390].includes(width)) await page.screenshot({ path: join(screenshotDir, `trainer-${width}-${theme}.png`), fullPage: true });
      await page.click(".workshop-trainer .back-link");
      await expectRoute("/workshop");
      await page.waitForSelector(".workshop-page .back-link", { visible: true });
      await page.click(".workshop-page .back-link");
      await expectRoute("/");
      await page.waitForSelector(".home-workshop-entry", { visible: true });
      for (const category of ["ultimate", "savage"]) {
        await page.click(`.header-nav a[href="#/category/${category}"]`);
        await expectRoute("/category/" + category);
        await page.waitForSelector(`[data-category="${category}"] .raid-list`);
        assert.equal(await page.$(".home-workshop-entry,.workshop-card"), null, "workshop appeared as a raid");
        await fits(label + " " + category);
      }
      await page.click(".header-nav a[href='#/workshop']");
      await expectRoute("/workshop");
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForSelector(".workshop-card");
      console.log("PASS", label, "home, catalog, actual embedded canvas, theme, return, categories");
    }
  }
  await navigate("/workshop/not-a-tool");
  await page.waitForFunction(() => document.querySelector("h1")?.textContent.includes("找不到"));
  assert.equal(await page.$eval(".workshop-page .back-link", el => el.getAttribute("href")), "#/workshop");
  assert.deepEqual(errors, [], "Browser errors");
} finally {
  await browser.close();
}

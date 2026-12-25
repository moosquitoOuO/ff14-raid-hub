import assert from "node:assert/strict";
import { existsSync, statSync, createReadStream, readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import puppeteer from "puppeteer-core";
import { root, changelogPath } from "./check.mjs";

const chrome = process.env.CHROME_PATH || ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(existsSync);
assert.ok(chrome, "Set CHROME_PATH to a working browser");
const base = "/ff14-raid-hub/";
const dist = path.join(root, "dist");
const entries = JSON.parse(readFileSync(path.join(root, changelogPath), "utf8"));
assert.ok(existsSync(path.join(dist, "en", "index.html")), "Run GITHUB_ACTIONS=true npm run build:all first");
const server = createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (!url.pathname.startsWith(base)) { res.writeHead(404); res.end(); return; }
  let file = path.resolve(dist, decodeURIComponent(url.pathname.slice(base.length)));
  if (file !== dist && !file.startsWith(dist + path.sep)) { res.writeHead(403); res.end(); return; }
  if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": {".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg"}[path.extname(file)] || "application/octet-stream" });
  createReadStream(file).pipe(res);
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + server.address().port + base;
let browser;
try {
  browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  for (const locale of ["zh-Hant", "en"]) {
    for (const width of [1440, 390]) {
      for (const theme of ["dark", "light"]) {
        await page.setViewport({ width, height: 900 });
        await page.goto(origin + (locale === "en" ? "en/" : "") + "?theme=" + theme + "#/", {waitUntil:"domcontentloaded"});
        await page.waitForSelector(".home-changelog-toggle");
        const info = () => page.evaluate(() => {
          const section = document.querySelector(".home-changelog");
          const toggle = section.querySelector("button");
          const rows = [...section.querySelectorAll("li")].filter(row => row.getClientRects().length);
          return {
            lang: document.documentElement.lang,
            theme: document.documentElement.dataset.theme,
            heading: section.querySelector("h2").textContent,
            toggle: toggle.textContent.trim(),
            expanded: toggle.getAttribute("aria-expanded"),
            archiveVisible: !document.getElementById(toggle.getAttribute("aria-controls")).hidden,
            notes: rows.map(row => row.querySelector(".home-changelog-note").textContent),
            dates: rows.map(row => row.querySelector("time").dateTime),
            overflow: section.getBoundingClientRect().right > window.innerWidth + 1 || [...rows, ...section.querySelectorAll(".home-changelog-note")].some(row => row.getClientRects().length && row.scrollWidth > row.clientWidth + 1),
            focused: document.activeElement === toggle,
          };
        });
        let state = await info();
        assert.equal(state.lang, locale);
        assert.equal(state.theme, theme);
        assert.equal(state.heading, locale === "en" ? "Changelog" : "更新紀錄");
        assert.equal(state.toggle, locale === "en" ? "View full changelog" : "查看完整更新紀錄");
        assert.equal(state.expanded, "false");
        assert.equal(state.archiveVisible, false);
        assert.deepEqual(state.notes, entries.slice(0,3).map(e => locale === "en" ? e.en : e.tc));
        assert.equal(state.overflow, false);
        await page.focus(".home-changelog-toggle");
        await page.keyboard.press("Enter");
        await page.waitForFunction(() => document.querySelector(".home-changelog-toggle").getAttribute("aria-expanded") === "true");
        state = await info();
        assert.equal(state.archiveVisible,true);
        assert.equal(state.focused,true);
        assert.deepEqual(state.notes, entries.map(e => locale === "en" ? e.en : e.tc));
        assert.deepEqual(state.dates, entries.map(e => e.date));
        assert.equal(state.overflow,false);
        assert.equal(state.toggle, locale === "en" ? "Show fewer updates" : "收合更新紀錄");
        if (process.env.CHANGELOG_SCREENSHOT_DIR && theme === "dark") {
          const section = await page.$(".home-changelog");
          await section.evaluate(el => el.scrollIntoView({block:"start"}));
          await page.screenshot({path:path.join(process.env.CHANGELOG_SCREENSHOT_DIR, locale+"-"+width+"-expanded.png")});
        }
        await page.click(".home-changelog-toggle");
        state = await info();
        assert.equal(state.expanded,"false");
        assert.equal(state.archiveVisible,false);
        assert.equal(state.notes.length,3);
        console.log("PASS",locale,width,theme,"3 collapsed / "+entries.length+" expanded / keyboard / mouse / no overflow");
      }
    }
    await page.goto(origin + (locale === "en" ? "en/" : "") + "#/category/ultimate",{waitUntil:"domcontentloaded"});
    await page.waitForSelector(".raid-category");
    assert.equal(await page.$(".home-changelog"),null,"Archive should not appear on category views");
  }
  assert.deepEqual(errors,[]);
  console.log("Changelog production entry point: eight locale/theme/viewport combinations and category isolation passed.");
} finally {
  if (browser) await browser.close();
  server.close();
}

import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, relative, resolve, sep } from "node:path";
import puppeteer from "puppeteer-core";

const root = resolve("dist"), prefix = "/ff14-raid-hub/";
const mime = { ".html":"text/html", ".js":"text/javascript", ".mjs":"text/javascript", ".css":"text/css", ".svg":"image/svg+xml", ".png":"image/png", ".webp":"image/webp", ".jpg":"image/jpeg" };
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    assert(path.startsWith(prefix));
    const tail = path.slice(prefix.length);
    const file = resolve(root, tail.endsWith("/") || !tail ? tail + "index.html" : tail);
    assert(!relative(root, file).startsWith(".." + sep));
    res.setHeader("Content-Type", mime[extname(file)] || "application/octet-stream");
    res.end(await readFile(file));
  } catch { res.statusCode = 404; res.end(); }
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port + prefix;
const routes = ["tea/p2", "tea/p3", "fru/p2", "fru/p4", "fru/p5",
  "dsr/p1", "dsr/p2", "dsr/p3", "dsr/p4", "dsr/p45", "dsr/p5", "dsr/p6", "dsr/p7", "top/p6"];
const errors = [];
let browser;
try {
  browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/chromium", headless:true,
    args:["--no-sandbox","--disable-dev-shm-usage","--mute-audio"] });
  const page = await browser.newPage();
  await page.setRequestInterception(true);
  page.on("request", req => req.url().startsWith(base) ? req.continue() : req.abort());
  page.on("pageerror", e => errors.push(String(e)));
  const checkTables = async (en, mobile) => {
    await page.waitForFunction(() => {
      const tables = [...document.querySelectorAll(".guide-table")];
      return tables.length > 0 && tables.every(el => {
        const wrap = el.querySelector(".table-wrap");
        return !!el.querySelector(".guide-table-hint") === (wrap.scrollWidth > wrap.clientWidth);
      });
    });
    const data = await page.$$eval(".guide-table", els => els.map(el => {
      const wrap = el.querySelector(".table-wrap"), hint = el.querySelector(".guide-table-hint");
      return { overflow: wrap.scrollWidth > wrap.clientWidth, label: wrap.getAttribute("aria-label"),
        tabindex: wrap.getAttribute("tabindex"), role: wrap.getAttribute("role"), hint: hint?.textContent ?? null,
        table: wrap.querySelector("table")?.rows.length, hintVisible: hint ? hint.getBoundingClientRect().height > 0 : false };
    }));
    assert(data.length > 0);
    if (mobile) assert(data.every(x => x.overflow), "mobile tables must be scrollable");
    for (const x of data) {
      assert(x.table > 0);
      assert.equal(x.label, x.overflow ? en ? "Horizontally scrollable guide table" : "可橫向捲動的攻略表格" : null);
      assert.equal(x.tabindex, x.overflow ? "0" : null);
      assert.equal(x.role, x.overflow ? "region" : null);
      assert.equal(x.hint, x.overflow ? en ? "↔ Swipe or use arrow keys to see more" : "↔ 左右滑動或使用方向鍵查看更多" : null);
      assert.equal(x.hintVisible, x.overflow);
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "no document overflow");
    return data;
  };
  for (const en of [false,true]) for (const theme of ["dark","light"]) {
    const url = base + (en ? "en/" : "") + "?theme=" + theme;
    await page.setViewport({ width:390, height:844, isMobile:true, hasTouch:true });
    await page.goto(url+"#/category/ultimate", {waitUntil:"domcontentloaded"});
    await page.waitForSelector('a[href="#/raid/dsr"]');
    await page.click('a[href="#/raid/dsr"]');
    await page.waitForSelector(".raid-hero-summary");
    const summary = await page.$eval(".raid-hero-summary", el=>el.textContent);
    assert(en ? /Taiwan PF TUUF \(default\).*332\/116\/116.*Original Elemental.*optional.*unverified/.test(summary)
              : /繁中 PF 預設.*332\/116\/116.*可另選 Elemental 原版.*黑黑白白.*待核實/.test(summary), summary);
    await page.click('a[href="#/raid/dsr/p6/guide"]');
    await page.waitForSelector(".guide-body");
    assert((await page.$eval(".guide-body", el=>el.textContent)).includes(en ? "This site defaults to Taiwan PF TUUF" : "本站預設繁中 PF TUUF"));
    let wideCount = 0, narrowCount = 0;
    for (const route of routes) {
      await page.goto(url+"#/raid/"+route+"/guide", {waitUntil:"domcontentloaded"});
      await page.waitForSelector(".guide-body");
      await page.waitForFunction(route => document.querySelector(".guide-phase-index [aria-current=page]")?.getAttribute("href") === "#/raid/"+route+"/guide", {}, route);
      await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,{},theme);
      const narrow = await checkTables(en, true);
      narrowCount += narrow.length;
      const wrap = await page.$('.table-wrap[tabindex="0"]');
      assert(wrap);
      await wrap.focus();
      assert(await page.evaluate(()=>document.activeElement.matches('.table-wrap[tabindex="0"]')));
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction(()=>document.activeElement.scrollLeft > 0);
      // Resize actual same document; hint and tab stop must update without reload.
      await page.setViewport({width:1440,height:900,isMobile:true,hasTouch:true});
      const wide = await checkTables(en, false);
      assert.equal(wide.length,narrow.length);
      wideCount += wide.filter(x=>!x.overflow).length;
      await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
      await checkTables(en,true);
      console.log("PASS", en?"EN":"TC", theme, route, narrow.length, "mobile tables; keyboard + desktop resize/revert");
    }
    // Additional real landscape and desktop pointer configurations.
    await page.setViewport({width:844,height:390,isMobile:true,hasTouch:true});
    await checkTables(en,false);
    await page.setViewport({width:1440,height:900,isMobile:false,hasTouch:false});
    await page.goto(url+"#/raid/tea/p2/guide", {waitUntil:"domcontentloaded"});
    await page.waitForSelector(".guide-body");
    const desktop = await checkTables(en,false);
    assert(desktop.some(x=>!x.overflow));
    assert(wideCount > 0, "desktop must exercise no-overflow path");
    console.log("PASS", en?"EN":"TC", theme, narrowCount,"mobile tables;",wideCount,"desktop tables fit");
  }
  assert.deepEqual(errors, []);
} finally { if (browser) await browser.close(); server.close(); }

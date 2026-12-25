import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
import { resolve, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const dist = resolve(fileURLToPath(new URL("../dist/", import.meta.url)));
const base = "/ff14-raid-hub/";
const production = "https://moosquitoouo.github.io";
const beaconURL = "https://static.cloudflareinsights.com/beacon.min.js";
const mime = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json" };
assert(process.env.CHROME_PATH, "CHROME_PATH is required");
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const html = path => readFileSync(join(dist, path), "utf8");
assert(html("index.html").includes("raid-hub-web-analytics"));
assert(html("en/index.html").includes("raid-hub-web-analytics"));
let checks = 0;
function eq(actual, expected, label) { assert.equal(actual, expected, label); checks++; }

async function runCase(name, url, options = {}) {
  const page = await browser.newPage();
  let beaconRequests = 0, realAnalyticsWrites = 0;
  // The mocked document lives at the exact production URL, but EVERY requested
  // resource is intercepted locally. Never send a test visit to Cloudflare.
  await page.setRequestInterception(true);
  const interceptions = [];
  page.on("request", req => interceptions.push((async () => {
    try {
      const target = new URL(req.url());
      if (req.url() === beaconURL) {
        beaconRequests++;
        if (options.blockBeacon) return await req.abort();
        return await req.respond({ status: 200, contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: "window.mockBeaconExecuted = (window.mockBeaconExecuted || 0) + 1;" });
      }
      if (target.hostname === "cloudflareinsights.com" || target.pathname === "/cdn-cgi/rum") {
        realAnalyticsWrites++;
        return await req.abort();
      }
      if (options.frame && target.pathname === "/mock-frame-test") {
        return await req.respond({ status: 200, contentType: "text/html", body: '<iframe src="' + production + base + '#/raid/tea"></iframe>' });
      }
      if (req.isNavigationRequest() && [production, "http://localhost:4173", "https://preview.example", "https://moosquitoouo.github.io:444"].includes(target.origin)) {
        const language = target.pathname === base + "en/" ? "en/" : "";
        return await req.respond({ status: 200, contentType: "text/html", body: html(language + "index.html") });
      }
      if (target.pathname.startsWith(base) && [production, "http://localhost:4173", "https://preview.example", "https://moosquitoouo.github.io:444"].includes(target.origin)) {
        let f = resolve(dist, decodeURIComponent(target.pathname.slice(base.length)));
        if (f !== dist && !f.startsWith(dist + "/")) return await req.abort();
        if (existsSync(f) && statSync(f).isDirectory()) f = join(f, "index.html");
        if (existsSync(f) && statSync(f).isFile()) return await req.respond({ status: 200, contentType: mime[extname(f)] || "application/octet-stream", body: readFileSync(f) });
      }
      return await req.abort();
    } catch (err) { if (!req.isInterceptResolutionHandled()) await req.abort(); throw err; }
  })()));
  // ONLY inside this isolated/mock browser test do we simulate a non-automation visitor.
  if (!options.webdriver) await page.evaluateOnNewDocument(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
  await page.goto(url, { waitUntil: "networkidle0" });
  eq(beaconRequests, options.expected ?? 0, name + " exact beacon request count");
  eq(realAnalyticsWrites, 0, name + " no real analytics writes");
  const checkFrame = options.frame ? page.frames().find(f => f !== page.mainFrame()) : page.mainFrame();
  const config = await checkFrame.evaluate(() => {
    const el = document.getElementById("raid-hub-web-analytics");
    return el ? { config: JSON.parse(el.getAttribute("data-cf-beacon")), module: el.type, policy: el.referrerPolicy, executed: window.mockBeaconExecuted, count: document.querySelectorAll("#raid-hub-web-analytics").length } : null;
  });
  eq(Boolean(config), Boolean(options.expected), name + " script present");
  if (options.expected) {
    eq(config.config.token, "ecca18151f7b443bb43d0939501adcfc", name + " site token");
    eq(config.config.spa, false, name + " no SPA tracking");
    eq(config.module, "module", name + " vendor script type");
    eq(config.policy, "origin", name + " origin-only script referrer");
    eq(config.executed, options.blockBeacon ? undefined : 1, name + " mocked script execution or blocked fallback");
    eq(config.count, 1, name + " single script");
  }
  if (options.footer) {
    await page.waitForSelector(".site-analytics-notice");
    const notice = await page.$eval(".site-analytics-notice", el => el.textContent);
    assert(notice.includes(options.footer), name + " localized notice"); checks++;
    if(options.follow) {
      await page.click(".party-album-link");
      await page.waitForSelector(".gallery-grid");
      eq(beaconRequests, 1, name + " no second script after route transition");
      await page.click('a[href="#/feedback"]');
      await page.waitForSelector(".feedback-page");
      eq(beaconRequests, 1, name + " no additional script on feedback navigation");
    }
  }
  await Promise.all(interceptions);
  await page.close();
}

try {
  await runCase("TC homepage", production + base + "#/", {expected: 1, footer: "瀏覽統計", follow: true});
  await runCase("EN homepage", production + base + "en/#/", {expected: 1, footer: "Web analytics"});
  await runCase("TC ad blocker", production + base + "#/", {expected: 1, footer: "瀏覽統計", blockBeacon: true});
  await runCase("TC bare entry", production + base, {expected: 1});
  await runCase("deep-linked guide", production + base + "#/raid/tea/p3/guide", {expected: 1});
  await runCase("deep-linked trainer", production + base + "#/workshop/tea-p2-3d", {expected: 1});
  await runCase("local", "http://localhost:4173" + base);
  await runCase("preview", "https://preview.example" + base);
  await runCase("other port", "https://moosquitoouo.github.io:444" + base);
  await runCase("other project path", production + "/unrelated/");
  await runCase("automated browser", production + base, {webdriver: true});
  await runCase("search params", production + base + "?token=private-test");
  await runCase("hash query", production + base + "#/raid/tea/p3/guide?token=private-test");
  await runCase("direct feedback", production + base + "#/feedback");
  await runCase("direct wishing form", production + base + "#/workshop");
  await runCase("private beta path", production + base + "workshop/tea1211-multiplayer/index.html");
  await runCase("unknown private route", production + base + "#/workshop/tea1211-multiplayer");
  await runCase("embedded portal", production + "/mock-frame-test", {frame: true});
  console.log("Analytics browser gates: " + checks + " assertions; all requests intercepted locally, zero actual beacon writes.");
} finally {
  await browser.close();
}

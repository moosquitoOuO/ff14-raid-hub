import assert from "node:assert/strict";
import { existsSync, readdirSync, statSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { createServer } from "vite";

const base = (process.env.PREVIEW_URL || "http://127.0.0.1:4173").replace(/\/+$/, "");
const chrome = process.env.CHROME_PATH || ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(existsSync);
if (!chrome) throw new Error("Set CHROME_PATH to a Chromium executable.");
const registry = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: "custom" });
let photos;
try { ({ galleryPhotos: photos } = await registry.ssrLoadModule("/src/data/gallery.ts")); }
finally { await registry.close(); }
assert.ok(photos.length > 1, "gallery needs at least two photos");
assert.equal(new Set(photos.map(p => p.id)).size, photos.length, "unique photo ids");
for (const p of photos) {
  assert.match(p.id, /^[a-zA-Z0-9-]+$/);
  assert.ok(p.width > 0 && p.height > 0);
  assert.ok(p.color.length === 3 && p.color.every(v => Number.isInteger(v) && v >= 0 && v <= 255));
  for (const v of ["thumb", "display", "full"]) assert.ok(statSync(`public/gallery/${p.id}-${v}.webp`).size > 0);
}
assert.ok(readdirSync("public/gallery").every(name => name.endsWith(".webp")), "do not publish source photos");

const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function luminance(hex) {
  const rgb = hex.trim().slice(1).match(/../g).map(v => parseInt(v,16)/255)
    .map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
  return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
}
function contrast(a,b) { const v = [luminance(a),luminance(b)].sort((a,b)=>b-a); return (v[0]+.05)/(v[1]+.05); }
async function verifyPalette(page) {
  const colors = await page.evaluate(() => Object.fromEntries(
    ["--bg","--bg-card","--bg-elevated","--bg-soft","--text","--text-muted","--text-faint","--brass","--brass-bright","--focus"]
      .map(key => [key,getComputedStyle(document.documentElement).getPropertyValue(key).trim()])));
  for (const surface of ["--bg","--bg-card","--bg-elevated","--bg-soft"]) {
    for (const text of ["--text","--text-muted","--text-faint","--brass-bright"]) assert.ok(contrast(colors[surface],colors[text]) >= 4.5, `text contrast ${surface} / ${text}`);
  }
  return colors;
}
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  const requests = [];
  const errors = [];
  page.on("request", req => { if (req.url().includes("/gallery/") && req.url().endsWith(".webp")) requests.push(req.url()); });
  page.on("requestfailed", req => { if (req.url().includes("/gallery/") && req.failure()?.errorText !== "net::ERR_ABORTED") errors.push(req.failure()?.errorText); });
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(base + "/#/", { waitUntil: "networkidle0" });
  await page.waitForSelector(".party-carousel");
  await page.waitForFunction(() => [...document.querySelectorAll(".party-slide img")].every(img => img.complete && img.naturalWidth > 0));
  assert.equal(await page.$eval(".party-carousel", el => el.dataset.current), photos[0].id);
  await verifyPalette(page);
  assert.equal(new Set(requests).size, 2, "initial load only current and next display images");
  assert.ok(requests.every(url => url.endsWith("-display.webp")));
  const color1 = await page.$eval(".party-hero", el => el.style.getPropertyValue("--party-color"));
  if (process.env.GALLERY_SCREENSHOT_DIR) await page.screenshot({ path: process.env.GALLERY_SCREENSHOT_DIR + "/home-blue.png" });
  await page.waitForSelector('.party-carousel[data-fading="true"]', { timeout: 6500 });
  const color2 = await page.$eval(".party-hero", el => el.style.getPropertyValue("--party-color"));
  assert.notEqual(color1, color2);
  await page.waitForSelector(`.party-carousel[data-current="${photos[1].id}"][data-fading="false"]`, { timeout: 4000 });
  await page.waitForFunction(() => [...document.querySelectorAll(".party-slide img")].every(img => img.complete && img.naturalWidth > 0));
  if (process.env.GALLERY_SCREENSHOT_DIR) await page.screenshot({ path: process.env.GALLERY_SCREENSHOT_DIR + "/home-warm.png" });
  assert.equal(await page.$$eval(".party-slide img", els => els.length), 2);
  assert.equal(new Set(requests).size, 3, "next photo preload on advancing");
  assert.equal(await page.$$eval(".party-hero button", buttons => buttons.length), 0, "no manual carousel controls");
  assert.equal(await page.$$eval(".party-hero a", links => links.length), 1, "one album link covers the banner");
  assert.ok(await page.$eval(".party-hero", hero => {
    const h = hero.getBoundingClientRect(), link = hero.querySelector(".party-album-link").getBoundingClientRect();
    return Math.abs(h.left - link.left) <= 1 && Math.abs(h.right - link.right) <= 1
      && Math.abs(h.top - link.top) <= 1 && Math.abs(h.bottom - link.bottom) <= 1;
  }), "album link covers entire banner");
  await page.hover(".party-album-link");
  await page.waitForSelector('.party-carousel[data-paused="true"]');
  await delay(5000);
  assert.equal(await page.$eval(".party-carousel", el => el.dataset.current), photos[1].id, "hover holds photo");
  await page.mouse.move(0, 0);
  await page.waitForSelector('.party-carousel[data-paused="false"]');
  await page.focus(".party-album-link");
  await page.waitForSelector('.party-carousel[data-paused="true"]');
  await delay(5000);
  assert.equal(await page.$eval(".party-carousel", el => el.dataset.current), photos[1].id, "keyboard focus holds photo");
  await page.$eval(".party-album-link", el => el.blur());
  await page.waitForSelector('.party-carousel[data-paused="false"]', { timeout: 10000 });
  await page.waitForSelector(`.party-carousel[data-current="${photos[2].id}"][data-fading="false"]`, { timeout: 15000 });
  console.log("PASS hero autoplay, hover/focus automatic pause, resume, no manual controls");
  await page.focus(".party-album-link");
  await page.waitForSelector('.party-carousel[data-paused="true"]');
  await page.keyboard.press("Enter");
  await page.waitForSelector(".gallery-grid");
  assert.match(page.url(), /#\/gallery$/);
  assert.equal(await page.$$eval(".gallery-item", els => els.length), photos.length);
  assert.equal(await page.$$eval(".gallery-item img", imgs => imgs.every(i => i.loading === "lazy" && i.src.includes("-thumb.webp"))), true);
  assert.equal(requests.some(url => url.endsWith("-full.webp")), false, "no full images until opening");
  // Verify actual pointer navigation from representative areas of the banner,
  // not merely the anchor's center (which could hide an obstructed text/caption).
  for (const selector of [".party-copy h1", ".party-carousel", ".party-photo-caption"]) {
    await page.click(".gallery-page .back-link");
    await page.waitForSelector(".party-album-link");
    const target = await page.$(selector);
    const box = await target.boundingBox();
    assert.ok(box && box.width > 0 && box.height > 0, selector + " has visible bounds");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForSelector(".gallery-grid");
    assert.match(page.url(), /#\/gallery$/);
  }
  assert.equal(requests.some(url => url.endsWith("-full.webp")), false, "banner navigation never requests full images");
  console.log("PASS entire banner pointer navigation, including title/photo/caption");

  if (process.env.GALLERY_SCREENSHOT_DIR) await page.screenshot({ path: process.env.GALLERY_SCREENSHOT_DIR + "/album.png", fullPage: true });
  await page.click(".gallery-item");
  await page.waitForSelector(".gallery-dialog[open]");
  await page.waitForFunction(() => { const img = document.querySelector(".gallery-dialog-image img"); return img?.complete && img.naturalWidth > 0; });
  assert.equal(await page.$eval(".gallery-dialog-image img", img => img.naturalWidth), photos[0].width);
  assert.equal(await page.$eval(".gallery-dialog-image img", img => img.naturalHeight), photos[0].height);
  assert.equal(await page.$eval(".gallery-dialog-close", el => el === document.activeElement), true);
  assert.equal(await page.$eval(".gallery-dialog-image img", img => new URL(img.src).pathname.split("/").at(-1)), photos[0].id + "-full.webp");
  if (process.env.GALLERY_SCREENSHOT_DIR) await page.screenshot({ path: process.env.GALLERY_SCREENSHOT_DIR + "/lightbox.png" });
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(id => document.querySelector(".gallery-dialog-image img")?.src.endsWith(id + "-full.webp"), {}, photos[1].id);
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(id => document.querySelector(".gallery-dialog-image img")?.src.endsWith(id + "-full.webp"), {}, photos[0].id);
  await page.keyboard.press("Escape");
  await page.waitForSelector(".gallery-dialog", { hidden: true });
  assert.equal(await page.$eval(".gallery-item", el => el === document.activeElement), true, "return focus after dialog closes");
  console.log("PASS gallery thumbnails, modal full size, keyboard navigation and focus return");
  await page.click(".gallery-page .back-link");
  await page.waitForSelector(".party-carousel");
  await page.waitForFunction(() => [...document.querySelectorAll(".party-slide img")].every(img => img.complete));
  for (const [route, selector] of [
    ["/category/ultimate", '[data-category="ultimate"]'],
    ["/category/savage", '[data-category="savage"]'],
    ["/raid/tea", ".raid-overview"],
    ["/raid/tea/p2/guide", ".guide-page"],
    ["/raid/tea/p2/sim", ".sim-frame"],
    ["/feedback", ".feedback-page"],
  ]) {
    const last = requests.length;
    await page.evaluate(route => { location.hash = route; }, route);
    await page.waitForSelector(selector);
    await page.waitForFunction(() => !document.querySelector(".party-carousel, .gallery-grid"));
    assert.equal(requests.length, last, `no gallery requests on ${route}`);
  }
  console.log("PASS no photos on category, guide, sim or feedback routes");
  // Reduced motion defaults to paused, and the compact mobile layout does not overflow.
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.setViewport({ width: 320, height: 860, isMobile: true, hasTouch: true });
  await page.evaluate(() => { location.hash = "/"; });
  await page.waitForSelector('.party-carousel[data-paused="true"]');
  await delay(5000);
  assert.equal(await page.$eval(".party-carousel", el => el.dataset.current), photos[0].id);
  assert.equal(await page.$$eval(".party-hero button", buttons => buttons.length), 0, "reduced motion needs no manual control");
  for (const width of [320, 420, 720]) {
    await page.setViewport({ width, height: 860, isMobile: true, hasTouch: true });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `homepage horizontal overflow at ${width}`);
    const fits = await page.$eval(".party-hero", hero => {
      const h = hero.getBoundingClientRect(), photo = hero.querySelector(".party-carousel").getBoundingClientRect();
      const link = hero.querySelector(".party-album-link").getBoundingClientRect();
      return photo.left >= h.left - 1 && photo.right <= h.right + 1 && photo.top >= h.top - 1 && photo.bottom <= h.bottom + 1
        && Math.abs(h.left - link.left) <= 1 && Math.abs(h.right - link.right) <= 1
        && Math.abs(h.top - link.top) <= 1 && Math.abs(h.bottom - link.bottom) <= 1;
    });
    assert.ok(fits, `hero photo overflow at ${width}`);
  }
  await page.setViewport({ width: 420, height: 860, isMobile: true, hasTouch: true });
  if (process.env.GALLERY_SCREENSHOT_DIR) await page.screenshot({ path: process.env.GALLERY_SCREENSHOT_DIR + "/home-mobile.png" });
  await page.click(".party-album-link");
  await page.waitForSelector(".gallery-grid");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "mobile album overflow");
  await page.click(".gallery-item");
  await page.waitForSelector(".gallery-dialog[open]");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "mobile lightbox overflow");
  await page.click(".gallery-dialog-close");
  await page.waitForSelector(".gallery-dialog", { hidden: true });
  await page.click(".theme-toggle");
  await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
  const light = await verifyPalette(page);
  assert.equal(light["--bg"], "#f4eddf");
  for (const surface of ["--bg","--bg-card","--bg-elevated","--bg-soft"]) assert.notEqual(light[surface], "#ffffff");
  if (process.env.GALLERY_SCREENSHOT_DIR) await page.screenshot({ path: process.env.GALLERY_SCREENSHOT_DIR + "/album-light-mobile.png", fullPage: true });
  await page.click(".gallery-page .back-link");
  await page.waitForSelector(".party-carousel");
  if (process.env.GALLERY_SCREENSHOT_DIR) await page.screenshot({ path: process.env.GALLERY_SCREENSHOT_DIR + "/home-light-mobile.png" });
  await page.setViewport({ width: 1440, height: 900, isMobile: false, hasTouch: false });
  if (process.env.GALLERY_SCREENSHOT_DIR) await page.screenshot({ path: process.env.GALLERY_SCREENSHOT_DIR + "/home-light-desktop.png" });
  assert.deepEqual(errors, [], "gallery browser errors");
  console.log(JSON.stringify({ ok: true, photos: photos.length, autoplay: true, automaticPause: true, manualControls: false, fullBannerLink: true, reducedMotion: true, lazy: true, keyboard: true, mobile: true, isolated: true }));
} finally { await browser.close(); }

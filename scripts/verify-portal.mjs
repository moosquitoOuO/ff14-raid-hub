import puppeteer from "puppeteer-core";

const BASE = process.env.PREVIEW_URL || "http://127.0.0.1:4173";
const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";

const pages = [
  { name: "home", path: "/#/" },
  { name: "tea-hub", path: "/#/raid/tea" },
  { name: "p15-sim", path: "/#/raid/tea/p15/sim", iframe: true },
  { name: "p2-guide", path: "/#/raid/tea/p2/guide", images: 10 },
  { name: "p2-sim", path: "/#/raid/tea/p2/sim", iframe: true },
  { name: "p4-guide", path: "/#/raid/tea/p4/guide", images: 37 },
  { name: "p4-sim", path: "/#/raid/tea/p4/sim", iframe: true },
];

function fail(message) {
  throw new Error(message);
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1440,1100"],
});

const report = [];

try {
  for (const spec of pages) {
    const page = await browser.newPage();
    const consoleErrors = [];
    const failed = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(String(err)));
    page.on("requestfailed", (req) => {
      failed.push(`${req.failure()?.errorText || "failed"} ${req.url()}`);
    });
    page.on("response", (res) => {
      if (res.status() >= 400) failed.push(`${res.status()} ${res.url()}`);
    });

    await page.setViewport({ width: 1440, height: 1100 });
    await page.goto(`${BASE}${spec.path}`, { waitUntil: "networkidle0", timeout: 60000 });
    await page.waitForSelector("body", { timeout: 15000 });

    const title = await page.title();
    const bodyText = await page.evaluate(() => document.body.innerText);
    if (!bodyText.includes("早八健康步道")) fail(`${spec.name}: missing raid group name`);

    if (spec.images) {
      await page.waitForFunction(
        (count) => document.querySelectorAll(".diagram-figure img").length === count,
        { timeout: 20000 },
        spec.images,
      );
      const imageState = await page.evaluate(() =>
        [...document.querySelectorAll(".diagram-figure img")].map((img) => ({
          src: img.getAttribute("src"),
          complete: img.complete,
          width: img.naturalWidth,
          height: img.naturalHeight,
        })),
      );
      const broken = imageState.filter((img) => !img.complete || img.width === 0 || img.height === 0);
      if (broken.length) fail(`${spec.name}: broken images ${JSON.stringify(broken)}`);
    }

    if (spec.iframe) {
      const frameHandle = await page.waitForSelector("iframe.sim-frame", { timeout: 15000 });
      const frame = await frameHandle.contentFrame();
      if (!frame) fail(`${spec.name}: iframe has no content frame`);
      await frame.waitForSelector("body", { timeout: 15000 });
      const frameText = await frame.evaluate(() => document.body.innerText.slice(0, 400));
      if (!frameText.trim()) fail(`${spec.name}: simulator iframe rendered empty`);
    }

    if (consoleErrors.length) fail(`${spec.name}: console errors ${consoleErrors.join(" | ")}`);
    if (failed.length) fail(`${spec.name}: failed requests ${failed.join(" | ")}`);

    report.push({
      name: spec.name,
      title,
      images: spec.images ?? 0,
      iframe: Boolean(spec.iframe),
    });
    await page.close();
  }

  const page = await browser.newPage();
  const consoleErrors = [];
  const failed = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err)));
  page.on("requestfailed", (req) => failed.push(req.url()));
  page.on("response", (res) => {
    if (res.status() >= 400) failed.push(`${res.status()} ${res.url()}`);
  });
  await page.setViewport({ width: 1440, height: 1100 });
  await page.goto(`${BASE}/#/raid/tea/p2/guide`, { waitUntil: "networkidle0" });

  const themeBefore = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.click(".theme-toggle");
  const themeAfter = await page.evaluate(() => document.documentElement.dataset.theme);
  if (themeBefore !== "dark" || themeAfter !== "light") {
    fail(`theme toggle failed: ${themeBefore} -> ${themeAfter}`);
  }

  const leaked = await page.evaluate(() => {
    const text = document.body.innerText;
    return ["v6-polish", "版本：", "concise", "精簡查核", "[!TIP]", "[!WARNING]"].filter((item) => text.includes(item));
  });
  if (leaked.length) fail(`public guide leaked internal metadata: ${leaked.join(", ")}`);

  await page.click('.toc a[href*="section=stage-1"], .toc a[href="#stage-1"]');
  await page.waitForFunction(() => {
    const top = document.getElementById("stage-1")?.getBoundingClientRect().top;
    return typeof top === "number" && top > 40 && top < 220;
  }, { timeout: 4000 });
  await page.click(".theme-toggle");
  const themeBack = await page.evaluate(() => document.documentElement.dataset.theme);
  if (themeBack !== "dark") fail(`theme did not return to dark: ${themeBack}`);

  await page.click(".diagram-figure img");
  await page.waitForSelector(".lightbox", { timeout: 5000 });
  const lightboxText = await page.$eval(".lightbox", (el) => el.textContent || "");
  if (!lightboxText.includes("放大檢視") || !lightboxText.includes("圖 01")) {
    fail(`lightbox caption unexpected: ${lightboxText}`);
  }
  await page.keyboard.press("Escape");
  await page.waitForSelector(".lightbox", { hidden: true, timeout: 5000 });

  await page.click(".diagram-figure img");
  await page.waitForSelector(".lightbox", { timeout: 5000 });
  await page.click(".lightbox", { offset: { x: 8, y: 8 } });
  await page.waitForSelector(".lightbox", { hidden: true, timeout: 5000 });

  const credits = await page.goto(`${BASE}/#/`, { waitUntil: "networkidle0" }).then(() =>
    page.evaluate(() => document.body.innerText),
  );
  if (!credits.includes("霜璃娜")) fail("home is missing editor 霜璃娜");

  if (consoleErrors.length) fail(`interaction console errors ${consoleErrors.join(" | ")}`);
  if (failed.length) fail(`interaction failed requests ${failed.join(" | ")}`);

  console.log(JSON.stringify({ ok: true, report, theme: "dark/light/dark", lightbox: true }, null, 2));
} finally {
  await browser.close();
}

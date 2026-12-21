import { existsSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { createServer } from "vite";

const BASE = (process.env.PREVIEW_URL || "http://127.0.0.1:4173").replace(/\/+$/, "");
const CHROME = process.env.CHROME_PATH || ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(existsSync);
if (!CHROME) throw new Error("No Chrome/Chromium executable; set CHROME_PATH.");

// Read the same typed registry that the app uses, including Vite Markdown imports.
const registry = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: "custom" });
let raids;
try {
  ({ raids } = await registry.ssrLoadModule("/src/data/raids.ts"));
} finally {
  await registry.close();
}
const pages = [{ name: "home", path: "/#/" }];
for (const raid of raids.filter((r) => r.status === "live")) {
  const raidPath = "/#/raid/" + raid.id;
  pages.push({ name: raid.id, path: raidPath, raid: true });
  for (const phase of raid.phases.filter((p) => p.status === "live")) {
    const path = raidPath + "/" + phase.id;
    const name = raid.id + "/" + phase.id;
    if (!phase.guide && !phase.simulator) throw new Error(name + " is live without content");
    if (phase.guide) {
      pages.push({ name: name + "/guide", path: path + "/guide", images: phase.guide.diagramCount, linkFrom: raidPath });
    }
    if (phase.simulator) {
      const asset = new URL(phase.simulator.src, BASE + "/").pathname.match(/(?:^|\/)(sims\/.+)$/)?.[1];
      if (!asset) throw new Error(name + ": invalid simulator asset " + phase.simulator.src);
      pages.push({ name: name + "/sim", path: path + "/sim", iframe: asset, linkFrom: raidPath });
    }
  }
}
if (pages.some((spec) => spec.name === "uwu/p1/sim")) {
  throw new Error("Garuda is guide-only.");
}
if (!pages.some((spec) => spec.images !== undefined || spec.iframe)) throw new Error("No live content in raid registry.");

function fail(message) {
  throw new Error(message);
}

async function smokeSimulator(spec, frame) {
  const opts = { timeout: 8000, visible: true };
  const stateOpts = { timeout: 8000 };
  await frame.waitForSelector(spec.name === "tea/p2/sim" ? "#arenaSvg" : "canvas, [data-smoke-arena], svg[role=img], svg[role=application]", opts);
  if (spec.name === "tea/p2/sim") {
    const role = '#rolePills [data-role="H1"]';
    const mode = '#modeSeg [data-mode="challenge"]';
    await frame.waitForSelector(role, opts);
    await frame.click(role);
    await frame.waitForSelector(role + '[aria-pressed="true"]', opts);
    await frame.click(mode);
    await frame.waitForSelector(mode + '[aria-pressed="true"]', opts);
    await frame.waitForSelector("#startChallengeBtn", opts);
    await frame.click("#startChallengeBtn");
    await frame.waitForSelector("#startChallengeBtn", { timeout: 8000, hidden: true });
    await frame.waitForSelector("#hintToggleWrap", { timeout: 8000, hidden: true });
    await frame.waitForFunction(() => {
      const state = window.__TEA_SIM__?.getState();
      return state?.playerRole === "H1" && state.mode === "challenge" && !state.waitingStart && state.running;
    }, stateOpts);
    return "role-and-challenge-start";
  }
  if (spec.name.startsWith("uwu/")) {
    await frame.waitForSelector("#start", opts);
    await frame.click("#start");
    await frame.waitForFunction(() => {
      const run = window.__UWU_RT__?.snapshot();
      return run?.status === "running" && run.time > 0.1;
    }, stateOpts);
    return "real-time-clock-start";
  }
  const label = { "tea/p1/sim": "開始練習", "tea/p15/sim": "▶ 開始", "tea/p3/sim": "▶ 開始", "tea/p4/sim": "▶ 開始練習" }[spec.name];
  if (label) {
    const control = await frame.waitForFunction((value) => Array.from(document.querySelectorAll("button")).find((b) => b.innerText.trim() === value && b.getClientRects().length > 0), stateOpts, label);
    const button = control.asElement();
    if (!button) fail(spec.name + ": cannot activate " + label);
    await button.click();
    await frame.waitForFunction((value) => !Array.from(document.querySelectorAll("button")).some((b) => b.innerText.trim() === value && b.getClientRects().length > 0), stateOpts, label);
    return "practice-start";
  }
  return "arena-only (no interaction adapter)";
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1440,1100"],
});

async function newSmokePage() {
  const page = await browser.newPage();
  // The portal can fall back to local fonts; isolate that optional CDN from route QA.
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.hostname === "fonts.googleapis.com" && request.resourceType() === "stylesheet") {
      return request.respond({ status: 200, contentType: "text/css", body: "" });
    }
    return request.continue();
  });
  return page;
}

const report = [];

try {
  for (const spec of pages) {
    const page = await newSmokePage();
    const consoleErrors = [];
    const failed = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text() + " " + (msg.location().url || ""));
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

    if (spec.images !== undefined) {
      await page.waitForSelector(".guide-body", { timeout: 15000 });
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

    if (spec.raid) {
      const hrefs = await page.$$eval(".roadmap a", (links) => links.map((a) => new URL(a.href).hash));
      for (const child of pages.filter((item) => item.linkFrom === spec.path)) {
        if (!hrefs.includes(child.path.slice(1))) fail(spec.name + ": missing navigation to " + child.path);
      }
    }

    let interaction;
    if (spec.iframe) {
      const frameHandle = await page.waitForSelector("iframe.sim-frame", { timeout: 15000 });
      const frame = await frameHandle.contentFrame();
      if (!frame) fail(`${spec.name}: iframe has no content frame`);
      await frame.waitForSelector("body", { timeout: 15000 });
      if (!new URL(frame.url()).pathname.endsWith("/" + spec.iframe)) fail(spec.name + ": wrong iframe asset " + frame.url());
      const frameText = await frame.evaluate(() => document.body.innerText.slice(0, 400));
      if (!frameText.trim()) fail(`${spec.name}: simulator iframe rendered empty`);
      interaction = await smokeSimulator(spec, frame);
    }

    if (consoleErrors.length) fail(`${spec.name}: console errors ${consoleErrors.join(" | ")}`);
    if (failed.length) fail(`${spec.name}: failed requests ${failed.join(" | ")}`);

    report.push({
      name: spec.name,
      title,
      images: spec.images ?? 0,
      iframe: Boolean(spec.iframe),
      interaction,
    });
    await page.close();
  }

  const page = await newSmokePage();
  const consoleErrors = [];
  const failed = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text() + " " + (msg.location().url || ""));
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
    return ["v6-polish", "v8-chakram-fix", "版本：", "concise", "精簡查核", "[!TIP]", "[!WARNING]"].filter((item) => text.includes(item));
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

  // Exercise actual phase links in both raids, both modes and narrow viewports.
  const navigationPage = await newSmokePage();
  const navTo = async (route) => {
    await navigationPage.goto(`${BASE}/#${route}`, { waitUntil: "domcontentloaded" });
    await navigationPage.waitForSelector(".site-header");
  };
  const assertHeader = async (expectedRaid) => {
    const links = await navigationPage.$$eval(".header-nav a", (anchors) =>
      anchors.map((anchor) => anchor.getAttribute("href")));
    const expected = expectedRaid ? ["#/", `#/raid/${expectedRaid}`] : ["#/"];
    if (links.join("|") !== expected.join("|")) fail("wrong header raid links: " + links.join(", "));
  };
  const anchorTarget = (selector) => navigationPage.$eval(selector, (anchor) => anchor.getAttribute("href"));
  const assertLink = async (selector, expected) => {
    await navigationPage.waitForSelector(selector);
    if (await anchorTarget(selector) !== expected) fail("wrong adjacent phase: " + selector);
  };
  const waitForRoute = (route) => navigationPage.waitForFunction(
    (value) => location.hash === "#" + value, { timeout: 9000 }, route);
  await navigationPage.setViewport({ width: 1440, height: 960 });
  await navTo("/");
  await assertHeader(null);
  await navTo("/raid/uwu/p2/guide");
  await assertHeader("uwu");
  await assertLink('.phase-navigation--top a[rel="prev"]', "#/raid/uwu/p1/guide");
  await assertLink('.phase-navigation--bottom a[rel="next"]', "#/raid/uwu/p3/guide");
  await navigationPage.focus('.phase-navigation--bottom a[rel="next"]');
  await navigationPage.keyboard.press("Enter");
  await waitForRoute("/raid/uwu/p3/guide");
  await navigationPage.waitForFunction(() =>
    window.scrollY < 5 && document.activeElement === document.querySelector(".phase-hero h1"));
  await navigationPage.keyboard.press("Tab");
  if (await navigationPage.evaluate(() => window.scrollY > window.innerHeight)) {
    fail("keyboard focus jumped to the next guide's footer");
  }
  await navTo("/raid/tea/p15/guide");
  await assertHeader("tea");
  await assertLink('.phase-navigation--top a[rel="prev"]', "#/raid/tea/p1/guide");
  await assertLink('.phase-navigation--top a[rel="next"]', "#/raid/tea/p2/guide");
  await navTo("/raid/tea/p4/guide");
  await navigationPage.waitForSelector(".phase-navigation--top");
  if (await navigationPage.$('.phase-navigation--top a[rel="next"]')) fail("last phase must not leave its raid");
  await navTo("/raid/uwu/p1/sim");
  await waitForRoute("/raid/uwu/p1/guide");
  await navigationPage.waitForSelector(".guide-body");
  if (await navigationPage.$('.phase-navigation--top a[rel="prev"]')) fail("first phase must not wrap");
  for (const width of [320, 390]) {
    await navigationPage.setViewport({ width, height: 720, isMobile: true, hasTouch: true });
    await navTo("/raid/uwu/p2/sim");
    await assertHeader("uwu");
    await assertLink('.phase-navigation--simulator a[rel="prev"]', "#/raid/uwu/p1/guide");
    await assertLink('.phase-navigation--simulator a[rel="next"]', "#/raid/uwu/p3/sim");
    const fallback = await navigationPage.$eval('.phase-navigation--simulator a[rel="prev"]',
      (anchor) => anchor.innerText.includes("僅有攻略"));
    if (!fallback) fail("simulator to guide fallback is not labelled");
    const metrics = await navigationPage.$eval(".sim-frame", (frame) => ({
      pageFits: document.documentElement.scrollWidth <= window.innerWidth + 1,
      arena: frame.getBoundingClientRect().height,
    }));
    if (!metrics.pageFits || metrics.arena < 420) fail("mobile navigation crowds or overflows simulator: " + JSON.stringify({ width, ...metrics }));
    await navigationPage.click('.phase-navigation--simulator a[rel="next"]');
    await waitForRoute("/raid/uwu/p3/sim");
    await navigationPage.select(".sim-toolbar select", "p1");
    await waitForRoute("/raid/uwu/p1/guide");
    await navigationPage.waitForSelector(".guide-body");
  }
  await navigationPage.close();

  const assertFeedback = async (targetPage, phaseLabel, initialKind) => {
    await targetPage.waitForSelector(".feedback-form");
    const notice = await targetPage.$eval(".feedback-notice", (el) => el.textContent || "");
    if (!notice.includes("不會公開") || !notice.includes("無需登入")) fail("feedback privacy notice missing");
    if (await targetPage.$('.feedback-page a[href*="github.com"]')) fail("feedback links to GitHub");
    const form = await targetPage.$eval("#feedback-kind", (el) => ({
      options: [...el.options].slice(1).map((option) => option.value), value: el.value,
    }));
    if (form.options.join() !== "guide,sim,website" || form.value !== initialKind) fail("wrong feedback categories");
    const label = await targetPage.evaluate(() => document.querySelector(".feedback-context")?.textContent ?? "");
    if (phaseLabel ? !label.includes(phaseLabel) : label !== "") fail("wrong feedback context");
  };

  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.click('.site-footer a[href="#/feedback"]');
  await assertFeedback(page, null, "");
  if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) {
    fail("feedback route overflows a mobile viewport");
  }

  await page.goto(`${BASE}/#/raid/uwu/p2/guide`);
  await page.click('.phase-hero a[href*="/feedback?"]');
  const uwuPhase = raids.find((raid) => raid.id === "uwu").phases.find((phase) => phase.id === "p2");
  const phaseLabel = raids.find((raid) => raid.id === "uwu").name + " · " + uwuPhase.code + " " + uwuPhase.name;
  await assertFeedback(page, phaseLabel, "guide");
  await page.click('.feedback-page .back-link');
  await page.waitForSelector(".phase-hero");

  await page.goto(`${BASE}/#/raid/uwu/p2/sim`, { waitUntil: "networkidle0" });
  const simPageUrl = page.url();
  const simFrame = await page.$eval("iframe.sim-frame", (frame) => frame.src);
  const feedbackTab = browser.waitForTarget((target) => target.opener() === page.target() ||
    target.url().startsWith(`${BASE}/#/feedback?raid=uwu&phase=p2&view=sim`), { timeout: 6000 });
  await page.click('.sim-toolbar a[href*="/feedback?"][target="_blank"]');
  const tab = await (await feedbackTab).page();
  if (!tab) fail("simulator feedback failed to open in a new tab");
  await assertFeedback(tab, phaseLabel, "sim");
  // Stub transport only, leaving the actual form and submission state transitions intact.
  await tab.evaluate(() => {
    window.feedbackRequests = [];
    window.fetch = async (url, options) => {
      const body = JSON.parse(options.body);
      window.feedbackRequests.push({ url, body, credentials: options.credentials, method: options.method });
      if (window.feedbackRequests.length === 1) throw new TypeError("offline");
      return Response.json({ ok: true, id: body.id }, { status: 201 });
    };
  });
  await tab.type("#feedback-title", "火神範圍檢查測試");
  await tab.type("#feedback-body", "自動測試文字，用來確認表單會保留先前輸入的內容和種子碼。");
  await tab.type("#feedback-seed", "ifrit-seed-42");
  const formUrl = tab.url();
  await tab.click('.feedback-form button[type="submit"]');
  await tab.waitForSelector(".feedback-error");
  const preserved = await tab.$eval("#feedback-seed", (input) => input.value);
  if (preserved !== "ifrit-seed-42") fail("feedback lost inputs after a failed submission");
  await tab.click('.feedback-form button[type="submit"]');
  await tab.waitForSelector(".feedback-success code");
  const receipt = await tab.$eval(".feedback-success code", (el) => el.textContent);
  const requests = await tab.evaluate(() => window.feedbackRequests);
  if (formUrl !== tab.url() || requests.length !== 2 ||
      requests.some(({ url, body, credentials, method }) =>
        new URL(url).hostname !== "ff14-raid-hub-feedback-cyrus.tenaciousode8.chatgpt.site" ||
        new URL(url).pathname !== "/api/feedback" || method !== "POST" || credentials !== "omit" ||
        body.id !== receipt || body.kind !== "sim" || body.raid !== "uwu" ||
        body.phase !== "p2" || body.view !== "sim" || body.seed !== "ifrit-seed-42" || body.website !== "")) {
    fail("incorrect feedback POST or changed receipt during retry");
  }
  if (page.url() !== simPageUrl || await page.$eval("iframe.sim-frame", (frame) => frame.src) !== simFrame) {
    fail("opening feedback navigated away from the active simulator");
  }
  await tab.close();

  if (consoleErrors.length) fail(`interaction console errors ${consoleErrors.join(" | ")}`);
  if (failed.length) fail(`interaction failed requests ${failed.join(" | ")}`);

  console.log(JSON.stringify({ ok: true, report, theme: "dark/light/dark", lightbox: true, feedback: true }, null, 2));
} finally {
  await browser.close();
}

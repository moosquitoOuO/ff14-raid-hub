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
    await frame.waitForSelector("#tea-role", opts);
    await frame.select("#tea-role","H1");
    await frame.select("#tea-mode","challenge");
    await frame.waitForSelector("#tea-start", opts);
    await frame.click("#tea-start");
    await frame.waitForFunction(()=>document.querySelector("#tea-start").disabled);
    await frame.waitForFunction(() => {
      const state = window.__TEA_SIM__?.getState();
      return state?.playerRole === "H1" && state.mode === "challenge" && !state.waitingStart && state.running;
    }, stateOpts);
    return "role-and-challenge-start";
  }
  if (spec.name === "tea/p1/sim" || spec.name === "tea/p3/sim") {
    const p1 = spec.name === "tea/p1/sim";
    await frame.waitForSelector("#tea-start", opts);
    await frame.click("#tea-start");
    await frame.waitForFunction(p1 => p1 ? window.__TEA_P1_STATE__?.().t > 0.1
      : window.__TEA_P3__?.snapshot().time > 0.1, stateOpts, p1);
    const coords = () => frame.evaluate(p1 => p1 ? window.__TEA_P1_STATE__().actors.MT.p
      : window.__TEA_P3__.snapshot().actors[window.__TEA_P3__.snapshot().role].p, p1);
    const before = await coords();
    await frame.focus("#arena");
    await frame.page().keyboard.down("d");
    try {
      await frame.waitForFunction((p1, before) => {
        const pos = p1 ? window.__TEA_P1_STATE__().actors.MT.p
          : window.__TEA_P3__.snapshot().actors[window.__TEA_P3__.snapshot().role].p;
        return Math.hypot(pos[0]-before[0],pos[1]-before[1]) > (p1 ? .025 : 1);
      }, stateOpts, p1, before);
    } finally { await frame.page().keyboard.up("d"); }
    await frame.click("#tea-pause");
    const clock = () => frame.evaluate(p1 => p1 ? window.__TEA_P1_STATE__().t : window.__TEA_P3__.snapshot().time, p1);
    const paused = await clock();
    await new Promise(resolve => setTimeout(resolve, 180));
    if (await clock() !== paused) fail(spec.name + ": clock advanced while paused");
    await frame.click("#tea-retry");
    await frame.waitForFunction(p1 => p1 ? window.__TEA_P1_STATE__().t < .5
      : window.__TEA_P3__.snapshot().time < .5, stateOpts, p1);
    return "real-time clock, actual movement, pause and reset";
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
  if (/^(?:m[5-8]s|dsr|fru|top)\//.test(spec.name)) {
    const phase = spec.name.split("/")[1];
    if (new URL(frame.url()).searchParams.get("phase") !== phase) fail(spec.name + ": wrong iframe phase");
    await frame.waitForFunction((id) => document.querySelector("#phase")?.value === id, stateOpts, phase);
    await frame.waitForSelector("#start", opts);
    await frame.click("#start");
    await frame.waitForFunction((id) =>
      document.documentElement.dataset.phase === id &&
      Number(document.documentElement.dataset.elapsed) > 0.1, stateOpts, phase);
    // P4.5 DSR opens with a forced pull west and a short movement lock.
    if (spec.name === "dsr/p45/sim") await frame.waitForFunction(() =>
      Number(document.documentElement.dataset.elapsed)>1.2 && Number(document.documentElement.dataset.x)<-10, stateOpts);
    const initialX = await frame.evaluate(() => Number(document.documentElement.dataset.x));
    const keyboard = frame.page().keyboard;
    const direction = spec.name.startsWith("top/") && initialX > 16 ? -1 : 1;
    const key = direction > 0 ? "d" : "a";
    await keyboard.down(key);
    try {
      await frame.waitForFunction((x, direction) =>
        direction * (Number(document.documentElement.dataset.x) - x) > 0.3, stateOpts, initialX, direction);
    } finally {
      await keyboard.up(key);
    }
    await frame.click("#pause");
    await frame.waitForFunction(() => document.documentElement.dataset.running === "false", stateOpts);
    const pausedTime = await frame.evaluate(() => document.documentElement.dataset.elapsed);
    await new Promise((resolve) => setTimeout(resolve, 180));
    if (pausedTime !== await frame.evaluate(() => document.documentElement.dataset.elapsed)) {
      fail(spec.name + ": clock advanced while paused");
    }
    await frame.click("#restart");
    await frame.waitForFunction((x) =>
      document.documentElement.dataset.running === "true" &&
      Math.abs(Number(document.documentElement.dataset.x) - x) < 0.01 &&
      Number(document.documentElement.dataset.elapsed) < 1, stateOpts, initialX);
    if (spec.name === "m5s/p2/sim") {
      await frame.waitForFunction(() => {
        const readout = document.querySelector("#status")?.textContent ?? "";
        const mechanic = document.querySelector("#mechanic")?.textContent ?? "";
        return !document.querySelector("#hints")?.checked &&
          /王正在讀條：[48] 拍節奏/.test(readout) &&
          /已錄入 [AB] 面/.test(readout) && /地火第/.test(mechanic);
      }, { timeout: 25000 });
    }
    return "phase-selected, held key moved player, pause froze clock and retry reset position";
  }
  const label = { "tea/p15/sim": "▶ 開始", "tea/p4/sim": "▶ 開始練習" }[spec.name];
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
      if (/^m[5-8]s\//.test(spec.name) && spec.images < 1) fail(spec.name + ": expected illustrated mechanism");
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

  await page.focus(".diagram-open");
  await page.keyboard.press("Enter");
  await page.waitForSelector("dialog.lightbox[open]", { timeout: 5000 });
  const lightboxInfo = await page.$eval(".lightbox", (el) => ({
    name: el.getAttribute("aria-label"), text: el.querySelector(".lightbox-caption")?.textContent,
    closeFocused: document.activeElement === el.querySelector(".lightbox-close"),
  }));
  if (!lightboxInfo.name?.includes("放大檢視") || !lightboxInfo.text?.includes("圖 01") || !lightboxInfo.closeFocused) {
    fail("lightbox did not expose caption, dialog name, or Close focus");
  }
  await page.keyboard.press("Escape");
  await page.waitForSelector(".lightbox", { hidden: true, timeout: 5000 });
  if (!await page.$eval(".diagram-open", (el) => document.activeElement === el)) fail("Escape lost diagram focus");

  await page.click(".diagram-open");
  await page.waitForSelector(".lightbox[open]", { timeout: 5000 });
  await page.mouse.click(2, 2);
  await page.waitForSelector(".lightbox", { hidden: true, timeout: 5000 });

  const polishPage = await newSmokePage();
  await polishPage.setViewport({ width: 1363, height: 936 });
  await polishPage.goto(`${BASE}/#/raid/tea/p4/guide`, { waitUntil: "networkidle0" });
  await polishPage.click(".diagram-open");
  await polishPage.waitForFunction(() => !document.querySelector(".lightbox-toolbar button:nth-child(3)")?.disabled);
  await polishPage.keyboard.press("+");
  await polishPage.keyboard.press("+");
  await polishPage.waitForFunction(() => document.querySelector(".lightbox-zoom")?.textContent === "150%");
  const measurements = await polishPage.$eval(".lightbox", (dialog) => {
    const pane = dialog.querySelector(".lightbox-viewport");
    const rect = pane.getBoundingClientRect();
    const buttons = [...dialog.querySelectorAll("button")].every((button) => {
      const b = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)) && b.bottom <= rect.top;
    });
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2,
      overflows: pane.scrollWidth > pane.clientWidth || pane.scrollHeight > pane.clientHeight, buttons,
      left: pane.scrollLeft, top: pane.scrollTop };
  });
  if (!measurements.buttons || !measurements.overflows) fail("P4 zoom clipped or covered the toolbar");
  await polishPage.mouse.move(measurements.x, measurements.y);
  await polishPage.mouse.down();
  await polishPage.mouse.move(measurements.x - 90, measurements.y - 100, { steps: 4 });
  await polishPage.mouse.up();
  const moved = await polishPage.$eval(".lightbox-viewport", (el) => [el.scrollLeft, el.scrollTop]);
  if (moved[0] === measurements.left && moved[1] === measurements.top) fail("desktop image pan did not scroll");
  await polishPage.click(".lightbox-close");
  await polishPage.waitForSelector(".lightbox", { hidden: true });

  await polishPage.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await polishPage.reload({ waitUntil: "networkidle0" });
  const scrolled = await polishPage.$$eval(".toc a[data-toc-id]", (links) => {
    const id = links[Math.floor(links.length / 2)]?.getAttribute("data-toc-id");
    const heading = id && document.getElementById(id);
    if (!heading) return null;
    window.scrollTo({ top: scrollY + heading.getBoundingClientRect().top - 170, behavior: "instant" });
    return id;
  });
  if (!scrolled) fail("P4 manual-scroll test could not find a section");
  await polishPage.waitForFunction((id) => scrollY > 700 &&
    document.querySelector(".toc a[aria-current=location]")?.getAttribute("data-toc-id") === id, {}, scrolled);
  const startingScroll = await polishPage.evaluate(() => scrollY);
  await polishPage.tap(".toc-toggle");
  await polishPage.waitForSelector(".toc.open", { visible: true });
  if (await polishPage.evaluate(() => scrollY) !== startingScroll) fail("opening mobile contents moved the page");

  const sectionLink = await polishPage.$eval(".toc-feedback", (el) =>
    new URLSearchParams(el.getAttribute("href").split("?")[1]).get("section"));
  if (sectionLink !== scrolled) fail("mobile feedback link did not track the manually scrolled section");
  await polishPage.tap(".toc-feedback");
  await polishPage.waitForSelector(".feedback-form");
  const returnSection = await polishPage.$eval(".feedback-page .back-link", (el) =>
    new URLSearchParams(el.getAttribute("href").split("?")[1]).get("section"));
  if (returnSection !== scrolled || await polishPage.evaluate(() => scrollY > 1)) {
    fail("feedback lost its section or opened below the form");
  }
  await polishPage.evaluate(() => {
    window.previewFeedback = null;
    window.fetch = async (_url, options) => {
      const feedback = JSON.parse(options.body);
      window.previewFeedback = feedback;
      return Response.json({ ok: true, id: feedback.id }, { status: 201 });
    };
  });
  const guideSource = await polishPage.$eval(".feedback-source code", el => el.textContent);
  if (!guideSource.startsWith("[攻略小節：")) fail("guide feedback missing verified section label");
  await polishPage.type("#feedback-title", "測試回報後返回攻略");
  await polishPage.type("#feedback-body", "這是本機測試，確認送出回報後可以回到同一個小節。");
  await polishPage.tap('.feedback-form button[type="submit"]');
  await polishPage.waitForSelector(".feedback-success");
  const guidePayload = await polishPage.evaluate(() => window.previewFeedback);
  if (guidePayload?.raid !== "tea" || guidePayload?.phase !== "p4" || guidePayload?.view !== "guide" ||
      Object.hasOwn(guidePayload, "section") || guidePayload.body !== guideSource + "\n這是本機測試，確認送出回報後可以回到同一個小節。") fail("guide feedback lost section label or had wrong context");
  await polishPage.tap(".feedback-page .back-link");
  await polishPage.waitForFunction((id) => {
    const h = document.getElementById(id), top = h?.getBoundingClientRect().top;
    return location.hash.startsWith("#/raid/tea/p4/guide?section=") && scrollY > 700 && top > 44 && top < 225;
  }, {}, scrolled);
  await new Promise((resolve) => setTimeout(resolve, 1850));
  const settledSection = await polishPage.$eval(".toc a[aria-current=location]", (el) => el.getAttribute("data-toc-id"));
  if (settledSection !== scrolled) fail("scroll tracking lost the returned section after settling");
  await polishPage.tap(".toc-toggle");
  const nextSection = await polishPage.$$eval(".toc.open a[data-toc-id]", (links) =>
    links[Math.floor(links.length / 2) + 1]?.getAttribute("data-toc-id"));
  if (!nextSection) fail("mobile TOC has no alternate section");
  await polishPage.tap(`.toc.open a[data-toc-id="${nextSection}"]`);
  await polishPage.waitForFunction((id) => {
    const top = document.getElementById(id)?.getBoundingClientRect().top;
    return document.querySelector(".toc-toggle")?.getAttribute("aria-expanded") === "false" && top > 44 && top < 225;
  }, {}, nextSection);
  await new Promise((resolve) => setTimeout(resolve, 1850));
  const selectedSection = await polishPage.$eval(".toc a[aria-current=location]", (el) => el.getAttribute("data-toc-id"));
  if (selectedSection !== nextSection) fail("mobile contents reverted to the prior heading after settling");
  const penultimate = await polishPage.$$eval(".toc a[data-toc-id]", (links) => links.at(-2)?.getAttribute("data-toc-id"));
  if (!penultimate) fail("mobile guide has no penultimate section");
  await polishPage.goto(`${BASE}/#/raid/tea/p4/guide?${new URLSearchParams({ section: penultimate })}`);
  await polishPage.waitForFunction((id) =>
    document.querySelector(".toc a[aria-current=location]")?.getAttribute("data-toc-id") === id, {}, penultimate);
  await new Promise((resolve) => setTimeout(resolve, 1850));
  const lastReport = await polishPage.$eval(".toc-feedback", (el) =>
    new URLSearchParams(el.getAttribute("href").split("?")[1]).get("section"));
  if (lastReport !== penultimate) fail("an explicit near-bottom link was replaced by the last section");
  await polishPage.goto(`${BASE}/#/feedback?raid=tea&phase=p4&view=guide&section=https%3A%2F%2Fexample.invalid`);
  await polishPage.waitForSelector(".feedback-page .back-link");
  if (await polishPage.$eval(".feedback-page .back-link", (el) => el.getAttribute("href")) !== "#/raid/tea/p4/guide") {
    fail("invalid section was not stripped from feedback return");
  }
  await polishPage.goto(`${BASE}/#/raid/tea/p4/guide`, { waitUntil: "networkidle0" });
  await polishPage.tap(".diagram-open");
  await polishPage.waitForSelector(".lightbox[open]");
  await polishPage.tap(".lightbox-toolbar button:nth-child(3)");
  await polishPage.tap(".lightbox-toolbar button:nth-child(3)");
  await polishPage.waitForFunction(() => document.querySelector(".lightbox-zoom")?.textContent === "150%");
  const touchPane = await polishPage.$eval(".lightbox-viewport", (el) => {
    const box = el.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2,
      left: el.scrollLeft, top: el.scrollTop, canPan: el.scrollWidth > el.clientWidth };
  });
  if (!touchPane.canPan) fail("mobile zoom did not allow horizontal pan");
  const touch = await polishPage.createCDPSession();
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: touchPane.x, y: touchPane.y }] });
  for (const px of [12, 35, 67, 96]) {
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: touchPane.x - px, y: touchPane.y }] });
  }
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await touch.detach();
  await polishPage.waitForFunction((x) => document.querySelector(".lightbox-viewport")?.scrollLeft > x + 10,
    { timeout: 5000 }, touchPane.left);
  await polishPage.tap(".lightbox-close");
  await polishPage.waitForSelector(".lightbox", { hidden: true });
  await polishPage.close();

  const credits = await page.goto(`${BASE}/#/`, { waitUntil: "networkidle0" }).then(() =>
    page.evaluate(() => document.body.innerText),
  );
  if (!credits.includes("編輯：霜璃娜、愛莉") || !credits.includes("攻略校對與模擬實測：Jack傑哥")) fail("home is missing distinct editor/reviewer credits");
  const disclaimer = await page.$eval(".site-disclaimer", el => el.textContent);
  if (!disclaimer.includes("AI") || !disclaimer.includes("固定團自用") || !disclaimer.includes("不對因參考本站所造成的後果負責")) fail("AI disclaimer missing");

  // Exercise actual phase links in both raids, both modes and narrow viewports.
  const navigationPage = await newSmokePage();
  const navTo = async (route) => {
    await navigationPage.goto(`${BASE}/#${route}`, { waitUntil: "domcontentloaded" });
    await navigationPage.waitForSelector(".site-header");
  };
  const assertHeader = async (expectedRaid) => {
    if (expectedRaid) {
      await navigationPage.waitForSelector(`.header-nav a[href="#/raid/${expectedRaid}"]`);
    }
    const links = await navigationPage.$$eval(".header-nav a", (anchors) =>
      anchors.map((anchor) => anchor.getAttribute("href")));
    if (await navigationPage.$eval(".brand-lockup", anchor => anchor.getAttribute("href")) !== "#/") fail("brand must return home");
    const expected = ["#/category/ultimate", "#/category/savage", "#/workshop"];
    if (new URL(navigationPage.url()).hash === "#/") {
      expected.push("#/gallery");
    }
    if (expectedRaid) expected.push(`#/raid/${expectedRaid}`);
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
  const ultimate = '[data-category="ultimate"]';
  const savage = '[data-category="savage"]';
  const seriesRoute = "#/category/savage/arcadion";
  const waitForCard = async (selector, href) => {
    await navigationPage.waitForFunction((section, target) => {
      const cards = document.querySelectorAll(section + " .raid-card");
      return cards.length === 1 && cards[0].getAttribute("href") === target;
    }, { timeout: 9000 }, selector, href);
  };
  // One actual card per group, with embedded edge controls only when another item exists.
  await waitForCard(ultimate, "#/raid/tea");
  await waitForCard(savage, seriesRoute);
  if (await navigationPage.$(savage + " .carousel-edge")) fail("single series exposes unusable edges");
  if (await navigationPage.$(".carousel-arrow")) fail("external carousel navigation remained");
  await navigationPage.mouse.move(0, 0);
  const resting = await navigationPage.$eval(ultimate + " .carousel-edge--next", el => getComputedStyle(el.querySelector("svg")).opacity);
  if (resting !== "0") fail("desktop edge is visible at rest");
  await navigationPage.hover(ultimate + " .carousel-edge--next");
  await navigationPage.waitForFunction(selector => Number(getComputedStyle(document.querySelector(selector + " svg")).opacity) > .5, {}, ultimate + " .carousel-edge--next");
  await navigationPage.click(ultimate + " .carousel-edge--next");
  await waitForCard(ultimate, "#/raid/uwu");
  await navigationPage.click(ultimate + " .carousel-edge--prev");
  await waitForCard(ultimate, "#/raid/tea");
  if (!navigationPage.url().endsWith("#/")) fail("edge click navigates away from carousel");
  // Home retains keyboard/click carousel controls, but decorative banners
  // omit encounter/phase statistics.
  const assertHomeBanner = async () => {
    const result = await navigationPage.evaluate(() => ({
      counts: !!document.querySelector(".home-page .hero-facts, .home-page .phase-count"),
      phaseText: [...document.querySelectorAll(".home-page .raid-card-copy, .home-page .party-copy")].some(el => /\bP[1-9](?:\.\d+)?\b|階段|段可練/.test(el.textContent)),
    }));
    if (result.counts || result.phaseText) fail("homepage banners still show raid/phase details: " + JSON.stringify(result));
  };
  await assertHomeBanner();
  await navigationPage.focus(ultimate + " .carousel-edge--prev");
  await navigationPage.keyboard.press("ArrowLeft");
  await waitForCard(ultimate, "#/raid/" + raids.filter(raid => raid.status === "live" && raid.category === "ultimate").at(-1).id);
  await navigationPage.keyboard.press("ArrowRight");
  await waitForCard(ultimate, "#/raid/tea");
  for (const [i, id] of raids.filter(raid => raid.status === "live" && raid.category === "ultimate").map(raid=>raid.id).entries()) {
    await navigationPage.click(ultimate + ` .carousel-dots button:nth-child(${i+1})`);
    await waitForCard(ultimate, "#/raid/" + id);
    await assertHomeBanner();
  }

  const expectedUltimate = raids.filter(raid => raid.status === "live" && raid.category === "ultimate").map(raid => "#/raid/" + raid.id);
  const expectedFloors = ["m5s","m6s","m7s","m8s"].map(id => "#/raid/" + id);
  const assertList = async (expected, selector) => {
    await navigationPage.waitForSelector(selector + " .raid-list .raid-card, " + selector + ".raid-list .raid-card");
    const result = await navigationPage.evaluate((selector) => {
      const cards = [...document.querySelectorAll(selector + " .raid-card")];
      const rects = cards.map(card => card.getBoundingClientRect());
      return {
        hrefs: cards.map(card => card.getAttribute("href")),
        stacked: rects.every((rect, i) => !i || rect.top >= rects[i-1].bottom - 1),
        rowArt: cards.every(card => {
          const art = card.querySelector(".raid-card-art").getBoundingClientRect();
          const copy = card.querySelector(".raid-card-copy").getBoundingClientRect();
          return innerWidth > 600 ? art.right <= copy.left + 1 : art.bottom <= copy.top + 1;
        }),
        stats: cards.every(card => !!card.querySelector(".phase-count")),
        controls: !!document.querySelector(".raid-carousel, .carousel-edge, .carousel-dots, .carousel-controls, .party-carousel"),
        fits: document.documentElement.scrollWidth <= innerWidth + 1 && rects.every(rect => rect.left >= 0 && rect.right <= innerWidth + 1)
      };
    }, selector);
    if (result.hrefs.join() !== expected.join() || !result.stacked || !result.rowArt || !result.stats || result.controls || !result.fits)
      fail("invalid category/floor list: " + JSON.stringify(result));
  };
  for (const width of [1440, 390, 320]) {
    await navigationPage.setViewport({ width, height: 960, isMobile: width < 600, hasTouch: width < 600 });
    for (const theme of ["dark", "light"]) {
      await navTo("/");
      await navigationPage.waitForSelector(".party-carousel");
      if (await navigationPage.evaluate(() => document.documentElement.dataset.theme) !== theme) {
        await navigationPage.click(".theme-toggle");
        await navigationPage.waitForFunction(theme => document.documentElement.dataset.theme === theme, {}, theme);
      }
      await assertHomeBanner();
      await navigationPage.click(".raid-dropdown-trigger");
      await navigationPage.click('.header-nav a[href="#/category/ultimate"]');
      await waitForRoute("/category/ultimate");
      await assertList(expectedUltimate, ultimate);
      // Direct URL reload must render the same list as the top navigation.
      await navigationPage.reload({ waitUntil:"domcontentloaded" });
      await assertList(expectedUltimate, ultimate);
      for (const href of expectedUltimate) {
        await navigationPage.click(`.raid-card[href="${href}"]`);
        await waitForRoute(href.slice(1));
        await navigationPage.waitForSelector(".roadmap-item");
        await navigationPage.click(".back-link");
        await waitForRoute("/category/ultimate");
        await assertList(expectedUltimate, ultimate);
      }
      await navigationPage.click(".raid-dropdown-trigger");
      await navigationPage.click('.header-nav a[href="#/category/savage"]');
      await waitForRoute("/category/savage");
      await assertList([seriesRoute], savage);
      await navigationPage.reload({ waitUntil:"domcontentloaded" });
      await assertList([seriesRoute], savage);
      await navigationPage.click(savage + " .raid-card");
      await waitForRoute(seriesRoute.slice(1));
      await assertList(expectedFloors, ".series-floors");
      await navigationPage.reload({ waitUntil:"domcontentloaded" });
      await assertList(expectedFloors, ".series-floors");
      const tiers = await navigationPage.$$eval(".series-tier-status > span", items => items.map(el => ({text:el.textContent, live:el.classList.contains("series-tier-live")})));
      if (tiers.length !== 3 || tiers[0].live || !tiers[1].live || tiers[2].live || !tiers[1].text.includes("次重量級") || !tiers[0].text.includes("未收錄")) fail("wrong live tier classification");
      for (const href of expectedFloors) {
        await navigationPage.click(`.series-floor[href="${href}"]`);
        await waitForRoute(href.slice(1));
        await navigationPage.waitForSelector(".roadmap-item");
        await navigationPage.click(".back-link");
        await waitForRoute(seriesRoute.slice(1));
        await assertList(expectedFloors, ".series-floors");
      }
    }
  }
  await navigationPage.setViewport({ width: 1440, height: 960 });
  await navigationPage.click('.raid-card[href="#/raid/m5s"]');
  await waitForRoute("/raid/m5s");
  await assertHeader("m5s");
  await navigationPage.click('.roadmap-item a[href="#/raid/m5s/p1/guide"]');
  await waitForRoute("/raid/m5s/p1/guide");
  await assertLink('.phase-navigation--top a[rel="next"]', "#/raid/m5s/p2/guide");
  await navigationPage.click('.phase-hero a[href*="/feedback?"]');
  await navigationPage.waitForSelector(".feedback-context");
  if (!(await navigationPage.$eval(".feedback-context", (el) => el.textContent.includes("P1"))))
    fail("M5S feedback omitted phase context");
  const returnHref = await anchorTarget(".feedback-page .back-link");
  const section = new URLSearchParams(new URL(navigationPage.url()).hash.split("?")[1]).get("section");
  const guideReturn = "/raid/m5s/p1/guide" + (section ? `?${new URLSearchParams({ section })}` : "");
  if (returnHref !== "#" + guideReturn) fail("M5S feedback lost its guide context");
  await navigationPage.click(".feedback-page .back-link");
  await waitForRoute(guideReturn);
  // Localized guide headings retain their public section IDs; both spellings
  // must survive a feedback round-trip and resolve to exactly one real heading.
  const renamedSections = [
    ["m6s","p1","色彩狂熱-看高舉的手","色彩暴亂-看高舉的手","色彩暴亂"],
    ["m8s","p1","大地的呼喚-石柱與十字光牙","大地之喚-石柱與十字光牙","大地之喚"],
    ["m8s","p2","光狼招來-mmw","光狼召喚-mmw","光狼召喚"],
    ["m8s","p2","光狼陣與三輪以太","光狼陣與三輪乙太","光狼陣與三輪乙太"],
    ["m8s","p3","幻狼招來-一-二刀的安全角-換到三-四刀的安全角","幻狼召喚-一-二刀的安全角-換到三-四刀的安全角","幻狼召喚"],
    ["m8s","p4","傳送與爆震","傳送與大地槌","傳送與大地槌"],
    ["m8s","p5","雙牙暴風擊-為甚麼要兩島同時引導","雙牙暴風擊-為什麼要兩島同時引導","為什麼要兩島同時引導"],
    ["m8s","p5","光牙招來-回天動地-先讀本島-再讀隔壁","光牙召喚-回天動地-先讀本島-再讀隔壁","光牙召喚"],
  ];
  for (const [raid, phase, canonical, corrected, label] of renamedSections) {
    const expected = "/raid/" + raid + "/" + phase + "/guide?" + new URLSearchParams({section:canonical});
    for (const section of [canonical, corrected]) {
      const feedback = "/feedback?" + new URLSearchParams({raid,phase,view:"guide",section});
      await navTo(feedback);
      await navigationPage.waitForSelector(".feedback-context");
      if (!(await navigationPage.$eval(".feedback-context", el => el.textContent)).includes(label))
        fail("localized feedback lost section: " + section);
      await assertLink(".feedback-page .back-link", "#" + expected);
      await navigationPage.click(".feedback-page .back-link");
      await waitForRoute(expected);
      await navigationPage.waitForFunction((id, text) => {
        const matches = [...document.querySelectorAll("[id]")].filter(el => el.id === id);
        return matches.length === 1 && matches[0].matches("h2,h3") && matches[0].textContent.includes(text);
      }, {}, canonical, label);
    }
  }
  for (const [raid, final] of [["m6s",5], ["m7s",3], ["m8s",7]]) {
    await navTo("/raid/" + raid + "/p1/guide");
    await assertHeader(raid);
    await assertLink('.phase-navigation--top a[rel="next"]', "#/raid/" + raid + "/p2/guide");
    if (await navigationPage.$('.phase-navigation--top a[rel="prev"]')) fail(raid + " first guide wraps");
    await navigationPage.click('.phase-hero a[href*="/feedback?"]');
    await navigationPage.waitForSelector(".feedback-context");
    const url = new URLSearchParams(new URL(navigationPage.url()).hash.split("?")[1]);
    if (url.get("raid") !== raid || url.get("phase") !== "p1" || url.get("view") !== "guide") {
      fail(raid + " feedback context missing");
    }
    await navigationPage.click(".feedback-page .back-link");
    await navigationPage.waitForSelector(".guide-body");
    await navTo("/raid/" + raid + "/p" + final + "/sim");
    await assertHeader(raid);
    await assertLink('.phase-navigation--simulator a[rel="prev"]', "#/raid/" + raid + "/p" + (final - 1) + "/sim");
    if (await navigationPage.$('.phase-navigation--simulator a[rel="next"]')) fail(raid + " last simulator wraps");
  }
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
    await navTo("/raid/m5s/p2/sim");
    await assertHeader("m5s");
    await assertLink('.phase-navigation--simulator a[rel="next"]', "#/raid/m5s/p3/sim");
    const m5Fits = await navigationPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    if (!m5Fits) fail("M5S simulator shell overflows at " + width);
    for (const raid of ["m6s", "m7s", "m8s"]) {
      await navTo("/raid/" + raid + "/p2/sim");
      await assertHeader(raid);
      await assertLink('.phase-navigation--simulator a[rel="next"]', "#/raid/" + raid + "/p3/sim");
      const fits = await navigationPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      if (!fits) fail(raid + " simulator shell overflows at " + width);
    }
    // Every live simulator (including long selected/adjacent phase labels)
    // must leave sufficient vertical play space on narrow 720px-tall phones.
    for (const raid of raids.filter(r => r.status === "live")) {
      for (const phase of raid.phases.filter(p => p.status === "live" && p.simulator)) {
        await navTo("/raid/" + raid.id + "/" + phase.id + "/sim");
        await navigationPage.waitForSelector(".sim-frame");
        const bounds = await navigationPage.$eval(".sim-frame", frame => ({
          fits: document.documentElement.scrollWidth <= window.innerWidth + 1,
          arena: frame.getBoundingClientRect().height,
        }));
        if (!bounds.fits || bounds.arena < 420)
          fail("narrow arena regression: " + JSON.stringify({width, raid:raid.id, phase:phase.id, ...bounds}));
      }
    }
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
    await navigationPage.focus(".sim-disclaimer summary");
    await navigationPage.keyboard.press("Space");
    await navigationPage.waitForSelector(".sim-disclaimer[open] > p", { visible: true });
    const disclosureFits = await navigationPage.$eval(".sim-disclaimer[open] > p", el => {
      const rect = el.getBoundingClientRect();
      return rect.left >= 0 && rect.right <= innerWidth + 1 && el.textContent.includes("AI") && el.textContent.includes("固定團自用");
    });
    if (!disclosureFits) fail("mobile simulator disclaimer clipped/missing");
    await navigationPage.focus(".sim-disclaimer summary");
    await navigationPage.keyboard.press("Space");
    await navigationPage.waitForSelector(".sim-disclaimer:not([open])");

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

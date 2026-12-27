import {reachLessonAction} from './workshop/lesson-action-helper.mjs';
import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import puppeteer from "puppeteer-core";
import {createServer as viteServer} from "vite";

const base = (process.env.PREVIEW_URL || "http://127.0.0.1:4173").replace(/\/+$/, "");
const executablePath = process.env.CHROME_PATH ||
  ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(existsSync);
if (!executablePath) throw new Error("Set CHROME_PATH to Chrome/Chromium.");
const screenshotDir = process.env.WORKSHOP_SCREENSHOT_DIR;
const existingTools = [
  {id:"tea-p1-3d", phase:"P1", guide:"#/raid/tea/p1/guide"},
  {id:"tea1211-3d", phase:"P1.5", guide:"#/raid/tea/p15/guide"},
  {id:"tea-p2-3d", phase:"P2", guide:"#/raid/tea/p2/guide"},
  {id:"tea-p3-3d", phase:"P3", guide:"#/raid/tea/p3/guide"},
  {id:"tea-p4-3d", phase:"P4", guide:"#/raid/tea/p4/guide"},
  {id:"uwu-p2-3d", phase:"P2", guide:"#/raid/uwu/p2/guide"},
  {id:"uwu-p3-3d", phase:"P3", guide:"#/raid/uwu/p3/guide"},
  {id:"uwu-p4-3d", phase:"P4A", guide:"#/raid/uwu/p4a/guide"},
  {id:"uwu-p5-3d", phase:"P4B", guide:"#/raid/uwu/p4b/guide"},
  {id:"fru-p1-3d", phase:"P1", guide:"#/raid/fru/p1/guide"},
  {id:"fru-p2-3d", phase:"P2", guide:"#/raid/fru/p2/guide"},
  {id:"fru-p25-3d", phase:"P2.5", guide:"#/raid/fru/p25/guide"},
  {id:"fru-p3-3d", phase:"P3", guide:"#/raid/fru/p3/guide"},
  {id:"fru-p4-3d", phase:"P4", guide:"#/raid/fru/p4/guide"},
  {id:"fru-p5-3d", phase:"P5", guide:"#/raid/fru/p5/guide"},
];
// Load expected sections and routes from the same typed data used by the portal;
// keep all legacy contracts explicitly asserted below.
const registry=await viteServer({server:{middlewareMode:true,hmr:false,watch:null},appType:"custom"});
let sections;
try{sections=(await registry.ssrLoadModule("/src/data/workshop.ts")).workshopCatalogGroups.flatMap(g=>g.sections);}finally{await registry.close();}
const tools=sections.flatMap(s=>s.tools.map(t=>({id:t.id,phase:t.phase,guide:"#"+t.guidePath,asset:t.asset})));
for(const tool of existingTools){const t=tools.find(t=>t.id===tool.id);assert(t);assert.deepEqual({id:t.id,phase:t.phase,guide:t.guide},tool,"existing route contract");assert.equal(t.asset,"workshop/"+tool.id+"/index.html");}
const wanted = process.env.WORKSHOP_TOOL_FILTER?.split(",");
const filteredTools = wanted ? tools.filter(tool => wanted.includes(tool.id)) : tools;
assert(filteredTools.length > 0 && (!wanted || filteredTools.length === new Set(wanted).size), "Unknown workshop test tool filter");
const widths = process.env.WORKSHOP_WIDTHS ? process.env.WORKSHOP_WIDTHS.split(",").map(Number) : [1440, 760, 390, 320];
if (screenshotDir) mkdirSync(screenshotDir, { recursive: true });

const browser = await puppeteer.launch({
  executablePath, headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const errors = [];
  let page;
  const newPage = async () => {
    page = await browser.newPage();
    page.on("pageerror", error => errors.push(error.message));
  };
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
    assert.equal(await page.$eval(".footer-credit-editors", el=>el.textContent),"早八健康步道 · 編輯：霜璃娜、愛莉",label+": editor credit");
    assert.equal(await page.$eval(".footer-credit-reviewers", el=>el.textContent),"攻略校對與模擬實測：Jack傑哥",label+": reviewer credit");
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
  for (const width of widths) {
    for (const theme of ["dark", "light"]) {
      await newPage();
      await page.setViewport({ width, height: 900, isMobile: width < 600, hasTouch: width < 600 });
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
      assert.equal(await page.$eval('[data-workshop-section="tea"] h4', el => el.textContent), "絕亞歷山大");
      assert.deepEqual(await page.$$eval(".workshop-section", sections => sections.map(s=>s.dataset.workshopSection)), sections.map(s=>s.id));
      assert.equal(await page.$eval('[data-workshop-section="uwu"] h4', el => el.textContent), "絕 究極武器破壞作戰");
      assert.equal(await page.$eval('[data-workshop-section="fru"] h4', el => el.textContent), "絕 光暗未來殲滅戰");
      for(const raid of sections.map(s=>s.id)){
        assert.deepEqual(await page.$$eval(`[data-workshop-section="${raid}"] [data-workshop-tool]`, cards=>cards.map(card=>card.dataset.workshopTool)),sections.find(s=>s.id===raid).tools.map(t=>t.id));
      }
      await fits(label + " catalog");
      const columns = await page.$$eval("#workshop-3d .workshop-list", els=>els.map(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length));
      assert.deepEqual(columns, Array(sections.length).fill(width > 1000 ? 3 : width > 620 ? 2 : 1), "workshop cards must remain compact and responsive");
      if (screenshotDir && [1440,390].includes(width)) await page.screenshot({ path: join(screenshotDir, `workshop-${width}-${theme}.png`), fullPage: true });
      for (const tool of filteredTools) {
        const card = `[data-workshop-tool="${tool.id}"]`;
        assert.equal(await page.$eval(card, el => el.getAttribute("href")), `#/workshop/${tool.id}`);
        assert.match(await page.$eval(`${card} .workshop-phase-badge`, el => el.textContent), new RegExp(`^${tool.phase.replace(".","\\.")}`));
        await page.click(card);
        await expectRoute(`/workshop/${tool.id}`);
        await page.waitForSelector(".workshop-game-frame", { visible: true });
        const frameElement = await page.$(".workshop-game-frame");
        const frame = await frameElement.contentFrame();
        assert(frame, label + ": missing frame");
        await frame.waitForFunction(()=>[...document.querySelectorAll("canvas")].some(c=>c.clientWidth>0&&c.clientHeight>0&&getComputedStyle(c).visibility!=="hidden"&&getComputedStyle(c).display!=="none"),{timeout:30000});
        const frameUrl = new URL(frame.url());
        assert.equal(frameUrl.origin, new URL(base).origin);
        const expectedAsset=new URL(tool.asset,base+"/");
        assert.equal(frameUrl.pathname,expectedAsset.pathname);
        for(const [k,v] of expectedAsset.searchParams)assert.equal(frameUrl.searchParams.get(k),v);
        assert.equal(frameUrl.searchParams.get("theme"), theme);
        assert.equal(await page.$eval(".header-nav a[href='#/workshop']", el => el.getAttribute("aria-current")), "page");
        assert.equal(await page.$eval(".workshop-instructions > a", el => el.getAttribute("href")), tool.guide);
        // No trainer starts moving by visiting the workshop; a start action is required.
        if(tool.id === "tea1211-3d") {
          await frame.waitForSelector("#splash:not([hidden])", {visible:true});
          assert.equal(await frame.$eval("#state", el => el.textContent), "準備中");
        } else if (tool.id === "tea-p2-3d") {
          await frame.waitForFunction(() => window.__TEA_SIM__?.getState().waitingStart === true);
          assert(await frame.evaluate(() => { const s=window.__TEA_SIM__.getState(); return s.mode === "challenge" && s.stageIdx === 0 && !s.demoMode && s.waitingStart; }), "P2 must default to full challenge from stage 1, without auto-start");
          assert.match(await frame.$eval("#tea-mode option:checked", el => el.textContent), /全程挑戰/);
          await new Promise(resolve=>setTimeout(resolve,150));
          assert(await frame.evaluate(() => window.__TEA_SIM__.getState().waitingStart), "P2 started without user action");
        }
        if (tool.id === "tea-p1-3d") {
          await frame.waitForFunction(() => window.__P1_VIEW__?.read().state.state === "ready");
        } else if (tool.id === "tea-p3-3d") {
          await frame.waitForFunction(() => window.__TEA_P3_3D__?.snapshot().playing === false);
          assert.equal(await frame.evaluate(() => window.__TEA_P3_3D__.snapshot().t),0);
        } else if (tool.id === "tea-p4-3d") {
          await frame.waitForFunction(() => window.__P4_VIEW__?.read() && document.querySelector('[data-testid="arena-canvas"]')?.dataset.started === "0");
        }
        if(tool.id.startsWith("uwu-")) {
          await frame.waitForFunction(()=>window.__UWU_3D__?.snapshot()?.view?.webgl===true,{timeout:30000});
          const ready=await frame.evaluate(()=>window.__UWU_3D__.snapshot());
          assert.equal(ready.status,"ready");
          assert.equal(ready.mode,"challenge");
          await new Promise(r=>setTimeout(r,120));
          assert.equal(await frame.evaluate(()=>window.__UWU_3D__.snapshot().time),ready.time);
        }
        if (tool.id.startsWith("fru-")) {
          await frame.waitForFunction(() => window.__FRU_3D__?.snapshot()?.view?.webgl === true,{timeout:30000});
          const ready=await frame.evaluate(() => window.__FRU_3D__.snapshot());
          assert.equal(ready.phase, tool.id.slice(4,-3));
          assert.equal(ready.variant, "hino");
          assert.equal(ready.state, "ready");
          assert.equal(ready.mode, "challenge");
          assert.equal(ready.elapsed, 0);
          assert.equal(ready.lesson, null);
          await new Promise(r=>setTimeout(r,120));
          assert.equal(await frame.evaluate(()=>window.__FRU_3D__.snapshot().elapsed),ready.elapsed);
        }
        if(/^m[5-8]s-/.test(tool.id)){
          await frame.waitForFunction(()=>window.__MMW_3D__?.snapshot()?.webgl===true,{timeout:60000});
          const ready=await frame.evaluate(()=>window.__MMW_3D__.snapshot());
          assert.equal(ready.state,"ready");assert.equal(ready.elapsed,0);
          assert(ready.triangles>100&&ready.renderCalls>0);
          assert(await frame.$eval("#arena",el=>el.hidden));
          assert(await frame.$eval("#hints",el=>!el.checked));
          assert(await frame.$eval("#mentor2d-card",el=>el.hidden));
          await new Promise(r=>setTimeout(r,120));
          assert.equal(await frame.evaluate(()=>window.__MMW_3D__.snapshot().elapsed),0);
        }
        if(tool.id.startsWith("dsr-")||tool.id.startsWith("top-")){
          await frame.waitForFunction(()=>window.__REALTIME_3D__?.snapshot()?.view.webgl===true,{timeout:30000});
          const ready=await frame.evaluate(()=>window.__REALTIME_3D__.snapshot());
          assert.equal(ready.phase,tool.id.split("-")[1]);
          assert.equal(ready.variant,tool.id.startsWith("dsr-")?"tw-pf":"moogle");
          assert.equal(ready.state,"ready");assert.equal(ready.mode,"challenge");assert.equal(ready.elapsed,0);
          assert.equal(ready.lesson,null);
          await new Promise(r=>setTimeout(r,120));
          assert.equal(await frame.evaluate(()=>window.__REALTIME_3D__.snapshot().elapsed),0);
        }
        const embeddedSource = await frameElement.evaluate(el => el.getAttribute("src"));
        await toggleTheme(theme === "dark" ? "light" : "dark");
        assert.equal(await frameElement.evaluate(el => el.getAttribute("src")), embeddedSource, "theme changed iframe source/reset the session");
        await frame.waitForFunction(theme => document.documentElement.dataset.theme === theme, {}, theme === "dark" ? "light" : "dark");
        await toggleTheme(theme);
        await frame.waitForFunction(theme => document.documentElement.dataset.theme === theme, {}, theme);
        assert.equal(await page.$eval(".workshop-game-toolbar a", el => new URL(el.href).searchParams.get("theme")), theme);
        assert.equal(await page.$eval(".workshop-game-toolbar a", el => el.getAttribute("target")), "_blank");
        await fits(label + " trainer " + tool.id);
        assert(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), label + " " + tool.id + " internal iframe horizontal overflow");
        if (screenshotDir && [1440,390].includes(width)) await page.screenshot({ path: join(screenshotDir, `trainer-${tool.id}-${width}-${theme}.png`), fullPage: true });
        if (tool.id === "tea-p2-3d" && width === 1440 && theme === "dark") {
          // Confirm real controls through the same-origin iframe rather than merely loading a canvas.
          await frame.click("#tea-start");
          await frame.waitForFunction(() => { const s=window.__TEA_SIM__.getState(); return s.running && !s.waitingStart && s.stageElapsed > 0; });
          await frame.focus("#p2-3d-canvas");
          const before = await frame.evaluate(() => { const s=window.__TEA_SIM__.getState(); return {y:s.players[s.playerRole].y,t:s.stageElapsed}; });
          await page.keyboard.down("w");
          try { await frame.waitForFunction(before => { const s=window.__TEA_SIM__.getState(); return s.players[s.playerRole].y < before.y - .01 && s.stageElapsed > before.t; }, {timeout:8000}, before); }
          finally { await page.keyboard.up("w"); }
          await page.keyboard.press("v");
          await frame.waitForFunction(() => window.__P2_3D__?.snapshot().overhead === true);
          await page.keyboard.press("p");
          await frame.waitForFunction(() => window.__TEA_SIM__.getState().paused === true);
          const time = await frame.evaluate(() => window.__TEA_SIM__.getState().stageElapsed);
          await new Promise(resolve=>setTimeout(resolve,150));
          assert.equal(await frame.evaluate(() => window.__TEA_SIM__.getState().stageElapsed),time);
          if (screenshotDir) await page.screenshot({ path: join(screenshotDir, "trainer-tea-p2-3d-running-overhead.png"), fullPage: true });
          // Tutorial is optional, not a hidden autoplay or a scripted success path.
          await frame.select("#tea-mode", "tutorial");
          await frame.waitForFunction(() => window.__P2_TEACHING__?.enabled && window.__TEA_SIM__.getState().waitingStart);
          await frame.click("#tea-start");
          await frame.waitForSelector("#p2-tutorial-card:not([hidden])", {visible:true, timeout:15000});
          await frame.waitForFunction(() => window.__TEA_SIM__.getState().paused && window.__P2_TEACHING__.snapshot().blocked);
          assert.match(await frame.$eval("#p2-tutorial-heading", el => el.textContent), /1\/13/);
          assert.match(await frame.$eval("#p2-tutorial-status", el => el.textContent), /職能/);
          assert.match(await frame.$eval("#p2-tutorial-where", el => el.textContent), /去哪/);
          assert.match(await frame.$eval("#p2-tutorial-why", el => el.textContent), /原因/);
          const paused = await frame.evaluate(() => { const s=window.__TEA_SIM__.getState(); const p=s.players[s.playerRole]; return {t:s.stageElapsed,timer:s.timer,x:p.x,y:p.y}; });
          await new Promise(resolve=>setTimeout(resolve,200));
          assert.deepEqual(await frame.evaluate(() => { const s=window.__TEA_SIM__.getState();const p=s.players[s.playerRole];return {t:s.stageElapsed,timer:s.timer,x:p.x,y:p.y}; }),paused,"tutorial must freeze clock and not move player");
          if (screenshotDir) await page.screenshot({ path: join(screenshotDir,"trainer-tea-p2-tutorial-paused.png"), fullPage:true });
          await reachLessonAction(frame,"#p2-tutorial-card");await frame.click("#p2-tutorial-continue");
          await frame.waitForFunction(paused=>{const s=window.__TEA_SIM__.getState();return !s.paused && !s.ended && s.stageElapsed > paused.t;}, {timeout:8000},paused);
          const resumed = await frame.evaluate(() => { const s=window.__TEA_SIM__.getState();const p=s.players[s.playerRole];return {demo:s.demoMode, stage:s.stageIdx,x:p.x,y:p.y}; });
          assert.equal(resumed.demo,false,"tutorial must not enable auto demonstration");
          assert.equal(resumed.stage,0,"tutorial must not automatically clear the first stage");
          assert(Math.hypot(resumed.x-paused.x,resumed.y-paused.y)<.001,"tutorial must not move the player upon resume");
        }
        if (width === 1440 && theme === "dark" && tool.id !== "tea1211-3d") {
          const button = ".workshop-game-toolbar button";
          await page.click(button);
          await page.waitForFunction(() => document.fullscreenElement?.classList.contains("workshop-game-shell"));
          assert.equal(await page.$eval(button,el=>el.getAttribute("aria-pressed")),"true");
          const shellSize = await page.evaluate(() => {
            const shell=document.fullscreenElement, frame=shell.querySelector("iframe"),toolbar=shell.querySelector(".workshop-game-toolbar");
            return {w:frame.clientWidth,h:frame.clientHeight,vw:innerWidth,vh:innerHeight,bar:toolbar.offsetHeight};
          });
          assert(shellSize.w >= shellSize.vw-2 && shellSize.h >= shellSize.vh-shellSize.bar-3, JSON.stringify(shellSize));
          await page.click(button);
          await page.waitForFunction(() => document.fullscreenElement===null);
          assert.equal(await frameElement.evaluate(el => el.getAttribute("src")), embeddedSource, "fullscreen reset the trainer");
        }
        await page.click(".workshop-trainer .back-link");
        await expectRoute("/workshop");
        await page.waitForSelector(".workshop-page .back-link", { visible: true });
      }
      await page.click(".workshop-page .back-link");
      await expectRoute("/");
      await page.waitForSelector(".home-workshop-entry", { visible: true });
      for (const category of ["ultimate", "savage"]) {
        await page.waitForSelector(".raid-dropdown-trigger");
        if (await page.$eval(".raid-dropdown-trigger",el=>el.getAttribute("aria-expanded"))!=="true") await page.click(".raid-dropdown-trigger");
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
      console.log("PASS", label, "home, grouped catalog, trainers", filteredTools.map(tool=>tool.id).join(", "), "actual embedded canvas, no autoplay, theme, return, categories");
      await page.close();
    }
  }
  await newPage();
  await navigate("/workshop/not-a-tool");
  await page.waitForFunction(() => document.querySelector("h1")?.textContent.includes("找不到"));
  assert.equal(await page.$eval(".workshop-page .back-link", el => el.getAttribute("href")), "#/workshop");
  assert.deepEqual(errors, [], "Browser errors");
} finally {
  await browser.close();
}

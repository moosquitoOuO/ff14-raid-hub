import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import puppeteer from "puppeteer-core";
import { reachLessonAction } from "./lesson-action-helper.mjs";

// This is an actual merged production build check, not a mechanic-clear claim.
// Open each route in a clean page (avoids concurrent retained WebGL contexts).
const dist = resolve("dist"), prefix = "/ff14-raid-hub/";
const mime = {".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".json":"application/json",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg"};
const server = createServer(async (req,res) => {
  try {
    const q = new URL(req.url,"http://localhost").pathname;
    if (!q.startsWith(prefix)) throw Error("prefix");
    const f = resolve(dist,q.slice(prefix.length)+(q.endsWith("/")?"index.html":""));
    if (!f.startsWith(dist+"/")) throw Error("path");
    res.setHeader("Content-Type",mime[extname(f)]||"application/octet-stream");
    res.end(await readFile(f));
  } catch {res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const base = "http://127.0.0.1:"+server.address().port+prefix;
const executablePath=process.env.CHROME_PATH||"/usr/bin/chromium";
const browser=await puppeteer.launch({executablePath,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const routes=["dsr-p5","dsr-p6","dsr-p7","top-p1","top-p2","m5s-p1","m5s-p2","m6s-p1","m6s-p4","m7s-p2","m8s-p6","m8s-p7"];
const chosen=process.env.EXISTING_3D_FILTER?.split(",")||routes;
const locales=process.env.EXISTING_3D_LOCALES?.split(",")||["tc","en"];
const angleDiff=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let count=0;
try {
  for(const locale of locales)for(const route of chosen){
    assert(routes.includes(route));
    const p=await browser.newPage(), errs=[];
    try {
      p.on("pageerror",e=>errs.push(e.message));
      await p.setViewport({width:route==="m7s-p2"?390:1180,height:900,deviceScaleFactor:1,hasTouch:route==="m7s-p2",isMobile:route==="m7s-p2"});
      await p.setRequestInterception(true);p.on("request",r=>{
        const u=r.url();
        if(!u.startsWith(new URL(base).origin)&&!u.startsWith("data:")&&!u.startsWith("about:"))return r.abort();
        return r.continue();
      });
      await p.evaluateOnNewDocument(()=>Object.defineProperty(Element.prototype,"requestPointerLock",{value:undefined,configurable:true}));
      const [raid,phase]=route.split("-"), mmw=raid.startsWith("m");
      const url=base+(locale==="en"?"en/":"")+"?audit=1#/workshop/"+route+"-3d";
      const endpoint=locale==="en"?"/en/":"/";
      await p.goto(url,{waitUntil:"domcontentloaded",timeout:90000});
      const el=await p.waitForSelector("iframe.workshop-game-frame",{timeout:90000});
      const frame=await el.contentFrame();
      const key=mmw?"__MMW_3D__":"__REALTIME_3D__";
      await frame.waitForFunction((k,m)=>{const s=window[k]?.snapshot();return s&&(m?s.webgl:s.view.webgl)===true;},{timeout:90000},key,mmw);
      const actual=new URL(frame.url());
      const rootpath=prefix.slice(0,-1)+endpoint;
      assert.equal(actual.pathname,rootpath+(mmw?"sims/"+raid+"/index.html":"workshop/"+route+"-3d/index.html"));
      if(mmw){assert.equal(actual.searchParams.get("phase"),phase);assert.equal(actual.searchParams.get("view"),"3d");}
      assert.equal(await p.$eval(".workshop-instructions>a",a=>a.getAttribute("href")),"#/raid/"+raid+"/"+phase+"/guide");
      const query=new URLSearchParams({raid,phase,view:"sim",workshop:route+"-3d"});
      assert.equal(await p.$eval(".workshop-feedback-btn",a=>a.getAttribute("href")),"#/feedback?"+query);
      const snap=()=>frame.evaluate(k=>window[k].snapshot(),key);
      if(mmw){
        // Check every available checkpoint's initial HUD including late subtypes.
        const checkpoints=await frame.$$eval('#checkpoint option',els=>els.map(e=>e.value));
        for(const cp of checkpoints){
          await frame.select('#checkpoint',cp);
          const hud=await frame.evaluate(()=>({brief:document.querySelector('#brief').textContent,hintDisabled:document.querySelector('#hints').disabled,hintHidden:getComputedStyle(document.querySelector('#hints').closest('label')).display==='none',hintChecked:document.querySelector('#hints').checked,mechanic:document.querySelector('#mechanic').textContent,count:document.querySelector('#count').hidden,progress:document.querySelector('#progress').hidden}));
          assert.equal(hud.brief,'');assert(hud.hintDisabled&&hud.hintHidden&&!hud.hintChecked);
          assert(/^(機制|Mechanic) \d+$/.test(hud.mechanic),hud.mechanic);
        }
        await frame.select('#checkpoint',checkpoints[0]);
      }
      const ready=await snap();assert.equal(ready.state,"ready");assert.equal(ready.elapsed,0);
      assert(mmw?ready.triangles>100:ready.view.triangles>100);
      const src=await el.evaluate(e=>e.src);
      await p.click(".theme-toggle");await frame.waitForFunction(t=>document.documentElement.dataset.theme!==t,{},actual.searchParams.get("theme"));
      assert.equal(await el.evaluate(e=>e.src),src);
      await p.click(".theme-toggle");await frame.waitForFunction(t=>document.documentElement.dataset.theme===t,{},actual.searchParams.get("theme"));
      assert.equal((await snap()).elapsed,0);
      await frame.click("#start");await frame.waitForFunction(k=>window[k].snapshot().elapsed>.02,{timeout:90000},key);
      await frame.focus("#arena3d");await p.keyboard.press("v");
      await frame.waitForFunction((k,m)=>{const s=window[k].snapshot();return m?s.overhead:s.view.overhead;},{timeout:90000},key,mmw);
      const a=await snap(), who=mmw?a.role:"MT", before=mmw?a.physicalPositions[who]:a.pos[who];
      await p.keyboard.down("w");
      try {await frame.waitForFunction((k,m,w,y)=>{const s=window[k].snapshot();return (m?s.physicalPositions[w]:s.pos[w])[1]<y-.12;},{timeout:90000},key,mmw,who,before[1]);}
      finally{await p.keyboard.up("w");}
      const b=await snap(), after=mmw?b.physicalPositions[who]:b.pos[who];
      assert(Math.abs(after[0]-before[0])<.05);
      assert(await frame.$eval(mmw?"#mentor2d-card":"#lessonCard",e=>e.hidden));
      if(mmw){
        await frame.waitForFunction(()=>document.querySelector('#count').hidden&&document.querySelector('#progress').hidden,{timeout:90000});
        assert.equal(b.hints,false);
        await frame.select('#mentor2d-mode','teach');
        assert(await frame.$eval('#brief',e=>!e.hidden&&e.textContent.length>0));
        assert(await frame.$eval('#hints',e=>!e.disabled&&!e.closest('label').hidden));
        await frame.click('#start');await frame.waitForFunction(()=>!document.querySelector('#mentor2d-card').hidden,{timeout:90000});
        const teach=await snap();assert.equal(teach.mode,'teach');assert.equal(teach.state,'paused');
        await frame.select('#mentor2d-mode','challenge');
        assert(await frame.$eval('#hints',e=>e.disabled&&!e.checked));
        assert(await frame.$eval('#mentor2d-card',e=>e.hidden));
        await frame.click('#start');await frame.waitForFunction(()=>window.__MMW_3D__.snapshot().elapsed>.02,{timeout:90000});
      }
      if(route==="dsr-p5"||route==="m5s-p1"){
        // Teach pause/freeze and visible guidance at the same actual entry.
        await frame.select(mmw?"#mentor2d-mode":"#mode","teach");
        await frame.click("#start");
        const card=mmw?"#mentor2d-card":"#lessonCard";
        await frame.waitForFunction(s=>!document.querySelector(s).hidden,{timeout:90000},card);
        const pause=await snap();assert.equal(pause.state,"paused");await delay(180);
        assert.equal((await snap()).elapsed,pause.elapsed);
        await reachLessonAction(frame,card);await frame.click(mmw?"#mentor2d-continue":"#continue");
        await frame.waitForFunction((k,t)=>window[k].snapshot().elapsed>t,{timeout:90000},key,pause.elapsed);
        const btn=".workshop-game-toolbar button[aria-pressed]";
        await p.click(btn);await p.waitForFunction(()=>document.fullscreenElement?.classList.contains("workshop-game-shell"),{timeout:90000});
        await p.waitForFunction(s=>document.querySelector(s)?.getAttribute("aria-pressed")==="true",{timeout:90000},btn);
        await p.waitForFunction(()=>{const f=document.fullscreenElement.querySelector("iframe"),bar=document.fullscreenElement.querySelector(".workshop-game-toolbar");return f.clientWidth>=innerWidth-2&&f.clientHeight>=innerHeight-bar.offsetHeight-3;},{timeout:90000});
        await p.click(btn);await p.waitForFunction(()=>document.fullscreenElement===null,{timeout:90000});
        assert.equal(await el.evaluate(e=>e.src),src);
      }
      // Camera-facing behavior and mobile projection are exercised independently
      // in the per-family browser suites; this gate checks route/start/real input.
      assert.deepEqual(errs,[]);
      console.log("PASS",locale,route,"native",JSON.stringify(before),JSON.stringify(after),"theme+feedback"+((route==="dsr-p5"||route==="m5s-p1")?" teach+fullscreen":""));
      count++;
    } finally {await p.close();}
  }
  console.log("PASS merged production browser routes",count);
} finally {await browser.close();await new Promise(r=>server.close(r));}

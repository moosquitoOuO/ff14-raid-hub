import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync,readFileSync,statSync,createReadStream,mkdirSync } from "node:fs";
import { join,resolve,dirname,extname } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { createServer as viteServer } from "vite";
const root = resolve(dirname(fileURLToPath(import.meta.url)),".."), dist=join(root,"dist");
const CHROME=process.env.CHROME_PATH;
assert(CHROME);
const screenshots=process.env.EDITORIAL_SCREENSHOT_DIR;
if(screenshots)mkdirSync(screenshots,{recursive:true});
const base="/ff14-raid-hub/";
const mime={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg"};
const serve=folder=>createServer((req,res)=>{
  const url=new URL(req.url,"http://localhost");
  const path=url.pathname;
  if(!path.startsWith(base)){res.writeHead(404).end();return;}
  let f=resolve(folder,decodeURIComponent(path.slice(base.length)));
  if(f!==folder&&!f.startsWith(folder+"/")){res.writeHead(403).end();return;}
  if(existsSync(f)&&statSync(f).isDirectory())f=join(f,"index.html");
  if(!existsSync(f)){res.writeHead(404).end();return;}
  res.writeHead(200,{"content-type":mime[extname(f)]||"application/octet-stream"});createReadStream(f).pipe(res);
});
const server=serve(dist);
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const baselineServer=process.env.BASELINE_DIST?serve(resolve(process.env.BASELINE_DIST)):null;
if(baselineServer) await new Promise(r=>baselineServer.listen(0,"127.0.0.1",r));
const baselineOrigin=baselineServer?"http://127.0.0.1:"+baselineServer.address().port:null;
const origin="http://127.0.0.1:"+server.address().port;
const v=await viteServer({server:{middlewareMode:true,hmr:false,watch:null},appType:"custom"});
const {raids}=await v.ssrLoadModule("/src/data/raids.ts");
const {workshopTools}=await v.ssrLoadModule("/src/data/workshop.ts");
await v.close();
const browser=await puppeteer.launch({executablePath:CHROME,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--enable-unsafe-swiftshader"]});
const page=await browser.newPage(), errors=[];
page.on("pageerror",e=>errors.push(String(e)));
const navigate=async(locale,route,theme,baseline=false)=>{await page.goto((baseline?baselineOrigin:origin)+base+(locale==="en"?"en/":"")+"?theme="+theme+"#"+route,{waitUntil:"domcontentloaded"});};
const fit=async label=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=visualViewport.width+1 && innerWidth<=visualViewport.width+1),label+" horizontal overflow");
const shot=async name=>{if(screenshots) await page.screenshot({path:join(screenshots,name+".png"),fullPage:false});};
try{
  for(const width of (process.env.EDITORIAL_WIDTHS||"1440,390,320").split(",").map(Number)){
    await page.setViewport({width,height:width===1440?1000:844,isMobile:width!==1440,hasTouch:width!==1440});
    for(const locale of ["zh-Hant","en"])for(const theme of ["dark","light"]){
      await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
      let label=locale+"-"+theme+"-"+width;
      await navigate(locale,"/",theme);
      await page.waitForSelector(".party-carousel");
      await page.waitForFunction(()=>[...document.querySelectorAll(".party-slide img")].every(x=>x.complete&&x.naturalWidth>0));
      await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,{},theme);
      await fit(label+" home");
      assert(await page.$eval(".site-header",el=>{const b=el.querySelector(".brand-lockup").getBoundingClientRect(),n=el.querySelector(".raid-dropdown-trigger").getBoundingClientRect();return b.right<=n.left+1||b.bottom<=n.top+1||n.right<=b.left+1||n.bottom<=b.top+1;}),label+" header brand overlaps raid chooser");
      assert.equal(await page.$$eval(".party-hero button",els=>els.length),0);
      const cover=await page.$eval(".party-hero",h=>{const a=h.getBoundingClientRect(),b=h.querySelector(".party-album-link").getBoundingClientRect();return Math.abs(a.width-b.width)<2&&Math.abs(a.height-b.height)<2;});
      assert(cover,"whole banner clickable");
      assert.equal(await page.$$eval(".carousel-panel--active .raid-card",els=>els.length),2);
      assert.equal(await page.$(".home-page .phase-count,.home-page .hero-facts"),null);
      await shot(label+"-home");
      if(screenshots&&width===1440)await page.screenshot({path:join(screenshots,label+"-home-full.png"),fullPage:true});
      if(width===1440){await page.click(".party-album-link"); await page.waitForSelector(".gallery-grid");}
      await navigate(locale,"/raid/tea",theme);
      await page.waitForSelector(".roadmap-item");
      assert.equal(await page.$$eval(".roadmap-item",els=>els.length),5);
      assert.equal(await page.$$eval('.roadmap a[href^="#/workshop/"]',els=>els.length),5);
      await fit(label+" raid");
      await shot(label+"-overview");
      await page.click('.roadmap-item a[href="#/raid/tea/p3/guide"]');
      await page.waitForSelector(".guide-body");
      assert.equal(await page.$$eval(".guide-phase-index li",els=>els.length),5);
      assert.equal(await page.$eval(".guide-phase-index [aria-current=page]",el=>el.getAttribute("href")),"#/raid/tea/p3/guide");
      assert(await page.$('.tab-row a[href="#/workshop/tea-p3-3d"]'));
      assert(await page.$(".phase-navigation--top a[rel=prev]"));
      assert(await page.$(".phase-navigation--bottom a[rel=next]"));
      const anchor=await page.$$eval(".toc-list a",els=>els.find(el=>el.textContent.includes(document.documentElement.lang==="en"?"Inception":"時空潛行")&&el.classList.contains("level-2"))?.dataset.tocId);
      assert(anchor,"existing section anchor");
      if(screenshots)await page.screenshot({path:join(screenshots,label+"-guide-top.png")});
      if(width!==1440){
        // The same tab entered the preceding route at a different viewport.
        // Wait for the actual responsive rendered control before acting.
        await page.waitForFunction(()=>{const el=document.querySelector(".toc-toggle");return el&&el.getBoundingClientRect().height>0;});
        await page.click(".toc-toggle");
      }
      await page.click('.toc-list a[data-toc-id="'+anchor+'"]');
      await page.waitForFunction(id=>new URLSearchParams(location.hash.split("?")[1]).get("section")===id,{},anchor);
      await page.waitForFunction(id=>document.querySelector(".toc-list a[aria-current=location]")?.dataset.tocId===id,{},anchor);
      await page.waitForFunction(()=>[...document.querySelectorAll(".guide-body img")].every(x=>x.complete&&x.naturalWidth>0));
      await fit(label+" guide");
      const pair=await page.$(".guide-diagram-pair");
      assert(pair);
      // The existing image zoom and original anchor remain available.
      await page.$eval(".guide-diagram-pair",el=>el.scrollIntoView({block:"center"}));
      await new Promise(r=>setTimeout(r,200));
      await shot(label+"-guide");
      if(width===1440){
        await page.click(".guide-diagram-pair .diagram-open");await page.waitForSelector("dialog.lightbox[open]");
        await page.keyboard.press("Escape");await page.waitForSelector("dialog.lightbox",{hidden:true});
      }
      // Negative no-3D mapping (UWU Garuda guide-only, DSR unrepresented).
      await navigate(locale,"/raid/uwu",theme);
      await page.waitForSelector(".roadmap-item");
      const garuda=await page.$eval(".roadmap-item",el=>Array.from(el.querySelectorAll("a")).map(a=>a.getAttribute("href")));
      assert.deepEqual(garuda,["#/raid/uwu/p1/guide"]);
      await fit(label+" uwu");
      console.log("PASS",label,"home, overview, guide section and image, exact routes, no overflow");
    }
  }
  // Every guide: compare exact rendered structure/content (all headings, prose,
  // tables, links, images) with production baseline. Grouping may only add wrappers.
  if(process.env.BASELINE_DIST){
    await page.setViewport({width:1440,height:900});
    const get=async(locale,route,baseline)=>{
      await navigate(locale,route,"dark",baseline);await page.waitForSelector(".guide-body");
      return page.$eval(".guide-body",el=>({text:el.textContent.replace(/\s+/g," ").trim(),
        headings:[...el.querySelectorAll("h1,h2,h3")].map(x=>[x.id,x.textContent]),
        tables:[...el.querySelectorAll("table")].map(x=>x.textContent),
        images:[...el.querySelectorAll("img")].map(x=>[x.getAttribute("src").replace(/^\/baseline/,""),x.alt]),
        links:[...el.querySelectorAll("a")].map(x=>[x.getAttribute("href").replace(/^\/baseline/,""),x.textContent]),
        code:[...el.querySelectorAll("pre")].map(x=>x.textContent)}));
    };
    for(const locale of ["zh-Hant","en"]){
      let count=0;
      for(const raid of raids.filter(r=>r.status==="live"))for(const phase of raid.phases.filter(x=>x.status==="live"&&x.guide)){
        const route=`/raid/${raid.id}/${phase.id}/guide`;
        const old=await get(locale,route,true), next=await get(locale,route,false);
        assert.deepEqual(next,old,locale+route+" guide content changed");
        count++;
      }
      console.log("PASS",locale,count,"guide content signatures identical to baseline");
    }
  }
  await page.setViewport({width:1440,height:960});
  await navigate("zh-Hant","/raid/tea/p3/guide","dark");
  await page.waitForSelector(".guide-body");
  await page.click('.tab-row a[href="#/raid/tea/p3/sim"]');
  await page.waitForSelector("iframe.sim-frame");
  const frame=await (await page.$("iframe.sim-frame")).contentFrame();
  assert(frame.url().includes("/sims/tea/p3-inception/index.html"));
  await frame.waitForSelector("#tea-start");
  await frame.click("#tea-start");
  await frame.waitForFunction(()=>window.__TEA_P3__?.snapshot().time>.1);
  await navigate("zh-Hant","/raid/tea/p3/guide","dark");
  await page.waitForSelector(".tab-row");
  await page.click('.tab-row a[href="#/workshop/tea-p3-3d"]');
  await page.waitForSelector("iframe.workshop-game-frame");
  const workshop=await (await page.$("iframe.workshop-game-frame")).contentFrame();
  assert(workshop.url().includes("/workshop/tea-p3-3d/index.html"));
  await workshop.waitForSelector("canvas");
  await navigate("zh-Hant","/raid/dsr","dark");
  await page.waitForSelector(".roadmap-item");
  assert.equal(await page.$('.roadmap a[href^="#/workshop/"]'),null);
  // Registry exact 3D link set on every raid overview.
  for(const r of raids.filter(x=>x.status==="live")){
    await navigate("zh-Hant","/raid/"+r.id,"dark");
    await page.waitForSelector(".roadmap-item");
    const actual=await page.$$eval('.roadmap a[href^="#/workshop/"]',els=>els.map(x=>x.getAttribute("href")));
    const expected=r.phases.flatMap(phase=>workshopTools.filter(tool=>phase.status==="live"&&tool.guidePath===`/raid/${r.id}/${phase.id}/guide`).map(tool=>"#/workshop/"+tool.id));
    assert.deepEqual(actual,expected);
  }
  assert.deepEqual(errors,[]);
  console.log("PASS candidate routes, 2D live start, 3D iframe entry, exact registry-backed 3D links");
}finally{await browser.close();server.close();baselineServer?.close();}

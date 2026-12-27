import assert from "node:assert/strict";
import {existsSync,mkdirSync,statSync,createReadStream} from "node:fs";
import {join,resolve,extname} from "node:path";
import {createServer} from "node:http";
import puppeteer from "puppeteer-core";
import {createServer as viteServer} from "vite";

const dist=resolve("dist"), prefix="/ff14-raid-hub/";
const types={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".json":"application/json",".webp":"image/webp",".jpg":"image/jpeg",".png":"image/png"};
const server=createServer((req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
 if(!pathname.startsWith(prefix)){res.writeHead(404).end();return;}
 let file=resolve(dist,pathname.slice(prefix.length));
 if(file!==dist&&!file.startsWith(dist+"/")){res.writeHead(403).end();return;}
 if(existsSync(file)&&statSync(file).isDirectory())file=join(file,"index.html");
 if(!existsSync(file)){res.writeHead(404).end();return;}
 res.writeHead(200,{"content-type":types[extname(file)]||"application/octet-stream"});createReadStream(file).pipe(res);
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const base="http://127.0.0.1:"+server.address().port+prefix;
const executablePath=process.env.CHROME_PATH||["/usr/bin/google-chrome","/usr/bin/chromium","/usr/bin/chromium-browser"].find(existsSync);
const legacySections=[
 {id:"tea",title:{tc:"絕亞歷山大",en:"The Epic of Alexander"},ids:["tea-p1-3d","tea1211-3d","tea-p2-3d","tea-p3-3d","tea-p4-3d"],phases:["p1","p15","p2","p3","p4"]},
 {id:"uwu",title:{tc:"絕 究極武器破壞作戰",en:"The Weapon's Refrain (Ultimate)"},ids:["uwu-p2-3d","uwu-p3-3d","uwu-p4-3d","uwu-p5-3d"],phases:["p2","p3","p4a","p4b"]},
 {id:"fru",title:{tc:"絕 光暗未來殲滅戰",en:"Futures Rewritten (Ultimate)"},ids:["fru-p1-3d","fru-p2-3d","fru-p25-3d","fru-p3-3d","fru-p4-3d","fru-p5-3d"],phases:["p1","p2","p25","p3","p4","p5"]},
];
// Expected catalog data is loaded from both authored and strict staged
// locale registries, keeping the old explicit section/title/route contracts.
async function registryAt(root){
 const vite=await viteServer({root,server:{middlewareMode:true,hmr:false,watch:null},appType:"custom"});
 try{const mod=await vite.ssrLoadModule("/src/data/workshop.ts"), grouped=mod.workshopCatalogGroups.flatMap(g=>g.sections);assert.deepEqual(grouped.flatMap(s=>s.tools.map(t=>t.id)),mod.workshopTools.map(t=>t.id));assert.equal(new Set(mod.workshopTools.map(t=>t.id)).size,mod.workshopTools.length);return grouped;}finally{await vite.close();}
}
const tcSections=await registryAt(resolve("."));
const enSections=await registryAt(resolve(".locale-build/en"));
const sections=tcSections.map((s,i)=>{
 const en=enSections[i];assert.equal(en.id,s.id);
 assert.deepEqual(en.tools.map(t=>[t.id,t.guidePath,t.asset]),s.tools.map(t=>[t.id,t.guidePath,t.asset]),s.id+" EN route drift");
 return {id:s.id,title:{tc:s.title,en:en.title},ids:s.tools.map(t=>t.id),tools:s.tools};
});
for(const old of legacySections){
 const s=sections.find(s=>s.id===old.id);assert(s);
 assert.deepEqual(s.title,old.title);assert.deepEqual(s.ids,old.ids);
 assert.deepEqual(s.tools.map(t=>t.guidePath),old.phases.map(p=>`/raid/${old.id}/${p}/guide`));
}
const tools=sections.flatMap(s=>s.tools.map(t=>({id:t.id,guide:t.guidePath,asset:t.asset})));
const ids=tools.map(t=>t.id);
const screenshots=process.env.WORKSHOP_SCREENSHOT_DIR;
const selected = new Set(process.env.WORKSHOP_TOOL_FILTER?.split(",") ?? ids);
if([...selected].some(id=>!ids.includes(id))) throw Error("Unknown workshop tool filter");
if(screenshots) mkdirSync(screenshots,{recursive:true});
const browser=await puppeteer.launch({executablePath,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
let count=0,nav=0;
try {
for(const width of process.env.WORKSHOP_WIDTHS?process.env.WORKSHOP_WIDTHS.split(",").map(Number):[320,390,760,1440]) for(const locale of ["tc","en"]) for(const theme of ["dark","light"]){
 const url=base+(locale==="en"?"en/":"");
 const page=await browser.newPage();
 await page.setViewport({width,height:900,isMobile:width<600,hasTouch:width<600});
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.goto(url+"#/workshop",{waitUntil:"domcontentloaded"});
 await page.waitForSelector(".workshop-list");
 if(await page.evaluate(()=>document.documentElement.dataset.theme)!==theme){
  await page.click(".theme-toggle");
  await page.waitForFunction(t=>document.documentElement.dataset.theme===t,{},theme);
 }
 const cardState=await page.evaluate(()=>{
  return {title:document.querySelector(".workshop-intro h1").textContent,
   scroll:document.documentElement.scrollWidth,inner:innerWidth,
   hierarchy:{heading:document.querySelector("#workshop-3d-title")?.textContent,kinds:[...document.querySelectorAll("[data-workshop-kind]")].map(e=>[e.dataset.workshopKind,e.querySelector("h3").textContent]),allSimulators:[...document.querySelectorAll("[data-workshop-tool]")].every(e=>e.closest("#workshop-3d")),wishLast:document.querySelector(".workshop-page").lastElementChild.matches(".workshop-wish"),logSeparate:!!document.querySelector(".log-workshop-section")&&!document.querySelector("#workshop-3d").contains(document.querySelector(".log-workshop-section"))},
   sections:[...document.querySelectorAll("[data-workshop-section]")].map(section=>{
    const list=section.querySelector(".workshop-list");
    return {id:section.dataset.workshopSection,title:section.querySelector("h4").textContent,
     columns:getComputedStyle(list).gridTemplateColumns.split(" ").length,
     cards:[...list.querySelectorAll(".workshop-card")].map(c=>{const r=c.getBoundingClientRect();return {id:c.dataset.workshopTool,href:c.getAttribute("href"),title:c.querySelector(".workshop-card-title").textContent,bounds:[r.left,r.right,r.height],text:c.innerText};})};
   })};
 });
 assert.deepEqual(cardState.hierarchy,{heading:locale==="en"?"3D Simulators":"3D 模擬器",kinds:[["ultimate",locale==="en"?"Ultimate":"絕本"],["savage",locale==="en"?"Savage":"零式"]],allSimulators:true,wishLast:true,logSeparate:true});
 assert.equal(cardState.title,locale==="en"?"Lina's Workshop":"璃娜的工作坊");
 assert(cardState.scroll<=cardState.inner+1,JSON.stringify(cardState));
 assert.deepEqual(cardState.sections.map(s=>s.id),sections.map(s=>s.id));
 assert.deepEqual(cardState.sections.flatMap(s=>s.cards.map(c=>c.id)),ids);
 for(let i=0;i<sections.length;i++){
  const actual=cardState.sections[i],expected=sections[i];
  assert.equal(actual.columns,width>1000?3:width>620?2:1);
  assert.equal(actual.title,expected.title[locale]);
  assert.deepEqual(actual.cards.map(c=>c.id),expected.ids);
 }
 for(const c of cardState.sections.flatMap(s=>s.cards)){
  assert.equal(c.href,"#/workshop/"+c.id);
  assert(c.bounds[0]>=-1&&c.bounds[1]<=cardState.inner+1&&c.bounds[2]>=44,JSON.stringify(c));
  if(locale==="en")assert(!/[\u3400-\u9fff]/u.test(c.text),c.text);
 }
 if(screenshots&&[390,1440].includes(width))await page.screenshot({path:join(screenshots,`catalog-${locale}-${width}-${theme}.png`),fullPage:true});
 // Check every actual route at one mobile and one desktop size, both locales/themes.
 if(process.env.WORKSHOP_CATALOG_ONLY!=="1"&&[390,1440].includes(width))for(let i=0;i<ids.length;i++){
  if(!selected.has(ids[i]))continue;
  const id=ids[i], sel=`[data-workshop-tool="${id}"]`;
  await page.waitForSelector(sel,{visible:true});
  await page.click(sel);
  await page.waitForFunction(id=>location.hash==="#/workshop/"+id,{},id);
  await page.waitForSelector(".workshop-game-frame",{visible:true});
  const el=await page.$(".workshop-game-frame"),frame=await el.contentFrame();
  await frame.waitForFunction(()=>[...document.querySelectorAll("canvas")].some(c=>c.clientWidth>0&&c.clientHeight>0&&getComputedStyle(c).display!=="none"),{timeout:30000});
  if(id.startsWith("uwu-")){
   await frame.waitForFunction(()=>window.__UWU_3D__?.snapshot()?.view?.webgl===true,{timeout:30000});
   const ready=await frame.evaluate(()=>window.__UWU_3D__.snapshot());
   assert.equal(ready.status,"ready","UWU starts only on explicit user action");
   assert.equal(ready.mode,"challenge","UWU defaults to challenge");
   await new Promise(r=>setTimeout(r,120));
   assert.equal(await frame.evaluate(()=>window.__UWU_3D__.snapshot().time),ready.time,"UWU clock started autonomously");
  }
  if(id.startsWith("fru-")){
   await frame.waitForFunction(()=>window.__FRU_3D__?.snapshot()?.view?.webgl===true,{timeout:30000});
   const ready=await frame.evaluate(()=>window.__FRU_3D__.snapshot());
   assert.equal(ready.phase,id.slice(4,-3));
   assert.equal(ready.variant,"hino");
   assert.equal(ready.state,"ready","FRU starts only on explicit user action");
   assert.equal(ready.mode,"challenge","FRU defaults to challenge");
   assert.equal(ready.elapsed,0);
   assert.equal(ready.lesson,null);
   await new Promise(r=>setTimeout(r,120));
   assert.equal(await frame.evaluate(()=>window.__FRU_3D__.snapshot().elapsed),ready.elapsed,"FRU clock started autonomously");
  }
  if(/^m[5-8]s-/.test(id)){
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
  if(id.startsWith("dsr-")||id.startsWith("top-")){
   await frame.waitForFunction(()=>window.__REALTIME_3D__?.snapshot()?.view?.webgl===true,{timeout:30000});
   const ready=await frame.evaluate(()=>window.__REALTIME_3D__.snapshot());
   assert.equal(ready.phase,id.split("-")[1]);assert.equal(ready.variant,id.startsWith("dsr-")?"tw-pf":"moogle");
   assert.equal(ready.state,"ready");assert.equal(ready.mode,"challenge");assert.equal(ready.elapsed,0);assert.equal(ready.lesson,null);
   await new Promise(r=>setTimeout(r,120));assert.equal(await frame.evaluate(()=>window.__REALTIME_3D__.snapshot().elapsed),0);
  }
  assert(await frame.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1), id+" iframe horizontal overflow");
  const actual=new URL(frame.url());
  const expectedAsset=new URL(tools[i].asset,url);
  assert.equal(actual.pathname,expectedAsset.pathname);
  for(const [k,v] of expectedAsset.searchParams)assert.equal(actual.searchParams.get(k),v);
  assert.equal(actual.searchParams.get("theme"),theme);
  assert.equal(await page.$eval(".workshop-instructions>a",e=>e.getAttribute("href")),"#"+tools[i].guide);
  await frame.waitForFunction(theme=>document.documentElement.dataset.theme===theme,{},theme);
  const old=await el.evaluate(e=>e.src);
  await page.click(".theme-toggle");
  await frame.waitForFunction(t=>document.documentElement.dataset.theme===t,{},theme==="dark"?"light":"dark");
  assert.equal(await el.evaluate(e=>e.src),old);
  await page.click(".theme-toggle");
  await frame.waitForFunction(t=>document.documentElement.dataset.theme===t,{},theme);
  if(width===1440&&theme==="dark"&&id!=="tea1211-3d"){
   const btn=".workshop-game-toolbar button";
   const viewKind=id.startsWith("fru-")?"__FRU_3D__":id.startsWith("uwu-")?"__UWU_3D__":id.startsWith("dsr-")||id.startsWith("top-")?"__REALTIME_3D__":null;
   const drawBefore=viewKind?await frame.evaluate(key=>window[key].snapshot().view.drawBuffer,viewKind):null;
   await page.click(btn);
   await page.waitForFunction(()=>document.fullscreenElement?.classList.contains("workshop-game-shell")&&document.querySelector(".workshop-game-toolbar button").getAttribute("aria-pressed")==="true");
   await page.waitForFunction(()=>{const f=document.fullscreenElement.querySelector("iframe"),b=document.fullscreenElement.querySelector(".workshop-game-toolbar");return f.clientWidth>=innerWidth-2&&f.clientHeight>=innerHeight-b.offsetHeight-3;});
   if(drawBefore) await frame.waitForFunction((key,s)=>{const now=window[key].snapshot().view.drawBuffer;return now[0]>s[0]&&now[1]>s[1];},{timeout:10000},viewKind,drawBefore);
   await page.click(btn);
   await page.waitForFunction(()=>document.fullscreenElement===null);
   assert.equal(await el.evaluate(e=>e.src),old);
  }
  // Navigate via the actual guide link and back through browser history.
  await page.click(".workshop-instructions>a");
  await page.waitForFunction(path=>location.hash==="#"+path,{},tools[i].guide);
  await page.goBack();
  await page.waitForSelector(".workshop-game-frame");
  await page.click(".workshop-trainer .back-link");
  await page.waitForSelector(".workshop-list");
  nav++;
 }
 assert.deepEqual(errors,[],`${locale} ${theme} ${width} browser errors`);
 await page.close();count++;
 console.log("PASS",locale,theme,width);
}
console.log("PASS",count,"catalog layouts,",nav,"actual localized trainer routes, embedded assets, guide links, theme and fullscreen");
}finally{await browser.close();await new Promise(r=>server.close(r));}

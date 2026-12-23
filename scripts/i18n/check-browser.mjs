import {existsSync,statSync,createReadStream} from "node:fs";
import {createServer as serve} from "node:http";
import path from "node:path";
import puppeteer from "puppeteer-core";
import {createServer as viteServer} from "vite";
import assert from "node:assert/strict";
import {root} from "./paths.mjs";
const CHROME=process.env.CHROME_PATH||["/usr/bin/google-chrome","/usr/bin/chromium","/usr/bin/chromium-browser"].find(existsSync);
if(!CHROME)throw Error("Set CHROME_PATH");
const dist=path.join(root,"dist"),base="/ff14-raid-hub/";
const registry=await viteServer({root,server:{middlewareMode:true,hmr:false,watch:null},appType:"custom"});
let raids,workshopSections;
try {({raids}=await registry.ssrLoadModule("/src/data/raids.ts"));({workshopSections}=await registry.ssrLoadModule("/src/data/workshop.ts"))}finally{await registry.close()}
const routes=["/","/category/ultimate","/category/savage","/category/savage/arcadion","/gallery","/feedback","/workshop"].map(route=>({route}));
for(const raid of raids.filter(r=>r.status==="live")){
 const route="/raid/"+raid.id;routes.push({route});
 for(const phase of raid.phases.filter(p=>p.status==="live")){
  let r=route+"/"+phase.id;
  if(phase.guide)routes.push({route:r+"/guide",guide:true});
  if(phase.simulator)routes.push({route:r+"/sim",sim:true});
 }
}
for(const t of workshopSections.flatMap(s=>s.tools))routes.push({route:"/workshop/"+t.id,workshop:true});
const server=serve((req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname); if(!pathname.startsWith(base)){res.writeHead(404);res.end();return;}
 let file=path.resolve(dist,pathname.slice(base.length));if(!file.startsWith(dist+"/")&&file!==dist){res.writeHead(403);res.end();return;}
 if(existsSync(file)&&statSync(file).isDirectory())file=path.join(file,"index.html");
 if(!existsSync(file)){res.writeHead(404);res.end();return;}
 const type={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".json":"application/json",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".wasm":"application/wasm"}[path.extname(file)]||"application/octet-stream";
 res.writeHead(200,{"content-type":type});createReadStream(file).pipe(res);
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port+base;
const browser=await puppeteer.launch({executablePath:CHROME,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const svgUrls=new Set();
const allowHan=new Set(["霜璃娜","愛莉","傑哥","鱼子酱","眾天"]);const errors=[];
function han(s){return [...new Set((s.match(/[\p{Script=Han}]+/gu)||[]).filter(x=>!allowHan.has(x)))];}
const selected=process.env.LOCALE_ROUTE_PREFIX?routes.filter(r=>r.route.startsWith(process.env.LOCALE_ROUTE_PREFIX)):routes;
let next=0,done=0;const problems=[];
async function check(page,spec){
 const tc=origin+"#"+spec.route,en=origin+"en/#"+spec.route;
 await page.goto(en,{waitUntil:"domcontentloaded",timeout:30000});await page.waitForSelector("header",{timeout:10000});
 if(spec.guide)await page.waitForSelector(".guide-body h2",{timeout:10000});
 const state=await page.evaluate(()=>({
  lang:document.documentElement.lang,
  body:document.body.innerText,
  title:document.title,
  controls:[...document.querySelectorAll("[aria-label],[title],img[alt]")].filter(x=>x.getClientRects().length).map(x=>[x.getAttribute("aria-label"),x.getAttribute("title"),x.getAttribute("alt")].filter(Boolean).join(" ")).join("\n"),
  pseudo:[...document.querySelectorAll("*")].filter(x=>x.getClientRects().length).flatMap(x=>["::before","::after"].map(p=>getComputedStyle(x,p).content)).join("\n"),
  anchors:[...document.querySelectorAll(".guide-body h2,.guide-body h3")].map(h=>h.id),
  href:document.querySelector(".locale-toggle")?.href,
  images:[...document.querySelectorAll(".guide-body img")].map(i=>i.src),
 }));
 assert.equal(state.lang,"en");assert.equal(state.href,tc);
 const h=han(state.body+"\n"+state.title+"\n"+state.controls+"\n"+state.pseudo);
 if(h.length)throw Error("Visible Han: "+h.join("|"));
 assert.ok(!state.body.includes("<!--guide-id:"));
 for(const url of state.images)if(url.startsWith(origin)){assert.ok((await fetch(url)).ok,"Missing diagram "+url);if(new URL(url).pathname.endsWith(".svg"))svgUrls.add(url);}
 if(spec.guide){
  await page.goto(tc,{waitUntil:"domcontentloaded"});await page.waitForSelector(".guide-body h2",{timeout:10000});
  const ids=await page.$$eval(".guide-body h2,.guide-body h3",hs=>hs.map(h=>h.id));assert.deepEqual(state.anchors,ids,"Anchor parity");
 }
 if(spec.sim||spec.workshop){
  const iframe=await page.waitForSelector("iframe",{timeout:10000});
  const frame=await iframe.contentFrame();assert.ok(frame);
  await frame.waitForSelector("body",{timeout:15000});
  await frame.waitForFunction(()=>document.body.innerText.trim().length>30,{timeout:15000});
  const sim=await frame.evaluate(()=>({lang:document.documentElement.lang,body:document.body.innerText,title:document.title,attrs:[...document.querySelectorAll("[aria-label],[title],img[alt]")].filter(e=>e.getClientRects().length).map(e=>[e.getAttribute("aria-label"),e.getAttribute("title"),e.getAttribute("alt")].filter(Boolean).join(" ")).join("\n"),pseudo:[...document.querySelectorAll("*")].filter(x=>x.getClientRects().length).flatMap(x=>["::before","::after"].map(p=>getComputedStyle(x,p).content)).join("\n")}));
  assert.equal(sim.lang,"en","iframe lang");
  const bad=han(sim.body+"\n"+sim.title+"\n"+sim.attrs+"\n"+sim.pseudo);if(bad.length)throw Error("Simulator visible Han: "+bad.join("|"));
 }
}
try{
 await Promise.all(Array.from({length:3},async()=>{
  const page=await browser.newPage();await page.setViewport({width:1280,height:900});
  let route="";const local=[];
  const err=e=>local.push(String(e));page.on("pageerror",err);
  while(next<selected.length){const spec=selected[next++];route=spec.route;local.length=0;
   try{await check(page,spec);if(local.length)throw Error(local.join("; "));done++;}catch(e){problems.push([route,e.message]);console.log("FAIL",route,e.message);}
  }
  await page.close();
 }));
 const svgPage=await browser.newPage();await svgPage.setViewport({width:1600,height:1200});
 for(const url of svgUrls){
  await svgPage.goto(url,{waitUntil:"domcontentloaded"});const over=await svgPage.evaluate(()=>{const svg=document.documentElement;if(svg.localName!=="svg")return ["Not SVG"];const vb=svg.viewBox.baseVal;if(!vb.width||!vb.height)return [];const inv=svg.getScreenCTM().inverse();return [...svg.querySelectorAll("text")].filter(t=>t.getClientRects().length).flatMap(t=>{const box=t.getBBox(),m=inv.multiply(t.getScreenCTM());const points=[[box.x,box.y],[box.x+box.width,box.y],[box.x,box.y+box.height],[box.x+box.width,box.y+box.height]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(m));const minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x)),minY=Math.min(...points.map(p=>p.y)),maxY=Math.max(...points.map(p=>p.y));return minX<vb.x-2||minY<vb.y-2||maxX>vb.x+vb.width+2||maxY>vb.y+vb.height+2?[{text:t.textContent,bounds:[minX,minY,maxX,maxY],view:[vb.x,vb.y,vb.width,vb.height]}]:[]});});if(over.length){problems.push([url,JSON.stringify(over)]);console.log("SVG OVERFLOW",url,JSON.stringify(over));}
 }await svgPage.close();
 console.log(`Checked ${done}/${selected.length} routes and ${svgUrls.size} SVGs; ${problems.length} problems.`);
 assert.equal(problems.length,0,JSON.stringify(problems));
}finally{await browser.close();server.close();}

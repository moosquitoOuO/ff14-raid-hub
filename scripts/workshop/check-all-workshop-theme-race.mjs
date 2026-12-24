// Real portal regression: an immutable iframe theme query can become stale
// before the iframe's HTTP response arrives. Exercise all phases in both locales.
import assert from "node:assert/strict";
import {existsSync,statSync,createReadStream} from "node:fs";
import {join,resolve,extname} from "node:path";
import {createServer} from "node:http";
import puppeteer from "puppeteer-core";

const dist=resolve("dist"),prefix="/ff14-raid-hub/",themeKey="ff14-raid-portal-theme";
const types={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".json":"application/json",".webp":"image/webp",".jpg":"image/jpeg",".png":"image/png"};
let gate;
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
 if(!pathname.startsWith(prefix)){res.writeHead(404).end();return;}
 let file=resolve(dist,pathname.slice(prefix.length));
 if(file!==dist&&!file.startsWith(dist+"/")){res.writeHead(403).end();return;}
 if(existsSync(file)&&statSync(file).isDirectory())file=join(file,"index.html");
 if(!existsSync(file)){res.writeHead(404).end();return;}
 const current=gate;
 if(current&&pathname.endsWith(current.path)){current.arrived=true;await current.promise;}
 res.writeHead(200,{"content-type":types[extname(file)]||"application/octet-stream","cache-control":"no-store"});createReadStream(file).pipe(res);
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const base="http://127.0.0.1:"+server.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox","--disable-webgl","--disable-dev-shm-usage"]});
const ids=["tea-p1-3d","tea1211-3d","tea-p2-3d","tea-p3-3d","tea-p4-3d","uwu-p2-3d","uwu-p3-3d","uwu-p4-3d","uwu-p5-3d","fru-p1-3d","fru-p2-3d","fru-p25-3d","fru-p3-3d","fru-p4-3d","fru-p5-3d"];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let count=0;
const selected = process.env.WORKSHOP_TOOL_FILTER?.split(",") ?? ids;
assert(selected.length && selected.every(id=>ids.includes(id)), "Unknown workshop tool filter");
try{
 for(const locale of ["tc","en"]) for(const id of selected) for(const initial of ["dark","light"]){
  const url=base+(locale==="en"?"en/":""),desired=initial==="dark"?"light":"dark";
  const page=await browser.newPage();await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(url+"#/workshop",{waitUntil:"domcontentloaded"});
  await page.waitForSelector(".workshop-list");
  if(await page.evaluate(()=>document.documentElement.dataset.theme)!==initial){
   await page.click(".theme-toggle");await page.waitForFunction(t=>document.documentElement.dataset.theme===t,{},initial);
  }
  let release;gate={path:"/workshop/"+id+"/index.html",arrived:false,promise:new Promise(r=>release=r),release:()=>release()};
  await page.click('[data-workshop-tool="'+id+'"]');
  for(let i=0;i<250&&!gate.arrived;i++)await wait(20);
  assert(gate.arrived,id+" iframe document gate never requested");
  const el=await page.waitForSelector(".workshop-game-frame");
  const src=await el.evaluate(e=>e.src);assert.equal(new URL(src).searchParams.get("theme"),initial);
  await page.click(".theme-toggle");
  await page.waitForFunction((t,k)=>document.documentElement.dataset.theme===t&&localStorage.getItem(k)===t,{},desired,themeKey);
  gate.release();gate=null;
  const frame=await el.contentFrame();
  await frame.waitForFunction(id=>location.pathname.endsWith("/workshop/"+id+"/index.html")&&document.readyState==="complete",{},id);
  assert.equal(await frame.evaluate(()=>document.documentElement.dataset.theme),desired,"late document must synchronize to current parent");
  const identity=await frame.evaluate(()=>window.__themeRaceIdentity=crypto.randomUUID());
  await page.click(".theme-toggle");
  await frame.waitForFunction(t=>document.documentElement.dataset.theme===t,{},initial);
  assert.equal(await frame.evaluate(()=>window.__themeRaceIdentity),identity,"live update replaced child document");
  assert.equal(await el.evaluate(e=>e.src),src,"live update changed immutable frame src");
  // Explicit standalone theme must override a preexisting portal preference.
  const standalone=await browser.newPage();
  await standalone.goto(url+"workshop/"+id+"/index.html?theme="+desired,{waitUntil:"load"});
  await standalone.waitForFunction(t=>document.documentElement.dataset.theme===t,{},desired);
  assert.equal(await standalone.evaluate(k=>localStorage.getItem(k),themeKey),initial,"standalone query rewrote shared portal preference");
  await standalone.close();
  assert.deepEqual(errors,[]);await page.close();count++;
  console.log("PASS",locale,id,initial+"->"+desired,"delayed real iframe, live update without reload, standalone query");
 }
 console.log("PASS",count,"real portal iframe theme-race cases");
}finally{gate?.release();await browser.close();await new Promise(r=>server.close(r));}

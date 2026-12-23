import assert from "node:assert/strict";
import {existsSync,mkdirSync,statSync,createReadStream} from "node:fs";
import {join,resolve,extname} from "node:path";
import {createServer} from "node:http";
import puppeteer from "puppeteer-core";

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
const ids=["tea-p1-3d","tea1211-3d","tea-p2-3d","tea-p3-3d","tea-p4-3d"], phases=["p1","p15","p2","p3","p4"];
const screenshots=process.env.WORKSHOP_SCREENSHOT_DIR;
const selected = process.env.WORKSHOP_TOOL_FILTER ? ids.indexOf(process.env.WORKSHOP_TOOL_FILTER) : -1;
if(process.env.WORKSHOP_TOOL_FILTER && selected<0) throw Error("Unknown workshop tool filter");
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
  const list=document.querySelector(".workshop-list");
  return {title:document.querySelector(".workshop-intro h1").textContent,
   columns:getComputedStyle(list).gridTemplateColumns.split(" ").length,
   scroll:document.documentElement.scrollWidth,inner:innerWidth,
   cards:[...list.querySelectorAll(".workshop-card")].map(c=>{const r=c.getBoundingClientRect();return {id:c.dataset.workshopTool,href:c.getAttribute("href"),title:c.querySelector("h3").textContent,bounds:[r.left,r.right,r.height],text:c.innerText};})};
 });
 assert.equal(cardState.title,locale==="en"?"Rina's Workshop":"璃娜的工作坊");
 assert.equal(cardState.columns,width>1000?3:width>620?2:1);
 assert(cardState.scroll<=cardState.inner+1,JSON.stringify(cardState));
 assert.deepEqual(cardState.cards.map(c=>c.id),ids);
 for(const c of cardState.cards){
  assert.equal(c.href,"#/workshop/"+c.id);
  assert(c.bounds[0]>=-1&&c.bounds[1]<=cardState.inner+1&&c.bounds[2]>=44,JSON.stringify(c));
  if(locale==="en")assert(!/[\u3400-\u9fff]/u.test(c.text),c.text);
 }
 if(screenshots&&[390,1440].includes(width))await page.screenshot({path:join(screenshots,`catalog-${locale}-${width}-${theme}.png`),fullPage:true});
 // Check every actual route at one mobile and one desktop size, both locales/themes.
 if([390,1440].includes(width))for(let i=0;i<ids.length;i++){
  if(selected>=0&&i!==selected)continue;
  const id=ids[i], sel=`[data-workshop-tool="${id}"]`;
  await page.waitForSelector(sel,{visible:true});
  await page.click(sel);
  await page.waitForFunction(id=>location.hash==="#/workshop/"+id,{},id);
  await page.waitForSelector(".workshop-game-frame",{visible:true});
  const el=await page.$(".workshop-game-frame"),frame=await el.contentFrame();
  await frame.waitForFunction(()=>[...document.querySelectorAll("canvas")].some(c=>c.clientWidth>0&&c.clientHeight>0&&getComputedStyle(c).display!=="none"),{timeout:30000});
  const actual=new URL(frame.url());
  assert.equal(actual.pathname,new URL(url+"workshop/"+id+"/index.html").pathname);
  assert.equal(actual.searchParams.get("theme"),theme);
  assert.equal(await page.$eval(".workshop-instructions>a",e=>e.getAttribute("href")),"#/raid/tea/"+phases[i]+"/guide");
  await frame.waitForFunction(theme=>document.documentElement.dataset.theme===theme,{},theme);
  const old=await el.evaluate(e=>e.src);
  await page.click(".theme-toggle");
  await frame.waitForFunction(t=>document.documentElement.dataset.theme===t,{},theme==="dark"?"light":"dark");
  assert.equal(await el.evaluate(e=>e.src),old);
  await page.click(".theme-toggle");
  await frame.waitForFunction(t=>document.documentElement.dataset.theme===t,{},theme);
  if(width===1440&&theme==="dark"&&id!=="tea1211-3d"){
   const btn=".workshop-game-toolbar button";
   await page.click(btn);
   await page.waitForFunction(()=>document.fullscreenElement?.classList.contains("workshop-game-shell")&&document.querySelector(".workshop-game-toolbar button").getAttribute("aria-pressed")==="true");
   await page.waitForFunction(()=>{const f=document.fullscreenElement.querySelector("iframe"),b=document.fullscreenElement.querySelector(".workshop-game-toolbar");return f.clientWidth>=innerWidth-2&&f.clientHeight>=innerHeight-b.offsetHeight-3;});
   await page.click(btn);
   await page.waitForFunction(()=>document.fullscreenElement===null);
   assert.equal(await el.evaluate(e=>e.src),old);
  }
  // Navigate via the actual guide link and back through browser history.
  await page.click(".workshop-instructions>a");
  await page.waitForFunction(p=>location.hash==="#/raid/tea/"+p+"/guide",{},phases[i]);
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

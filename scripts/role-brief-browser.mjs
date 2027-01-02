import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createReadStream, statSync, existsSync } from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer-core";

const root = path.resolve("dist");
const mime = { ".html":"text/html; charset=utf-8", ".js":"application/javascript", ".mjs":"application/javascript", ".css":"text/css", ".svg":"image/svg+xml", ".png":"image/png", ".webp":"image/webp", ".jpg":"image/jpeg" };
const server = createServer((req,res) => {
  try {
    const route = decodeURIComponent(new URL(req.url,"http://local").pathname);
    const relative = route.startsWith("/test-prefix/") ? route.slice(13) : route.slice(1);
    let target = path.join(root,relative);
    if (!target.startsWith(root)) throw Error("path");
    if (existsSync(target) && statSync(target).isDirectory()) target = path.join(target,"index.html");
    if (!existsSync(target)) {res.statusCode=404;res.end("Not found");return;}
    res.setHeader("content-type",mime[path.extname(target)] || "application/octet-stream");
    createReadStream(target).pipe(res);
  } catch {res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox","--disable-gpu","--disable-dev-shm-usage"]});
const results=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const check=(name,value)=>{ assert(value,name);results.push(name);console.log("PASS",name); };
async function openPage(width,height,mobile=false){
 const page=await browser.newPage();
 await page.setViewport({width,height,isMobile:mobile,hasTouch:mobile});
 await page.setRequestInterception(true);
 page.on("request",req=> req.url().startsWith(origin)||req.url().startsWith("data:")?req.continue():req.respond({status:200,contentType:"text/plain",body:""}));
 return page;
}
async function search(page,term,shortcut=false){
 if(shortcut) await page.keyboard.press("/");
 else await page.click(".header-search");
 await page.waitForSelector(".search-dialog[open]");
 await page.type("#quick-search-input",term);
 await page.waitForSelector(".search-results li a");
 return page.$$eval(".search-results li a",items=>items.map(x=>({text:x.textContent,href:x.getAttribute("href")})));
}
try {
 const roles=["MT","ST","H1","H2","D1","D2","D3","D4"];
 for(const [prefix,english,w,h] of [["",false,1440,900],["/test-prefix/en/",true,390,844]]) {
  const p=await openPage(w,h,english);
  for(const phase of ["p1","p15","p2","p3","p4"]) {
   await p.goto(origin+(prefix||"/")+"?audit=1#/raid/tea/"+phase+"/guide");
   await p.waitForSelector(".role-focus-options button");
   const full=await p.$$eval(".guide-body h2,.guide-body h3",els=>els.length);
   let texts={};
   for(const role of roles) {
    await p.evaluate(role=>[...document.querySelectorAll(".role-focus-options button")].find(b=>b.textContent===role).click(),role);
    await p.waitForSelector(".role-brief");
    const cards=await p.$$eval(".role-duty-list .role-duty",els=>els.map(el=>el.innerText));
    texts[role]=cards.join(" ");
    check((english?"EN":"TC")+" "+phase+" "+role+" cards/anchor/full guide",cards.length>0&&await p.evaluate(full=>{
      const links=[...document.querySelectorAll(".role-duty a")];return links.length>0&&links.every(a=>document.getElementById(new URLSearchParams(a.href.split("?").at(-1)).get("section")))&&document.querySelectorAll(".guide-body h2,.guide-body h3").length===full&&document.documentElement.scrollWidth<=innerWidth+1
    },full));
    if(phase==="p15"||phase==="p3"||phase==="p4"||phase==="p2"){
      const picker=await p.$(".role-branch select");
      check("RNG choices "+phase+" "+role,!!picker);
      const options=await picker.$$eval("option",os=>os.slice(1).map(o=>o.value));
      await picker.select(options[0]);const a=await p.$eval(".role-branch .role-duty",el=>el.innerText);
      await picker.select(options.at(-1));const b=await p.$eval(".role-branch .role-duty",el=>el.innerText);
      check("Different RNG display "+phase+" "+role,a!==b);
    }
   }
   if(phase!=="p15")check("MT and D3 actually different "+phase,texts.MT!==texts.D3);
   if(phase==="p15")check("1211 deliberately role-independent",texts.MT===texts.D3);
   await p.screenshot({path:"/tmp/early8-role-"+(english?"en":"tc")+"-"+phase+".png"});
  }
  await p.goto(origin+(prefix||"/")+"?audit=1#/raid/uwu/p2/guide");
  await p.waitForSelector(".role-focus-options button");
  await p.evaluate(()=>[...document.querySelectorAll(".role-focus-options button")].find(b=>b.textContent==="D3").click());
  check("Uncovered guide says unverified, index only",await p.$(".role-unverified")&&!await p.$(".role-brief"));
  await p.close();
 }
 console.log("Result:",results.length,"checks passed");
}finally{await browser.close();server.close();}

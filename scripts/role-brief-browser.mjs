import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createReadStream, statSync, existsSync, readFileSync } from "node:fs";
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
 const baseRoles=["MT","ST","H1","H2","D1","D2","D3","D4"];
 const manifest=JSON.parse(readFileSync("src/data/role-briefs.json","utf8"));
 for(const [prefix,english,w,h] of [["",false,1440,900],["/test-prefix/en/",true,390,844]]) {
  const p=await openPage(w,h,english);
  for(const key of Object.keys(manifest)) {
   const [raid,phase]=key.split("/");
   const roles=raid==="ucob"?["MT","ST","H1","H2","H3","D1","D2","D3"]:baseRoles;
   await p.goto(origin+(prefix||"/")+"?audit=1#/raid/"+key+"/guide");
   await p.waitForSelector(".role-focus-options button");
   if(raid==="ucob")check("H3 composition no D4",await p.$$eval(".role-focus-options button",els=>els.some(b=>b.textContent==="H3")&&!els.some(b=>b.textContent==="D4")));
   const full=await p.$$eval(".guide-body h2,.guide-body h3",els=>els.length);
   let texts={};
   for(const role of roles) {
    await p.evaluate(role=>[...document.querySelectorAll(".role-focus-options button")].find(b=>b.textContent===role).click(),role);
    await p.waitForSelector(".role-brief");
    const cards=await p.$$eval(".role-duty-list .role-duty",els=>els.map(el=>el.innerText));
    texts[role]=cards.join(" ");
    check((english?"EN":"TC")+" "+key+" "+role+" cards/anchor/full guide",cards.length>0&&await p.evaluate(full=>{
      const links=[...document.querySelectorAll(".role-duty a")];return links.length>0&&links.every(a=>document.getElementById(new URLSearchParams(a.href.split("?").at(-1)).get("section")))&&document.querySelectorAll(".guide-body h2,.guide-body h3").length===full&&document.documentElement.scrollWidth<=innerWidth+1
    },full));
    if(raid==="tea"&&["p15","p3","p4","p2"].includes(phase)){
      const picker=await p.$(".role-branch select");
      check("RNG choices "+phase+" "+role,!!picker);
      const options=await picker.$$eval("option",os=>os.slice(1).map(o=>o.value));
      await picker.select(options[0]);const a=await p.$eval(".role-branch .role-duty",el=>el.innerText);
      await picker.select(options.at(-1));const b=await p.$eval(".role-branch .role-duty",el=>el.innerText);
      check("Different RNG display "+phase+" "+role,a!==b);
    }
    if(["fru/p1","fru/p2","fru/p3","fru/p4","dsr/p5","top/p1","top/p2","top/p3","top/p4","top/p6","top/p5","m12s/p2","m12s/p6","m12s/p7","m12s/p8"].includes(key)){
      const groups=await p.$$(".role-branch");
      check("Additional condition tables "+key+" "+role,groups.length>0);
      for(const g of groups){
        const sel=await g.$("select");
        const options=await sel.$$eval("option",os=>os.slice(1).map(o=>o.value));
        assert(options.length>1,key+" insufficient branches");
        await sel.select(options[0]);const a=await g.$eval(".role-duty",e=>e.innerText);
        await sel.select(options.at(-1));const b=await g.$eval(".role-duty",e=>e.innerText);
        check("Actual condition changes "+key+" "+role,a!==b);
      }
      if(key==="fru/p3"){
        const first=await groups[0].$("select");const labels=await first.$$eval("option",os=>os.slice(1).map(o=>o.textContent));
        check("Only own TH/DPS identity pool "+role,labels.length===4&&labels.every(v=>role.startsWith("D")?/^DPS/i.test(v):!/^DPS/i.test(v)));
      }
    }
   }
   if(key!=="tea/p15"&&manifest[key].kind!=="conditions")check("MT and D3 actually different "+phase,texts.MT!==texts.D3);
   if(key==="tea/p15")check("1211 deliberately role-independent",texts.MT===texts.D3);
   if(manifest[key].kind==="conditions")check("Condition-only badge not fixed-role "+key,await p.$eval(".role-focus-badge",e=>/身份／條件指南|Identity \/ condition guide/.test(e.textContent)));
   if(key==="uwu/p4b")check("P4B D3 actual outer return while healers read random heat wind",english?/east outer/i.test(texts.D3)&&/Searing Wind|heat wind/i.test(texts.H1):/東外緣|東外圈/.test(texts.D3)&&/有熱風/.test(texts.H1));
   if(key==="m7s/p2")check("M7 P2 D3 short-wall branch versus MT role",english?/short wall/i.test(texts.D3)&&/enmity/i.test(texts.MT):/短牆|短邊/.test(texts.D3)&&/一仇/.test(texts.MT));

   await p.screenshot({path:"/tmp/early8-role-"+(english?"en":"tc")+"-"+raid+"-"+phase+".png"});
  }
  for(const key of ["m9s/p2","m10s/p5"]){
    await p.goto(origin+(prefix||"/")+"?audit=1#/raid/"+key+"/guide");
    await p.waitForSelector(".role-focus-options button");
    await p.evaluate(()=>[...document.querySelectorAll(".role-focus-options button")].find(b=>b.textContent==="D3").click());
    check("Uncovered guide says exact reason, index only "+key,await p.$(".role-unverified")&&!await p.$(".role-brief")&&await p.$eval(".role-unverified",el=>el.textContent.length>55));
  }
  await p.close();
 }
 console.log("Result:",results.length,"checks passed");
}finally{await browser.close();server.close();}

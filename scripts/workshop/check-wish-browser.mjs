// Exercise the actual production entry points with a local worker/database.
// No browser request is sent to the production feedback service.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync, statSync, createReadStream, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import puppeteer from "puppeteer-core";
import { root } from "../changelog/check.mjs";
import { WISH_ENDPOINT, WISH_TITLE } from "../../src/lib/workshopWish.ts";
import worker from "../../services/feedback/worker.mjs";

const chrome = process.env.CHROME_PATH || ["/usr/bin/google-chrome", "/usr/bin/chromium"].find(existsSync);
assert.ok(chrome,"Set CHROME_PATH");
const base = "/ff14-raid-hub/", dist = path.join(root, "dist");
assert.ok(existsSync(path.join(dist,"en","index.html")), "Build both locales first");
const server = createServer((req,res) => {
  const url = new URL(req.url,"http://localhost");
  if (!url.pathname.startsWith(base)) { res.writeHead(404); res.end(); return; }
  let file = path.resolve(dist, decodeURIComponent(url.pathname.slice(base.length)));
  if (file !== dist && !file.startsWith(dist+path.sep)) { res.writeHead(403); res.end(); return; }
  if (existsSync(file)&&statSync(file).isDirectory()) file=path.join(file,"index.html");
  if (!existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200,{"content-type":{".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg"}[path.extname(file)] || "application/octet-stream"});
  createReadStream(file).pipe(res);
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const localOrigin="http://127.0.0.1:"+server.address().port;
const origin=localOrigin+base;
const db=new DatabaseSync(":memory:");
db.exec(readFileSync(path.join(root,"services/feedback/drizzle/0000_feedback.sql"),"utf8"));
const env={DB:{withSession:()=>({ prepare:sql=>({bind:(...args)=>({run:()=>({success:true,meta:db.prepare(sql).run(...args)}),first:()=>db.prepare(sql).get(...args)})})})}};
const posts=[], errors=[];
let mode="normal", browser;
try {
  browser=await puppeteer.launch({executablePath:chrome,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
  const page=await browser.newPage();
  page.on("pageerror", e=>errors.push(String(e)));
  await page.setRequestInterception(true);
  page.on("request", async req=>{
    if(req.url()===WISH_ENDPOINT) {
      const headers={"access-control-allow-origin":localOrigin,"access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"Content-Type","content-type":"application/json"};
      try {
        if(req.method()==="OPTIONS"){await req.respond({status:204,headers});return;}
        assert.equal(req.method(),"POST");
        const data=JSON.parse(req.postData());
        posts.push(data);
        if(mode==="busy") { await req.respond({status:429,headers,body:'{"ok":false,"code":"busy"}'});return; }
        const response=await worker.fetch(new Request(WISH_ENDPOINT,{method:"POST",headers:{Origin:"https://moosquitoouo.github.io","Content-Type":"application/json"},body:JSON.stringify(data)}),env);
        const result=await response.json();
        if(mode==="bad-receipt") {result.id="unconfirmed";mode="normal";}
        await req.respond({status:response.status,headers,body:JSON.stringify(result)});
      } catch(error) {
        errors.push(String(error));
        await req.abort();
      }
    } else if(req.url().startsWith(localOrigin+"/") || req.url().startsWith("data:")) await req.continue();
    else await req.abort();
  });
  for (const locale of ["zh-Hant","en"]) {
    for (const width of [1440,390]) {
      for (const theme of ["dark","light"]) {
        const label=locale+"-"+width+"-"+theme;
        await page.setViewport({width,height:900});
        await page.goto(origin+(locale==="en"?"en/":"")+"?theme="+theme+"#/workshop",{waitUntil:"domcontentloaded"});
        await page.waitForSelector(".workshop-wish");
        await page.waitForFunction(()=>document.querySelector(".workshop-wish-portrait")?.naturalWidth===480);
        assert.equal(await page.$eval(".workshop-wish-toggle",el=>el.getAttribute("aria-expanded")),"false");
        assert.equal(await page.$eval("#workshop-wish-content",el=>el.hidden),true);
        if (process.env.WISH_SCREENSHOT_DIR) {
          const section=await page.$(".workshop-wish"); await section.screenshot({path:path.join(process.env.WISH_SCREENSHOT_DIR,label+"-collapsed.png")});
        }
        await page.focus(".workshop-wish-toggle");
        await page.keyboard.press("Enter");
        await page.waitForFunction(()=>!document.querySelector("#workshop-wish-content").hidden);
        assert.equal(await page.$eval(".workshop-wish-toggle",el=>el.getAttribute("aria-expanded")),"true");
        assert.equal(await page.$eval(".workshop-wish-toggle",el=>el===document.activeElement),true);
        const info=await page.evaluate(()=>{
          const section=document.querySelector(".workshop-wish"), box=section.getBoundingClientRect();
          return {lang:document.documentElement.lang,theme:document.documentElement.dataset.theme,
            heading:section.querySelector("h2").textContent,notice:section.querySelector(".workshop-wish-notice").textContent,
            image:section.querySelector("img").getAttribute("src"),
            overflow:box.left<0||box.right>innerWidth+1||section.scrollWidth>section.clientWidth+1,
            cards:document.querySelectorAll("[data-workshop-tool]").length};
        });
        assert.equal(info.lang,locale);assert.equal(info.theme,theme);
        assert.equal(info.heading,locale==="en"?"Lina's Wishing Well":"璃娜的許願池");
        assert.match(info.notice,locale==="en"?/Only wishes from static members.*does not verify membership/:/只會考慮固團成員的願望.*不代表已驗證身分/);
        assert.match(info.image,/lina-encourage\.webp$/);
        assert.equal(info.overflow,false);assert.ok(info.cards>0);

        const initialPosts=posts.length;
        await page.click(".workshop-wish form button[type=submit]");
        assert.equal(await page.$eval("#wish-character", el=>el.validity.valueMissing),true);
        assert.equal(posts.length,initialPosts);
        await page.type("#wish-character"," ");
        await page.type("#wish-body","test");
        await page.click(".workshop-wish form button[type=submit]");
        await page.waitForSelector(".workshop-wish [role=alert]");
        assert.equal(posts.length,initialPosts,"Whitespace must not submit");
        await page.click("#wish-character",{clickCount:3});
        await page.keyboard.press("Backspace");
        await page.type("#wish-character",locale==="en"?"Fixture Hero":"測試角色");
        await page.click("#wish-body",{clickCount:3});
        await page.keyboard.press("Backspace");
        await page.type("#wish-body","Fixture wish "+label);
        const entered=await page.$eval("#wish-body",el=>el.value);
        const character=await page.$eval("#wish-character",el=>el.value);
        // First response is unconfirmed after actual database insertion. Next
        // identical retry must return the same receipt, not a duplicate row.
        if(locale==="zh-Hant"&&width===1440&&theme==="dark"){
          mode="busy";
          await page.click(".workshop-wish form button[type=submit]");
          await page.waitForFunction(()=>document.querySelector(".workshop-wish [role=alert]")?.textContent.includes("目前許願太多"));
          assert.equal(await page.$eval("#wish-body",el=>el.value),entered);
          assert.equal(await page.$eval("#wish-character",el=>el.value),character);
          mode="bad-receipt";
          await page.click(".workshop-wish form button[type=submit]");
          await page.waitForFunction(()=>document.querySelector(".workshop-wish [role=alert]")?.textContent.includes("尚未確認"));
          assert.equal(await page.$eval("#wish-body",el=>el.value),entered);
          assert.equal(posts[initialPosts].id,posts[initialPosts+1].id);
        }
        await page.click(".workshop-wish form button[type=submit]");
        await page.waitForSelector(".workshop-wish-success");
        const data=posts.at(-1);
        const row=db.prepare("SELECT kind,raid,phase,view,page,title,body,seed FROM feedback WHERE id=?").get(data.id);
        assert.deepEqual({...row},{kind:"website",raid:"",phase:"",view:"",page:"",title:WISH_TITLE,
          body:JSON.stringify({character,wish:entered}),seed:""});
        assert.equal(await page.$eval(".workshop-wish-receipt code",el=>el.textContent),data.id);
        assert.equal(await page.$eval(".workshop-wish-success",el=>el===document.activeElement),true);
        if(locale==="zh-Hant"&&width===1440&&theme==="dark") assert.equal(posts[initialPosts].id,data.id);
        await page.click(".workshop-wish-success button");
        await page.waitForSelector("#wish-character");
        assert.equal(await page.$eval("#wish-character",el=>el.value),"");
        assert.equal(await page.$eval("#wish-body",el=>el.value),"");
        assert.equal(await page.$eval("#wish-character",el=>el===document.activeElement),true);
        if(process.env.WISH_SCREENSHOT_DIR) {
          const section=await page.$(".workshop-wish"); await section.screenshot({path:path.join(process.env.WISH_SCREENSHOT_DIR,label+".png")});
        }
        await page.click(".workshop-wish-toggle");
        assert.equal(await page.$eval("#workshop-wish-content",el=>el.hidden),true);
        console.log("PASS",label,"compact disclosure/portrait/form/required fields/normalised private payload/receipt/reset/no overflow");
      }
    }
    await page.goto(origin+(locale==="en"?"en/":"")+"#/category/ultimate",{waitUntil:"domcontentloaded"});
    await page.waitForSelector(".raid-category");
    assert.equal(await page.$(".workshop-wish"),null);
    await page.goto(origin+(locale==="en"?"en/":"")+"#/feedback",{waitUntil:"domcontentloaded"});
    await page.waitForSelector(".feedback-form");
    assert.equal(await page.$(".workshop-wish"),null);
    assert.equal(await page.$$("#feedback-kind option").then(x=>x.length),4);
  }
  assert.equal(db.prepare("SELECT count(*) AS n FROM feedback").get().n,8);
  assert.equal(posts.length,10);
  assert.deepEqual(errors,[]);
  console.log("Eight local browser combinations passed; existing feedback unchanged; 8 private rows in isolated memory only.");
} finally { if(browser) await browser.close(); server.close(); db.close(); }

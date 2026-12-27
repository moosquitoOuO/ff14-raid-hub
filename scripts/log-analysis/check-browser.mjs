import assert from "node:assert/strict";
import { mkdtempSync,writeFileSync,rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import puppeteer from "puppeteer-core";
import { fixture,line,death,cast,snapshot,result,SELF } from "./fixture.mjs";
const dir=mkdtempSync(join(tmpdir(),"log-synthetic-")),valid=join(dir,"Network_TEST.log"),invalid=join(dir,"invalid.log"),large=join(dir,"oversized.log"),storm=join(dir,"newline-storm.log");
const outside=join(dir,"outside.log"),volume=join(dir,"same-key-volume.log");
writeFileSync(outside,[line("01",0,"AB","Synthetic arena"),line("02",0,SELF,"Synthetic Self"),line("260",0,"0","0","1","1"),death(1,SELF),line("260",2,"1","1","1","1"),cast(3),line("260",4,"0","0","1","1"),death(5,SELF)].join("\n"));
writeFileSync(volume,[cast(0),...Array.from({length:20000},(_,i)=>snapshot(1,"1234",SELF,`Synthetic attack ${i}`)),result(2,"1234",SELF,"0")].join("\n"));
writeFileSync(valid,fixture.replaceAll("Synthetic Self","Synthetic Self 𠮷𪚥𝔘"));writeFileSync(invalid,"<img src=x onerror=alert(1)>");writeFileSync(large,Buffer.alloc(20*1024*1024+1,65)); writeFileSync(storm,Buffer.alloc(20*1024*1024,10));
const base=(process.env.PREVIEW_URL||"http://127.0.0.1:4197").replace(/\/$/,"");
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||"/tmp/chromium",headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
try {
 for(const locale of ["","/en"]){
  for(const width of [1280,390,320]){
   const page=await browser.newPage(), pageErrors=[],requests=[],dialogs=[];
   page.on("pageerror",e=>pageErrors.push(String(e)));
   await page.setRequestInterception(true);
   page.on("request",r=>{
    requests.push({url:r.url(),method:r.method(),post:r.postData()});
    // Never actually reach external sites during this synthetic test; still record attempts.
    void (new URL(r.url()).origin===new URL(base).origin?r.continue():r.abort());
   });page.on("dialog",d=>{dialogs.push(d.message());void d.dismiss();});
   await page.setViewport({width,height:800});await page.goto(base+locale+"/#/workshop",{waitUntil:"networkidle0"});
   const card=await page.$('a[href*="local-log=1"][href*="log-analysis"]');assert.ok(card,"entry card");
   requests.length=0;
   await Promise.all([page.waitForNavigation({waitUntil:"networkidle0"}),card.click()]);
   assert.ok(page.url().includes("?local-log=1#/workshop/log-analysis"));
   await page.waitForSelector('.log-analysis-page input[type=file]');
   assert.ok(requests.every(r=>new URL(r.url).origin===new URL(base).origin),JSON.stringify(requests));
   assert.ok(await page.evaluate(()=>document.documentElement.dataset.privateLog==="true"&&!document.querySelector('link[href*="fonts.googleapis.com"],link[href*="fonts.gstatic.com"]')&&getComputedStyle(document.querySelector(".log-analysis-page")).fontFamily.includes("system-ui")));
   const beforeStorage=await page.evaluate(()=>Object.keys(localStorage));
   requests.length=0;
   await (await page.$('input[type=file]')).uploadFile(valid);
   await page.waitForSelector('.log-metrics');
   assert.equal(await page.$eval(".log-metrics strong",e=>e.textContent),"2");
   assert.equal(await page.$eval('.log-select-grid select:nth-of-type(1)',e=>e.value),"0");
   assert.ok((await page.$eval(".log-select-grid label:nth-child(2) select",e=>e.selectedOptions[0].textContent)).includes("Synthetic Self 𠮷𪚥𝔘"));
   assert.ok(await page.evaluate(()=>document.body.textContent.includes("<img src=x onerror=alert(1)>")));
   assert.equal(await page.$('img[onerror]'),null);assert.equal(dialogs.length,0);
   await page.select(".log-filter select","resolve");
   assert.ok(await page.$$eval(".log-panel:last-of-type .log-event",e=>e.every(x=>x.classList.contains("log-resolve"))));
   assert.ok(await page.evaluate(()=>document.body.textContent.includes("2,000")||document.body.textContent.includes("2000")));
   await page.select(".log-select-grid label:first-child select","1");
   assert.equal(await page.$eval(".log-metrics strong",e=>e.textContent),"0");
   await page.select(".log-select-grid label:nth-child(2) select","10000002");
   assert.equal(await page.$eval(".log-metrics strong",e=>e.textContent),"1");
   for(const theme of ["dark","light"]){
    if(await page.evaluate(()=>document.documentElement.dataset.theme)!==theme) await page.click(".theme-toggle");
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),theme);
    const fit=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth,panels:[...document.querySelectorAll(".log-panel,.log-private,.log-event")].every(x=>x.getBoundingClientRect().right<=innerWidth+1)}));
    assert.ok(fit.scroll<=fit.viewport+1 && fit.panels,JSON.stringify(fit));
   }
   assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),beforeStorage);
   assert.equal(requests.length,0,JSON.stringify(requests));assert.equal(pageErrors.length,0,JSON.stringify(pageErrors));
   await (await page.$('input[type=file]')).uploadFile(invalid);await page.waitForSelector('[role=alert]');
   assert.equal(await page.$(".log-metrics"),null);
   await (await page.$('input[type=file]')).uploadFile(large);await page.waitForFunction(()=>document.querySelector('[role=alert]')?.textContent.includes("20 MiB"));
   await (await page.$('input[type=file]')).uploadFile(storm);await page.waitForFunction(()=>document.querySelector('[role=alert]')?.textContent.includes("300,000"));
   await (await page.$('input[type=file]')).uploadFile(valid);await page.waitForSelector(".log-metrics");
   await page.click(".log-file-controls button");await page.waitForFunction(()=>!document.querySelector(".log-metrics"));
   assert.ok(!(await page.evaluate(()=>document.body.textContent.includes("Synthetic Self"))));
   await (await page.$('input[type=file]')).uploadFile(valid);await page.waitForSelector(".log-metrics");
   await page.evaluate(()=>dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true})));await page.waitForFunction(()=>!document.querySelector(".log-metrics"));
   await (await page.$('input[type=file]')).uploadFile(valid);await page.waitForSelector(".log-metrics");
   await page.evaluate(()=>dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true})));await page.waitForFunction(()=>!document.querySelector(".log-metrics"));
   assert.equal(requests.length,0,JSON.stringify(requests));
   assert.ok(await page.evaluate(()=>!JSON.stringify(localStorage).includes("Synthetic")&&!JSON.stringify(sessionStorage).includes("Synthetic")));
   await (await page.$('input[type=file]')).uploadFile(valid);await page.waitForSelector(".log-metrics");
   await page.reload({waitUntil:"networkidle0"});assert.equal(await page.$(".log-metrics"),null);
   if(width===390){
    await (await page.$('input[type=file]')).uploadFile(outside);await page.waitForSelector(".log-metrics");
    assert.equal(await page.$eval(".log-select-grid label:first-child select",e=>e.value),"1");
    await page.select(".log-select-grid label:first-child select","0");
    assert.equal(await page.$eval(".log-metrics strong",e=>e.textContent),"1");
    assert.ok(await page.evaluate(()=>Boolean(document.body.textContent.match(/離戰期間|out of combat/i))));
    await page.select(".log-select-grid label:first-child select","2");
    assert.equal(await page.$eval(".log-metrics strong",e=>e.textContent),"1");
    await (await page.$('input[type=file]')).uploadFile(volume);await page.waitForSelector(".log-metrics",{timeout:45000});
    assert.ok(await page.evaluate(()=>document.body.textContent.includes("20,002") || document.body.textContent.includes("20002")));
    assert.equal(await page.$("[role=alert]"),null);
    await page.click(".log-file-controls button");
   }
   requests.length=0;
   await page.goto(base+locale+"/#/workshop/log-analysis",{waitUntil:"networkidle0"});
   await page.waitForSelector("input[type=file]"); assert.ok(page.url().includes("local-log=1"));
   assert.ok(requests.every(r=>new URL(r.url).origin===new URL(base).origin),JSON.stringify(requests));
   console.log(locale||"TC",width,"upload, two fights, actor selection, filters, malicious text, no network, themes, errors, clear/reload, direct route OK");
   await page.close();
  }
 }
}finally{await browser.close();rmSync(dir,{recursive:true,force:true});}

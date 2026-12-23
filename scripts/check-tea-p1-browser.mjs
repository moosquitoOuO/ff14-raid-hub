import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
const base=process.env.PREVIEW_URL||"http://127.0.0.1:4173";
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",args:["--no-sandbox"]});
try{
 const page=await browser.newPage();const errors=[];page.on("pageerror",e=>errors.push(String(e)));
 await page.setViewport({width:1200,height:880});
 // Accelerate elapsed RAF time (engine still applies bounded .02s simulation ticks).
 await page.evaluateOnNewDocument(()=>{const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>raf(ts=>fn(ts*6));});
 await page.goto(base+"/#/raid/tea/p1/guide");await page.waitForFunction(()=>document.body.innerText.includes("小怪無視"));
 await page.goto(base+"/#/raid/tea/p1/sim");const frame=await(await page.waitForSelector("iframe.sim-frame")).contentFrame();
 await frame.waitForFunction(()=>typeof window.__TEA_P1_STATE__==="function");
 const state=()=>frame.evaluate(()=>window.__TEA_P1_STATE__());
 assert.equal((await state()).state,"ready");await frame.waitForSelector("#tea-role");
 await frame.click("#tea-start");await frame.waitForFunction(()=>window.__TEA_P1_STATE__().t>1);
 const a=await state();await frame.focus("#arena");await page.keyboard.down("a");await new Promise(r=>setTimeout(r,150));await page.keyboard.up("a");
 const b=await state();assert.notDeepEqual(a.actors.MT.p,b.actors.MT.p);
 await frame.click("#tea-pause");let p=await state();await new Promise(r=>setTimeout(r,200));assert.equal((await state()).t,p.t);assert.equal(p.state,"paused");
 await frame.click("#tea-start");assert.equal((await state()).state,"running");
 // Challenge stationary tank fails automatically, without a manual resolve.
 await frame.select('#tea-mode','challenge');await frame.click("#tea-start");await frame.waitForFunction(()=>window.__TEA_P1_STATE__().state==="failed",{timeout:12000});
 assert.match((await state()).mistakes.join(),/未開減傷/);
 // Demonstration progresses all time-based mechanics in one live run.
 await frame.select('#tea-mode','demo');await frame.click("#tea-start");const c=await state();
 await frame.waitForFunction(()=>window.__TEA_P1_STATE__().t>25,{timeout:18000});const d=await state();
 assert.notDeepEqual(c.actors.D4.p,d.actors.D4.p);assert.notDeepEqual(c.actors.ST.p,d.actors.ST.p);
 await frame.waitForFunction(()=>["passed","failed"].includes(window.__TEA_P1_STATE__().state),{timeout:25000});assert.equal((await state()).state,"passed",JSON.stringify(await state()));
 await page.click(".theme-toggle");await frame.waitForFunction(()=>document.documentElement.dataset.theme==="light");
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 const mobileFrame=await(await page.waitForSelector("iframe.sim-frame")).contentFrame();
 await mobileFrame.waitForSelector("#arena");
 assert.ok(await mobileFrame.$eval("#arena",n=>n.getBoundingClientRect().width>200));
 assert.deepEqual(errors,[]);
 console.log("P1 portal: keyboard, timed challenge failure, moving demo teammates/full clear, pause, light theme, mobile canvas verified");
}finally{await browser.close();}

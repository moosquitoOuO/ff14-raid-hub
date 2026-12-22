import assert from 'node:assert/strict';import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/tmp/m678/chrome/chromium',headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewport({width:1440,height:900});await page.goto((process.env.PREVIEW_URL||'http://127.0.0.1:4193/ff14-raid-hub')+'/#/raid/tea/p3/sim');await page.waitForSelector('iframe');let handle=await page.$('iframe');const f=await handle.contentFrame();await f.waitForFunction(()=>window.__TEA_P3__);
 await f.select('#drill','wormhole');await f.select('#actor','6');await f.select('#number','4');await f.select('#pattern','3');await f.click('#start');
 const snap=()=>f.evaluate(()=>window.__TEA_P3__.snapshot());await f.waitForFunction(()=>window.__TEA_P3__.snapshot().time>.1);const before=await snap();await page.keyboard.down('d');await f.waitForFunction(x=>window.__TEA_P3__.snapshot().actors[6].p[0]>x+3,{},before.actors[6].p[0]);await page.keyboard.up('d');
 await f.click('#pause');const paused=await snap();await new Promise(r=>setTimeout(r,400));assert.equal((await snap()).time,paused.time);
 await f.click('#reset');await f.click('#demo');await f.click('#start');await f.waitForFunction(()=>window.__TEA_P3__.snapshot().time>17);const sample=await snap();assert.equal(sample.actors.length,8);assert.ok(sample.actors.some((a,i)=>i!==6&&Math.hypot(a.p[0]-50,a.p[1]-50)>3));
 await f.waitForFunction(()=>window.__TEA_P3__.snapshot().done,{timeout:45000});assert.equal((await snap()).passed,true);
 await f.click('#theme');assert.equal(await f.evaluate(()=>document.documentElement.dataset.theme),'light');await page.setViewport({width:390,height:844});assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));assert.deepEqual(errors,[]);console.log('P3 portal live iframe: keyboard, pause, reset, seven moving AI, complete wormhole demo, theme, mobile passed.');
}finally{await browser.close()}

import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-webgl','--disable-dev-shm-usage']});
const base=(process.env.PREVIEW_URL||'http://127.0.0.1:8915/ff14-raid-hub/').replace(/\/?$/,'/');
const key='ff14-raid-portal-theme';
const paths=[
 {route:'#/workshop/tea-p4-3d',match:'/workshop/tea-p4-3d/index.html',selector:'.workshop-game-frame',state:true},
 {route:'#/raid/tea/p4/sim',match:'/sims/tea/p4-perfect/ff14-tea-p4-simulator.html',selector:'.sim-frame',state:false}
];
try{
 for(const prefix of ['', 'en/'])for(const c of paths){
   const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewport({width:1200,height:900});
   await page.evaluateOnNewDocument((k)=>{if(window===window.top&&!sessionStorage.getItem('p4-theme-test-inited')){localStorage.setItem(k,'dark');sessionStorage.setItem('p4-theme-test-inited','1')}},key);
   await page.setRequestInterception(true);
   let pending,release;const intercepted=new Promise(r=>release=r);
   page.on('request',r=>{if(!pending&&new URL(r.url()).pathname.endsWith(c.match)){pending=r;release();}else void r.continue();});
   const navigation=page.goto(base+prefix+c.route,{waitUntil:'domcontentloaded'});
   await Promise.race([intercepted,new Promise((_,r)=>setTimeout(()=>r(Error('iframe intercept timeout')),20000))]);
   assert.equal(new URL(pending.url()).searchParams.get('theme'),'dark');
   await page.waitForSelector('.theme-icon-toggle');await page.click('.theme-icon-toggle');
   await page.waitForFunction(k=>document.documentElement.dataset.theme==='light'&&localStorage.getItem(k)==='light',{},key);
   await pending.continue();await navigation;
   const iframe=await page.waitForSelector(c.selector);const frame=await iframe.contentFrame();
   await frame.waitForSelector('#tea-mode');await frame.waitForFunction(()=>!!document.documentElement.dataset.theme);
   const kind=await frame.evaluate(()=>document.documentElement.dataset.theme);
   console.log(prefix||'zh',c.route,'delayed document retains query dark; parent light; frame',kind);
   assert.equal(kind,'light','late iframe must use live parent rather than stale query');
   if(c.state){await frame.waitForFunction(()=>window.__P4_3D__);await frame.click('#tea-start');await frame.waitForFunction(()=>window.__P4_VIEW__.read().state.simTime>=.2);}
   else{await frame.click('#tea-start');await frame.waitForFunction(()=>Number(document.querySelector('[data-testid="arena-canvas"]').dataset.simTime)>=.2);}
   const pre=await frame.evaluate(()=>({marker:(window._themeRaceMarker=crypto.randomUUID()),seed:window.__P4_VIEW__?.read().seed,time:window.__P4_VIEW__?.read().state.simTime??Number(document.querySelector('[data-testid="arena-canvas"]').dataset.simTime)}));
   await page.click('.theme-icon-toggle');await frame.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
   const post=await frame.evaluate(()=>({marker:window._themeRaceMarker,seed:window.__P4_VIEW__?.read().seed,time:window.__P4_VIEW__?.read().state.simTime??Number(document.querySelector('[data-testid="arena-canvas"]').dataset.simTime)}));
   assert.equal(post.marker,pre.marker);assert.equal(post.seed,pre.seed);assert.ok(post.time>=pre.time);assert.deepEqual(errors,[]);
   const standalone=await browser.newPage();await standalone.goto(base+prefix+c.match.slice(1)+'?theme=light');await standalone.waitForSelector('#tea-mode');await standalone.waitForFunction(()=>document.documentElement.dataset.theme==='light');assert.equal(await standalone.evaluate(k=>localStorage.getItem(k),key),'dark','explicit standalone query must not rewrite portal preference');await standalone.close();
   await page.close();
 }
 // React document has mounted, but the independent Three.js module is delayed.
 // Verify the live parent change is retained when real WebGL initializes afterward.
 const gl=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
   const page=await gl.newPage();await page.setViewport({width:1200,height:900});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.evaluateOnNewDocument(k=>{if(window===window.top)localStorage.setItem(k,'dark')},key);
   await page.setRequestInterception(true);let moduleRequest,ready;const intercepted=new Promise(r=>ready=r);
   page.on('request',r=>{if(new URL(r.url()).pathname.endsWith('/workshop/tea-p4-3d/p4-3d.mjs')){moduleRequest=r;ready()}else void r.continue()});
   const navigation=page.goto(base+'#/workshop/tea-p4-3d',{waitUntil:'domcontentloaded'});
   await Promise.race([intercepted,new Promise((_,r)=>setTimeout(()=>r(Error('module intercept timeout')),20000))]);
   const frame=await (await page.waitForSelector('.workshop-game-frame')).contentFrame();
   await frame.waitForSelector('[data-testid="arena-canvas"]');await frame.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
   assert.equal(await frame.evaluate(()=>!!window.__P4_3D__),false);
   await page.click('.theme-icon-toggle');await frame.waitForFunction(()=>document.documentElement.dataset.theme==='light');
   await moduleRequest.continue();await navigation;
   await frame.waitForFunction(()=>window.__P4_3D__?.snapshot().webgl===true,{timeout:30000});
   assert.equal(await frame.evaluate(()=>document.documentElement.dataset.theme),'light');
   assert.deepEqual(errors,[]);console.log('PASS delayed real WebGL module initializes with current parent theme');
 }finally{await gl.close()}
 console.log('PASS P4 TC/EN late iframe theme synchronization, live change without losing state, explicit standalone query');
}finally{await browser.close()}

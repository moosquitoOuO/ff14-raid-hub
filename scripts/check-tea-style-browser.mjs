/** Native controls through the actual portal iframe; preserve live engine, keyboard,
 *  mobile and dark/light behaviour, not just selector presence. */
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const base=(process.env.PREVIEW_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const chrome=process.env.CHROME_PATH||'/usr/bin/chromium';
const browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-gpu']});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const phases=['p1','p15','p2','p3','p4'];
const readTime=f=>f.$eval('#tea-time',n=>n.textContent);
async function layout(f,mobile){
 const r=await f.evaluate(()=>{
  const b=document.querySelector('canvas,#arenaSvg').getBoundingClientRect(),h=document.querySelector('.tea-readout').getBoundingClientRect();
  return {title:document.querySelector('.tea-shell-heading h1').textContent,theme:document.documentElement.dataset.theme,
    bg:getComputedStyle(document.body).backgroundColor,w:b.width,h:b.height,y:b.y,bottom:b.bottom,right:b.right,
    hudLeft:h.left,hudTop:h.top,viewHeight:innerHeight,outer:innerWidth,scrollWidth:document.documentElement.scrollWidth,
    nativeControls:document.querySelectorAll('body > .tea-controls select').length,
    legacyVisible:[...document.querySelectorAll('.sim-topbar,.p4-topbar,.p4-configbar')].some(n=>n.getBoundingClientRect().width>0)};
 });
 assert.match(r.title,/^TEA · P/);assert.ok(r.nativeControls>=3);assert.equal(r.legacyVisible,false);assert.ok(Math.abs(r.w-r.h)<=2,JSON.stringify(r));assert.ok(r.w>=(mobile?260:300));assert.ok(r.scrollWidth<=r.outer+1);assert.ok(r.right<=r.outer+1);
 if(mobile){assert.ok(r.hudTop>r.bottom);assert.ok(r.bottom<=r.viewHeight+3,JSON.stringify(r));}
 else {assert.ok(r.hudLeft>=r.right,JSON.stringify(r));assert.ok(r.bottom<=r.viewHeight+3,JSON.stringify(r));}
 return r;
}
async function actor(f){return f.$eval('canvas',c=>{const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0,x=0,y=0;for(let k=0;k<p.length;k+=4)if(p[k]===57&&p[k+1]===208&&p[k+2]===255){n++;const q=k/4;x+=q%c.width;y+=Math.floor(q/c.width);}return{x:x/n,y:y/n,n};});}
try{
 for(const phase of phases){
  const page=await browser.newPage();const errs=[];page.on('pageerror',e=>errs.push(String(e)));
  try{
   await page.setViewport({width:1440,height:900});
   await page.goto(base+'/#/raid/tea/'+phase+'/sim');let f=await(await page.waitForSelector('iframe.sim-frame')).contentFrame();
   await f.waitForSelector('#tea-role',{visible:true});await sleep(150);
   if(phase==='p15'){await f.focus('#tea-role');await page.keyboard.press('ArrowDown');assert.equal(await f.$eval('#tea-role',e=>e.value),'2');assert.equal(await f.$eval('.grp .pill:nth-child(2)',e=>e.getAttribute('aria-pressed')),'true');assert.equal(await f.$eval('#tea-role',e=>document.activeElement===e),true);}
   if(phase==='p4'){const selection=await f.$eval('#tea-role',e=>{const step=e.selectedIndex===e.options.length-1?-1:1;return {before:e.value,expected:e.options[e.selectedIndex+step].value,key:step>0?'ArrowDown':'ArrowUp'};});assert.notEqual(selection.before,selection.expected);await f.focus('#tea-role');await page.keyboard.press(selection.key);assert.equal(await f.$eval('#tea-role',e=>e.value),selection.expected);assert.equal(await f.$eval('[data-testid="slot-'+selection.expected+'"]',e=>e.getAttribute('aria-pressed')),'true');assert.equal(await f.$eval('#tea-role',e=>document.activeElement===e),true);}
   const old=await layout(f,false);assert.equal(old.bg,old.theme==='light'?'rgb(246, 240, 228)':'rgb(15, 18, 24)');
   let t=await readTime(f);await sleep(250);assert.equal(await readTime(f),t,'ready timer advanced '+phase);
   await f.select('#tea-role',phase==='p15'?'3':phase==='p3'?'2':'H1');
   await f.waitForFunction(()=>!document.querySelector('#tea-start').disabled);
   if(phase==='p15')assert.equal(await f.$eval('.grp .pill:nth-child(3)',n=>n.getAttribute('aria-pressed')),'true');
   const oldURL=f.url();await f.evaluate(()=>document.documentElement.dataset.styleProbe='kept');await page.click('.theme-toggle');
   await f.waitForFunction(k=>document.documentElement.dataset.theme!==k,{},old.theme);assert.equal(f.url(),oldURL);assert.equal(await f.$eval('html',n=>n.dataset.styleProbe),'kept');
   if(phase==='p2'){
    await f.select('#tea-checkpoint','4');await f.waitForFunction(()=>window.__TEA_SIM__.getState().stageIdx===4&&window.__TEA_SIM__.getState().waitingStart);const a=await readTime(f);await sleep(250);assert.equal(await readTime(f),a);
    await f.select('#tea-checkpoint','0');
   }
   if(phase==='p4'){await f.focus('#tea-start');await page.keyboard.press('Space');await f.waitForFunction(()=>document.querySelector('[data-testid="arena-canvas"]').dataset.started==='1');}else await f.click('#tea-start');await f.waitForFunction(()=>document.querySelector('#tea-start').disabled);
   await sleep(150);const before=phase==='p15'?await actor(f):null;
   await page.keyboard.down('d');await sleep(350);await page.keyboard.up('d');
   if(phase==='p15'){const after=await actor(f);assert.ok(before.n>10&&after.x>before.x+10,JSON.stringify({before,after}));await f.click('#tea-skills button:first-child');await f.waitForFunction(()=>document.querySelector('#tea-note').textContent.includes('防擊退'));}
   t=await readTime(f);await f.click('#tea-pause');await sleep(150);t=await readTime(f);await sleep(250);assert.equal(await readTime(f),t,'pause did not freeze '+phase);
   await f.click('#tea-retry');await sleep(100);
   if(phase==='p15'){await f.waitForFunction(()=>document.querySelector('#tea-role').value==='3'&&document.querySelector('.grp .pill:nth-child(3)').getAttribute('aria-pressed')==='true');}
   // Restart may begin running on some original engines; new route verifies idle layout.
   await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});f=await(await page.waitForSelector('iframe.sim-frame')).contentFrame();await f.waitForSelector('#tea-role',{visible:true});await sleep(150);
   await f.evaluate(()=>window.scrollTo(0,0));await layout(f,true);
   assert.equal(await f.$eval('.tea-more',e=>e.getAttribute('aria-expanded')),'false');
   await f.click('.tea-more');await f.waitForSelector('body > .tea-controls [data-extra]:not([hidden])',{visible:true});
   assert.equal(await f.$eval('.tea-more',e=>e.getAttribute('aria-expanded')),'true');
   await f.click('.tea-more');await sleep(100);await f.evaluate(()=>window.scrollTo(0,0));await layout(f,true);
   assert.equal(await f.$eval('.tea-more',e=>e.getAttribute('aria-expanded')),'false');
   assert.deepEqual(errs,[]);
   console.log(phase,'real portal: standard controls, ready/start/pause/retry, same iframe theme, mobile compact settings and full square board');
  }finally{await page.close();}
 }
 // Run a complete, original 1211 demonstration and exercise restart after result.
 // A broad legacy selector can accidentally click the last dice pill rather than
 // the true top-level restart button; selecting dice 8 exposes this no-op.
 const completed=await browser.newPage(),errs=[];
 try{
   completed.on('pageerror',e=>errs.push(e.message));
   await completed.setViewport({width:1440,height:900});
   await completed.evaluateOnNewDocument(()=>{const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>raf(ts=>fn(ts*6));});
   await completed.goto(base+'/#/raid/tea/p15/sim');
   const f=await(await completed.waitForSelector('iframe.sim-frame')).contentFrame();
   await f.waitForSelector('#tea-role');
   await f.select('#tea-role','8');await f.select('#tea-pattern','3');await f.select('#tea-mode','challenge');await f.select('#tea-mode','demo');
   await f.waitForFunction(()=>document.querySelector('#tea-mode').value==='demo'&&document.querySelector('.sim-topbar button[title^="示範模式"]').getAttribute('aria-pressed')==='true');
   await f.click('#tea-start');await f.waitForSelector('.side-dock .result',{visible:true,timeout:60000});
   const sum=await f.$eval('.side-dock .result',n=>n.textContent);assert.match(sum,/示範完成/);assert.match(sum,/失誤 0 次/);
   assert.equal(await f.$eval('#tea-party .actor.is-you b',n=>n.textContent),'8 號 · 你');
   await f.click('#tea-retry');await f.waitForFunction(()=>!document.querySelector('.side-dock .result')&&!document.querySelector('#tea-start').disabled&&document.querySelector('#tea-role').value==='8'&&document.querySelector('#tea-pattern').value==='3'&&document.querySelector('#tea-mode').value==='guide'&&document.querySelector('.sim-topbar button[title^="示範模式"]').getAttribute('aria-pressed')==='false');
   // Original reset intentionally exits demo. Confirm the native selector shows
   // that actual state, then prove the first dice can fail in challenge and retry
   // without changing its dice or selected challenge mode.
   await f.select('#tea-role','1');await f.select('#tea-mode','challenge');
   await f.waitForFunction(()=>document.querySelector('#tea-role').value==='1'&&document.querySelector('#tea-brief').textContent.includes('無提示模式'));
   await f.click('#tea-start');await f.waitForSelector('.side-dock .result',{visible:true,timeout:60000});
   assert.match(await f.$eval('.side-dock .result',n=>n.textContent),/失敗/);
   await f.click('#tea-retry');await f.waitForFunction(()=>!document.querySelector('.side-dock .result')&&!document.querySelector('#tea-start').disabled&&document.querySelector('#tea-role').value==='1'&&document.querySelector('#tea-mode').value==='challenge');
   await f.select('#tea-mode','guide');await f.waitForFunction(()=>document.querySelector('.segmented button:nth-child(1)').getAttribute('aria-pressed')==='true');
   assert.deepEqual(errs,[]);console.log('1211 dice 1/8, all three modes, complete zero-mistake demo and negative challenge, original demo reset and same-configuration retry');
 }finally{await completed.close();}
}finally{await browser.close();}

/** Targeted release regressions through the actual public portal routes. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import puppeteer from 'puppeteer-core';
const dist=resolve('dist'),prefix='/ff14-raid-hub/',mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');if(!url.pathname.startsWith(prefix)){res.writeHead(404).end();return;}let file=resolve(dist,url.pathname.slice(prefix.length));if(file!==dist&&!file.startsWith(dist+'/'))throw Error('invalid path');if((await stat(file)).isDirectory())file+='/index.html';res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
try {
 if(!process.env.AUDIT_ONLY||process.env.AUDIT_ONLY==="catalog") for(const locale of ['','en/'])for(const theme of ['dark','light'])for(const width of [390,1440]){
   const p=await browser.newPage(),err=[];p.on('pageerror',e=>err.push(e.message));await p.setViewport({width,height:width===390?844:900,isMobile:width===390,hasTouch:width===390});
   await p.goto(base+locale+'?audit=1&theme='+theme+'#/workshop',{waitUntil:'domcontentloaded'});
   await p.waitForSelector('.workshop-jump-nav button');
   const initial=await p.url();assert.equal(await p.$$eval('[data-workshop-tool]',e=>e.length),78);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   const ids=['workshop-kind-ultimate','workshop-kind-savage','workshop-wish-title'];
   assert.deepEqual(await p.$$eval('.workshop-jump-nav button',e=>e.map(b=>b.getAttribute('aria-controls'))),ids);
   for(const id of ids){
     const btn='.workshop-jump-nav button[aria-controls="'+id+'"]';
     await p.evaluate(()=>window.scrollTo(0,0));await p.focus(btn);await p.keyboard.press('Enter');
     await p.waitForFunction(id=>{let t=document.getElementById(id),r=t.getBoundingClientRect(),header=document.querySelector('.site-header').getBoundingClientRect();return document.activeElement===t&&r.top>=Math.max(0,header.bottom)-1&&r.bottom<=innerHeight;}, {}, id);
     assert.equal(p.url(),initial);
   }
   await p.click('.workshop-wish-toggle');const name=await p.$('.workshop-wish input[name="character"]'); 
   // Form state is local to the mounted wish component. Never submit it.
   if(name){await name.type('Test character');await p.evaluate(()=>window.scrollTo(0,0));await p.click('.workshop-jump-nav button[aria-controls="workshop-wish-title"]');assert.equal(await name.evaluate(e=>e.value),'Test character');}
   assert.equal(await p.$eval('.workshop-wish-toggle',e=>e.getAttribute('aria-expanded')),'true');
   assert.deepEqual(err,[]);console.log('catalog',locale||'TC',theme,width,'78 cards, keyboard jumps, focus, same URL, wish stays expanded');await p.close();
 }
 if(!process.env.AUDIT_ONLY||process.env.AUDIT_ONLY==="m11") for(const locale of ['','en/']){
   const p=await browser.newPage();await p.setViewport({width:1260,height:880});
   await p.goto(base+locale+'?audit=1#/raid/m11s/p1/guide');
   const wording=locale?'safe diagonal on the left':'MT 組到左側安全斜角';
   await p.waitForFunction(wording=>document.body.textContent.includes(wording),{},wording);
   assert.equal(await p.evaluate(()=>/MT 組左後斜角|MT party back-left/.test(document.body.textContent)),false);
   await p.click('a[href*="/raid/m11s/p1/sim"]');
   const f=await(await p.waitForSelector('iframe')).contentFrame();
   await f.waitForFunction(()=>window.__HEAVYWEIGHT_2D__);
   await f.select('#mentor2d-mode','challenge');
   const packet=await f.$$eval('#phase option',opts=>opts.find(o=>/weapon/i.test(o.value))?.value??opts[0].value);await f.select('#phase',packet);
   await f.click('#start');await f.waitForFunction(()=>window.__HEAVYWEIGHT_2D__.snapshot().state==='running');
   await f.focus('#arena');const before=await f.evaluate(()=>window.__HEAVYWEIGHT_2D__.snapshot());await p.keyboard.down('KeyD');
   try{await f.waitForFunction(old=>{const s=window.__HEAVYWEIGHT_2D__.snapshot();return Math.hypot(s.pos[0]-old.pos[0],s.pos[1]-old.pos[1])>.2},{timeout:15000},before)}finally{await p.keyboard.up('KeyD')}
   console.log('M11 guide -> actual simulator movement',locale||'TC',packet);await p.close();
 }
 if(!process.env.AUDIT_ONLY||process.env.AUDIT_ONLY==="1211") for(const locale of ['','en/']){
   const p=await browser.newPage();await p.setViewport({width:844,height:390});
   await p.goto(base+locale+'?audit=1#/raid/tea/p15/sim');
   const f=await(await p.waitForSelector('iframe.sim-frame')).contentFrame();await f.waitForFunction(()=>document.body.dataset.teaNative==='ready');
   await p.click('.sim-toolbar-group:last-child button');
   await p.waitForFunction(()=>!!document.fullscreenElement);
   const r=await f.evaluate(()=>{const c=document.querySelector('canvas');c.scrollIntoView({block:'center',behavior:'instant'});let b=c.getBoundingClientRect();return {w:b.width,h:b.height,top:b.top,bottom:b.bottom,view:innerHeight};});
   assert.ok(r.h>=280&&r.top>=-1&&r.bottom<=r.view+1,JSON.stringify(r));assert.ok(Math.abs(r.h-r.w)<2);
   // Start via the original arena overlay, not a test hook.
   const start=await f.$('[data-testid="btn-start"],.ready-overlay button');assert.ok(start);await start.click();
   await f.waitForFunction(()=>document.querySelector('#tea-start').disabled);
   await p.click('.sim-toolbar-group:last-child button');
   await p.waitForFunction(()=>!document.fullscreenElement);
   assert.equal(await p.$eval('.phase-navigation--simulator',e=>e.getBoundingClientRect().height>0),true);
   console.log('1211 short-landscape fullscreen',locale||'TC',r,'actual arena start + exit restored nav');await p.close();
 }
}finally{await browser.close();await new Promise(r=>server.close(r))}

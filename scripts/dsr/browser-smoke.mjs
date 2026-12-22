import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,relative,sep,extname} from 'node:path';
const root=resolve('src/content/raids/dsr/realtime');
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript'};
const server=createServer(async(req,res)=>{
 try{const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'');const p=resolve(root,rel||'index.html');
 const r=relative(root,p);if(r.startsWith('..'+sep))throw Error('bad path');
 const body=await readFile(p);res.setHeader('Content-Type',mime[extname(p)]||'application/octet-stream');res.end(body);
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-gpu']});
 for(const phase of ['p1','p2','p3','p4','p45','p5','p6','p7']){
 const page=await browser.newPage();await page.setViewport({width:1280,height:850});
 const err=[];page.on('pageerror',e=>err.push(e.message));
 await page.goto(base+'/index.html?seed=5&phase='+phase,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(p=>document.documentElement.dataset.phase===p,{},phase);
 const a=await page.evaluate(()=>({x:+document.documentElement.dataset.x,y:+document.documentElement.dataset.y}));
 await page.click('#overlayStart');await page.waitForFunction(()=>+document.documentElement.dataset.elapsed>.12);
 // Rewind begins with a true forced pull and one-second freeze. Wait for it
 // before testing voluntary movement, rather than treating the pull as a bug.
 if(phase==='p45')await page.waitForFunction(()=>+document.documentElement.dataset.elapsed>1.2&&+document.documentElement.dataset.x<-10);
 const moveStart=await page.evaluate(()=>+document.documentElement.dataset.x);
 await page.focus('#arena');await page.keyboard.down('d');await new Promise(r=>setTimeout(r,320));await page.keyboard.up('d');
 const b=await page.evaluate(()=>({x:+document.documentElement.dataset.x,y:+document.documentElement.dataset.y}));
 assert(b.x>moveStart+.2,phase+' movement');
 await page.keyboard.press('i');await page.waitForFunction(()=>document.querySelector('#facing').textContent.includes('北'));
 await page.click('#pause');await page.waitForFunction(()=>document.documentElement.dataset.running==='false');
 const t=await page.evaluate(()=>document.documentElement.dataset.elapsed);await new Promise(r=>setTimeout(r,150));assert.equal(t,await page.evaluate(()=>document.documentElement.dataset.elapsed));
 await page.click('#restart');
 if(phase==='p45')await page.waitForFunction(()=>document.documentElement.dataset.running==='true'&&+document.documentElement.dataset.elapsed<.75&&(+document.documentElement.dataset.x<-10||Math.abs(+document.documentElement.dataset.x)<.1));
 else await page.waitForFunction(initial=>document.documentElement.dataset.running==='true'&&+document.documentElement.dataset.elapsed<.75&&Math.abs(+document.documentElement.dataset.x-initial)<.05,{},a.x);
 assert.deepEqual(err,[],phase);
 if(phase==='p45'){
   await page.waitForFunction(()=>!document.querySelector('#action').hidden);
   await page.focus('#arena');await page.keyboard.press('q');
   await page.waitForFunction(()=>document.querySelector('#action').disabled);
 }
 if(phase==='p6'||phase==='p7'){
   await page.click('#pause');
   await page.select('#variant','tw-pf');
   await page.waitForFunction(()=>document.documentElement.dataset.variant==='tw-pf'&&document.querySelector('#brief').textContent.includes('繁中 PF'));
   assert.equal(await page.evaluate(()=>document.documentElement.dataset.running),'false');
   await page.click('#overlayStart');await page.waitForFunction(()=>+document.documentElement.dataset.elapsed>.12);
 }
 if(phase==='p6'&&process.env.SCREENSHOT)await page.screenshot({path:process.env.SCREENSHOT});
 await page.close();console.log(phase,'PASS');
 }
 const mobile=await browser.newPage();await mobile.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 await mobile.goto(base+'/index.html?seed=5&phase=p5&theme=light');await mobile.waitForSelector('#readyOverlay');
 assert(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.equal(await mobile.evaluate(()=>document.documentElement.dataset.theme),'light');
 await mobile.close();console.log('390px light theme PASS');
}finally{if(browser)await browser.close();server.close();}

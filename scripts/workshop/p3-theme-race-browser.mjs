import {reachLessonAction} from './lesson-action-helper.mjs';
// Regression: the portal can switch theme before the child module has booted.
// This is a real same-origin portal iframe, not an injected synthetic storage event.
import assert from 'node:assert/strict';
import {existsSync,statSync,createReadStream} from 'node:fs';
import {resolve,join,extname} from 'node:path';
import {createServer} from 'node:http';
import puppeteer from 'puppeteer-core';
const dist=resolve(process.env.P3_THEME_DIST||'dist'),prefix='/ff14-raid-hub/';
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png'};
let gate=null;
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 if(!pathname.startsWith(prefix)){res.writeHead(404).end();return;}
 let file=resolve(dist,pathname.slice(prefix.length));
 if(file!==dist&&!file.startsWith(dist+'/')){res.writeHead(403).end();return;}
 if(existsSync(file)&&statSync(file).isDirectory())file=join(file,'index.html');
 if(!existsSync(file)){res.writeHead(404).end();return;}
 const current=gate;
 if(current&&pathname.endsWith('/workshop/tea-p3-3d/'+current.file)){current.arrived=true;await current.promise;}
 res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream','cache-control':'no-store'});createReadStream(file).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-webgl']});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function delay(file){let release;const promise=new Promise(r=>release=r);gate={file,arrived:false,promise,release};return gate}
async function untilGate(g){for(let i=0;i<200&&!g.arrived;i++)await wait(20);assert.ok(g.arrived,'gate requested')}
try{for(const locale of ['tc','en']){
 const url=base+(locale==='en'?'en/':'');const page=await browser.newPage();await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url+'#/workshop',{waitUntil:'domcontentloaded'});await page.waitForSelector('.workshop-list');
 if(await page.evaluate(()=>document.documentElement.dataset.theme)!=='light'){await page.click('.theme-toggle');await page.waitForFunction(()=>document.documentElement.dataset.theme==='light')}
 // Case 1: iframe HTML visible and old explicit light query, but native trainer held.
 const delayed=delay('trainer.mjs');await page.click('[data-workshop-tool="tea-p3-3d"]');await page.waitForSelector('.workshop-game-frame');let frame=await (await page.$('.workshop-game-frame')).contentFrame();await frame.waitForSelector('#fallback',{visible:true});await untilGate(delayed);
 assert.equal(await frame.evaluate(()=>!!window.__TEA_P3_3D__),false,'trainer still held');assert.equal(new URL(frame.url()).searchParams.get('theme'),'light');
 const oldSrc=await page.$eval('.workshop-game-frame',e=>e.src);await page.click('.theme-toggle');await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
 // No reliance on the deferred module: wait for portal-driven appearance immediately.
 let early;try{await frame.waitForFunction(()=>document.documentElement.dataset.theme==='dark',{timeout:3000});early=true;}catch{early=false;}
 delayed.release();gate=null;await frame.waitForFunction(()=>window.__TEA_P3_3D__);assert.equal(await frame.evaluate(()=>document.documentElement.dataset.theme),'dark',`${locale} delayed trainer race`);assert.equal(early,true,`${locale} must update before trainer boot`);
 assert.equal(await page.$eval('.workshop-game-frame',e=>e.src),oldSrc,'theme change cannot reload iframe');
 // Post-boot updates must still preserve a paused teaching run exactly.
 await frame.select('#mode','teaching');await frame.click('#start');await frame.waitForFunction(()=>window.__TEA_P3_3D__.snapshot().paused);const before=await frame.evaluate(()=>window.__TEA_P3_3D__.snapshot());await page.click('.theme-toggle');await frame.waitForFunction(()=>document.documentElement.dataset.theme==='light');let after=await frame.evaluate(()=>window.__TEA_P3_3D__.snapshot());assert.equal(after.t,before.t);assert.equal(after.paused,true);assert.deepEqual(after.actors,before.actors);assert.equal(await page.$eval('.workshop-game-frame',e=>e.src),oldSrc);
 // Resume after the actual portal theme toggle, exercise trusted keyboard input
 // in the iframe. A missing movement declaration used to silently break keys.
 await reachLessonAction(frame,'#coach');await frame.click('#continue');await (await frame.$('#fallback')).focus();
 let pos=await frame.evaluate(()=>window.__TEA_P3_3D__.snapshot().actors[0].p);
 await page.keyboard.down('w');await frame.waitForFunction(y=>window.__TEA_P3_3D__.snapshot().actors[0].p[1]<y-.1,{},pos[1]);await page.keyboard.up('w');
 pos=await frame.evaluate(()=>window.__TEA_P3_3D__.snapshot().actors[0].p);
 await page.keyboard.down('ArrowRight');await frame.waitForFunction(x=>window.__TEA_P3_3D__.snapshot().actors[0].p[0]>x+.1,{},pos[0]);await page.keyboard.up('ArrowRight');
 await page.keyboard.press('q');await page.keyboard.press('e');await frame.waitForFunction(()=>{const a=window.__TEA_P3_3D__.snapshot().actors[0];return a.armCd>0&&a.sprintCd>0;});
 // Case 2: parent toggles while the iframe document itself is still in flight.
 await page.click('.workshop-trainer .back-link');await page.waitForSelector('.workshop-list');const delayedDoc=delay('index.html');await page.click('[data-workshop-tool="tea-p3-3d"]');await untilGate(delayedDoc);await page.click('.theme-toggle');await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');delayedDoc.release();gate=null;frame=await (await page.$('.workshop-game-frame')).contentFrame();await frame.waitForFunction(()=>window.__TEA_P3_3D__);assert.equal(await frame.evaluate(()=>document.documentElement.dataset.theme),'dark',`${locale} delayed document race`);assert.equal(new URL(frame.url()).searchParams.get('theme'),'light');
 // Standalone with explicit query must stay light even while stored preference is dark.
 await page.goto(url+'workshop/tea-p3-3d/index.html?theme=light',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__TEA_P3_3D__);assert.equal(await page.evaluate(()=>localStorage.getItem('ff14-raid-portal-theme')),'dark');assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'light');
 assert.deepEqual(errors,[]);await page.close();console.log('PASS',locale,'delayed trainer + delayed iframe document, preserved run, standalone explicit theme');
}}finally{gate?.release();await browser.close();server.close();}

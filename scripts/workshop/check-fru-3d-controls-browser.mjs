import {reachLessonAction} from './lesson-action-helper.mjs';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const dist=resolve('dist'),prefix='/ff14-raid-hub/';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{let file=new URL(req.url,'http://localhost').pathname;if(!file.startsWith(prefix))throw Error();file=resolve(dist,file.slice(prefix.length)+(file.endsWith('/')?'index.html':''));if(!file.startsWith(dist+'/'))throw Error();res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const snap=f=>f.evaluate(()=>window.__FRU_3D__.snapshot());
const angleDiff=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function portal(route,locale='',width=1440){
 const p=await browser.newPage();await p.setViewport({width,height:900,isMobile:width<600,hasTouch:width<600,deviceScaleFactor:1});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+locale+'#/workshop/'+route);const frame=await(await p.waitForSelector('iframe.workshop-game-frame')).contentFrame();
 await frame.waitForFunction(()=>window.__FRU_3D__?.snapshot()?.view.webgl,{timeout:30000});return {p,frame,errors};
}
try{
 for(const locale of ['','en/']){
  const {p,frame:f,errors}=await portal('fru-p1-3d',locale);try{
   const cv=await f.$('#arena3d');await f.select('#role','ST');await f.evaluate(()=>{const x=document.querySelector('#seed');x.value='5';x.dispatchEvent(new Event('change',{bubbles:true}));});const ready=await snap(f);assert.equal(ready.seed,'5');assert.equal(ready.hero,'ST');assert.equal(ready.state,'ready');assert.equal(ready.elapsed,0);
   await f.click('#start');await f.waitForFunction(()=>window.__FRU_3D__.snapshot().elapsed>.03);
   await cv.scrollIntoView();const box=await cv.boundingBox(),cx=box.x+box.width/2,cy=box.y+box.height/2;
   const before=await snap(f);await p.mouse.move(cx,cy);await p.mouse.down({button:'left'});await p.mouse.move(cx+130,cy,{steps:5});await p.mouse.up({button:'left'});const lhs=await snap(f);assert(Math.abs(lhs.view.orbit-before.view.orbit)>.5,'LMB did not rotate camera');assert.equal(lhs.mem.facing.ST,before.mem.facing.ST,'LMB incorrectly rotated character');assert.deepEqual(lhs.pos.ST,before.pos.ST,'LMB incorrectly moved character');
   await p.mouse.move(cx,cy);await p.mouse.down({button:'right'});await f.waitForFunction(()=>window.__FRU_3D__.snapshot().view.mouseOrbit?.held,{timeout:5000});await p.mouse.move(cx+30,cy,{steps:3});await f.waitForFunction(a=>Math.abs(Math.atan2(Math.sin(window.__FRU_3D__.snapshot().mem.facing.ST-a),Math.cos(window.__FRU_3D__.snapshot().mem.facing.ST-a)))>.4,{timeout:5000},lhs.mem.facing.ST);
   const r=await snap(f),a=r.mem.facing.ST;await p.keyboard.down('w');await f.waitForFunction(s=>{const p=window.__FRU_3D__.snapshot().pos.ST;return Math.hypot(p[0]-s[0],p[1]-s[1])>.36},{timeout:5000},r.pos.ST);await p.keyboard.up('w');const moved=await snap(f);const d=moved.pos.ST.map((v,i)=>v-r.pos.ST[i]);assert(angleDiff(Math.atan2(d[1],d[0]),a)<.08,JSON.stringify({a,d,orbit:r.view.orbit}));assert(angleDiff(moved.mem.facing.ST,a)<.08,'RMB face drift');
   await p.mouse.up({button:'right'});await f.waitForFunction(()=>!window.__FRU_3D__.snapshot().view.mouseOrbit.held,{timeout:5000});
   await f.focus('#arena3d');await p.keyboard.press('v');await f.waitForFunction(()=>window.__FRU_3D__.snapshot().view.overhead);
   const north=await snap(f);await p.keyboard.down('w');await f.waitForFunction(s=>window.__FRU_3D__.snapshot().pos.ST[1]<s[1]-.3,{timeout:5000},north.pos.ST);await p.keyboard.up('w');assert(Math.abs((await snap(f)).pos.ST[0]-north.pos.ST[0])<.02,'overhead must move north');
   const clickStart=await snap(f),goal=[clickStart.pos.ST[0]+1,clickStart.pos.ST[1]+.8],project=await f.evaluate(([x,y])=>window.__FRU_3D__.project(x,y),goal),iframe=await p.$('iframe.workshop-game-frame'),ib=await iframe.boundingBox();await p.mouse.click(ib.x+project.x,ib.y+project.y);await f.waitForFunction(g=>{const a=window.__FRU_3D__.snapshot().pos.ST;return Math.hypot(a[0]-g[0],a[1]-g[1])<.15},{timeout:5000},goal);
   await f.select('#mode','teach');await f.waitForFunction(()=>window.__FRU_3D__.snapshot().state==='ready');await f.click('#start');await f.waitForFunction(()=>!document.querySelector('#lessonCard').hidden);const paused=await snap(f);assert.equal(paused.elapsed,0);assert.equal(paused.paused,true);await pause(300);assert.equal((await snap(f)).elapsed,paused.elapsed);assert.deepEqual((await snap(f)).pos,paused.pos);
   await reachLessonAction(f,'#lessonCard');await f.click('#continue');await f.waitForFunction(()=>window.__FRU_3D__.snapshot().elapsed>.1);await f.select('#mode','challenge');await f.click('#start');await f.waitForFunction(()=>window.__FRU_3D__.snapshot().elapsed>.12);const challenged=await snap(f);assert.equal(challenged.mode,'challenge');assert.equal(challenged.lesson,null);assert(await f.$eval('#lessonCard',x=>x.hidden));
   assert.deepEqual(errors,[]);console.log(locale||'TC','real input passed',JSON.stringify({orbit:lhs.view.orbit,d,facing:a,webgl:moved.view.webgl,locked:r.view.mouseOrbit.locked}));
  }finally{await p.close();}
 }
 // Native touch on a separate actual 3D route.
 const {p,frame:f,errors}=await portal('fru-p25-3d','',390);try{
  await f.click('#start');await f.click('#top');const canvas=await f.$('#arena3d');await canvas.scrollIntoView();const a=await snap(f),goal=[a.pos.MT[0]+1,a.pos.MT[1]+.8],point=await f.evaluate(([x,y])=>window.__FRU_3D__.project(x,y),goal),ib=await(await p.$('iframe.workshop-game-frame')).boundingBox();await p.touchscreen.tap(ib.x+point.x,ib.y+point.y);await f.waitForFunction(g=>{const p=window.__FRU_3D__.snapshot().pos.MT;return Math.hypot(p[0]-g[0],p[1]-g[1])<.15},{timeout:6000},goal);assert(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);console.log('mobile touch passed');
 }finally{await p.close();}
 console.log('PASS native FRU camera, world movement, role/seed controls, lesson freeze, challenge and touch');
}finally{await browser.close();server.close();}

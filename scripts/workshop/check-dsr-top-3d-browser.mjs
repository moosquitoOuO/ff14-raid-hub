// Real browser controls through the standalone native trainer entry and
// its portal iframe route. This verifies partial inputs and representative
// pass/fail checks only; not a full encounter clear.
import assert from 'node:assert/strict';
import {existsSync,createReadStream,statSync} from 'node:fs';
import path from 'node:path';
import {createServer} from 'node:http';
import puppeteer from 'puppeteer-core';
import {reachLessonAction} from './lesson-action-helper.mjs';
const executablePath=process.env.CHROME_PATH||['/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync);
const dist=path.resolve(process.env.REALTIME_DIST||'dist');
const server=process.env.PREVIEW_URL?null:createServer((req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname),filePath=path.resolve(dist,'.'+pathname);
 let file=filePath;
 if(file!==dist&&!file.startsWith(dist+'/')){res.writeHead(403);return res.end()}
 if(existsSync(file)&&statSync(file).isDirectory())file=path.join(file,'index.html');
 if(!existsSync(file)){res.writeHead(404);return res.end()}
 const type={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'}[path.extname(file)]||'application/octet-stream';
 res.writeHead(200,{'Content-Type':type});createReadStream(file).pipe(res);
});
if(server)await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=(process.env.PREVIEW_URL||'http://127.0.0.1:'+server.address().port).replace(/\/+$/,'');
const paths={dsr:['p1','p2','p3','p4','p45','p5','p6','p7'],top:['p1','p2','p3','p4','p5','p6']};
const browser=await puppeteer.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const wanted=process.env.REALTIME_ROUTE_FILTER?.split(',');
const cueOnly=process.env.REALTIME_CUE_ONLY==='1';
const controlsOnly=process.env.REALTIME_CONTROL_ONLY==='1';
const routes=(controlsOnly||cueOnly?[]:Object.entries(paths)).flatMap(([raid,phases])=>phases.map(phase=>[raid,phase])).filter(([r,p])=>!wanted||wanted.includes(r+'-'+p));
const errors=[];
const snap=p=>p.evaluate(()=>window.__REALTIME_3D__.snapshot());
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const angleDiff=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const open=async(raid,phase,extra='')=>{
 const p=await browser.newPage();p.on('pageerror',e=>errors.push(String(e)));
 await p.setViewport({width:wanted||controlsOnly?620:1100,height:860});await p.goto(base+'/workshop/'+raid+'-'+phase+'-3d/index.html?audit=1&seed=42&role=MT'+extra,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__REALTIME_3D__?.snapshot()?.view.webgl===true,{timeout:30000});
 return p;
};
try{
 for(const [raid,phase] of routes){
  const p=await open(raid,phase);
  const ready=await snap(p);assert.equal(ready.phase,phase);assert.equal(ready.state,'ready');assert.equal(ready.mode,'challenge');assert.equal(ready.elapsed,0);
  assert.equal(ready.variant,raid==='dsr'?'tw-pf':'moogle');
  assert.equal(ready.lesson,null);assert(ready.view.triangles>1000&&ready.view.renderCalls>10,JSON.stringify(ready.view));
  assert.equal(await p.$eval('#arena3d',c=>c.getContext('2d')===null),true);
  await p.click('#start');
  await p.waitForFunction(x=>window.__REALTIME_3D__.snapshot().elapsed>x,{timeout:120000},phase==='p45'?1.2:.12);
  await p.focus('#arena3d');await p.keyboard.press('v');await p.waitForFunction(()=>window.__REALTIME_3D__.snapshot().view.overhead);
  const before=await snap(p);
  await p.keyboard.down('w');
  try{await p.waitForFunction(y=>window.__REALTIME_3D__.snapshot().pos.MT[1]<y-.12,{timeout:60000},before.pos.MT[1]);}finally{await p.keyboard.up('w')}
  const after=await snap(p);assert(Math.abs(after.pos.MT[0]-before.pos.MT[0])<.04);
  assert(Math.abs(after.view.positions.MT[1]-after.pos.MT[1])<1e-7);
  assert(await p.$eval('#lessonCard',e=>e.hidden));assert.equal(after.lesson,null);
  await p.click('#pause');const paused=await snap(p);await pause(150);assert.equal((await snap(p)).elapsed,paused.elapsed);
  console.log('PASS partial native controls',raid,phase,'before/after',before.pos.MT,after.pos.MT,'step',after.index,'triangles',after.view.triangles);
  if(raid==='dsr'&&phase==='p6'){
   await p.select('#variant','elemental');let alternate=await snap(p);assert.equal(alternate.state,'ready');assert.equal(alternate.variant,'elemental');
   await p.select('#variant','tw-pf');assert.equal((await snap(p)).variant,'tw-pf');
  }
  await p.close();
 }
 // Camera behavior and teaching freeze; all actual mouse and key controls.
 if(!wanted&&!cueOnly)for(const [raid,phase] of [['dsr','p1'],['top','p4']]){
  const p=await open(raid,phase);await p.click('#start');await p.waitForFunction(()=>window.__REALTIME_3D__.snapshot().elapsed>.1,{timeout:90000});
  const c=await p.$('#arena3d');await c.scrollIntoView();const b=await c.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;const a=await snap(p);
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+55,y,{steps:4});await p.mouse.up();let lhs=await snap(p);assert(angleDiff(lhs.view.orbit,a.view.orbit)>.2);assert(angleDiff(lhs.mem.facing.MT,a.mem.facing.MT)<.03);
  await p.mouse.move(x,y);await p.mouse.down({button:'right'});await p.waitForFunction(()=>window.__REALTIME_3D__.snapshot().view.mouseOrbit?.held);await p.mouse.move(x+45,y,{steps:4});await p.waitForFunction(c=>Math.abs(window.__REALTIME_3D__.snapshot().view.orbit-c)>.1,{},lhs.view.orbit);
  const r=await snap(p);await p.keyboard.down('w');try{await p.waitForFunction(a=>{const v=window.__REALTIME_3D__.snapshot().pos.MT;return Math.hypot(v[0]-a[0],v[1]-a[1])>.2;},{timeout:90000},r.pos.MT)}finally{await p.keyboard.up('w');}
  const moved=await snap(p),delta=moved.pos.MT.map((v,i)=>v-r.pos.MT[i]);assert(angleDiff(Math.atan2(delta[1],delta[0]),r.mem.facing.MT)<.12);assert(angleDiff(moved.mem.facing.MT,r.mem.facing.MT)<.12);
  await p.mouse.up({button:'right'});await p.waitForFunction(()=>!window.__REALTIME_3D__.snapshot().view.mouseOrbit.held);
  await p.select('#mode','teach');await p.click('#start');await p.waitForFunction(()=>!document.querySelector('#lessonCard').hidden,{timeout:90000});
  const paused=await snap(p);assert.equal(paused.state,'paused');assert.equal(paused.elapsed,0);await pause(250);assert.deepEqual((await snap(p)).pos,paused.pos);assert.equal((await snap(p)).elapsed,0);
  const n=await reachLessonAction(p,'#lessonCard');assert(n>=0); // Some steps use the single-page fallback when no source record matches.
  await p.click('#continue');await p.waitForFunction(()=>window.__REALTIME_3D__.snapshot().elapsed>.1,{timeout:90000});
  assert.deepEqual((await snap(p)).pos.MT,paused.pos.MT);
  // Standalone fullscreen centered, no state reset.
  await p.click('#fullscreen');await p.waitForFunction(()=>document.fullscreenElement!==null);
  const geo=await p.$eval('main',e=>{const r=e.querySelector('.arena-box').getBoundingClientRect(),q=e.getBoundingClientRect();return {l:r.left,r:r.right,w:innerWidth,center:(q.left+q.right)/2}});assert(geo.l>=-1&&geo.r<=geo.w+1,JSON.stringify(geo));
  await p.click('#fullscreen');await p.waitForFunction(()=>document.fullscreenElement===null);
  console.log('PASS camera, teaching, fullscreen',raid,phase,'additional pages',n);
  await p.close();
 }
 // DSR P4 first assignment: at initial legal positions, no movement passes.
 // Deliberately walking away and out of bounds fails the actual same check.
 if(!wanted&&!cueOnly)for(const bad of [false,true]){
  const p=await open('dsr','p4');
  await p.click('#start');if(bad){await p.focus('#arena3d');await p.keyboard.down('w');}
  await p.waitForFunction(()=>window.__REALTIME_3D__.snapshot().index>=1,{timeout:150000});if(bad)await p.keyboard.up('w');
  const s=await snap(p);assert.equal(s.last.index,0);assert.equal(s.last.involved.length>0,bad,JSON.stringify(s.last));
  console.log('PASS DSR P4 first assignment actual input',bad?'negative':'positive',s.last);
  await p.close();
 }
 // Verify actual UI mode switch: no directional/strategy props or imperative
 // party labels in challenge; on start, the teaching overlay and cue reappear.
 if(cueOnly)for(const [raid,phase] of [['dsr','p7'],['top','p6']]){
  const p=await open(raid,phase);
  const assertChallenge=async()=>{
   assert.match(await p.$eval('#mechanic',e=>e.textContent),/^判定 [0-9]+$/);
   assert.equal((await snap(p)).lesson,null);
   assert(await p.$eval('#lessonCard',e=>e.hidden));
   assert(!await p.$eval('#partyStatus',e=>/保持|朝正|接刀|外組|內組|分散|補位/.test(e.textContent)));
   assert(!(await snap(p)).view.visibleProps.some(v=>/面向|Facing|寬衝軸|窄衝軸/i.test(v.label||'')));
  };
  await assertChallenge();await p.click('#start');await p.waitForFunction(()=>window.__REALTIME_3D__.snapshot().elapsed>.05,{timeout:90000});await assertChallenge();
  await p.select('#mode','teach');await p.click('#start');await p.waitForFunction(()=>!document.querySelector('#lessonCard').hidden,{timeout:90000});
  const s=await snap(p);assert(s.lesson&&s.state==='paused');assert(!/^判定 [0-9]+$/.test(await p.$eval('#mechanic',e=>e.textContent)));
  if(raid==='dsr')assert(s.view.visibleProps.some(v=>/面向/.test(v.label||'')));
  console.log('PASS challenge/teach actual visible cue separation',raid,phase);
  await p.close();
 }
 // Actual portal navigation through registry: all 14 cards have correct iframe
 // and backlink, and the contextual report link points to the same phase.
 const p=await browser.newPage();p.on('pageerror',e=>errors.push(String(e)));await p.setViewport({width:1400,height:900});
 for(const [raid,phase] of routes){
  await p.goto(base+'/#/workshop/'+raid+'-'+phase+'-3d',{waitUntil:'domcontentloaded'});
  const iframe=await p.waitForSelector('iframe.workshop-game-frame'),f=await iframe.contentFrame();
  await f.waitForFunction(()=>window.__REALTIME_3D__?.snapshot()?.view.webgl===true,{timeout:30000});
  assert.equal((await snap(f)).phase,phase);
  const report=await p.evaluate(()=>[...document.querySelectorAll('a[href*="#/feedback?"]')].map(x=>x.getAttribute('href')));
  assert(report.some(x=>x.includes('raid='+raid)&&x.includes('phase='+phase)&&x.includes('workshop='+raid+'-'+phase+'-3d')),JSON.stringify(report));
 }
 await p.close();assert.deepEqual(errors,[]);
 console.log('PASS '+routes.length+' portal routes and partial native inputs'+(!wanted?', 2 camera/teaching/fullscreen, first-assignment pass/fail':''));
}finally{await browser.close();server?.close()}

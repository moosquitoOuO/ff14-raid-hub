import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import puppeteer from 'puppeteer-core';
import {waymarks} from '../../src/content/raids/m5s/realtime/waymarks.mjs';
import {reachLessonAction} from './lesson-action-helper.mjs';
const dist=resolve('dist'), prefix='/ff14-raid-hub/';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{let q=new URL(req.url,'http://localhost').pathname;if(!q.startsWith(prefix))throw Error();let f=resolve(dist,q.slice(prefix.length)+(q.endsWith('/')?'index.html':''));if(!f.startsWith(dist+'/'))throw Error();res.setHeader('Content-Type',mime[extname(f)]||'application/octet-stream');res.end(await readFile(f));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
let browser;
async function dispose(){if(!browser)return;const child=browser.process();browser.disconnect();if(child&&!child.killed)child.kill('SIGTERM');browser=null;}
const snap=f=>f.evaluate(()=>window.__MMW_3D__.snapshot());
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const radDiff=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const filter=process.env.MMW_FILTER?.split(',');

async function portal(raid,phase,locale='',width=1250,height=950){
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const page=await browser.newPage();const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message)});await page.setViewport({width,height,isMobile:width<600,hasTouch:width<600,deviceScaleFactor:1});
 if(process.env.MMW_FORCE_POINTER_FALLBACK)await page.evaluateOnNewDocument(()=>Object.defineProperty(Element.prototype,'requestPointerLock',{configurable:true,value:undefined}));
 const route=raid+'-'+phase+'-3d';console.log('Testing', locale||'TC',route);
 await page.goto(base+locale+'?audit=1#/workshop/'+route,{waitUntil:'domcontentloaded',timeout:60000});
 const iframe=await page.waitForSelector('iframe.workshop-game-frame');const f=await iframe.contentFrame();
 await f.waitForFunction(()=>window.__MMW_3D__?.snapshot()?.webgl,{timeout:60000});
 const src=new URL(await iframe.evaluate(el=>el.src));assert.equal(src.searchParams.get('phase'),phase);assert.equal(src.searchParams.get('view'),'3d');
 const n=new URL(await page.$eval('.workshop-game-toolbar a[href*="view=3d"]',el=>el.href));assert.equal(n.searchParams.get('phase'),phase);assert.equal(n.searchParams.get('view'),'3d');
 return {page,f,errors,iframe,route};
}
async function key(page,key,f,axis,dest){
 await page.keyboard.down(key);
 try{await f.waitForFunction((k,x)=>{const s=window.__MMW_3D__.snapshot();return s.physicalPositions[s.role][k]<x-.12;},{timeout:6000},axis,dest);}
 finally{await page.keyboard.up(key)}
}
try{
 for(const locale of process.env.MMW_ONLY_EXTRA||process.env.MMW_ONLY_MECHANIC?[]:process.env.MMW_EN_ONLY?['en/']:process.env.MMW_TC_ONLY?['']:['','en/']){
  for(const [raid,count] of [['m5s',3],['m6s',5],['m7s',3],['m8s',7]])for(let i=1;i<=count;i++){
   const phase='p'+i;if(filter&&!filter.includes(raid+'-'+phase))continue;
   const {page,f,errors,route}=await portal(raid,phase,locale);try{
    await f.select('#role','D3');await f.$eval('#seed',el=>{el.value='894285';el.dispatchEvent(new Event('change',{bubbles:true}));});
    await f.waitForFunction(()=>window.__MMW_3D__.snapshot().role==='D3'&&window.__MMW_3D__.snapshot().seed==='894285');
    const ready=await snap(f);assert.equal(ready.state,'ready');assert.deepEqual(ready.waymarks,waymarks(raid,phase));assert.equal(ready.physicalPositions.D3[0],ready.positions.D3[0]);assert(ready.renderCalls>0&&ready.triangles>100);assert(await f.$eval('#arena',el=>el.hidden));
    await f.click('#mmw-top');await f.waitForFunction(()=>window.__MMW_3D__.snapshot().overhead);
    await f.click('#start');await f.waitForFunction(()=>window.__MMW_3D__.snapshot().elapsed>.02);
    // Reset restores camera; V gives physical north even on reflected M7 P2.
    await f.focus('#arena3d');await page.keyboard.press('v');await f.waitForFunction(()=>window.__MMW_3D__.snapshot().overhead);
    const a=await snap(f);await key(page,'w',f,1,a.physicalPositions.D3[1]);const b=await snap(f);assert(Math.abs(a.physicalPositions.D3[0]-b.physicalPositions.D3[0])<.03,route+' fixed north');assert.deepEqual(errors,[]);
    assert(await f.$eval('#hints',el=>!el.checked));assert(await f.$eval('#mentor2d-card',el=>el.hidden));
    if (raid==='m7s'&&phase==='p2'){assert.equal(b.waymarks.length,2);assert.equal(b.waymarks[0][0],'B');}
    console.log('PASS',locale||'TC',route,'partial actual W input',b.physicalPositions.D3,'elapsed',b.elapsed.toFixed(2),'triangles',b.triangles,'marks',b.waymarks.length);
   }finally{await dispose()}
  }
 }
 if(!process.env.MMW_SKIP_EXTRA&&(process.env.MMW_ONLY_MECHANIC||!process.env.MMW_ONLY_EXTRA)){
 for(const scenario of [{point:[1,9],pass:true},{point:[-5,-4],pass:false}]){
  const {page,f,iframe,errors}=await portal('m5s','p1');try{
   await f.select('#role','D3');await f.$eval('#seed',el=>{el.value='894285';el.dispatchEvent(new Event('change',{bubbles:true}));});await f.click('#start');const cv=await f.$('#arena3d');await cv.scrollIntoView();await f.focus('#arena3d');await page.keyboard.press('v');await f.waitForFunction(()=>window.__MMW_3D__.snapshot().overhead);
   // Use genuine keyboard input. This is one first packet, not a phase clear.
   if(scenario.pass){
    await page.keyboard.down('s');try{await f.waitForFunction(()=>window.__MMW_3D__.snapshot().physicalPositions.D3[1]>6.5,{timeout:60000});}finally{await page.keyboard.up('s')}
   }else{
    await page.keyboard.down('w');try{await f.waitForFunction(()=>window.__MMW_3D__.snapshot().physicalPositions.D3[1]<-3.9,{timeout:60000});}finally{await page.keyboard.up('w')}
    await page.keyboard.down('a');try{await f.waitForFunction(()=>window.__MMW_3D__.snapshot().physicalPositions.D3[0]<-4.9,{timeout:60000});}finally{await page.keyboard.up('a')}
   }
   await f.waitForFunction(()=>window.__MMW_3D__.snapshot().step>=1,{timeout:60000});
   const result=await f.$eval('#result',el=>el.textContent);assert(scenario.pass?result.includes('判定通過'):result.includes('失敗'),result);assert.deepEqual(errors,[]);console.log('PASS actual M5S tank-fan decision',scenario.pass?'safe':'overlap failure',result);
  }finally{await dispose()}
 }
 }
 if(process.env.MMW_SKIP_EXTRA||process.env.MMW_ONLY_MECHANIC)process.exitCode=0;else{
 // Camera/control and Lina pause + same-seed retry through actual entry.
 const {page,f,errors,iframe}=await portal('m6s','p1','',1440,1050);try{
  await f.select('#role','D2');await f.click('#start');await f.waitForFunction(()=>window.__MMW_3D__.snapshot().elapsed>.03);
  const cv=await f.$('#arena3d');await cv.scrollIntoView();const r=await cv.boundingBox(),cx=r.x+r.width/2,cy=r.y+r.height/2;
  console.log('camera test started');const start=await snap(f);await page.mouse.move(cx,cy);await page.mouse.down({button:'left'});await page.mouse.move(cx+100,cy,{steps:5});await page.mouse.up({button:'left'});await f.waitForFunction(a=>Math.abs(window.__MMW_3D__.snapshot().orbit-a)>.5,{},start.orbit);
  console.log('left drag completed');const lhs=await snap(f);assert(radDiff(lhs.heading,start.heading)<.01,'LMB rotated character');assert.deepEqual(lhs.physicalPositions.D2,start.physicalPositions.D2,'LMB moved character');
  await page.mouse.move(cx,cy);await page.mouse.down({button:'right'});await f.waitForFunction(()=>window.__MMW_3D__.snapshot().mouseOrbit.held);
  await page.mouse.move(cx+60,cy,{steps:5});await delay(100);console.log('right drag completed');const before=await snap(f);
  assert(radDiff(before.heading,lhs.heading)>.1,'RMB did not rotate facing');
  await page.keyboard.down('w');await f.waitForFunction(p=>Math.hypot(...window.__MMW_3D__.snapshot().physicalPositions.D2.map((x,i)=>x-p[i]))>.28,{},before.physicalPositions.D2);await page.keyboard.up('w');
  const moved=await snap(f),d=moved.physicalPositions.D2.map((x,i)=>x-before.physicalPositions.D2[i]);assert(radDiff(Math.atan2(d[1],d[0]),before.heading)<.12,JSON.stringify({d,heading:before.heading}));assert(radDiff(moved.heading,before.heading)<.05);
  await page.mouse.up({button:'right'});await f.waitForFunction(()=>!window.__MMW_3D__.snapshot().mouseOrbit.held);
  const faceBefore=await snap(f);await f.focus('#arena3d');await page.keyboard.press('i');await f.waitForFunction(()=>Math.abs(window.__MMW_3D__.snapshot().heading+Math.PI/2)<.01);assert.deepEqual((await snap(f)).physicalPositions.D2,faceBefore.physicalPositions.D2,'cardinal facing should not move player');
  console.log('camera movement completed');await f.select('#mentor2d-mode','teach');await f.click('#start');await f.waitForFunction(()=>!document.querySelector('#mentor2d-card').hidden);
  await f.waitForFunction(()=>window.__MMW_3D__.snapshot().state==='paused');const paused=await snap(f);await delay(250);assert.equal((await snap(f)).elapsed,paused.elapsed);
  const size=await f.evaluate(()=>{const a=document.querySelector('#arena3d').getBoundingClientRect(),b=document.querySelector('#mentor2d-card').getBoundingClientRect();return [a.width,b.width,a.height,b.height]});assert(Math.abs(size[0]-size[1])<2&&Math.abs(size[2]-size[3])<2,'overlay should cover the actual 3D arena');
  await reachLessonAction(f,'#mentor2d-card');await f.click('#mentor2d-continue');await f.waitForFunction(t=>window.__MMW_3D__.snapshot().elapsed>t,{},paused.elapsed);
  await f.select('#mentor2d-mode','challenge');await f.click('#start');await f.waitForFunction(()=>window.__MMW_3D__.snapshot().elapsed>.03);assert(await f.$eval('#mentor2d-card',el=>el.hidden));
  assert.deepEqual(errors,[]);console.log('PASS actual LMB/RMB, facing-relative W, release, Lina multi-page teaching freeze/resume and no challenge overlay');
 }finally{await dispose()}
 // Native mobile touch controls in an actual Workshop route.
 const mobile=await portal('m7s','p2','',390,840);try{
  const {page,f,errors}=mobile;await f.click('#start');await f.click('#mmw-top');await f.waitForFunction(()=>window.__MMW_3D__.snapshot().overhead);
  const button=await f.$('button[data-key="ArrowUp"]');await button.scrollIntoView();const b=await button.boundingBox(),a=await snap(f);
  await page.touchscreen.touchStart(b.x+b.width/2,b.y+b.height/2);try{await f.waitForFunction(y=>window.__MMW_3D__.snapshot().physicalPositions.MT[1]<y-.12,{},a.physicalPositions.MT[1]);}finally{await page.touchscreen.touchEnd()}
  assert(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);console.log('PASS mobile actual touch, reflected M7 P2 north movement');
 }finally{await dispose()}
 }
}finally{await dispose();server.closeAllConnections();server.close();server.unref();}

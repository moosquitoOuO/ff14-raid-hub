import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {reachLessonAction} from './lesson-action-helper.mjs';

// Only clock is accelerated, movement and abilities are trusted page inputs.
// Run against a static local build, never against production analytics.
const base=process.env.UWU_P4B_TEST_BASE||'http://127.0.0.1:8942';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,
 headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const path='/workshop/uwu-p5-3d/index.html';
try{
 for(const locale of ['','/en'])for(const mode of ['challenge','teach']){
  const p=await browser.newPage();const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.setViewport({width:1440,height:1000});
  await p.evaluateOnNewDocument(()=>{
   let now=performance.now(),seq=0,q=new Map();
   window.requestAnimationFrame=cb=>{q.set(++seq,cb);return seq};
   window.cancelAnimationFrame=id=>q.delete(id);
   window.__testFrames=n=>{for(let i=0;i<n;i++){now+=50;const a=[...q];q.clear();for(const [,cb] of a)cb(now)}};
  });
  await p.goto(base+locale+path+'?audit=1');await p.waitForFunction(()=>window.__UWU_3D__);
  const read=()=>p.evaluate(()=>window.__UWU_3D__.snapshot());
  const frame=(n=1)=>p.evaluate(n=>window.__testFrames(n),n);
  await p.select('#chapter','ann');await p.select('#role','D3');await p.select('#mode',mode);
  await p.evaluate(()=>document.querySelector('#seed').value='0');await p.click('#start');await frame(2);
  assert.equal((await read()).view.webgl,true);
  await p.click('#top');
  let previous='',sprinted=false, seen=[];
  const points=[[-28,-46],[27,-46],[-28,-46],[-10,3],[63,17],[64,-67],[0,-90]];
  const times=[0,1.9,4.25,6.15,9.05,11.4,13.4];
  for(let i=0;i<400;i++){
   let s=await read();
   assert.equal(s.status,'running',s.resolution);
   assert.ok(!errors.length,JSON.stringify(errors));
   if(s.time>=18.15){assert.ok(Math.hypot(s.player.x,s.player.y+92)<12,JSON.stringify(s.player));break}
   const stage=times.findLastIndex(t=>s.time+1e-4>=t), goal=points[stage];
   if(mode==='challenge'){assert.equal(s.lesson,null);assert.equal(s.view.marker,null);}
   if(s.time>7.93&&s.time<9.01)assert.ok(s.units.some(u=>u.tetherTo==='D3'));
   if(s.time>9.09||s.time<7.87)assert.ok(!s.units.some(u=>u.tetherTo));
   if(s.time>=9.1&&!sprinted){if(!s.paused){await p.keyboard.press('Shift');sprinted=true;}}
   if(s.paused){assert.equal(mode,'teach');await new Promise(r=>setTimeout(r,55));await frame();await reachLessonAction(p,'#lessonCard');await p.click('#continue');s=await read()}
   if(previous!==String(stage)||s.time===0||s.time>=9.1&&!sprinted){
    // Intentional route from user report, not an injected engine move.
    const q=await p.evaluate(([x,y])=>window.__UWU_3D__.project(x,y),goal);
    await p.mouse.click(q.x,q.y);
    if(previous!==String(stage))seen.push(stage);
    previous=String(stage);
   }else if(mode==='teach'&&s.lesson?.marker){
    // Continue can reset motion; reissue actual ground input through current lesson decision.
    const q=await p.evaluate(([x,y])=>window.__UWU_3D__.project(x,y),goal);
    await p.mouse.click(q.x,q.y);
   }
   await frame(3);
  }
  const end=await read();
  assert.equal(end.status,'running',end.resolution);assert.ok(end.time>=18.15);assert.deepEqual(seen,[0,1,2,3,4,5,6]);
  assert.ok(Math.hypot(end.player.x,end.player.y+92)<12);assert.ok(!errors.length);
  console.log('PASS',locale||'TC',mode,'real D3 pointer inputs + sprint, native WebGL, west/east/west retreat and outer-east route to north 2',end.time,end.player);
  await p.close();
 }
}finally{await browser.close()}

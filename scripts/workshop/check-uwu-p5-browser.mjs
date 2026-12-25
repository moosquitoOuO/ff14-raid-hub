import {reachLessonAction} from './lesson-action-helper.mjs';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
// The test accelerates only the clock. All gameplay actions use trusted mouse/keyboard input.
const base=process.env.UWU_P5_TEST_BASE||'http://127.0.0.1:8935';
const args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:[...args]});
let p;
try{
 p=await browser.newPage(); const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.setViewport({width:1240,height:900});
 await p.goto(base+'/workshop/uwu-p5-3d/index.html');
 await p.waitForFunction(()=>window.__UWU_3D__);
 const read=()=>p.evaluate(()=>window.__UWU_3D__.snapshot());
 assert.equal((await read()).view.webgl,true);
 const chapters=await p.$$eval('#chapter option',a=>a.map(e=>e.value));
 assert.deepEqual(chapters,['all','ann','sup','boom','final']);
 await p.select('#chapter','sup');await p.select('#mode','teach');await p.click('#start');
 await p.waitForFunction(()=>window.__UWU_3D__.snapshot().paused);
 const initial=await read(); assert.equal(initial.lesson.id,'sup-start');
 await new Promise(r=>setTimeout(r,300));assert.equal((await read()).time,initial.time);
 await reachLessonAction(p,'#lessonCard');await p.click('#continue');
 const box=await p.$('#arena3d'),bb=await box.boundingBox();
 await p.mouse.move(bb.x+bb.width*.5,bb.y+bb.height*.5);
 await p.mouse.down({button:'right'});
 await p.waitForFunction(()=>{const o=window.__UWU_3D__.snapshot().view.mouseOrbit;return o.held&&(o.locked||o.fallback)});
 const preDrag=await read();
 await p.mouse.move(bb.x+bb.width*.5+120,bb.y+bb.height*.5,{steps:6});
 await p.waitForFunction(face=>window.__UWU_3D__.snapshot().view.face!==face,{},preDrag.view.face);
 const oriented=await read();assert.notEqual(preDrag.view.face,oriented.view.face);
 await p.keyboard.down('w');await p.waitForFunction(({x,y})=>Math.hypot(window.__UWU_3D__.snapshot().player.x-x,window.__UWU_3D__.snapshot().player.y-y)>1,{},oriented.player);await p.keyboard.up('w');
 const moving=await read();assert.ok(Math.hypot(moving.player.x-initial.player.x,moving.player.y-initial.player.y)>1);
 await p.mouse.up({button:'right'});
 await p.click('#retry');const retried=await read();assert.equal(retried.seed,initial.seed);assert.equal(retried.lesson.id,'sup-start');assert.equal(retried.paused,true);
 console.log('PASS real WebGL entrance, all chapter controls, teaching freeze/continue, native right-drag and W, same seed retry');
 // A fresh teaching run with a controlled RAF clock. Render and gameplay stay
 // native; every role action and ground target is a trusted browser input.
 await p.evaluateOnNewDocument(()=>{
  let now=performance.now(),seq=0,q=new Map();
  window.requestAnimationFrame=cb=>{q.set(++seq,cb);return seq};
  window.cancelAnimationFrame=id=>q.delete(id);
  window.__testFrames=n=>{for(let i=0;i<n;i++){now+=50;const a=[...q];q.clear();for(const [,cb] of a)cb(now)}};
 });
 await p.goto(base+'/workshop/uwu-p5-3d/index.html');
 await p.waitForFunction(()=>window.__UWU_3D__,{polling:100});
 const frame=async(n=1)=>p.evaluate(n=>window.__testFrames(n),n);
 await p.select('#chapter','boom');await p.select('#role','ST');await p.select('#mode','teach');await p.click('#start');
 await frame(2);
 await p.click('#top');
 const lessonTransitions=[], presses=new Set();let prev=null,lastTarget=-Infinity, completed=0;
 const clickMarker=async m=>{const q=await p.evaluate(({x,y})=>window.__UWU_3D__.project(x,y),m);await p.mouse.click(q.x,q.y)};
 for(let i=0;i<220;i++){
  const s=await read();if(s.status!=='running'){assert.equal(s.status,'cleared',s.resolution);break;}
  const id=s.lesson?.id;
  if(id!==prev){lessonTransitions.push(id);prev=id;}
  if(s.time>=4.001&&s.time<4.8){assert.equal(id,'boom-kb');assert.equal(s.lesson.marker,undefined);}
  const hit=s.logs.filter(x=>x.type==='damage'&&/BC・[12] · /.test(x.text));
  if(id==='boom-done'){
   assert.equal(new Set(hit.map(x=>x.text.match(/BC・[12]/)[0])).size,2);
   assert.equal(s.units.some(u=>u.id.startsWith('purpleBC')),false);
   if(s.paused)completed++;
  }
  if(s.paused){await new Promise(r=>setTimeout(r,45));await frame();await reachLessonAction(p,'#lessonCard');await p.click('#continue');}
  if(s.lesson?.marker&&(s.time-lastTarget>=.3||s.paused)){
   await clickMarker(s.lesson.marker);lastTarget=s.time;
  }
  for(const [at,key] of [[2.55,'3'],[5.7,'2'],[12.5,'2']])if(s.time>=at&&!presses.has(at)){
   await p.keyboard.press(key);presses.add(at);
  }
  await frame(5);
 }
 const boom=await read();
 assert.equal(boom.status,'cleared',boom.resolution);
 assert.equal(completed,1);
 assert.deepEqual(lessonTransitions.filter(Boolean),['boom-lb1','boom-kb','boom-purpleBC0','boom-purpleBC1','boom-done']);
 console.log('PASS trusted ST Boom: knockback waiting, two real orb collisions, one completion pause only after both, cleared');
 assert.deepEqual(errors,[]);
}finally{await browser.close()}

import {reachLessonAction} from './lesson-action-helper.mjs';
// Exercise the production routes in both languages, including native WebGL and the
// real SVG fallback. Checkpoint/test hooks only position the test at the mechanic;
// live keyboard and mouse input and the unchanged engine resolve the actual checks.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const base=(process.env.PREVIEW_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const launch=async fallback=>puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage',...(fallback?['--disable-webgl']:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])]});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const inspect=()=>{const s=window.__TEA_SIM__.getState();const layer=document.querySelector('#layerHazards');const visible=[...layer.querySelectorAll('.chakram-body')].map(g=>[+g.dataset.cx/100,+g.dataset.cy/100]);return {s,bodies:visible,shapes:[...layer.children].map(n=>n.localName),old:layer.querySelectorAll('.chakram-lane,.chakram-safe-fan,.chakram-safe-label').length,webgl:window.__P2_3D__?.snapshot(),hint:getComputedStyle(document.querySelector('#practiceHintBox')).display,prompt:document.querySelector('#stagePrompt').textContent,coach2d:[...document.querySelector('#arenaSvg').children].some(n=>n.localName==='circle'&&n.getAttribute('stroke')==='#56edf5'&&getComputedStyle(n).display!=='none'),coachFallback:getComputedStyle(document.querySelector('#p2-fallback-coach-marker')||document.body).display}};
const assertBodies=(x,real3d)=>{assert.equal(x.bodies.length,2);assert.equal(x.old,0);assert.deepEqual(x.shapes,['g','g']);const [a,b]=x.bodies;assert.ok(Math.abs(Math.hypot(...a)-1.04)<1e-7);assert.ok(Math.abs(a[0]+b[0])<1e-7&&Math.abs(a[1]+b[1])<1e-7);if(real3d)assert.deepEqual(x.webgl.visibleChakrams,x.bodies);};
const routes=[['tc',''],['en','/en']];
let count=0;
for(const fallback of [false,true]){
 const browser=await launch(fallback);
 try{
  for(const [locale,lang] of routes)for(const kind of fallback?['3d']:['2d','3d']){
   const pg=await browser.newPage();await pg.setViewport({width:1440,height:980});
   const errors=[];pg.on('pageerror',e=>errors.push(e.message));
   const portal=base+lang+(lang?'/':'/')+(kind==='2d'?'#/raid/tea/p2/sim':'#/workshop/tea-p2-3d');
   await pg.goto(portal);
   const fr=await (await pg.waitForSelector('iframe.sim-frame,iframe.workshop-frame,iframe')).contentFrame();
   await fr.waitForFunction(()=>window.__TEA_SIM__&&document.querySelector('#tea-mode'));
   const real3d=kind==='3d'&&!fallback;
   if(real3d)await fr.waitForFunction(()=>window.__P2_3D__?.snapshot().triangles>1000);
   if(fallback)await fr.waitForSelector('.p2-webgl-fallback');
   if(kind==='2d')await fr.waitForSelector('#mentor2d-mode');
   // Normal challenge: no floor lane/fans, no automatic role destination.
   await fr.click('#tea-start');
   await fr.evaluate(()=>window.__TEA_SIM__.testHooks.jumpToStage(1));
   await fr.waitForFunction(()=>document.querySelectorAll('.chakram-body').length===2);
   if(real3d)await fr.waitForFunction(()=>window.__P2_3D__.snapshot().visibleChakrams.length===2);
   let x=await fr.evaluate(inspect);assertBodies(x,real3d);assert.equal(x.hint,'none');
   assert.equal(x.coach2d,false);
   if(real3d)assert.equal(x.webgl.coachMarker,null);
   // Local SVG viewport encloses both object bodies (±120, bodies within ±110).
   assert.ok(await fr.evaluate(()=>{const svg=document.querySelector('#arenaSvg'),v=svg.viewBox.baseVal;return [...svg.querySelectorAll('.chakram-body')].every(g=>{const x=+g.dataset.cx,y=+g.dataset.cy;return x-6>=v.x&&x+6<=v.x+v.width&&y-6>=v.y&&y+6<=v.y+v.height})}));
   // Real user keyboard pulse from actual route; not a simulated answer button.
   const target=real3d?'#p2-3d-canvas':'#arenaSvg';
   await fr.evaluate(sel=>document.querySelector(sel).focus(),target);const before=await fr.evaluate(()=>{let s=window.__TEA_SIM__.getState();return s.players[s.playerRole].y});await pg.keyboard.down('w');await delay(300);await pg.keyboard.up('w');
   assert.ok(await fr.evaluate(y=>{let s=window.__TEA_SIM__.getState();return s.players[s.playerRole].y<y},before));
   if(real3d){await pg.keyboard.press('v');await fr.waitForFunction(()=>window.__P2_3D__.snapshot().overhead);if(process.env.SCREENSHOT_DIR)await pg.screenshot({path:process.env.SCREENSHOT_DIR+'/'+locale+'-3d-overhead.png'});await pg.keyboard.press('v');await fr.waitForFunction(()=>!window.__P2_3D__.snapshot().overhead);if(process.env.SCREENSHOT_DIR)await pg.screenshot({path:process.env.SCREENSHOT_DIR+'/'+locale+'-3d-perspective.png'});}
   else if(process.env.SCREENSHOT_DIR)await pg.screenshot({path:process.env.SCREENSHOT_DIR+'/'+locale+'-'+kind+(fallback?'-fallback':'')+'.png'});
   // 4 axes, validated success and both negative resolutions without changing hit tests.
   const cases=await fr.evaluate(()=>{const sim=window.__TEA_SIM__,h=sim.testHooks,out=[],axes=new Set();
    for(let seed=1;seed<=60&&axes.size<4;seed++){
      h.resetDemoForTest(seed,'D3','dps_to_tn');h.jumpToStage(1);
      const a=sim.getState().chakramAngleDeg;if(axes.has(a))continue;axes.add(a);
      for(const type of ['pass','lane','edge']){
       h.resetDemoForTest(seed,'D3','dps_to_tn');h.jumpToStage(1);document.querySelector('#demoBtn').click();
       const s=sim.getState(),edge=s.chakramSlotsDeg.D3*Math.PI/180,axis=a*Math.PI/180;
       const ang=type==='lane'?axis:edge;
       h.setPos('D3',.84*Math.cos(ang),.84*Math.sin(ang));h.stepForTest(14.8);
       const pre=[...document.querySelector('#layerHazards').children].map(n=>n.localName);
       h.stepForTest(.5);const hit=sim.getState().ended;
       const post=[...document.querySelector('#layerHazards').children].map(n=>n.localName);
       if(type==='pass')h.setPos('D3',.38*Math.cos(ang),.38*Math.sin(ang));
       h.stepForTest(6.5);out.push({axis:a,type,pre,post,hit,ended:sim.getState().ended,stage:sim.getState().stageIdx});
      }
    }return out;});
   assert.equal(cases.length,12);for(const c of cases){assert.deepEqual(c.pre,['g','g']);if(c.type==='lane'){assert.ok(c.hit&&c.ended);}else{assert.equal(c.hit,false);assert.equal(c.post.filter(t=>t==='g').length,0);assert.equal(c.post.length,8);if(c.type==='pass')assert.equal(c.stage,2);else assert.ok(c.ended);}}
   // Teaching is explicitly distinct, and the specialized marker disappears after Continue.
   await pg.reload();const teach=await (await pg.waitForSelector('iframe')).contentFrame();await teach.waitForFunction(()=>window.__TEA_SIM__&&document.querySelector('#tea-mode'));
   const tc=kind==='2d';
   await teach.waitForSelector(tc?'#mentor2d-mode':'#tea-mode');if(real3d)await teach.waitForFunction(()=>window.__P2_3D__?.snapshot().triangles>1000);
   await teach.select(tc?'#mentor2d-mode':'#tea-mode',tc?'teach':'tutorial');await teach.click('#tea-start');
   const card=tc?'#mentor2d-card':'#p2-tutorial-card',resume=tc?'#mentor2d-continue':'#p2-tutorial-continue';
   await teach.waitForFunction(sel=>!document.querySelector(sel).hidden,{},card);
   await reachLessonAction(teach,card);await teach.click(resume);
   await teach.evaluate(()=>window.__TEA_SIM__.testHooks.jumpToStage(1));
   await teach.waitForFunction(sel=>!document.querySelector(sel).hidden&&window.__TEA_SIM__.getState().stageIdx===1,{},card);
   if(real3d)await teach.waitForFunction(()=>window.__P2_3D__.snapshot().visibleChakrams.length===2&&window.__P2_3D__.snapshot().coachMarker);
   x=await teach.evaluate(inspect);assertBodies(x,real3d);if(tc)assert.equal(x.coach2d,true);if(fallback)assert.notEqual(x.coachFallback,'none');
   await reachLessonAction(teach,card);await teach.click(resume);if(real3d)await teach.waitForFunction(()=>window.__P2_3D__.snapshot().coachMarker===null);if(fallback)await teach.waitForFunction(()=>getComputedStyle(document.querySelector('#p2-fallback-coach-marker')).display==='none');if(tc)assert.equal((await teach.evaluate(inspect)).coach2d,false);
   assert.equal((await teach.evaluate(inspect)).bodies.length,2);assert.deepEqual(errors,[]);
   console.log(locale, kind, fallback?'fallback':'native', 'normal body-only, live W, four-axis positive+negative×3, paused teaching marker and resume verified');count++;await pg.close();
  }
 }finally{await browser.close()}
}
console.log('PASS',count,'actual localized entry scenarios.');

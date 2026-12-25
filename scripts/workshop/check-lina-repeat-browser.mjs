import assert from 'node:assert/strict';
import fs from 'node:fs';import http from 'node:http';import path from 'node:path';
import puppeteer from 'puppeteer-core';
import {reachLessonAction} from './lesson-action-helper.mjs';
const root=path.resolve(process.env.LESSON_ROOT||'dist'),baseline=process.env.BASELINE==='1';
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp','.png':'image/png'};
const server=http.createServer((req,res)=>{
 let name=new URL(req.url,'http://localhost').pathname.replace(/^\/ff14-raid-hub(?=\/)/,'');if(name.endsWith('/'))name+='index.html';
 const file=path.resolve(root,'.'+name);if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
 res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+'/ff14-raid-hub/';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const cases=[
 ['sims/tea/p2-sep/index.html','#mentor2d-card','#mentor2d-mode','teach','#mentor2d-continue','2D'],
 ['workshop/tea-p2-3d/index.html','#p2-tutorial-card','#tea-mode','tutorial','#p2-tutorial-continue','3D']
];
try{
 for(const [route,card,mode,value,resume,type] of cases.filter(c=>!process.env.RENDERER||c.at(-1)===process.env.RENDERER)){
  for(const locale of (process.env.LOCALE?[process.env.LOCALE==='tc'?'':'en/']:['','en/'])){
   const p=await browser.newPage(),errors=[];await p.setViewport({width:1120,height:900});p.on('pageerror',e=>errors.push(String(e)));
   await p.goto(base+locale+route+'?seed=123&role=D3',{waitUntil:'domcontentloaded'});
   await p.waitForFunction(t=>t==='3D'?window.__P2_3D__?.snapshot().triangles>0:!!window.__TEA2D__,{timeout:20000},type);
   await p.select(mode,value);
   await p.$eval('#tea-seed',e=>{e.value='123';e.dispatchEvent(new Event('change',{bubbles:true}));});await p.click('#tea-start');
   const read=()=>p.evaluate(()=>{const s=window.__TEA_SIM__.getState();return {time:s.stageElapsed,stage:s.stageIdx,players:s.players,role:s.playerRole,seed:s.seed,paused:s.paused,missilesLocked:s.missilesLocked,minesLocked:s.minesLocked,ended:s.ended};});
   const readCard=()=>p.$eval(card,c=>({id:c.dataset.lessonId,kind:c.dataset.lessonKind,total:Number(c.dataset.lessonTotal),action:[...c.querySelectorAll('.lina-lesson-action-speech')].map(e=>e.textContent).join('\n'),title:c.querySelector('#mentor2d-title,#p2-tutorial-heading')?.textContent}));
   const ready=()=>p.waitForFunction(c=>!document.querySelector(c)?.hidden&&document.querySelector(c)?.dataset.lessonReady==='true',{timeout:12000},card);
   const realResume=async()=>{await reachLessonAction(p,card);await p.click(resume);};
   await ready();await realResume();
   // Deterministically initialize the real stage-four engine state; not a
   // mocked coach or an invented catalog. Use the engine's existing test
   // seam for intermediate successful placements and timing only.
   await p.evaluate(()=>window.__TEA_SIM__.testHooks.jumpToStage(4));await ready();
   let first=await readCard();assert.equal(first.id,'tea-p2-missile');assert(first.total>1);
   const state1=await read();assert.equal(state1.seed,123);assert.equal(state1.role,'D3');assert.equal(state1.time,0);
   await realResume();
   await p.evaluate(()=>{const h=window.__TEA_SIM__.testHooks;h.setPos('D3',.62,.56);h.setPos('D4',.08,.86);h.stepForTest(5.05);});
   await ready();let second=await readCard();const state2=await read();
   assert.equal(second.id,first.id);assert(state2.missilesLocked);assert(state2.time>state1.time);
   assert.notEqual(second.action,first.action,'the actual new decision has new instructions');
   assert.equal(second.kind,baseline?'observe':'action');
   assert.equal(baseline?second.total>1:second.total===1,true);
   await wait(140);assert.deepEqual(await read(),state2,'repeat stays paused without touching player state');
   await realResume();
   await p.evaluate(()=>{const h=window.__TEA_SIM__.testHooks;h.setPos('D3',.40,.65);h.setPos('D4',.31,.79);h.stepForTest(2.05);});
   await ready();const third=await readCard(),state3=await read();assert.equal(third.id,first.id);assert(state3.minesLocked);assert.notEqual(third.action,second.action);assert.equal(third.kind,baseline?'observe':'action');assert.equal(baseline?third.total>1:third.total===1,true);
   await realResume();
   await p.evaluate(()=>{const h=window.__TEA_SIM__.testHooks;h.setPos('D3',.36,-.12);h.setPos('D4',.36,.12);h.stepForTest(2.15);});
   await ready();const fourth=await readCard();assert.equal(fourth.id,first.id);assert.notEqual(fourth.action,third.action);assert.equal(fourth.kind,baseline?'observe':'action');
   // Retry current phase: the opening explanation must become a full lesson
   // again. Use native keyboard action rather than replacing card state.
   await realResume();
   if(type==='3D'){await p.focus('#p2-3d-canvas');await p.keyboard.press('r');}else await p.click('#tea-retry');
   await ready();let retried=await readCard();
   assert(retried.total>1,'retry restores full explanation');assert.equal(retried.kind,'observe');
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify({type,locale:locale||'tc',baseline,first,second,third,fourth,retried,stageTimes:[state1.time,state2.time,state3.time]}));
   await p.close();
  }
 }
}finally{await browser.close();server.close();}

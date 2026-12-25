import assert from 'node:assert/strict';
import fs from 'node:fs';import http from 'node:http';import path from 'node:path';
import puppeteer from 'puppeteer-core';
import {reachLessonAction} from './lesson-action-helper.mjs';
const root=path.resolve(process.env.LESSON_ROOT||'dist'),baseline=process.env.BASELINE==='1';
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp','.png':'image/png'};
const server=http.createServer((req,res)=>{let name=new URL(req.url,'http://localhost').pathname.replace(/^\/ff14-raid-hub(?=\/)/,'');if(name.endsWith('/'))name+='index.html';const file=path.resolve(root,'.'+name);if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.setViewport({width:1120,height:900});
const card='#mentor2d-card',resume='#mentor2d-continue';
const read=()=>p.evaluate(()=>{const s=window.__TEA_SIM__.getState();return {stage:s.stageIdx,t:s.stageElapsed,ended:s.ended,role:s.playerRole,seed:s.seed,own:s.players[s.playerRole],mark:s.players[s.playerRole].water||s.players[s.playerRole].lightning};});
const lesson=()=>p.$eval(card,c=>({id:c.dataset.lessonId,kind:c.dataset.lessonKind,total:Number(c.dataset.lessonTotal),action:c.querySelector('#mentor2d-copy').textContent}));
const ready=()=>p.waitForFunction(c=>!document.querySelector(c)?.hidden&&document.querySelector(c)?.dataset.lessonReady==='true',{timeout:45000},card);
async function resumeToMarker(){
 const target=await p.$eval('#arenaSvg circle[stroke="#56edf5"]',e=>{
  const svg=e.ownerSVGElement,r=svg.getBoundingClientRect();return {x:r.left+(Number(e.getAttribute('cx'))+120)/240*r.width,y:r.top+(Number(e.getAttribute('cy'))+120)/240*r.height};
 });
 await reachLessonAction(p,card);await p.click(resume);await p.mouse.click(target.x,target.y);
}
try{
 await p.goto('http://127.0.0.1:'+server.address().port+'/ff14-raid-hub/sims/tea/p2-sep/index.html?seed=123&role=D3');
 await p.waitForFunction(()=>window.__TEA2D__);
 await p.select('#mentor2d-mode','teach');
 await p.$eval('#tea-seed',e=>{e.value='123';e.dispatchEvent(new Event('change',{bubbles:true}));});
 await p.click('#tea-start');await ready();
 const a=await read();assert.equal(a.seed,123);assert.equal(a.role,'D3');assert.equal(a.stage,0);assert.equal(a.t,0);
 const aLesson=await lesson();console.log('actual initial',JSON.stringify(aLesson));
 await resumeToMarker();
 await p.waitForFunction(()=>{const s=window.__TEA_SIM__.getState();return s.stageIdx===1||s.ended},{timeout:35000});assert.equal((await read()).ended,false);
 await ready();let b=await read(),bLesson=await lesson();assert.equal(b.stage,1);assert.equal(bLesson.id,'tea-p2-chakram');assert(bLesson.total>1);
 assert(Math.hypot(a.own.x-b.own.x,a.own.y-b.own.y)>.03,'actual initial guide click moved player');
 await resumeToMarker();
 await ready();const c=await read(),cLesson=await lesson();
 assert.equal(c.stage,1);assert(c.t>b.t);assert.equal(c.ended,false);assert.equal(cLesson.id,bLesson.id);assert.notEqual(cLesson.action,bLesson.action);assert.equal(cLesson.kind,baseline?'observe':'action');
 assert.equal(baseline?cLesson.total>1:cLesson.total===1,true);
 assert(Math.hypot(b.own.x-c.own.x,b.own.y-c.own.y)>.03,'actual stage-1 guide click moved player');
 await new Promise(r=>setTimeout(r,200));assert.deepEqual(await read(),c);assert.deepEqual(errors,[]);
 console.log('ORDINARY no test hooks:',JSON.stringify({baseline,first:bLesson,repeat:cLesson,stageTime:[b.t,c.t],positions:[[a.own.x,a.own.y],[b.own.x,b.own.y],[c.own.x,c.own.y]]}));
}finally{await browser.close();server.close();}

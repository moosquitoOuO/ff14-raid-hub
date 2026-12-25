import {reachLessonKind,reachLessonAction} from './lesson-action-helper.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';import http from 'node:http';import path from 'node:path';
import puppeteer from 'puppeteer-core';
const root=path.resolve('dist'),prefix='/ff14-raid-hub/';
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp','.png':'image/png'};
const server=http.createServer((req,res)=>{let name=new URL(req.url,'http://localhost').pathname.replace(/^\/ff14-raid-hub(?=\/)/,'');if(name.endsWith('/'))name+='index.html';const file=path.resolve(root,'.'+name);if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const b=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const hosts=[
 ['sims/tea/p2-sep/index.html','#mentor2d-card','#mentor2d-mode','teach','#tea-start','#mentor2d-continue',false],
 ['workshop/tea-p2-3d/index.html','#p2-tutorial-card','#tea-mode','tutorial','#tea-start','#p2-tutorial-continue',true],
];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const read=p=>p.evaluate(()=>window.__TEA_SIM__.getState());
const body=(p,card)=>p.$eval(card,c=>c.querySelector('.lina-lesson-body')?.textContent||'');
const action=reachLessonAction;
async function observation(p,card){
 let text='';
 while(await p.$eval(card,c=>c.dataset.lessonKind==='observe')){
  text+=await body(p,card);await p.click(card+' .lina-lesson-next');
 }
 while(await p.$eval(card,c=>Number(c.dataset.lessonIndex)>1))await p.click(card+' .lina-lesson-prev');
 return text;
}
const specific=/你看你身上！(?:有(?:水弱|雷弱)標識欸|水弱和雷弱標識都在)/;
try{
 for(const [route,card,mode,value,start,resume,native] of hosts){
  const p=await b.newPage();await p.setViewport({width:1100,height:900});p.on('pageerror',e=>console.error(String(e)));
  async function enter(role){
   await p.goto(base+route+'?seed=123&role='+role,{waitUntil:'domcontentloaded'});await p.waitForSelector(mode);
   if(native)await p.waitForFunction(()=>window.__P2_3D__?.snapshot().triangles>0);
   else await p.waitForFunction(()=>window.__TEA2D__);
   await p.select(mode,value);await p.$eval('#tea-seed',e=>{e.value='123';e.dispatchEvent(new Event('change',{bubbles:true}));});await p.click(start);await p.waitForFunction(c=>document.querySelector(c)?.dataset.lessonPage==='1',{},card);
   const state=await read(p);assert.equal(state.seed,123,'actual seed');assert.equal(state.playerRole,role,'actual selected role');
   assert(!specific.test(await observation(p,card)),'opening false status');await action(p,card);await p.click(resume);
  }
  async function jump(stage){
   await p.evaluate(i=>window.__TEA_SIM__.testHooks.jumpToStage(i),stage);
   await p.waitForFunction((c,i)=>window.__TEA_SIM__.getState().stageIdx===i&&document.querySelector(c)?.dataset.lessonPage==='1'&&document.querySelector(c)?.dataset.lessonReady==='true'&&!document.querySelector(c).hidden,{},card,stage);
   return read(p);
  }
  await enter('H1');let s=await jump(9);
  const roles=[Object.keys(s.players).find(r=>s.players[r].waterVuln),Object.keys(s.players).find(r=>s.players[r].lightVuln),'MT'];assert(roles[0]&&roles[1]);const observed=new Set();
  for(const role of roles){
   await enter(role);s=await jump(9);const own=s.players[s.playerRole],first=await body(p,card),text=await observation(p,card);
   if(own.waterVuln){assert.match(first,/有水弱標識欸，這次不能再吃水分攤/);assert.match(text,/有水弱標識欸，這次不能再吃水分攤/);observed.add('water');}else if(own.lightVuln){assert.match(first,/有雷弱標識欸，這次不能再吃雷分攤/);assert.match(text,/有雷弱標識欸，這次不能再吃雷分攤/);observed.add('lightning');}else{assert(!specific.test(text));observed.add('none');}
   const els=await p.$eval('#partyList',e=>e.querySelector('.is-player')?.textContent||'');if(own.waterVuln)assert(els.includes('水弱'));if(own.lightVuln)assert(els.includes('雷弱'));
   const t=s.stageElapsed;await reachLessonKind(p,card,'why');assert(!specific.test(await body(p,card)));while(await p.$eval(card,c=>Number(c.dataset.lessonIndex)>1))await p.click(card+' .lina-lesson-prev');assert.equal(await observation(p,card),text);
   await wait(150);assert.equal((await read(p)).stageElapsed,t);
   await action(p,card);await p.click(resume);
   // Actual second split snapshot may differ from the third; validate again.
   const second=await jump(6),ownSecond=second.players[second.playerRole],copySecond=await observation(p,card);
   if(ownSecond.waterVuln)assert.match(copySecond,/有水弱標識欸，這次不能再吃水分攤/);else if(ownSecond.lightVuln)assert.match(copySecond,/有雷弱標識欸，這次不能再吃雷分攤/);else assert(!specific.test(copySecond));
   await action(p,card);await p.click(resume);
   // Actual mode reset re-arms the previous opening decision and clears its
   // captured context. Test-hook jump alone deliberately preserves seen keys.
   await p.select(mode,'challenge');assert(!specific.test(await body(p,card)),'stale line after challenge switch');
   await enter(role);assert(!specific.test(await body(p,card)),'stale line after fresh start');
   await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector(mode);assert.equal(await p.$eval(card,c=>c.hidden),true);assert(!specific.test(await body(p,card)),'challenge leak');
   console.log('PASS live P2',native?'native WebGL':'2D',role,own.waterVuln,own.lightVuln,text.split('\n')[0]);
  }
  assert.deepEqual([...observed].sort(),['lightning','none','water']);await p.close();
 }
 for(const [route,card,mode,value,phase,start,resume,native] of [
  ['sims/tea/p3-inception/index.html','#mentor2d-card','#mentor2d-mode','teach','#drill','#tea-start','#mentor2d-continue',false],
  ['workshop/tea-p3-3d/index.html','#coach','#mode','teaching','#phase','#start','#continue',true]
 ]){
  const p=await b.newPage();await p.setViewport({width:1100,height:900});
  await p.goto(base+route,{waitUntil:'domcontentloaded'});await p.waitForSelector(mode);
  if(native)await p.waitForFunction(()=>window.__TEA_P3_3D__?.snapshot().camera?.triangles>0);else await p.waitForFunction(()=>window.__TEA_P3__);
  await p.select(phase,'wormhole');await p.select('#number','4');await p.select(mode,value);await p.click(start);
  const snap=()=>p.evaluate(n=>n?window.__TEA_P3_3D__.snapshot():window.__TEA_P3__.snapshot(),native);
  let got=false,preDice=0;
  for(let tries=0;tries<10;tries++){
   await p.waitForFunction(c=>!document.querySelector(c).hidden&&document.querySelector(c)?.dataset.lessonReady==='true',{},card);
   const g=await snap(),now=native?g.t:g.time;
   const hasPage=await p.$eval(card,c=>c.dataset.lessonPage==='1'),copy=hasPage?await observation(p,card):await body(p,card);
   if(now<8.4){assert.doesNotMatch(copy,/看頭上！你是/);preDice++;}
   if(now>=8.4&&now<20&&hasPage){
    const num=g.actors[g.role].n;assert.match(copy,new RegExp('看頭上！你是 '+num+' 號'));assert.equal(num,4);
    const display=await p.$eval(native?'#status':'#selection',e=>e.textContent);assert(display.includes('4'),'dice must be visible');
    const t=g.total;await reachLessonKind(p,card,'why');assert.doesNotMatch(await body(p,card),/看頭上！你是/);while(await p.$eval(card,c=>Number(c.dataset.lessonIndex)>1))await p.click(card+' .lina-lesson-prev');assert.equal(await observation(p,card),copy);assert.equal((await snap()).total,t);got=true;break;
   }
   if(hasPage)await action(p,card);await p.click(resume);
   await p.waitForFunction(c=>document.querySelector(c).hidden,{},card);
  }
  assert(got,'no actual visible dice pause');
  await p.select(mode,'challenge');assert.doesNotMatch(await body(p,card),/看頭上！你是/);
  await p.close();console.log('PASS P3 dice',native?'native WebGL':'2D','pre-dice paused decisions checked',preDice);
 }
}finally{await b.close();server.close();}

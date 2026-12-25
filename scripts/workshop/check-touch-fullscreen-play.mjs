import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {createServer} from 'node:http';import {createReadStream,existsSync,statSync} from 'node:fs';import path from 'node:path';
const base='/ff14-raid-hub/', dist=path.resolve('dist');
assert.ok(existsSync(path.join(dist,'en/index.html')),'Build both locales (GITHUB_ACTIONS=true npm run build:all)');
const server=createServer((req,res)=>{let f=path.join(dist,new URL(req.url,'http://localhost').pathname.slice(base.length));if(existsSync(f)&&statSync(f).isDirectory())f=path.join(f,'index.html');if(!existsSync(f)){res.writeHead(404);res.end();return}res.setHeader('content-type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png'})[path.extname(f)]||'application/octet-stream');createReadStream(f).pipe(res)});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port+base;

const b=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const sleep=t=>new Promise(r=>setTimeout(r,t));
const routes=[
 ['tea1211-3d','#begin','.canvas-wrap','.touch-panel button,.viewbar button','[data-hold=KeyW]','#canvasWrap'],
 ['tea-p2-3d','#tea-start','.arena-box','.tea-touch button,.p2-camera button,.tea-touch-skills button','.tea-touch button:nth-child(2)','#p2-3d-canvas'],
 ['fru-p1-3d','#start','.arena-box','.touch button,.camera button,.face-controls button,#action','[data-move=KeyW]','#arena3d'],
 ['uwu-p2-3d','#start','.arena-box','.touch button,.camera button,#actions button','[data-move=KeyW]','#arena3d']
];
const snapshots=async(f,route)=>f.evaluate(route=>{
 if(route==='tea1211-3d'){const s=window.__tea1211.snapshot(),p=s.actors.find(x=>x.n===s.role)||s.actors[s.role-1];return {time:s.t,pos:[p.x,p.y],view:s.view,arm:p.armUntil}}
 if(route==='tea-p2-3d'){const s=window.__P2_VIEW__.read().state,p=s.players[s.playerRole];return {time:s.t||s.totalTime||s.stageTime,pos:[p.x,p.y],view:window.__P2_3D__.snapshot().overhead}}
 if(route.startsWith('fru')){const s=window.__FRU_3D__.snapshot();return {time:s.elapsed,pos:s.pos[s.hero],view:s.view.overhead}}
 const s=window.__UWU_3D__.snapshot();return {time:s.time,pos:[s.player.x,s.player.y],view:s.view.overhead};
},route);
const geometry=async(f,board,buttons)=>f.evaluate((board,buttons)=>{
 const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom,r:r.right}};
 return {flag:document.documentElement.dataset.touchFullscreenPlay,theme:document.documentElement.dataset.theme,height:innerHeight,width:innerWidth,scroll:scrollY,board:rect(document.querySelector(board)),buttons:[...document.querySelectorAll(buttons)].filter(e=>!e.hidden&&e.getClientRects().length).map(e=>({text:e.textContent.trim(),...rect(e)}))};
},board,buttons);
const change=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
async function moved(f,route,previous){
 // SwiftShader can skip several frames on a busy host. Wait for actual
 // movement while holding the input, not for a fixed wall-clock delay.
 let s=previous;
 for(let i=0;i<20&&change(previous.pos,s.pos)<=.001;i++){await sleep(100);s=await snapshots(f,route)}
 return s;
}
const inView=(p,g)=>p.x>=-1&&p.y>=-1&&p.r<=g.width+1&&p.b<=g.height+1;
async function run([route,start,board,buttons,move,canvas],lang,w,h,theme,coarse=true,teach=false){
 const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 try{
  await p.setViewport({width:w,height:h,isMobile:coarse,hasTouch:coarse});
  await p.goto(origin+(lang==='en'?'en/':'')+'?theme='+theme+'&audit=1#/workshop/'+route);
  const iframe=await p.waitForSelector('iframe.workshop-game-frame');
  if(route==='tea1211-3d')await iframe.evaluate(e=>{const u=new URL(e.src);u.searchParams.set('test','1');e.src=u.href});
  const f=await iframe.contentFrame();
  await f.waitForSelector(start,{visible:true});
  if(route==='tea1211-3d'){await f.select('#role','1');await f.select('#mode','challenge')}
  if(route==='tea-p2-3d')await f.select('#tea-mode',teach?'tutorial':'challenge');
  if((route.startsWith('fru')||route.startsWith('uwu'))&&teach)await f.select('#mode','teach');
  await p.click('.workshop-game-toolbar button');
  await p.waitForFunction(()=>document.fullscreenElement?.classList.contains('workshop-game-shell'));
  await sleep(100);
  if(coarse)await f.tap(start);else await f.click(start);
  const compact=coarse&&(w>h||route.startsWith('fru')||route.startsWith('uwu'));
  if(compact)await f.waitForFunction(()=>document.documentElement.dataset.touchFullscreenPlay==='true');
  await sleep(150);
  const g=await geometry(f,board,buttons);assert.equal(g.theme,theme);assert.equal(!!g.flag,compact,route+' unexpected compact flag');
  if(coarse){
   assert.ok(inView(g.board,g),route+' board clipped '+JSON.stringify(g));
   const live=await f.$(move);assert.ok(live,'missing movement control');
   const r=await live.boundingBox();assert.ok(r&&r.x>=0&&r.y>=0&&r.x+r.width<=w+1&&r.y+r.height<=h+1,'movement button clipped');
   if(compact){for(const c of g.buttons){assert.ok(inView(c,g),route+' clipped '+JSON.stringify(c));assert.ok(c.w>=43&&c.h>=43,route+' undersized '+JSON.stringify(c))}}
   if(!teach){
    // Touchscreen sends real touch start/end at the controls' rendered position.
    const a=await snapshots(f,route);
    await p.touchscreen.touchStart(r.x+r.width/2,r.y+r.height/2);const z=await moved(f,route,a);await p.touchscreen.touchEnd();assert.ok(change(a.pos,z.pos)>.001,route+' touch movement unchanged '+JSON.stringify({a,z}));
    // Canvas focus is restored via the original camera control (not a state mutation).
    const v=route==='tea1211-3d'?'#view':route==='tea-p2-3d'?'.p2-camera button':'#top';
    await f.tap(v);const k=await snapshots(f,route);assert.notEqual(k.view,z.view,route+' camera button did not switch');await p.keyboard.down('d');const k2=await moved(f,route,k);await p.keyboard.up('d');assert.ok(change(k.pos,k2.pos)>.001,route+' keyboard movement unchanged '+JSON.stringify({k,k2}));
    if(route==='uwu-p2-3d'){await f.tap('[data-action=sprint]');assert.match(await f.$eval('[data-action=sprint]',e=>e.textContent),/\d+\.\ds/,route+' sprint cooldown did not start')}
    if(route==='tea1211-3d'){await f.tap('[data-skill=q]');assert.ok((await snapshots(f,route)).arm>0,route+' Arm’s Length did not fire')}
   } else {
    const card=route==='tea-p2-3d'?'#p2-tutorial-card':'#lessonCard';
    await f.waitForSelector(card+':not([hidden])',{visible:true});
    const q=await geometry(f,board,card+' button');assert.ok(inView(q.board,q));for(const c of q.buttons)assert.ok(inView(c,q),route+' teaching control clipped '+JSON.stringify(c));
   }
  }
  if(process.env.SCREENSHOT_DIR)await p.screenshot({path:path.join(process.env.SCREENSHOT_DIR,[route,lang,w,h,theme,teach?'teach':'play'].join('-')+'.png')});
  console.log('PASS',route,lang,w,h,theme,teach?'teach':'play',JSON.stringify(g));
  await p.click('.workshop-game-toolbar button');await p.waitForFunction(()=>!document.fullscreenElement);
  await f.waitForFunction(()=>!document.documentElement.dataset.touchFullscreenPlay);
  assert.deepEqual(errs,[]);
 }finally{await p.close()}
}
try{
 const matrix=[];
 for(const r of routes){
  for(const [lang,theme] of [['zh-Hant','dark'],['en','light']])matrix.push([r,lang,844,390,theme]);
  matrix.push([r,'zh-Hant',390,844,'light']);
  matrix.push([r,'en',1280,800,'dark',false]);
 }
 for(const r of routes.slice(1))matrix.push([r,'en',844,390,'dark',true,true]);
 for(const args of matrix.filter(a=>!process.env.TEST_ROUTE||a[0][0]===process.env.TEST_ROUTE))await run(...args);
}finally{await b.close();server.close()}

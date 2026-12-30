/** Check the real TEA 1211 portal iframe, fullscreen and touch controls.
 * Build both locales first. This test reads the existing simulation state;
 * all player input is from the rendered controls. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createReadStream,existsSync,statSync} from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const prefix='/ff14-raid-hub/',root=path.resolve(process.env.TEST_DIST||'dist');
assert.ok(existsSync(path.join(root,'en/index.html')),'Run build:all first');
const server=createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(!pathname.startsWith(prefix))return res.writeHead(404).end();
 let f=path.resolve(root,pathname.slice(prefix.length));
 if(f!==root&&!f.startsWith(root+path.sep))return res.writeHead(403).end();
 if(existsSync(f)&&statSync(f).isDirectory())f=path.join(f,'index.html');
 if(!existsSync(f))return res.writeHead(404).end();
 res.setHeader('content-type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp','.png':'image/png'})[path.extname(f)]||'application/octet-stream');
 createReadStream(f).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const sleep=t=>new Promise(r=>setTimeout(r,t));
const viewportChecks=async(frame)=>{
 const result=await frame.evaluate(()=>{
  const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};
  return {w:innerWidth,h:innerHeight,arena:box(document.querySelector('canvas')),buttons:[...document.querySelectorAll('.tea-touch button,.tea-touch-skills button')].map(e=>{const b=box(e);return {...b,hittable:e.contains(document.elementFromPoint(b.x+b.w/2,b.y+b.h/2))}})};
 });
 const inside=b=>b.x>=-1&&b.y>=-1&&b.right<=result.w+1&&b.bottom<=result.h+1;
 assert.ok(inside(result.arena)&&result.arena.w>=Math.min(298,result.h-20),'arena clipped '+JSON.stringify(result));
 assert.equal(result.buttons.length,8);
 for(const b of result.buttons){
  assert.ok(inside(b),'button clipped '+JSON.stringify(result));
  assert.ok(b.w>=43&&b.h>=43,'button too small '+JSON.stringify(b));
  assert.ok(b.hittable,'button is obscured '+JSON.stringify(b));
 }
 return result;
};
const read=frame=>frame.evaluate(()=>{const {g}=window.__TEA2D_BRIDGE__.read();const a=g.actors.find(a=>a.human);return {t:g.t,x:a.x,y:a.y,face:a.face,arm:a.armUntil,sprint:a.sprintUntil}});
async function run(locale,width,height){
 const p=await browser.newPage();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.setViewport({width,height,isMobile:true,hasTouch:true});
  await p.goto(base+(locale==='en'?'en/':'')+'?audit=1#/raid/tea/p15/sim');
  const iframe=await p.waitForSelector('iframe.sim-frame');
  const f=await iframe.contentFrame();
  await f.waitForFunction(()=>typeof window.__TEA2D_1211_STATE__==='function');
  await f.waitForSelector('.ready-overlay button',{visible:true});
  await p.tap('.sim-toolbar-group:last-child button');
  await p.waitForFunction(()=>document.fullscreenElement?.classList.contains('sim-shell'));
  await sleep(250);
  assert.equal(await p.$eval('.phase-navigation--simulator',e=>getComputedStyle(e).display),'none');
  assert.ok((await p.$eval('.sim-toolbar-group:last-child button',e=>e.getBoundingClientRect().height))>=43);
  await viewportChecks(f);
  await f.tap('.ready-overlay button');
  await f.waitForFunction(()=>window.__TEA2D_1211_STATE__().running);
  await sleep(250);
  const g=await viewportChecks(f);
  // Use the physically visible right movement button at its actual touch position.
  const move=await f.$('.tea-touch button:nth-child(4)');
  const turn=await f.$('.tea-touch button:nth-child(5)');
  const skills=await f.$$('.tea-touch-skills button');
  const before=await read(f);
  const hold=async(button)=>{const q=await button.boundingBox();assert.ok(q&&q.y>=0&&q.y+q.height<=height+1);await p.touchscreen.touchStart(q.x+q.width/2,q.y+q.height/2);await sleep(250);await p.touchscreen.touchEnd();};
  await hold(move);
  const moved=await read(f);
  assert.ok(Math.hypot(moved.x-before.x,moved.y-before.y)>.001,'touch did not move '+JSON.stringify({before,moved}));
  await hold(turn);
  const turned=await read(f);
  assert.ok(Number.isFinite(turned.face)&&Math.abs(turned.face-moved.face)>.001,'touch did not turn '+JSON.stringify({moved,turned}));
  for(const s of skills){const q=await s.boundingBox();await p.touchscreen.tap(q.x+q.width/2,q.y+q.height/2);}
  const skilled=await read(f);
  assert.ok(skilled.arm>skilled.t&&skilled.sprint>skilled.t,'skill touch failed '+JSON.stringify(skilled));
  // Retry is an existing lower-page button; browser scrolling it into view
  // must not leave the controls off-screen after reset and another Start.
  await f.tap('#tea-retry');
  await f.waitForFunction(()=>!window.__TEA2D_1211_STATE__().running);
  await sleep(250);
  await viewportChecks(f);
  await f.tap('.ready-overlay button');
  await f.waitForFunction(()=>window.__TEA2D_1211_STATE__().running);
  await sleep(250);
  await viewportChecks(f);
  await p.tap('.sim-toolbar-group:last-child button');
  await p.waitForFunction(()=>!document.fullscreenElement);
  assert.notEqual(await p.$eval('.phase-navigation--simulator',e=>getComputedStyle(e).display),'none');
  assert.deepEqual(errors,[]);
  console.log('PASS',locale,width,height,'frame='+g.w+'×'+g.h,'arena='+g.arena.w+'×'+g.arena.h,'all 8 controls, actual movement/turn/skills, Retry, Exit');
 }finally{await p.close()}
}
async function desktop(locale,width,height){
 const p=await browser.newPage();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try {
  await p.setViewport({width,height,isMobile:false,hasTouch:false});
  await p.goto(base+(locale==='en'?'en/':'')+'#/raid/tea/p15/sim');
  const iframe=await p.waitForSelector('iframe.sim-frame');
  const f=await iframe.contentFrame();
  await f.waitForSelector('.ready-overlay button',{visible:true});
  await p.click('.sim-toolbar-group:last-child button');
  await p.waitForFunction(()=>document.fullscreenElement?.classList.contains('sim-shell'));
  await sleep(250);
  assert.equal(await f.$eval('.tea-touch',e=>getComputedStyle(e).display),'none');
  await f.click('.ready-overlay button');
  await f.waitForFunction(()=>window.__TEA2D_1211_STATE__().running);
  const board=await f.$('canvas');await board.focus();
  const a=await read(f);
  await p.keyboard.down('d');await sleep(250);await p.keyboard.up('d');
  const b=await read(f);
  assert.ok(Math.hypot(b.x-a.x,b.y-a.y)>.001);
  await p.keyboard.down('j');await sleep(250);await p.keyboard.up('j');
  const c=await read(f);assert.ok(Math.abs(c.face-b.face)>.001);
  await p.keyboard.press('q');await p.keyboard.press('e');
  const d=await read(f);assert.ok(d.arm>d.t&&d.sprint>d.t);
  await f.click('#tea-retry');await f.waitForFunction(()=>!window.__TEA2D_1211_STATE__().running);
  await p.click('.sim-toolbar-group:last-child button');await p.waitForFunction(()=>!document.fullscreenElement);
  assert.deepEqual(errors,[]);
  console.log('PASS desktop',locale,width,height,'keyboard move/turn/skills, Retry, Exit');
 } finally {await p.close()}
}
try{
 for(const lang of ['tc','en'])for(const [w,h] of [[320,568],[360,640],[390,844],[568,320],[640,360],[844,390]])await run(lang,w,h);
 for(const lang of ['tc','en'])for(const [w,h] of [[844,390],[1280,900]])await desktop(lang,w,h);
}finally{await browser.close();server.close()}

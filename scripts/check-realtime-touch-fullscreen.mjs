/** Real portal entry, local build, no external network or analytics. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import puppeteer from 'puppeteer-core';
const dist=resolve('dist'),prefix='/ff14-raid-hub/';
const mime={'.html':'text/html;charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix))throw Error();let file=resolve(dist,u.pathname.slice(prefix.length));if(file!==dist&&!file.startsWith(dist+'/'))throw Error();if((await stat(file)).isDirectory())file+='/index.html';res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader']});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const fullBtn='.sim-toolbar-group:last-child button';
const board=async(f,dsr)=>f.evaluate(dsr=>{
 const selectors=['#arena','.mobile button',dsr?'.face-controls button':'#face-controls button','#start','#restart','#action'];
 const nodes=selectors.flatMap(s=>Array.from(document.querySelectorAll(s))).filter(e=>!e.hidden&&e.getBoundingClientRect().height);
 return {w:innerWidth,h:innerHeight,scroll:scrollY,documentWidth:document.documentElement.scrollWidth,rects:nodes.map(e=>{const r=e.getBoundingClientRect();return [e.id||e.textContent,r.x,r.y,r.width,r.height];})};
},dsr);
async function verifyBoard(f,dsr){
 const g=await board(f,dsr);
 assert.ok(g.documentWidth<=g.w+1&&g.rects[0][3]>=180&&Math.abs(g.rects[0][3]-g.rects[0][4])<1,JSON.stringify(g));
 assert.ok(g.rects.length>=(dsr?15:12),JSON.stringify(g));
 for(const [name,x,y,w,h] of g.rects)assert.ok(x>=-1&&y>=-1&&x+w<=g.w+1&&y+h<=g.h+1&&w>=44&&h>=44,name+' '+JSON.stringify(g));
 return g;
}
const state=(f,dsr)=>f.evaluate(dsr=>dsr?{running:document.documentElement.dataset.running==='true',pos:[+document.documentElement.dataset.x,+document.documentElement.dataset.y],facing:document.querySelector('#facing').textContent,elapsed:+document.documentElement.dataset.elapsed}:window.__HEAVYWEIGHT_2D__.snapshot(),dsr);
const running=(f,dsr)=>f.waitForFunction(dsr=>dsr?document.documentElement.dataset.running==='true':window.__HEAVYWEIGHT_2D__?.snapshot()?.state==='running',{},dsr);
try {
 for(const locale of ['','en/'])for(const [width,height] of [[320,568],[844,390],[1280,900]])for(const [path,dsr] of [['dsr/p7',true],['m9s/p1',false]]){
  const touch=width<1000,p=await browser.newPage(),errs=[];
  p.on('pageerror',e=>errs.push(e.message));await p.setRequestInterception(true);p.on('request',r=>r.url().startsWith(base)||r.url().startsWith('data:')?r.continue():r.abort());
  await p.setViewport({width,height,isMobile:touch,hasTouch:touch});p.setDefaultTimeout(15000);
  try{
   await p.goto(base+locale+'?audit=1#/raid/'+path+'/sim',{waitUntil:'domcontentloaded'});const frameEl=await p.waitForSelector('iframe.sim-frame'),f=await frameEl.contentFrame();await f.waitForSelector('#mentor2d-mode');
   await p[touch?'tap':'click'](fullBtn);await p.waitForFunction(()=>!!document.fullscreenElement);
   await f.waitForFunction(touch=>(getComputedStyle(document.querySelector('main')).display==='flex')===touch,{},touch);
   if(touch){
    const initial=await verifyBoard(f,dsr);
    assert.equal(await p.$eval('.phase-navigation--simulator',e=>getComputedStyle(e).display),'none');
    await f.tap(dsr?'#overlayStart':'#start');await running(f,dsr);await pause(200);await verifyBoard(f,dsr);
    const before=await state(f,dsr);
    const b=await (await f.$('.mobile button:last-child')).boundingBox();assert.ok(b);
    await p.touchscreen.touchStart(b.x+b.width/2,b.y+b.height/2);await pause(350);await p.touchscreen.touchEnd();
    const after=await state(f,dsr);assert.ok(Math.hypot(after.pos[0]-before.pos[0],after.pos[1]-before.pos[1])>.2,JSON.stringify({before,after}));
    await f.tap('[data-face="3.141592653589793"]');await pause(50);const west=await state(f,dsr);
    await f.tap('[data-face="0"]');await pause(50);const east=await state(f,dsr);assert.notEqual(west.facing,east.facing);
    await f.tap('#restart');await running(f,dsr);await pause(100);const retry=await state(f,dsr);assert.ok(retry.elapsed<after.elapsed);
    const restarted=await verifyBoard(f,dsr);
    // Settings still exist and can be scrolled to; return to active board using Retry.
    await f.$eval('#role',e=>e.scrollIntoView({block:'center'}));await f.tap('#restart');await running(f,dsr);await pause(100);await verifyBoard(f,dsr);
    console.log(locale||'tc',path,width,height,'touch',JSON.stringify({initial,restarted,movement:Math.hypot(after.pos[0]-before.pos[0],after.pos[1]-before.pos[1]),facing:[west.facing,east.facing]}));
   } else {
    assert.ok(await p.$eval('.phase-navigation--simulator',e=>e.getBoundingClientRect().height>0));await f.click(dsr?'#overlayStart':'#start');await running(f,dsr);
    const before=await state(f,dsr);await p.keyboard.down('KeyD');await pause(350);await p.keyboard.up('KeyD');const after=await state(f,dsr);
    assert.ok(Math.hypot(after.pos[0]-before.pos[0],after.pos[1]-before.pos[1])>.2);
    console.log(locale||'tc',path,width,height,'desktop keyboard passed');
   }
   await p[touch?'tap':'click'](fullBtn);await p.waitForFunction(()=>!document.fullscreenElement);await f.waitForFunction(()=>getComputedStyle(document.querySelector('main')).display!=='flex');
   assert.ok(await p.$eval('.phase-navigation--simulator',e=>e.getBoundingClientRect().height>0));assert.deepEqual(errs,[]);
  }finally{await p.close();}
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}

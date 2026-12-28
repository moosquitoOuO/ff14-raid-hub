/** Browser checks through the same public paths players use; no remote requests. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import puppeteer from 'puppeteer-core';
import {reachLessonKind,reachLessonAction} from './workshop/lesson-action-helper.mjs';
const dist=resolve('dist'),prefix='/ff14-raid-hub/';
const mime={'.html':'text/html;charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix))throw Error();let file=resolve(dist,u.pathname.slice(prefix.length));if(file!==dist&&!file.startsWith(dist+'/'))throw Error();if((await stat(file)).isDirectory())file+='/index.html';res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const card='#mentor2d-card';
const run=async(locale,path,view,fn)=>{
 const p=await browser.newPage(),err=[];
 p.on('pageerror',e=>err.push(e.message));await p.setRequestInterception(true);p.on('request',r=>r.url().startsWith(base)||r.url().startsWith('data:')?r.continue():r.abort());
 await p.setViewport(view);p.setDefaultTimeout(30000);
 try{await p.goto(base+locale+'?audit=1#'+path,{waitUntil:'domcontentloaded'});await fn(p);assert.deepEqual(err,[]);}finally{await p.close();}
};
const only=process.env.AUDIT_ONLY;
async function buttonState(p,locale,full){
 const expected=full?(locale?'Exit fullscreen':'退出全螢幕'):(locale?'Fullscreen':'全螢幕');
 await p.waitForFunction((full,expected)=>{const b=document.querySelector('.sim-toolbar-group:last-child button');return !!document.fullscreenElement===full&&b?.getAttribute('aria-pressed')===String(full)&&b?.textContent.trim()===expected;},{},full,expected);
}
const nativeBoardVisible=f=>f.waitForFunction(()=>{const r=document.querySelector('canvas')?.getBoundingClientRect();return r?.height>=265&&r.top>=-1&&r.bottom<=innerHeight+1});
const rect=f=>f.evaluate(()=>{const r=document.querySelector('canvas').getBoundingClientRect();return {top:r.top,bottom:r.bottom,w:r.width,h:r.height,view:innerHeight,scroll:scrollY}});
try{
 for(const locale of ['','en/'].filter(l=>!process.env.AUDIT_LOCALE||process.env.AUDIT_LOCALE===(l?'en':'tc'))){
  const fullBtn='.sim-toolbar-group:last-child button';
  if(!only||only==='guides'){
   await run(locale,'/raid/tea/p3/guide',{width:1280,height:900},async p=>{
    const want=locale?'regroup after teammates’ third Repentance soak resolves':'等隊友完成第三次懺悔判定，再回中';
    const wrong=locale?'stealing someone else’s Repentance soak':'誤踩別人的懺悔圈';
    await p.waitForFunction(w=>document.body.textContent.includes(w),{},want);
    assert.equal(await p.$$eval('tr',(rows,wait,mistake)=>rows.filter(r=>r.textContent.includes(wait)&&r.textContent.includes(mistake)).length,want,wrong),2);
    console.log('TEA P3 actual guide table',locale||'tc');
   });
   await run(locale,'/raid/ucob/p3/guide',{width:1280,height:900},async p=>{
    await p.waitForFunction(()=>[...document.images].some(i=>i.src.includes('quickmarch.svg')&&i.complete&&i.naturalWidth>0));
    const paths=await p.evaluate(async()=>{const img=[...document.images].find(i=>i.src.includes('quickmarch.svg'));const doc=new DOMParser().parseFromString(await(await fetch(img.src)).text(),'image/svg+xml');return [...doc.querySelectorAll('g[marker-end="url(#a)"] path')].map(p=>p.getAttribute('d'));});
    assert.equal(paths.length,8);assert.ok(paths.every(s=>s.split('M').length===2));console.log('UCoB P3 actual guide diagram arrow paths',locale||'tc',paths.length);
   });
  }
  if(!only||only==='fullscreen'){
   await run(locale,'/raid/ucob/p3/sim',{width:1280,height:900},async p=>{
    await p.waitForSelector('iframe.sim-frame');await buttonState(p,locale,false);await p.click(fullBtn);await buttonState(p,locale,true);
    // Browser exit outside our click handler must also update visual/aria state.
    await p.evaluate(()=>document.exitFullscreen());await buttonState(p,locale,false);
    await p.click(fullBtn);await buttonState(p,locale,true);await p.click(fullBtn);await buttonState(p,locale,false);
    console.log('2D fullscreen state actual enter/exit and external exit',locale||'tc');
   });
   await run(locale,'/raid/tea/p15/sim',{width:844,height:390},async p=>{
    const f=await(await p.waitForSelector('iframe.sim-frame')).contentFrame();await f.waitForFunction(()=>document.body.dataset.teaNative==='ready');
    await p.click(fullBtn);await buttonState(p,locale,true);await nativeBoardVisible(f);const initial=await rect(f);
    // Do not manually scroll after the click. Native ready overlay must leave the whole arena visible.
    const native=await f.$('.ready-overlay button');assert.ok(native);await native.click();await f.waitForFunction(()=>document.querySelector('#tea-start').disabled);await nativeBoardVisible(f);
    const afterStart=await rect(f);assert.equal(await p.evaluate(()=>document.activeElement?.tagName),'IFRAME');
    await p.keyboard.down('KeyD');await new Promise(r=>setTimeout(r,200));await p.keyboard.up('KeyD');
    await f.click('#tea-retry');await f.waitForFunction(()=>document.body.dataset.teaRun==='ready');await nativeBoardVisible(f);const afterRetry=await rect(f);
    await f.click('#tea-start');await f.waitForFunction(()=>document.querySelector('#tea-start').disabled);await nativeBoardVisible(f);
    const afterAdapterStart=await rect(f);
    await p.click(fullBtn);await buttonState(p,locale,false);assert.ok(await p.$eval('.phase-navigation--simulator',e=>e.getBoundingClientRect().height>0));
    console.log('1211 short-landscape whole arena',locale||'tc',{initial,afterStart,afterRetry,afterAdapterStart});
   });
  }
  if(!only||only==='fru'){
   await run(locale,'/raid/fru/p3/sim',{width:1280,height:900},async p=>{
    const f=await(await p.waitForSelector('iframe.sim-frame')).contentFrame();await f.waitForSelector('#mentor2d-mode');
    await f.select('#mentor2d-mode','challenge');await f.select('#role','D3');await f.$eval('#seed',e=>{e.value='17';e.dispatchEvent(new Event('change',{bubbles:true}));});if(await f.$eval('#hints',e=>e.checked))await f.click('#hints');
    await f.click('#overlayStart');await f.waitForFunction(()=>document.documentElement.dataset.step==='1'&&+document.documentElement.dataset.elapsed>4.2);
    const first=await f.$eval('#status',e=>e.textContent);assert.ok(first&&!(locale?/resolve by timer and macro slot/:/按剩餘時間與宏標記/).test(first));
    await f.waitForFunction(()=>document.documentElement.dataset.step==='2'&&+document.documentElement.dataset.elapsed>14.05);
    const later=await f.$eval('#status',e=>e.textContent);assert.ok(later&&!(locale?/assigned player baits outward|Return timer records/:/負責者引導向外|倒數歸零會記錄/).test(later));
    await f.click('#hints');const hintText=locale?'assigned player baits outward':'負責者引導向外';await f.waitForFunction(text=>document.querySelector('#status').textContent.includes(text),{},hintText);const hint=await f.$eval('#status',e=>e.textContent);assert.match(hint,locale?/assigned player baits outward/:/負責者引導向外/);
    await f.click('#hints');await f.select('#mentor2d-mode','teach');await f.click('#overlayStart');
    await f.waitForFunction(()=>!document.querySelector('#mentor2d-card').hidden);
    assert.match(await f.$eval('#status',e=>e.textContent),locale?/heal, shield, mitigate/:/補滿、上盾及減傷/);
    console.log('FRU P3 challenge step 1/2 + hints and real teach start',locale||'tc',{first,later,hint});
   });
  }
  if(!only||only==='m10'){
   for(const [path,three] of [['/raid/m10s/p4/sim',false],['/workshop/m10s-split-3d',true]]){
    await run(locale,path,{width:1280,height:900},async p=>{
     const f=await(await p.waitForSelector('iframe')).contentFrame();
     await f.waitForFunction(three=>three?window.__REALTIME_3D__?.snapshot()?.view:window.__HEAVYWEIGHT_2D__?.snapshot(),{},three);
     const snapshot=()=>f.evaluate(three=>three?window.__REALTIME_3D__.snapshot():window.__HEAVYWEIGHT_2D__.snapshot(),three);
     await f.$eval('#seed',e=>{e.value='42';e.dispatchEvent(new Event('change',{bubbles:true}));});
     await f.select(three?'#mode':'#mentor2d-mode','challenge');
     await f.click('#start');await f.waitForFunction(three=>(three?window.__REALTIME_3D__.snapshot():window.__HEAVYWEIGHT_2D__.snapshot()).state==='running',{},three);
     await f.focus(three?'#arena3d':'#arena');
     const before=await snapshot();assert.equal(before.phase,'m10-split');if(three)assert.equal(before.view.webgl,true);
     await p.keyboard.down('KeyD');try{await f.waitForFunction((three,old)=>{const s=three?window.__REALTIME_3D__.snapshot():window.__HEAVYWEIGHT_2D__.snapshot();const a=three?s.pos[s.hero]:s.pos,b=three?old.pos[old.hero]:old.pos;return Math.hypot(a[0]-b[0],a[1]-b[1])>.2;},{timeout:15000},three,before);}finally{await p.keyboard.up('KeyD')}
     const after=await snapshot();const a=three?after.pos[after.hero]:after.pos,b=three?before.pos[before.hero]:before.pos;
     console.log('M10S split default entrance + actual movement',locale||'tc',three?'3D':'2D',Math.hypot(a[0]-b[0],a[1]-b[1]));
    });
   }
  }
  if(!only||only==='diagram'){
   await run(locale,'/raid/ucob/p3/sim',{width:390,height:844,isMobile:true,hasTouch:true},async p=>{
    const f=await(await p.waitForSelector('iframe.sim-frame')).contentFrame();await f.waitForSelector('#mentor2d-mode');
    await f.select('#mentor2d-mode','teach');await f.select('#role','D3');await f.click('#start');await f.waitForFunction(()=>!document.querySelector('#mentor2d-card').hidden);
    assert.ok(await reachLessonKind(f,card,'diagram'));
    await f.waitForFunction(()=>{const img=document.querySelector('.lina-diagram-preview img');return img?.complete&&img.naturalWidth>0;});
    await f.waitForFunction(()=>!document.querySelector('.lina-lesson-scroll-hint').hidden);
    const geometry=await f.evaluate(()=>{const hint=document.querySelector('.lina-lesson-scroll-hint'),body=document.querySelector('.lina-lesson-body'),nav=document.querySelector('.lina-lesson-nav'),a=hint.getBoundingClientRect(),b=body.getBoundingClientRect(),n=nav.getBoundingClientRect();return {bodyBottom:b.bottom,bodyHeight:b.height,hintTop:a.top,hintBottom:a.bottom,navTop:n.top,scroll:body.scrollHeight>body.clientHeight,position:getComputedStyle(hint).position};});
    assert.ok(geometry.bodyHeight>0&&geometry.scroll&&geometry.hintTop>=geometry.bodyBottom-1&&geometry.hintBottom<=geometry.navTop+1&&geometry.position==='static',JSON.stringify(geometry));
    const paused=await f.evaluate(()=>document.documentElement.dataset.elapsed);await f.evaluate(()=>{const body=document.querySelector('.lina-lesson-body');body.scrollTop=body.scrollHeight;});await f.waitForFunction(()=>document.querySelector('.lina-lesson-scroll-hint').hidden);
    await f.click('.lina-diagram-preview');await f.waitForSelector('.lina-diagram-viewer',{visible:true});assert.equal(await f.evaluate(()=>document.documentElement.dataset.elapsed),paused);
    await f.click('.lina-diagram-close');await reachLessonAction(f,card);await f.click('#mentor2d-continue');await f.waitForFunction(()=>document.documentElement.dataset.running==='true');
    console.log('Mobile UCoB P3 diagram hint separate from text; scroll, zoom and resume',locale||'tc',geometry);
   });
  }
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}

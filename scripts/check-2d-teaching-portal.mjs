import {reachLessonAction} from './workshop/lesson-action-helper.mjs';
/** Real parent portal + same-origin 2D iframe, not a direct simulator document.
 * Discover every live entry from the single canonical raid manifest. Default:
 * both locales on desktop; mobile coverage samples each raid family. Use
 * TEACH2D_ALL_MOBILE=1 to exercise every phase on both phone widths.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import puppeteer from 'puppeteer-core';

// The manifest uses consistently indented TS object literals (no execution of
// bundled code needed). Reject count or structure changes instead of guessing.
const src=fs.readFileSync('src/data/raids.ts','utf8').split('export const raids: RaidDefinition[] = [')[1];
assert.ok(src,'raid manifest declaration missing');
const routes=[];
for(const raid of src.split(/^  \{/m).slice(1)){
 const raidId=raid.match(/^    id: "([^"]+)",/m)?.[1];
 if(!/^    status: "live",/m.test(raid))continue;
 for(const phase of raid.split(/^      \{/m).slice(1)){
  if(!/^        status: "live",/m.test(phase)||!/^        simulator: \{/m.test(phase))continue;
  const phaseId=phase.match(/^        id: "([^"]+)",/m)?.[1];
  const asset=phase.match(/^          src: assetUrl\("([^"]+)"\),/m)?.[1];
  assert.ok(raidId&&phaseId&&asset,'unknown simulator manifest expression');
  routes.push({raid:raidId,phase:phaseId,key:raidId+'/'+phaseId,asset,guide:/^        guide: \{/m.test(phase)});
 }
}
assert.equal(new Set(routes.map(r=>r.key)).size,routes.length);
assert.equal(routes.length,47,'Inventory changed: review exact simulator paths, then update expected count');
assert.ok(routes.some(r=>r.key==='tea/p15'));
assert.ok(!routes.some(r=>r.key==='uwu/p1'));
console.log('Canonical 2D route inventory:',JSON.stringify(routes));
if(process.env.TEACH2D_INVENTORY_ONLY==='1')process.exit(0);

const filter=process.env.TEACH2D_ROUTES?.split(',');
if(filter)assert.ok(filter.every(k=>routes.some(r=>r.key===k||r.raid===k)),'Unknown TEACH2D_ROUTES');
const selected=routes.filter(r=>!filter||filter.includes(r.key)||filter.includes(r.raid));
const sampleMobile=new Set(routes.map(r=>r.raid).map(raid=>routes.find(r=>r.raid===raid).key));
sampleMobile.add('tea/p15');sampleMobile.add('tea/p4');sampleMobile.add('uwu/p4b');sampleMobile.add('fru/p4');
const widths=(process.env.TEACH2D_WIDTHS||'1440,390,320').split(',').map(Number);
const locales=(process.env.TEACH2D_LOCALES||'tc,en').split(',');
const root=path.resolve(process.env.TEACH2D_DIST||'dist'), prefix='/ff14-raid-hub/';
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg'};
const server=http.createServer((req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 if(!pathname.startsWith(prefix)){res.writeHead(404).end();return;}
 let file=path.resolve(root,pathname.slice(prefix.length));
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');
 if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
 res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'}).end(fs.readFileSync(file));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],userDataDir:process.env.CHROME_PROFILE});
const mode='#mentor2d-mode',card='#mentor2d-card',go='#mentor2d-continue';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const wait={timeout:25000,polling:60};
const visibleCard=f=>f.waitForFunction(s=>{const n=document.querySelector(s);return !!n&&!n.hidden&&n.getBoundingClientRect().height>0},wait,card);
const hiddenCard=f=>f.waitForFunction(s=>document.querySelector(s)?.hidden,wait,card);

// Authoritative existing read-only snapshots (TEA native hooks) or actual
// simulation HUD datasets for the realtime raid families. Never mutate state.
function stateReader(){
 const d=document.documentElement.dataset;
 const shared=window.__MENTOR2D_STATE__;
 if(typeof shared==='function')return shared();
 if(shared?.snapshot)return shared.snapshot();
 if(Number.isFinite(+d.elapsed)&&d.x!==undefined&&d.y!==undefined){
  return {time:+d.elapsed,step:d.step,position:[+d.x,+d.y],state:d.running,phase:d.phase};
 }
 if(window.__TEA2D_1211_STATE__||window.__TEA2D_P4_STATE__){const s=(window.__TEA2D_1211_STATE__||window.__TEA2D_P4_STATE__)();return {time:s.time,step:s.step,position:s.positions,state:s.running};}
 if(window.__UWU_RT__){const s=window.__UWU_RT__.snapshot();return {time:s.time??s.elapsed,step:s.step,position:s.positions??s.players??s.player,state:s.running};}
 if(window.__TEA_P1_STATE__){const s=window.__TEA_P1_STATE__();return {time:s.t,position:s.actors,state:s.state};}
 if(window.__TEA_SIM__){const s=window.__TEA_SIM__.getState();return {time:s.stageElapsed,step:s.stageIdx,position:s.players,state:s.paused?'paused':s.waitingStart?'ready':s.ended?'ended':'running'};}
 if(window.__TEA_P3__){const s=window.__TEA_P3__.snapshot();return {time:s.total,step:s.phase,position:s.actors,state:s.paused?'paused':s.playing?'running':'ready'};}
 const p4=document.querySelector('[data-testid="arena-canvas"]')?.dataset;
 if(p4&&Number.isFinite(+p4.simTime)&&p4.playerX!==undefined&&p4.playerY!==undefined){
  return {time:+p4.simTime,position:[+p4.playerX,+p4.playerY],step:p4.phase,state:p4.started};
 }
 return null;
}
const snap=f=>f.evaluate(stateReader);
async function snapshotReady(f){
 await f.waitForFunction(stateReader,wait);
 const s=await snap(f);
 assert.ok(s&&Number.isFinite(s.time),'missing actual simulation snapshot '+JSON.stringify(s));
 assert.ok(s.position!=null,'missing actual player position snapshot '+JSON.stringify(s));
 return s;
}
const clockMoves=(a,b)=>a.step!==b.step||a.time!==b.time;
async function advanceAfter(f,before){
 // Poll the real simulation snapshot, not a mentor timer, and accept another
 // real step boundary resetting its local elapsed time.
 const until=Date.now()+15000;
 while(Date.now()<until){const now=await snap(f);if(now&&clockMoves(before,now))return now;await sleep(60);}
 throw Error('Simulation did not advance after Continue '+JSON.stringify(before));
}
async function geometry(page,f,locale,tag){
 await f.waitForFunction(()=>{const i=document.querySelector('#mentor2d-card .lina-mentor-portrait');return i?.complete&&i.naturalWidth>0},wait);
 // Allow requested nearest scroll and fit sizing to settle before measuring.
 await sleep(120);
 const s=await f.evaluate(()=>{
  const c=document.querySelector('#mentor2d-card'),b=document.querySelector('#mentor2d-continue'),copy=document.querySelector('#mentor2d-copy'),i=c.querySelector('.lina-mentor-portrait'),r=c.getBoundingClientRect(),ir=i.getBoundingClientRect(),cr=copy.getBoundingClientRect(),br=b.getBoundingClientRect();
  const geometry=n=>n.getBoundingClientRect();
  const surfaces=[...document.querySelectorAll('canvas,svg')].filter(n=>{const q=geometry(n);return q.width>100&&q.height>100;}).map(geometry);
  const error=g=>Math.abs(r.left-g.left)+Math.abs(r.top-g.top)+Math.abs(r.right-g.right)+Math.abs(r.bottom-g.bottom);
  const g=surfaces.sort((a,b)=>error(a)-error(b))[0];
  return {bounds:r.toJSON(),arena:g?.toJSON(),copy:cr.toJSON(),portrait:ir.toJSON(),button:br.toJSON(),font:parseFloat(getComputedStyle(copy).fontSize),body:copy.textContent.trim(),title:c.querySelector('#mentor2d-title').textContent.trim(),bg:getComputedStyle(c).backgroundColor,asset:i.src,explicitName:c.querySelector('.lina-mentor-caption b,.lina-mentor-line b')?.textContent,mentorIntro:c.querySelector('.lina-mentor-intro')?.textContent??'',overflow:c.scrollHeight-c.clientHeight,scrollWidth:document.documentElement.scrollWidth,innerWidth};
 });
 assert.ok(s.arena,tag+' missing visible game surface');
 for(const k of ['left','top','right','bottom'])assert.ok(Math.abs(s.bounds[k]-s.arena[k])<=3,tag+' board/card mismatch '+JSON.stringify(s));
 assert.equal(s.bg,'rgba(0, 0, 0, 0.74)',tag+' overlay');
 assert.ok(s.button.height>=44-1,tag+' Continue is too short');
 assert.ok(s.font>=16,tag+' tiny instructions');
 assert.ok(s.explicitName===(locale==='en'?'Lina':'霜璃娜'),tag+' localized mentor name '+s.explicitName);
 assert.equal(s.mentorIntro,'',tag+' generic motivational filler');
 assert.match(s.asset,/\/shared\/lina-(mentor|think|careful|encourage|listen|explain|divide|notice)\.webp$/);
 assert.ok(s.title.length&&s.body.length>3,tag+' empty guidance');
 assert.ok(s.scrollWidth<=s.innerWidth+2,tag+' iframe horizontal overflow');
 const overlaps=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2;
 assert.ok(!overlaps(s.portrait,s.copy)&&!overlaps(s.portrait,s.button),tag+' coach portrait obscures instructions');
 assert.ok(s.button.top>=s.bounds.top-1&&s.button.bottom<=s.bounds.bottom+1,tag+' Continue outside card');
 const viewport=await page.evaluate(()=>{
  const f=document.querySelector('iframe.sim-frame'),fr=f.getBoundingClientRect(),c=f.contentDocument.querySelector('#mentor2d-card'),r=c.getBoundingClientRect(),b=f.contentDocument.querySelector('#mentor2d-continue').getBoundingClientRect(),header=document.querySelector('.site-header');
  const clearance=document.fullscreenElement?0:Math.max(0,header.getBoundingClientRect().bottom-fr.top);
  const low=Math.max(0,clearance,-fr.top),high=Math.min(f.contentWindow.innerHeight,innerHeight-fr.top);
  return {top:r.top,bottom:r.bottom,height:r.height,low,high,buttonTop:b.top,buttonBottom:b.bottom,outer:scrollY,inner:f.contentWindow.scrollY};
 });
 if(viewport.height<=viewport.high-viewport.low+1){
  assert.ok(viewport.top>=viewport.low-2&&viewport.bottom<=viewport.high+2,tag+' clipped card '+JSON.stringify(viewport));
 }else{
  assert.ok(viewport.buttonTop>=viewport.low-2&&viewport.buttonBottom<=viewport.high+2,tag+' oversized card must keep Continue reachable '+JSON.stringify(viewport));
 }
 return {width:s.bounds.width,height:s.bounds.height,viewport,title:s.title,body:s.body};
}

let passes=0;
try{
 for(const width of widths)for(const locale of locales)for(const route of selected){
  if(width<700&&!filter&&process.env.TEACH2D_ALL_MOBILE!=='1'&&!sampleMobile.has(route.key))continue;
  const tag=locale+' '+width+' '+route.key, page=await browser.newPage(), errors=[];
  try{
   page.on('pageerror',e=>errors.push(e.message));
   await page.setViewport({width,height:width<700?844:900,isMobile:width<700,hasTouch:width<700,deviceScaleFactor:1});
   const url=base+(locale==='en'?'en/':'')+'#/raid/'+route.key+'/sim';
   await page.goto(url,{waitUntil:'domcontentloaded'});
   const iframe=await page.waitForSelector('iframe.sim-frame',{visible:true});
   const f=await iframe.contentFrame();assert.ok(f,tag+' missing actual iframe');
   await f.waitForSelector(mode,{visible:true,timeout:30000});
   const expected=new URL(base+(locale==='en'?'en/':'')+route.asset), actual=new URL(f.url());
   assert.equal(actual.pathname,expected.pathname,tag+' wrong iframe asset');
   for(const [k,v] of expected.searchParams)assert.equal(actual.searchParams.get(k),v,tag+' wrong asset phase');
   assert.equal(await f.$eval(mode,e=>e.value),'challenge',tag+' must default to original challenge');
   assert.ok(await f.$eval(card,c=>c.hidden),tag+' opened before teaching is enabled');
   const ready=await snapshotReady(f);await sleep(180);
   assert.equal((await snap(f)).time,ready.time,tag+' ready timer advanced');
   await f.select(mode,'teach');
   const start=route.raid==='tea'?'#tea-start':'#start';
   await f.waitForSelector(start,{visible:true});assert.ok(!(await f.$eval(start,b=>b.disabled)),tag+' cannot start');
   await f.click(start);await visibleCard(f,card);const explanationPages=await reachLessonAction(f,card);if(process.env.TEACH2D_REQUIRE_PAGES==='1'){assert(explanationPages>=2,tag+' missing enriched explanation');assert.equal(explanationPages+1,Number(await f.$eval(card,c=>c.dataset.lessonTotal)),tag+' incorrect total');}
   const geom=await geometry(page,f,locale,tag);
   if(route.key==='tea/p2'&&locale==='tc'){
    assert.match(geom.body,/場中央小圓圈上的八方點/,tag+' opening must keep the existing guide position');
    assert.match(geom.body,/等毒真的發下來，再看看自己有沒有毒、是什麼顏色/,tag+' opening should teach observation naturally');
    assert.doesNotMatch(geom.body,/不預告未出現的隨機點名/,tag+' internal wording leaked into tutorial');
   }
   if(process.env.TEACH2D_FIRST_ONLY==='1'){assert.deepEqual(errors,[]);passes++;console.log('PASS',tag,JSON.stringify({asset:actual.pathname,board:[geom.width,geom.height],title:geom.title,body:geom.body}));continue;}
   const paused=await snapshotReady(f);
   // Real input while paused must not alter actual position/time; synthetic
   // setTime/assertions would miss event forwarding bugs at the parent.
   await f.focus(go);await page.keyboard.down('w');await sleep(220);await page.keyboard.up('w');
   assert.deepEqual(await snap(f),paused,tag+' authoritative state moved while paused');
   if(width>700&&sampleMobile.has(route.key)){
    await page.click('.sim-toolbar button.ghost-btn');
    await page.waitForFunction(()=>document.fullscreenElement?.classList.contains('sim-shell'),wait);
    await geometry(page,f,locale,tag+' fullscreen');
    assert.deepEqual(await snap(f),paused,tag+' fullscreen reset paused state');
    await page.click('.sim-toolbar button.ghost-btn');
    await page.waitForFunction(()=>!document.fullscreenElement,wait);
    await geometry(page,f,locale,tag+' exit fullscreen');
    assert.deepEqual(await snap(f),paused,tag+' exit fullscreen reset paused state');
   }
   await f.focus(go);await page.keyboard.press('Enter');await hiddenCard(f,card);
   await advanceAfter(f,paused);
   await f.select(mode,'challenge');await hiddenCard(f,card);
   assert.ok(await f.evaluate(()=>[...document.querySelectorAll('.mentor-2d-result')].every(n=>n.hidden||!n.getBoundingClientRect().height)),tag+' challenge leaked outcome mentor');
   // Native TEA shell projects ready controls on its existing next render tick.
   await sleep(250);
   const startDisabled=await f.$eval(start,b=>b.disabled);
   if(!startDisabled)await f.click(start);
   const before=await snapshotReady(f);await advanceAfter(f,before);
   await f.evaluate(()=>window.scrollTo(0,0));await sleep(250);
   assert.ok(await f.$eval(card,c=>c.hidden),tag+' challenge paused itself');
   assert.equal(await f.evaluate(()=>scrollY),0,tag+' challenge unexpectedly auto-scrolled');
   if(route.guide&&sampleMobile.has(route.key)){
    const guide='.sim-toolbar .tab-row a[href$="/guide"]';
    await page.click(guide);await page.waitForSelector('.guide-page',{visible:true});
    assert.equal(await page.$('iframe.sim-frame'),null,tag+' guide retained simulator');
    await page.goBack();const next=await(await page.waitForSelector('iframe.sim-frame',{visible:true})).contentFrame();
    await next.waitForSelector(mode,{visible:true});
    assert.equal(await next.$eval(mode,n=>n.value),'challenge',tag+' route remount not original challenge');
   }
   assert.deepEqual(errors,[],tag+' browser errors');passes++;
   console.log('PASS',tag,JSON.stringify({asset:actual.pathname,board:[geom.width,geom.height],title:geom.title,body:geom.body}));
  }finally{await page.close();}
 }
 console.log('PASS',passes,'actual 2D portal route / locale / viewport runs');
}finally{await browser.close();await new Promise(r=>server.close(r));}

import {reachLessonAction} from './lesson-action-helper.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const root=path.resolve('dist');
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp'};
const server=http.createServer((req,res)=>{let name=new URL(req.url,'http://localhost').pathname.replace(/^\/ff14-raid-hub(?=\/)/,'');if(name.endsWith('/'))name+='index.html';const file=path.resolve(root,'.'+name);if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'],userDataDir:process.env.CHROME_PROFILE});
const cases=[
 ['tea-p1-3d','#p1-tutorial','#tea-mode','tutorial','#tea-start','#p1-tutorial-continue','#p1-fullscreen','P1','#p1-3d-canvas'],
 ['tea-p2-3d','#p2-tutorial-card','#tea-mode','tutorial','#tea-start','#p2-tutorial-continue','#p2-fullscreen','P2','#p2-3d-canvas'],
 ['tea-p3-3d','#coach','#mode','teaching','#start','#continue','#full','P3','#arena3d'],
 ['tea-p4-3d','.p4-coach-card','#tea-mode','tutorial','#tea-start','.p4-coach-card button','#p4-fullscreen','P4','#p4-3d-canvas'],
 ...['uwu-p2-3d','uwu-p3-3d','uwu-p4-3d','uwu-p5-3d'].map(x=>[x,'#lessonCard','#mode','teach','#start','#continue','#fullscreen','UWU','#arena3d']),
 ...['fru-p1-3d','fru-p2-3d','fru-p25-3d','fru-p3-3d','fru-p4-3d','fru-p5-3d'].map(x=>[x,'#lessonCard','#mode','teach','#start','#continue','#fullscreen','FRU','#arena3d'])];
const snap=(p,type)=>p.evaluate(t=>{if(t==='P1'){let v=window.__P1_VIEW__.read(),s=v.state;return {time:s.t,players:s.actors,paused:s.state==='paused',rendered:window.__P1_3D__.snapshot().triangles}}
if(t==='P2'){let s=window.__TEA_SIM__.getState();return {time:s.stageElapsed,players:s.players,paused:s.paused,rendered:window.__P2_3D__.snapshot().triangles}}
if(t==='P3'){let s=window.__TEA_P3_3D__.snapshot();return {time:s.total,players:s.actors,paused:s.paused,rendered:s.camera?.triangles}}
if(t==='P4'){let s=window.__P4_VIEW__.read().state;return {time:s.simTime,players:s.actors,paused:!!window.__P4_3D__.snapshot().coach,rendered:window.__P4_3D__.snapshot().renderCalls}}
if(t==='FRU'){let s=window.__FRU_3D__.snapshot();return {time:s.elapsed,players:s.pos,paused:s.paused,rendered:s.view?.triangles}}
let s=window.__UWU_3D__.snapshot();return {time:s.time,players:s.player,paused:s.paused,rendered:s.view?.triangles}},type);
const visible=(p,sel)=>p.waitForFunction(s=>{const x=document.querySelector(s);return x&&!x.hidden&&x.getBoundingClientRect().height>0},{timeout:40000,polling:100},sel);
const hidden=(p,sel)=>p.waitForFunction(s=>document.querySelector(s)?.hidden,{timeout:15000,polling:50},sel);
const out=process.env.SCREENSHOTS;let passes=0;
const waitClock=(p,t,min)=>p.waitForFunction((type,x)=>{let tm=type==='P1'?window.__P1_VIEW__.read().state.t:type==='P2'?window.__TEA_SIM__.getState().stageElapsed:type==='P3'?window.__TEA_P3_3D__.snapshot().total:type==='P4'?window.__P4_VIEW__.read().state.simTime:type==='FRU'?window.__FRU_3D__.snapshot().elapsed:window.__UWU_3D__.snapshot().time;return tm>x},{timeout:15000,polling:100},t,min);
async function geometry(p,route,card,button,canvas,context){
 const v=await p.evaluate(({card,button,canvas})=>{
  const c=document.querySelector(card),a=document.querySelector(canvas),b=document.querySelector(button),r=c.getBoundingClientRect(),g=a.getBoundingClientRect(),k=b.getBoundingClientRect(),cs=getComputedStyle(c);
  const body=c.querySelector('.p1-coach-copy,.p2-tutorial-copy,#coachText,p');const bodyText=body?.querySelector('p')||body;const m=c.querySelector('.lina-mentor'),mrect=m.getBoundingClientRect(),bodyrect=body.getBoundingClientRect();
  const bg=c.matches('.p4-coach-card')?getComputedStyle(c.parentElement).backgroundColor:cs.backgroundColor;
  const title=c.querySelector('h2,#coachTitle,#lessonTitle,strong:not(.p2-tutorial-badge)');let box=body?.getBoundingClientRect().toJSON();
  return {portraitNonOverlap:c.classList.contains('lina-mentor-wide')?mrect.right<=bodyrect.left+1:mrect.bottom<=bodyrect.top+1, r:r.toJSON(),g:g.toJSON(),k:k.toJSON(),overflow:body?body.scrollHeight-body.clientHeight:null,bodySize:bodyText?parseFloat(getComputedStyle(bodyText).fontSize):0,titleSize:title?parseFloat(getComputedStyle(title).fontSize):0,bg,display:cs.display,cardOverflow:c.scrollHeight-c.clientHeight,scrollWidth:document.documentElement.scrollWidth,innerWidth,text:c.innerText,box};
 },{card,button,canvas});
 assert.ok(Math.abs(v.r.left-v.g.left)<=3&&Math.abs(v.r.top-v.g.top)<=3&&Math.abs(v.r.right-v.g.right)<=3&&Math.abs(v.r.bottom-v.g.bottom)<=3,route+' overlay bounds '+JSON.stringify(v));
 assert.ok(v.portraitNonOverlap,route+' portrait overlaps actual instructions');assert.equal(v.bg,'rgba(0, 0, 0, 0.74)');assert.ok(v.bodySize>=16);assert.ok(v.k.height>=44);
 assert.ok(v.k.top>=v.r.top-1&&v.k.bottom<=v.r.bottom+1,route+' button outside arena');
 assert.ok(v.scrollWidth<=v.innerWidth,route+' page horizontal overflow');
 assert.ok(v.text.trim().length>10);
 console.log(route,context,JSON.stringify({bounds:[v.r.width,v.r.height],font:v.bodySize,overflow:v.overflow,cardOverflow:v.cardOverflow,button:v.k.height,visibleLesson:v.text}));
 if(out){const h=await p.$(card);await h.screenshot({path:path.join(out,route+'-'+context+'.png')});}
 return v;
}
try{
for(const [route,card,mode,teach,start,button,full,type,canvas] of cases.filter(x=>!process.env.OVERLAY_ROUTES||process.env.OVERLAY_ROUTES.split(',').includes(x[0]))){
 for(const [locale,width,height,theme] of [['',1440,900,'dark'],['en/',390,844,'light'],['en/',320,844,'light']].filter(([,w])=>!process.env.OVERLAY_WIDTH||w===Number(process.env.OVERLAY_WIDTH))){
  const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewport({width,height,isMobile:width<700,hasTouch:width<700,deviceScaleFactor:1});
  let p=page;await page.goto(base+'/ff14-raid-hub/'+locale+'/#/workshop/'+route);p=await(await page.waitForSelector('iframe.workshop-game-frame')).contentFrame();await p.waitForSelector(canvas);if(width>700){await page.click('.workshop-game-toolbar button');await page.waitForFunction(()=>!!document.fullscreenElement,{timeout:10000});}await p.waitForSelector(mode);
  await p.waitForFunction(sel=>{const c=document.querySelector(sel);return !!c?.querySelector('.lina-mentor-portrait')},{timeout:20000},card);
  await p.evaluate(t=>document.documentElement.dataset.theme=t,theme);
  await p.select(mode,teach);
  
  await p.click(start);await visible(p,card);await reachLessonAction(p,card);await p.waitForFunction(sel=>{const i=document.querySelector(sel+' .lina-mentor-portrait');return i?.complete&&i.naturalWidth>0},{timeout:10000},card);const mentor=await p.evaluate(({card,locale})=>{const c=document.querySelector(card),i=c.querySelector('.lina-mentor-portrait'),m=c.querySelector('.lina-mentor'),line=m.querySelector('.lina-mentor-line'),intro=line.querySelector('.lina-mentor-intro'),b=i.getBoundingClientRect(),r=c.getBoundingClientRect();return {name:line.querySelector('b').textContent,intro:intro?.textContent??'',w:b.width,h:b.height,inBounds:b.left>=r.left-1&&b.right<=r.right+1&&b.top>=r.top-1&&b.bottom<=r.bottom+1,asset:new URL(i.src).pathname,events:getComputedStyle(m).pointerEvents}}, {card,locale});assert.equal(mentor.name,locale?'Lina':'霜璃娜');assert.equal(mentor.intro,'');assert.ok(mentor.inBounds&&mentor.h>=28&&mentor.w>=24);assert.match(mentor.asset,/\/shared\/lina-(mentor|think|careful|encourage)\.webp$/);assert.equal(mentor.events,'none');const before=await snap(p,type);assert.equal(before.paused,true);assert.ok(before.rendered>0,route+' no WebGL triangles');
  await new Promise(r=>setTimeout(r,200));
  const visibleArena=await page.evaluate(sel=>{
    const f=document.querySelector('iframe.workshop-game-frame'),fr=f.getBoundingClientRect(),c=f.contentDocument.querySelector(sel),r=c.getBoundingClientRect(),header=document.querySelector('.site-header');
    const clearance=document.fullscreenElement?0:Math.max(0,header.getBoundingClientRect().bottom);
    return {top:fr.top+r.top,bottom:fr.top+r.bottom,childTop:r.top,childBottom:r.bottom,childHeight:f.contentWindow.innerHeight,clearance,height:innerHeight,scroll:scrollY,childScroll:f.contentWindow.scrollY};
  },card);
  assert.ok(visibleArena.top>=visibleArena.clearance-2&&visibleArena.bottom<=visibleArena.height+2&&visibleArena.childTop>=-2&&visibleArena.childBottom<=visibleArena.childHeight+2,route+' actual viewport clipping '+JSON.stringify(visibleArena));
  if(out)await page.screenshot({path:path.join(out,route+'-viewport-'+width+'.png')});
  console.log(route,width,'actual viewport',JSON.stringify(visibleArena));
  const geom=await geometry(p,route,card,button,canvas,(locale?'en-mobile-light-'+width:'tc-full-dark'));
  // All first decisions should fit without scrolling on normal tested displays.
  assert.ok(geom.cardOverflow<=2,route+' lesson outer scroll');if(width>=390||type==='P2'||type==='P4')assert.ok(geom.overflow<=2,route+' first cue internal overflow');
  await new Promise(r=>setTimeout(r,250));const frozen=await snap(p,type);assert.equal(frozen.time,before.time);assert.deepEqual(frozen.players,before.players);
  await p.focus(button);await page.keyboard.press('Enter');await hidden(p,card);await waitClock(p,type,before.time+.005); // deliberate native button activation
  if(type==='P2'&&width<700){
    const beforeLater=await page.evaluate(()=>{const f=document.querySelector('iframe'),r=f.contentDocument.querySelector('.arena-box').getBoundingClientRect();return {outer:scrollY,inner:f.contentWindow.scrollY,arenaTop:f.getBoundingClientRect().top+r.top};});
    await p.evaluate(()=>window.__TEA_SIM__.testHooks.jumpToStage(4));
    await visible(p,card);await reachLessonAction(p,card);
    await new Promise(r=>setTimeout(r,200));
    const later=await page.evaluate(sel=>{
      const f=document.querySelector('iframe.workshop-game-frame'),fr=f.getBoundingClientRect(),c=f.contentDocument.querySelector(sel),r=c.getBoundingClientRect(),header=document.querySelector('.site-header');
      const copy=c.querySelector('.p2-tutorial-copy');
      return {top:fr.top+r.top,bottom:fr.top+r.bottom,clearance:Math.max(0,header.getBoundingClientRect().bottom),height:innerHeight,outer:scrollY,inner:f.contentWindow.scrollY,copyOverflow:copy.scrollHeight-copy.clientHeight,title:c.querySelector('h2').textContent};
    },card);
    assert.ok(later.top>=later.clearance-2&&later.bottom<=later.height+2,route+' later lesson clipped '+JSON.stringify(later));
    assert.ok(later.copyOverflow<=2,route+' later cue copy overflow '+JSON.stringify(later));
    assert.ok(Math.abs(later.outer-beforeLater.outer)<=1&&Math.abs(later.top-beforeLater.arenaTop)<=2,route+' already-visible arena jumped '+JSON.stringify({beforeLater,later}));
    console.log(route,width,'later lesson',JSON.stringify(later));
    if(out)await page.screenshot({path:path.join(out,route+'-later-'+width+'.png')});
    await p.focus(button);await page.keyboard.press('Enter');await hidden(p,card);
  }
  await p.select(mode,'challenge');await p.focus(start);await page.keyboard.press('Enter');
  await waitClock(p,type,.10);assert.ok(await p.$eval(card,x=>x.hidden));assert.equal(await p.$eval(card,x=>x.querySelector('.lina-mentor-portrait').getBoundingClientRect().height),0);assert.ok(await p.evaluate(()=>[...document.querySelectorAll('.lina-mentor-outcome')].every(x=>x.hidden||!x.getBoundingClientRect().height)));
  if(type==='P2'&&width===320){
    const cv=await p.$(canvas);
    await cv.scrollIntoView();
    await p.focus(canvas);
    await page.keyboard.press('v');
    await p.waitForFunction(()=>window.__P2_3D__.snapshot().overhead);
    const r=await cv.boundingBox();
    const dims=await p.$eval(canvas,x=>({w:x.clientWidth,h:x.clientHeight,bw:x.width,bh:x.height}));
    assert.ok(dims.h>dims.w*1.45&&Math.abs(dims.bw-dims.w)<=2&&Math.abs(dims.bh-dims.h)<=2);
    assert.ok(Math.abs(dims.w-geom.g.width)<=2&&Math.abs(dims.h-geom.g.height)<=2,'challenge board shape changed');
    await page.touchscreen.tap(r.x+r.width*.6,r.y+r.height*.4);
    const expectedY=-.25*r.height/r.width;
    await p.waitForFunction(y=>{const s=window.__TEA_SIM__.getState(),a=s.players[s.playerRole];return Math.abs(a.tx-.25)<.035&&Math.abs(a.ty-y)<.035},{timeout:5000},expectedY);
    const start=await p.evaluate(()=>{const s=window.__TEA_SIM__.getState(),a=s.players[s.playerRole];return {x:a.x,y:a.y}});
    await p.focus(canvas);
    await page.keyboard.down('w');
    await p.waitForFunction(a=>{const s=window.__TEA_SIM__.getState(),b=s.players[s.playerRole];return b.y<a.y-.03},{timeout:5000},start);
    await page.keyboard.up('w');
    console.log('P2 narrow challenge real touch raycast and keyboard north passed',JSON.stringify({dims,expectedY}));
  }
  assert.deepEqual(errors,[]);passes++;
  await page.close();
 }
}
console.log('PASS:',passes,'actual paused teaching routes/locales: full dark arena, larger copy, accessible continue, unchanged paused state, challenge hidden.');
}finally{await browser.close();await new Promise(r=>server.close(r))}

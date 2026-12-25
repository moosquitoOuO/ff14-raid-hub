import {reachLessonAction} from './lesson-action-helper.mjs';
// Run against an integrated (synced) preview:
// PREVIEW_URL=http://127.0.0.1:4173 CHROME_PATH=/usr/bin/chromium node scripts/workshop/check-uwu-titan-3d-browser.mjs
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';

const base=(process.env.PREVIEW_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const browser=await puppeteer.launch({
 executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
 headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling']
});
try{
 const pg=await browser.newPage();
 const errors=[];
 pg.on('pageerror',e=>errors.push(e.message));
 pg.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))errors.push(m.text())});
 await pg.setViewport({width:1400,height:1000});
 await pg.goto(base+'/workshop/uwu-p3-3d/index.html');
 await pg.waitForFunction(()=>window.__UWU_3D__?.snapshot()?.view?.webgl);
 const snap=()=>pg.evaluate(()=>window.__UWU_3D__.snapshot());
 // Observe browser-native trusted events, without modifying trial, clock or simulation.
 await pg.evaluate(()=>{
  window.titanTrusted={ground:0,utility:0};
  document.addEventListener('pointerdown',e=>{if(e.isTrusted&&e.target.id==='arena3d')window.titanTrusted.ground++},true);
  document.addEventListener('keydown',e=>{if(e.isTrusted&&e.code==='Digit3')window.titanTrusted.utility++},true);
 });
 await pg.select('#role','H2');await pg.select('#chapter','gaol');await pg.select('#mode','teach');
 await pg.click('#seed',{clickCount:3});await pg.keyboard.down('Control');await pg.keyboard.press('a');await pg.keyboard.up('Control');await pg.keyboard.type('0');
 await pg.click('#top');await pg.click('#start');
 const expected=['rocks','gap','bait','fan1','place','regroup','tumult'];
 const seen=[];let moved=false,start;
 const deadline=Date.now()+Number(process.env.TITAN_TEST_TIMEOUT_MS||240000);
 let ended=false;
 while(Date.now()<deadline){
  const state=await snap();
  if(start&&Math.hypot(state.player.x-start.x,state.player.y-start.y)>20)moved=true;
  if(state.status!=='running'){
   assert.equal(state.status,'cleared',state.resolution);
   assert.equal(state.time,35);
   assert.equal(state.duration,35);
   assert.equal(state.player.hp,100);
   assert.equal(state.role,'H2');
   assert.equal(state.seed,0);
   assert.equal(state.view.webgl,true);
   assert.ok(state.view.triangles>1000);
   ended=true;break;
  }
  if(state.paused){
   const marker=state.lesson?.marker,id=state.lesson?.id;
   assert.equal(id,expected[seen.length],JSON.stringify({id,seen}));
   assert.ok(marker);
   seen.push(id);
   if(!start){
    start=state.player;
    await sleep(250);
    const freeze=await snap();
    assert.equal(freeze.time,state.time);
    assert.deepEqual(freeze.player,state.player);
    assert.deepEqual(freeze.lesson,state.lesson);
   }
   await reachLessonAction(pg,'#lessonCard');await pg.click('#continue');
   if(id==='fan1')await pg.keyboard.press('3');
   const target=await pg.evaluate(({x,y})=>window.__UWU_3D__.project(x,y),marker);
   assert.ok(target&&Number.isFinite(target.x)&&Number.isFinite(target.y),'marker projectable');
   await pg.mouse.click(target.x,target.y);
  }
  await sleep(100);
 }
 assert.ok(ended,'native browser run timed out');
 assert.deepEqual(seen,expected);
 assert.ok(moved,'trusted input moved the player');
 const events=await pg.evaluate(()=>window.titanTrusted);
 assert.ok(events.ground>=7,JSON.stringify(events));assert.equal(events.utility,1);
 assert.deepEqual(errors,[]);
 console.log('Titan WebGL: H2 seed 0 cleared 35s at HP100; seven exact lesson pauses, frozen clock, trusted ground clicks, trusted utility action and no page errors.');
}finally{await browser.close()}

import {reachLessonAction} from './lesson-action-helper.mjs';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

// Run against the integrated Vite preview (including the shared UWU renderer).
// PREVIEW_URL may include the GitHub Pages base path; CHROME_PATH is optional.
const base=(process.env.PREVIEW_URL||'http://127.0.0.1:4173/').replace(/\/?$/,'/');
const url=new URL('workshop/uwu-p4-3d/index.html',base).href;
const browser=await puppeteer.launch({
 executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
 headless:true,
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'],
});
const page=await browser.newPage();
await page.setViewport({width:1280,height:920});
const errors=[];
page.on('pageerror',error=>errors.push(String(error)));
const snapshot=()=>page.evaluate(()=>window.__UWU_3D__?.snapshot());
const timeout=90000;
try{
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__UWU_3D__?.snapshot(),{timeout});
 assert.equal((await snapshot()).view.webgl,true,'Must exercise actual WebGL');
 await page.select('#role','MT');
 await page.select('#chapter','predation');
 await page.select('#mode','teach');
 await page.$eval('#seed',seed=>{seed.value='0'});
 await page.click('#start');
 await page.click('#top');
 const cues=['predation-center','predation-first','predation-cross','predation-wait','predation-rain','predation-return'];
 for(const id of cues){
  await page.waitForFunction(id=>{
   const s=window.__UWU_3D__.snapshot();
   return s.paused&&s.lesson?.id===id;
  },{timeout},id);
  const s=await snapshot();
  assert.equal(s.view.overhead,true);
  assert.ok(s.lesson.marker&&s.view.marker);
  assert.equal(s.view.marker.x,s.lesson.marker.x);
  assert.equal(s.view.marker.y,s.lesson.marker.y);
  await new Promise(resolve=>setTimeout(resolve,220));
  assert.equal((await snapshot()).time,s.time,'Decision-time pause must actually freeze the simulation');
  await reachLessonAction(page,'#lessonCard');await page.click('#continue');
  if(id==='predation-cross')await page.keyboard.press('2');
  // The renderer's overhead camera uses a 224-unit square world extent,
  // fitted to the shorter canvas dimension. Click the real projected point.
  const b=await page.$eval('#arena3d',canvas=>{
   const r=canvas.getBoundingClientRect();
   return{x:r.x,y:r.y,w:r.width,h:r.height};
  });
  const k=Math.min(b.w,b.h)/224;
  await page.mouse.click(b.x+b.w/2+s.lesson.marker.x*k,b.y+b.h/2+s.lesson.marker.y*k);
  console.log(id,s.time,s.lesson.marker);
 }
 await page.waitForFunction(()=>window.__UWU_3D__.snapshot().status!=='running',{timeout});
 const cleared=await snapshot();
 assert.equal(cleared.status,'cleared',JSON.stringify(cleared));
 await page.select('#mode','challenge');
 await page.click('#start');
 const challenge=await snapshot();
 assert.equal(challenge.lesson,null);
 assert.equal(challenge.paused,false);
 assert.equal(challenge.view.marker,null);
 await page.waitForFunction(()=>window.__UWU_3D__.snapshot().status==='failed',{timeout});
 assert.equal((await snapshot()).status,'failed');
 assert.deepEqual(errors,[]);
 console.log('P4A actual WebGL: trusted MT Predation teaching input cleared; idle Challenge failed; zero page errors.');
}finally{
 await browser.close();
}

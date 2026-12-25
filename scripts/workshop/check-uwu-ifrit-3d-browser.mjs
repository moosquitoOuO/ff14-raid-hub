import {reachLessonAction} from './lesson-action-helper.mjs';
// Run against the built preview: PREVIEW_URL=http://127.0.0.1:8915/ff14-raid-hub/ CHROME_PATH=/usr/bin/chromium node scripts/workshop/check-uwu-ifrit-3d-browser.mjs
// No simulation state mutations or virtual clock: real browser input and time.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const base=(process.env.PREVIEW_URL||'http://127.0.0.1:8915/ff14-raid-hub/').replace(/\/?$/,'/');
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1360,960']});
try{
 const page=await browser.newPage();await page.setViewport({width:1360,height:960});
 const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('response',r=>{if(r.status()>=400)errs.push(r.status()+': '+r.url());});
 await page.goto(new URL('workshop/uwu-p2-3d/index.html',base).href);
 await page.waitForFunction(()=>window.__UWU_3D__);
 const snap=()=>page.evaluate(()=>window.__UWU_3D__.snapshot());
 const clickWorld=async(x,y)=>{const p=await page.evaluate((x,y)=>window.__UWU_3D__.project(x,y),x,y);assert.ok(p);await page.mouse.click(p.x,p.y);};
 assert.equal((await snap()).view.webgl,true);
 await page.select('#role','D1');await page.select('#chapter','entry');await page.select('#mode','teach');await page.$eval('#seed',el=>{el.value='0';el.dispatchEvent(new Event('change'))});
 await page.click('#start');await page.waitForFunction(()=>window.__UWU_3D__.snapshot().paused);
 let s=await snap();assert.equal(s.lesson.id,'entry-gap');assert.equal(s.lesson.marker.x,-80);
 await page.click('#top'); // tactical overhead view
 await reachLessonAction(page,'#lessonCard');await page.click('#continue');await page.keyboard.press('ShiftLeft');await clickWorld(s.lesson.marker.x,s.lesson.marker.y);
 await page.waitForFunction(()=>window.__UWU_3D__.snapshot().lesson?.id==='entry-return'&&window.__UWU_3D__.snapshot().paused,{timeout:60000});
 s=await snap();assert.ok(Math.hypot(s.player.x+80,s.player.y)<20);assert.ok(s.time>=5.35&&s.time<5.5);
 console.log('Trusted pointer sprint into true opening, survived both charge and plume. Coach paused at',s.time,s.lesson.id);
 await reachLessonAction(page,'#lessonCard');await page.click('#continue');await clickWorld(s.lesson.marker.x,s.lesson.marker.y);
 await page.waitForFunction(()=>window.__UWU_3D__.snapshot().lesson?.id==='entry-burst'&&window.__UWU_3D__.snapshot().paused,{timeout:60000});
 s=await snap();await reachLessonAction(page,'#lessonCard');await page.click('#continue');await page.keyboard.press('Digit2');await clickWorld(s.lesson.marker.x,s.lesson.marker.y);
 await page.waitForFunction(()=>window.__UWU_3D__.snapshot().lesson?.id==='entry-position'&&window.__UWU_3D__.snapshot().paused,{timeout:60000});
 s=await snap();await reachLessonAction(page,'#lessonCard');await page.click('#continue');await clickWorld(s.lesson.marker.x,s.lesson.marker.y);
 await page.waitForFunction(()=>window.__UWU_3D__.snapshot().lesson?.id==='entry-swap'&&window.__UWU_3D__.snapshot().paused,{timeout:60000});
 s=await snap();await reachLessonAction(page,'#lessonCard');await page.click('#continue');await clickWorld(s.lesson.marker.x,s.lesson.marker.y);
 await page.waitForFunction(()=>window.__UWU_3D__.snapshot().status==='cleared',{timeout:60000});
 assert.equal((await snap()).time,20);
 console.log('Actual rendered full entry chapter cleared', (await snap()).time);
 // New trial, teach mode intentionally choose false hole.
 await page.click('#retry');await page.waitForFunction(()=>window.__UWU_3D__.snapshot().paused);
 await page.click('#top');await reachLessonAction(page,'#lessonCard');await page.click('#continue');await page.keyboard.press('ShiftLeft');await clickWorld(0,80);
 await page.waitForFunction(()=>window.__UWU_3D__.snapshot().status==='failed',{timeout:60000});
 s=await snap();assert.equal(s.time,4.3);assert.match(s.resolution,/直衝/);
 console.log('Trusted click false gap failed at charge snapshot',s.time,s.resolution);assert.deepEqual(errs,[]);
}finally{await browser.close()}

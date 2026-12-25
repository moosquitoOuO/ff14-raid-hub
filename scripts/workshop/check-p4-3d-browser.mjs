import {reachLessonAction} from './lesson-action-helper.mjs';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const page=await browser.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))errs.push(m.text())});
const snap=()=>page.evaluate(()=>({view:window.__P4_3D__?.snapshot(),state:window.__P4_VIEW__?.read(),select:document.querySelector('#tea-mode')?.value,hidden:document.querySelector('#tea-checkpoint')?.closest('label')?.hidden,bounds:document.querySelector('.p4-canvas-wrap')?.getBoundingClientRect().toJSON()}));
try{
 await page.setViewport({width:1200,height:900});
 await page.goto((process.env.P4_TEST_BASE||'http://127.0.0.1:8914')+'/workshop/tea-p4-3d/index.html?seed=123');
 await page.waitForFunction(()=>window.__P4_3D__?.snapshot()&&document.querySelector('#tea-mode'),{timeout:20000});
 let s=await snap();assert.equal(await page.$eval('.p4-camera',x=>getComputedStyle(x).display),'flex');console.log('initial',JSON.stringify({view:s.view,select:s.select,full:s.state.full,t:s.state.state.simTime,hidden:s.hidden,bounds:s.bounds,errors:errs}));assert.ok(s.state.full);assert.equal(s.state.seed,123);assert.equal(s.state.state.simTime,0);assert.equal(s.select,'challenge');assert.ok(s.hidden);
 if(s.view.webgl){assert.ok(s.view.actors.length===8);await page.focus('#p4-3d-canvas');}
 await page.click('#tea-start');const canvas=s.view.webgl?'#p4-3d-canvas':'[data-testid="arena-canvas"]';await page.focus(canvas);let before=await snap();const y0=before.state.state.actors.find(a=>a.isPlayer).y;await page.keyboard.down('w');await page.waitForFunction(y=>window.__P4_VIEW__.read().state.actors.find(a=>a.isPlayer).y<y-4,{timeout:20000},y0);await page.keyboard.up('w');let after=await snap();let me=x=>x.state.state.actors.find(a=>a.isPlayer);assert.ok(me(after).y<me(before).y);
 if(s.view.webgl){const b=await page.$eval(canvas,e=>e.getBoundingClientRect().toJSON());await page.mouse.move(b.x+b.width/2,b.y+b.height/2);const f0=me(after).facing;await page.mouse.down();await page.mouse.move(b.x+b.width/2+80,b.y+b.height/2+20,{steps:4});await page.mouse.up();let l=await snap();assert.notEqual(l.view.orbit,0);assert.equal(me(l).facing,f0);await page.mouse.down({button:'right'});await page.mouse.move(b.x+b.width/2+160,b.y+b.height/2+30,{steps:4});await page.mouse.up({button:'right'});let r=await snap();assert.notEqual(me(r).facing,f0);assert.equal(r.view.mouseOrbit.held,false);await page.keyboard.press('v');assert.ok((await snap()).view.overhead); }
 if(s.view.webgl){
   await page.setViewport({width:1440,height:1000});
   await page.click('#p4-fullscreen');
   await page.waitForFunction(()=>!!document.fullscreenElement&&document.body.dataset.p4Fullscreen==='true');
   await page.waitForFunction(()=>document.querySelector('.p4-canvas-wrap').clientWidth>560&&window.__P4_3D__.snapshot().drawBuffer[0]>558,{timeout:15000});const full=await snap();assert.ok(full.bounds.width>560);assert.ok(full.view.drawBuffer[0]>558);
   await page.click('#p4-fullscreen');await page.waitForFunction(()=>!document.fullscreenElement);
   console.log('fullscreen resized arena and actual draw buffer',full.bounds.width,full.view.drawBuffer);
 }
 await page.select('#tea-mode','tutorial');await page.click('#tea-start');await page.waitForFunction(()=>window.__P4_3D__.snapshot().coach==='fw-position',{timeout:30000});let lesson=await snap();await new Promise(r=>setTimeout(r,350));assert.equal((await snap()).state.state.simTime,lesson.state.state.simTime);assert.ok(await page.$eval('.p4-coach-card',x=>!x.hidden));await reachLessonAction(page,'.p4-coach-card');await page.click('.p4-coach-card button');await page.waitForFunction(()=>window.__P4_VIEW__.read().state.running);console.log('teaching auto-paused at',lesson.state.state.simTime);
 await page.select('#tea-mode','practice');await page.waitForFunction(()=>!window.__P4_VIEW__.read().full);await page.waitForFunction(()=>!document.querySelector('#tea-checkpoint').closest('label').hidden);await page.select('#tea-checkpoint','exatrines');await page.waitForFunction(()=>window.__P4_VIEW__.read().state.moduleId==='exatrines');
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await new Promise(r=>setTimeout(r,400));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));console.log('mobile width okay');
 assert.deepEqual(errs,[]);console.log('PASS live UI and movement');
} finally {await browser.close()}

import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const base=process.env.UWU_TEST_BASE||'http://127.0.0.1:8193';
const routes=(process.env.UWU_TEST_ROUTES||'uwu-p2-3d,uwu-p3-3d,uwu-p4-3d,uwu-p5-3d').split(',');
const timeout=60000;
const launch=(extra=[])=>puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader',...extra]});
const snap=p=>p.evaluate(()=>window.__UWU_3D__.snapshot());
const until=(p,f,...args)=>p.waitForFunction(f,{timeout,polling:100},...args);
const center=async p=>{const b=await (await p.$('#arena3d')).boundingBox();assert.ok(b&&b.width>100&&b.height>100);return [b.x+b.width*.5,b.y+b.height*.5]};
const browser=await launch();try{for(const route of routes){const p=await browser.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.setViewport({width:1440,height:900,deviceScaleFactor:1});await p.goto(`${base}/workshop/${route}/index.html`);await until(p,()=>window.__UWU_3D__?.snapshot()?.view?.triangles>0);let s=await snap(p);assert.equal(s.status,'ready');assert.equal(s.mode,'challenge');assert.equal(s.view.webgl,true);assert.equal(await p.$$eval('#role option',a=>a.length),8);assert.equal(s.lesson,null);
 const [cx,cy]=await center(p),face=s.view.face,orbit=s.view.orbit;
 await p.mouse.move(cx,cy);await p.mouse.down();await p.mouse.move(cx+80,cy+10,{steps:5});await p.mouse.up();
 await until(p,old=>Math.abs(window.__UWU_3D__.snapshot().view.orbit-old)>.1,orbit);
 s=await snap(p);assert.equal(s.view.face,face,'LMB may rotate camera, never character');
 await p.click('#start');await until(p,()=>{const s=window.__UWU_3D__.snapshot();return s.status==='running'&&s.time>.025});
 const [rx,ry]=await center(p);await p.mouse.move(rx,ry);await p.mouse.down({button:'right'});
 // Browser pointer lock is asynchronous; do not drag while the initial lock
 // request is pending (nor assume an absolute point while native lock owns it).
 await until(p,()=>{const m=window.__UWU_3D__.snapshot().view.mouseOrbit;return m.held&&!m.pending});
 const initial=(await snap(p)).view.face;await p.mouse.move(rx+55,ry,{steps:5});
 await until(p,old=>{const f=window.__UWU_3D__.snapshot().view.face;return Math.abs(Math.atan2(Math.sin(f-old),Math.cos(f-old)))>.05},initial);
 s=await snap(p);assert.equal(s.status,'running');assert.equal(s.view.mouseOrbit.held,true);
 await p.keyboard.down('w');
 // Wait for actual movement in the current facing direction, not an absolute
 // simulation timestamp that may already have elapsed during WebGL rendering.
 await until(p,({x,y,f})=>{const s=window.__UWU_3D__.snapshot(),dx=s.player.x-x,dy=s.player.y-y;return s.status==='running'&&Math.hypot(dx,dy)>.25&&dx*Math.cos(f)+dy*Math.sin(f)>.2},{x:s.player.x,y:s.player.y,f:s.view.face});
 await p.keyboard.up('w');let q=await snap(p);assert.ok(q.time>s.time);assert.equal(q.lesson,null);assert.equal(q.paused,false);
 await p.mouse.up({button:'right'});await until(p,()=>{const m=window.__UWU_3D__.snapshot().view.mouseOrbit;return !m.held&&!m.pending&&!m.locked});
 await p.keyboard.press('v');await until(p,()=>window.__UWU_3D__.snapshot().view.overhead);assert.deepEqual(errors,[]);console.log(route,'WebGL, real movement along held-RMB facing, camera-only LMB orbit, challenge defaults, overhead passed');await p.close()}}
finally{await browser.close()}

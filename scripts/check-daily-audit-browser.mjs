import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const origin=process.env.AUDIT_ORIGIN||'http://127.0.0.1:4293';
const base=origin+'/ff14-raid-hub/';
const baseline=process.env.AUDIT_BASELINE?origin+'/baseline/':null;
const launch=extra=>puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage',...extra]});
const browser=await launch(['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function lightbox(b,locale,theme,expected){
 const p=await browser.newPage();await p.setViewport({width:1363,height:936});await p.evaluateOnNewDocument(t=>localStorage.setItem('ff14-theme',t),theme);
 await p.goto(b+'#/raid/tea/p15/guide');await p.waitForSelector('.diagram-open');if((await p.evaluate(()=>document.documentElement.dataset.theme))!==theme)await p.click('.theme-toggle');
 const diagram=await p.waitForFunction(()=>[...document.querySelectorAll('.diagram-open')].find(x=>x.querySelector('img')?.src.includes('02-route.svg')));const btn=diagram.asElement();await btn.click();await p.waitForFunction(()=>!document.querySelector('.lightbox-toolbar button:nth-child(3)')?.disabled);
 const m=await p.$eval('.lightbox-viewport',v=>{const i=v.querySelector('img');return {iw:i.width,ih:i.height,w:v.clientWidth,h:v.clientHeight,nw:i.naturalWidth,nh:i.naturalHeight}});console.log('lightbox',locale,theme,m);
 const fit=Math.min(m.w/m.nw,m.h/m.nh);if(expected){assert.ok(Math.abs(m.iw/m.nw-fit)<.015);assert.ok(Math.abs(m.ih/m.nh-fit)<.015);await p.click('.lightbox-toolbar button:nth-child(3)');await p.waitForFunction(()=>document.querySelector('.lightbox-zoom').textContent==='125%');await p.click('.lightbox-toolbar button:nth-child(2)');await p.waitForFunction(()=>document.querySelector('.lightbox-zoom').textContent==='100%');await p.keyboard.press('Escape');await p.waitForSelector('.lightbox',{hidden:true});}else assert.ok(m.iw===m.nw&&m.iw<m.w*.3);
 await p.close();
}
async function feedback(b,theme,expected){
 const p=await browser.newPage();await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});const id='3-未來觀測-β-二測';
 // Only intercept local mock transport; never send live feedback requests.
 await p.setRequestInterception(true);let hits=0;p.on('request',r=>{if(r.url().includes('/api/feedback')){hits++;return r.abort()}return r.continue()});
 await p.goto(b+'#/feedback?'+new URLSearchParams({raid:'tea',phase:'p4',view:'guide',section:id}));await p.waitForSelector('.feedback-form');
 if((await p.evaluate(()=>document.documentElement.dataset.theme))!==theme)await p.click('.theme-toggle');
 await p.evaluate(()=>{window.fetch=async(_,opts)=>Response.json({ok:true,id:JSON.parse(opts.body).id},{status:201});});
 await p.type('#feedback-title','Mock only regression test');await p.type('#feedback-body','Mock only regression test with adequate length and no real post.');await p.tap('.feedback-form button[type=submit]');await p.waitForSelector('.feedback-success');await sleep(250);
 const m=await p.$eval('.feedback-page .back-link',e=>{const r=e.getBoundingClientRect();return {y:scrollY,center:r.top+r.height/2,hit:e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),href:e.getAttribute('href')}});console.log('feedback',theme,m);assert.equal(hits,0);
 if(expected){assert.ok(m.hit&&m.y<=1);await p.tap('.feedback-page .back-link');await p.waitForFunction(id=>location.hash.startsWith('#/raid/tea/p4/guide?section=')&&document.getElementById(id)&&document.getElementById(id).getBoundingClientRect().top>44&&document.getElementById(id).getBoundingClientRect().top<225,{},id);}
 await p.close();
}
try{
 if(baseline){await lightbox(baseline,'baseline','dark',false);await feedback(baseline,'dark',false);
  const old=await browser.newPage();await old.goto(baseline+'sims/tea/p2-sep/index.html?seed=3070933621&role=D3');await old.waitForFunction(()=>window.__TEA_SIM__);const oldResult=await old.evaluate(()=>{const h=window.__TEA_SIM__.testHooks;h.resetDemoForTest(3070933621,'D3','dps_to_tn');h.jumpToStage(8);h.stepForTest(210);return document.querySelector('#resultModal').innerText;});console.log('baseline false full clear',oldResult);assert.match(oldResult,/全程完成四次/);await old.close();
 }
 for(const theme of ['dark','light']){await lightbox(base,'TC',theme,true);await lightbox(base+'en/','EN',theme,true);await feedback(base,theme,true);await feedback(base+'en/',theme,true);}
 const en=await browser.newPage();await en.goto(base+'en/#/raid/tea/p2/guide');await en.waitForSelector('.guide-body td');
 const table=await en.evaluate(()=>[...document.querySelectorAll('.guide-body td')].filter(x=>x.textContent.includes('D3/MT/D1/H2')).map(x=>({t:x.textContent,b:x.querySelectorAll('br').length})));
 console.log('EN line breaks:',table);assert.ok(table.length&&table.every(x=>x.b>0&&!x.t.includes('<br>')));await en.close();
 const p=await browser.newPage();await p.goto(base+'#/raid/tea/p2/sim');await p.waitForSelector('iframe.sim-frame');const frame=await (await p.$('iframe.sim-frame')).contentFrame();await frame.waitForFunction(()=>window.__TEA_SIM__);
 const demo=await frame.evaluate(()=>{const sim=window.__TEA_SIM__,h=sim.testHooks;h.resetDemoForTest(123,'D3','dps_to_tn');h.stepForTest(210);return document.querySelector('#resultModal').innerText;});console.log('full demo',demo);assert.match(demo,/第 1–13 階段（共 13 段）/);assert.match(demo,/示範完成/);assert.doesNotMatch(demo,/全程完成四次/);
 const partial=await frame.evaluate(()=>{const sim=window.__TEA_SIM__,h=sim.testHooks;h.resetDemoForTest(3070933621,'D3','dps_to_tn');h.jumpToStage(8);h.stepForTest(210);return document.querySelector('#resultModal').innerText;});console.log('partial demo',partial);assert.match(partial,/第 9–13 階段（共 5 段）/);assert.doesNotMatch(partial,/全程完成四次/);
 const retried=await frame.evaluate(()=>{const h=window.__TEA_SIM__.testHooks;h.resetDemoForTest(3070933621,'D3','dps_to_tn');h.jumpToStage(8);document.querySelector('#modalRetryStageBtn').click();document.querySelector('#demoBtn').click();h.stepForTest(210);return document.querySelector('#resultModal').innerText;});console.log('partial demo after explicit retry',retried);assert.match(retried,/第 9–13 階段（共 5 段）/);assert.match(retried,/本次重試：1 次/);assert.doesNotMatch(retried,/全程完成四次/);await p.close();
 // Real WebGL or fallback test with a user-driven start, actual tutorial marker.
 async function tutorial(b,expectGL,theme){
  const pg=await b.newPage();await pg.setViewport({width:1363,height:936});await pg.goto(base+'workshop/tea-p2-3d/index.html?seed=2154251652&role=D3&mode=tutorial&theme='+theme);await pg.waitForFunction(()=>window.__P2_TEACHING__?.enabled);
  await pg.click('#tea-start');await pg.waitForFunction(()=>window.__P2_TEACHING__.snapshot().blocked);
  const data=await pg.evaluate(()=>({text:document.querySelector('#p2-tutorial-where').textContent,goal:window.__P2_TEACHING__.guide(),marker:window.__P2_3D__?.snapshot().coachMarker||document.querySelector('#p2-fallback-coach-marker')?.getAttribute('transform'),fallback:!!document.querySelector('.p2-webgl-fallback')}));
  console.log('tutorial',theme,data);assert.match(data.text,/中央小圓圈/);assert.match(data.text,/青色標記/);assert.deepEqual(data.goal,{x:-.17,y:-.17});if(expectGL){assert.equal(data.fallback,false);assert.ok(data.marker.every((x)=>Math.abs(x+.17)<.001));}else{assert.equal(data.fallback,true);assert.equal(data.marker,'translate(-17, -17)');}
  await pg.close();
 }
 // Headless SwiftShader when supported by host; fallback always explicitly forced.
 const f=await launch(['--disable-webgl']);try{await tutorial(f,false,'dark');await tutorial(f,false,'light')}finally{await f.close()}
 await tutorial(browser,true,'dark');await tutorial(browser,true,'light');console.log('Daily audit targeted regressions passed.');
}finally{await browser.close()}

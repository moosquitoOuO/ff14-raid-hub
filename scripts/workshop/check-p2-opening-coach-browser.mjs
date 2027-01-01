// Exercise the visible localized opening lesson, rather than inspecting hidden
// text or driving the encounter engine. Run against a local build:all preview.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const base=(process.env.PREVIEW_URL||'http://127.0.0.1:4173').replace(/\/+$/,'');
assert.match(base,/^http:\/\/(localhost|127\.0\.0\.1):\d+/);
const roles={MT:['北方','north'],D1:['東北方','northeast'],H2:['東方','east'],D4:['東南方','southeast'],ST:['南方','south'],D2:['西南方','southwest'],H1:['西方','west'],D3:['西北方','northwest']};
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const check=async(locale,dim)=>{
 const page=await browser.newPage(),origin=new URL(base).origin,tc=locale==='tc',is3d=dim==='3D';
 await page.setViewport({width:tc?1280:390,height:tc?800:844,isMobile:!tc,hasTouch:!tc});
 await page.setRequestInterception(true);page.on('request',r=>r.method()==='GET'&&r.url().startsWith(origin)||r.url().startsWith('data:')?r.continue():r.abort());
 const url=base+(tc?'/':'/en/')+(is3d?'workshop/tea-p2-3d/index.html':'sims/tea/p2-sep/index.html')+'?seed=12345';
 const card=is3d?'#p2-tutorial-card':'#mentor2d-card',mode=is3d?'#tea-mode':'#mentor2d-mode',copy=is3d?'#p2-tutorial-where':'#mentor2d-copy';
 const state=()=>page.evaluate(()=>{const s=window.__TEA_SIM__.getState(),p=s.players[s.playerRole];return {role:s.playerRole,stage:s.stageIdx,t:s.stageElapsed,x:p.x,y:p.y,seed:s.seed}});
 try{
  for(const [role,directions] of Object.entries(roles)){
   await page.goto(url,{waitUntil:'domcontentloaded'});
   await page.waitForSelector(mode,{visible:true});await page.select('#tea-role',role);await page.select(mode,is3d?'tutorial':'teach');
   await page.waitForSelector('#startChallengeBtn',{visible:true});await page.click('#startChallengeBtn');
   await page.waitForSelector(`${card}[data-lesson-ready=true]:not([hidden])`,{visible:true});
   const start=await state();assert.equal(start.role,role);assert.ok(Number.isInteger(start.seed)&&start.seed>=0&&start.seed<=0xffffffff);assert.equal(start.t,0);assert.equal(start.stage,0);
   const lesson=await page.$eval(card,e=>({...e.dataset}));
   assert.equal(lesson.lessonId,'tea-p2-open',JSON.stringify(lesson));
   assert.equal(lesson.lessonIndex,'1');assert.ok(Number(lesson.lessonTotal)>=4);
   let sawDiagram=false;
   for(let i=0;i<12;i++){
    const kind=await page.$eval(card,e=>e.dataset.lessonKind);
    if(kind==='action')break;
    if(kind==='diagram'){
     await page.waitForFunction(sel=>{const image=document.querySelector(sel+' .lina-diagram-image');return image?.naturalWidth>0&&image.getClientRects().length>0;},{},card);
     sawDiagram=true;
    }
    await page.click(`${card} .lina-lesson-next`);
   }
   assert.ok(sawDiagram,'Opening lesson must include the original guide illustration');
   await page.waitForSelector(`${card}[data-lesson-kind=action] ${copy}`,{visible:true});
   const action=await page.$eval(copy,e=>e.innerText);
   const expected=tc?`${role}，請先到場中央小圓圈的${directions[0]}定位點散開，不是場邊或較大的內圈。`:`${role}, please spread to the ${directions[1]} position on the small central ring, not the outer edge or the larger inner ring.`;
   assert.ok(action.includes(expected),`${locale} ${dim} ${role}: ${action}`);
   const reason=is3d?await page.$eval('#p2-tutorial-why',e=>e.innerText):action;
   assert.ok(reason.includes(tc?'分開避免不同色':'Spread to avoid contact'),reason);
   await page.keyboard.down('w');await new Promise(r=>setTimeout(r,100));await page.keyboard.up('w');assert.deepEqual(await state(),start);
   console.log('PASS',locale,dim,role,directions[tc?0:1],'visible paused lesson');
  }
  // Challenge starts with no lesson, no role-specific answer, and time runs.
  await page.goto(url,{waitUntil:'domcontentloaded'});await page.waitForSelector(mode,{visible:true});await page.select('#tea-role','D3');
  await page.select(mode,'challenge');await page.waitForSelector('#startChallengeBtn',{visible:true});await page.click('#startChallengeBtn');
  await page.waitForFunction(()=>window.__TEA_SIM__?.getState().stageElapsed>0);
  assert.equal(await page.$eval(card,e=>e.hidden),true);
  const body=await page.$eval('body',e=>e.innerText);
  assert.ok(!body.includes(tc?'場中央小圓圈的西北方定位點':'spread to the northwest position on the small central ring'));
  console.log('PASS',locale,dim,'challenge advances without opening-coach answer');
 }finally{await page.close()}
};
try{for(const locale of ['tc','en'])for(const dim of ['2D','3D'])await check(locale,dim);}finally{await browser.close()}

// Browser regression through the actual TC/EN raid hub routes after build:all.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const root=path.resolve('dist');
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'};
const server=http.createServer((req,res)=>{
 let name=new URL(req.url,'http://localhost').pathname.replace(/^\/ff14-raid-hub(?=\/)/,'');
 if(name.endsWith('/'))name+='index.html';const file=path.resolve(root,'.'+name);
 if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+'/ff14-raid-hub/';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
async function open(locale,three){
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewport({width:1440,height:900});
 await page.goto(base+locale+'#/'+(three?'workshop/tea-p2-3d':'raid/tea/p2/sim'));
 const frame=await(await page.waitForSelector(three?'iframe.workshop-game-frame':'iframe.sim-frame')).contentFrame();
 await frame.waitForFunction(()=>window.__TEA_SIM__);
 if(three)await frame.waitForFunction(()=>window.__P2_3D__?.snapshot().triangles>1000);
 return {page,frame,errors};
}
const get=f=>f.evaluate(()=>{let s=__TEA_SIM__.getState();return {t:s.stageElapsed,role:s.playerRole,stage:s.stageIdx,bosses:s.bosses,players:s.players,ended:s.ended};});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),diff=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
async function manual(locale,three,role){
 const {page,frame,errors}=await open(locale,three);
 const cv=three?'#p2-3d-canvas':'#arenaSvg';
 await frame.select('#tea-role',role);await frame.select('#tea-mode','challenge');
 await frame.click('#tea-start');await frame.waitForFunction(r=>{const s=__TEA_SIM__.getState();return s.playerRole===r&&!s.waitingStart&&s.stageElapsed>4.4}, {timeout:30000},role);
 if(three)await frame.focus(cv);
 if(three){await page.keyboard.press('v');await frame.waitForFunction(()=>__P2_3D__.snapshot().overhead);}
 const before=await get(frame),king=role==='MT'?'bj':'cc',other=king==='bj'?'cc':'bj',key=role==='MT'?'w':'s';
 await page.keyboard.down(key);
 try {await frame.waitForFunction((r,p)=>{const s=__TEA_SIM__.getState();return Math.hypot(s.players[r].x-p.x,s.players[r].y-p.y)>.60;},{timeout:10000},role,before.players[role]);}
 finally{await page.keyboard.up(key);}
 const peak=await get(frame);
 await frame.waitForFunction((r,k,d)=>{const s=__TEA_SIM__.getState();return Math.hypot(s.players[r].x-s.bosses[k].x,s.players[r].y-s.bosses[k].y)<=d+.004;},{timeout:10000},role,king,role==='MT'?.20:.16);
 const settle=await get(frame),stop=role==='MT'?.20:.16;
 assert.equal(settle.stage,0);assert.equal(settle.ended,false);
 assert.ok(dist(settle.bosses[king],before.bosses[king])>.30,'boss failed to follow after original cutoff');
 assert.ok(dist(settle.bosses[other],before.bosses[other])<.015,'wrong boss moved');
 assert.ok(dist(settle.bosses[king],settle.players[role])>=stop-.012,'boss overlapped tank');
 assert.ok(diff(settle.bosses[king].facing,Math.atan2(settle.players[role].y-settle.bosses[king].y,settle.players[role].x-settle.bosses[king].x))<.02);
 // Change direction late in the same stage and check the new heading without a snap.
 await page.keyboard.down('d');try{await frame.waitForFunction((r,x)=>__TEA_SIM__.getState().players[r].x>x+.22,{timeout:10000},role,settle.players[role].x);}finally{await page.keyboard.up('d');}
 const turn=await get(frame);assert.ok(dist(turn.bosses[king],settle.bosses[king])>.01);
 assert.ok(dist(turn.bosses[king],settle.bosses[king])<=.8*(turn.t-settle.t)+.015);
 assert.ok(diff(turn.bosses[king].facing,settle.bosses[king].facing)>.10);
 assert.deepEqual(errors,[]);
 console.log('native manual late pull, stop, other boss independence, turn, no snap',locale||'TC',three?'3D':'2D',role,JSON.stringify({t:before.t,drag:dist(settle.bosses[king],before.bosses[king]),gap:dist(settle.bosses[king],settle.players[role]),peakGap:dist(peak.bosses[king],peak.players[role]),turn:diff(turn.bosses[king].facing,settle.bosses[king].facing)}));
 await page.close();
}
async function checkLocks(three){
 const {page,frame,errors}=await open('',three);
 const result=await frame.evaluate(()=>{
  const sim=__TEA_SIM__,h=sim.testHooks,copy=()=>JSON.parse(JSON.stringify(sim.getState()));
  const toStage=(stage)=>{while(copy().stageIdx<stage&&!copy().ended)h.stepForTest(.05);};
  h.resetDemoForTest(1,'ST','dps_to_tn');toStage(7);
  const castStart=copy();h.stepForTest(2);const castLater=copy();
  // Both bosses' positions and facing are fixed during Flame / Plasma Shield;
  // tank movement in the stage is still real (not a static screenshot).
  h.resetDemoForTest(1,'ST','dps_to_tn');toStage(10);
  const windStart=copy();h.stepForTest(2);const windLater=copy();
  h.resetDemoForTest(1,'ST','dps_to_tn');toStage(9);
  document.querySelector('#demoBtn').click();h.setPos('ST',.08,.85);while(copy().stageIdx===9&&!copy().ended)h.stepForTest(.1);
  const bad=copy(),badLogs=h.getLogs().slice(0,3);
  // Reach the correct ST waypoint too late: player-only check passes, but the
  // real misplaced CC must remain misplaced and cause the subsequent line of sight failure.
  h.resetDemoForTest(1,'ST','dps_to_tn');toStage(9);
  document.querySelector('#demoBtn').click();h.setPos('ST',.08,.85);
  while(copy().stageIdx===9&&copy().stageElapsed<8.5&&!copy().ended)h.stepForTest(.05);
  h.setPos('ST',-.85,.32);while(copy().stageIdx===9&&!copy().ended)h.stepForTest(.05);
  const latePull=copy();document.querySelector('#demoBtn').click();h.stepForTest(23);
  const lateFail=copy(),lateLogs=h.getLogs().slice(0,3);
  return {castStart,castLater,windStart,windLater,bad,badLogs,latePull,lateFail,lateLogs};
 });
 const pos=b=>[b.x,b.y,b.facing];
 assert.equal(result.castStart.stageIdx,7);assert.equal(result.castLater.stageIdx,7);
 for(const key of ['bj','cc'])assert.deepEqual(pos(result.castLater.bosses[key]),pos(result.castStart.bosses[key]));
 assert.ok(dist(result.castLater.players.ST,result.castStart.players.ST)>.02);
 assert.equal(result.windStart.stageIdx,10);assert.equal(result.windLater.stageIdx,10);
 for(const key of ['bj','cc'])assert.deepEqual([result.windLater.bosses[key].x,result.windLater.bosses[key].y],[result.windStart.bosses[key].x,result.windStart.bosses[key].y]);
 assert.ok(result.bad.ended);assert.match(result.badLogs[0].text,/未將巡航驅逐者拉至/);
 assert.ok(result.bad.bosses.cc.x>-.2&&result.bad.bosses.cc.y>.5);
 assert.equal(result.latePull.stageIdx,10);assert.equal(result.lateFail.stageIdx,10);assert.ok(result.lateFail.ended);
 assert.match(result.lateLogs[0].text,/螺旋槳強風/);assert.ok(result.latePull.bosses.cc.x>-.2);
 assert.deepEqual([result.latePull.bosses.cc.x,result.latePull.bosses.cc.y],[result.lateFail.bosses.cc.x,result.lateFail.bosses.cc.y]);
 assert.deepEqual(errors,[]);console.log('actual cast position and shield facing locked; deliberately wrong pull failed',three?'3D':'2D');
 await page.close();
}
async function checkPursuitMechanics(three){
 const {page,frame,errors}=await open('',three);
 const result=await frame.evaluate(()=>{
   const sim=__TEA_SIM__,h=sim.testHooks,copy=()=>JSON.parse(JSON.stringify(sim.getState()));
   const until=(stage,time=0)=>{while(!copy().ended&&(copy().stageIdx<stage||copy().stageIdx===stage&&copy().stageElapsed<time))h.stepForTest(.05);};
   const reset=r=>h.resetDemoForTest(1,r,'dps_to_tn');
   const manual=()=>document.querySelector('#demoBtn').click();
   const log=()=>h.getLogs().slice(0,4);
   reset("ST");until(2);
   const spinStart=copy();until(2,6.85);const spinLock=copy();until(2,9.4);const spinLater=copy();
   reset("ST");until(2);manual();h.setPos("ST",-.70,.15);until(2,7);
   const spinBad=copy(),spinBadLog=log();
   // Deliberately wrong facing: CC follows ST south; neither essential DPS can
   // hit its front. The stage must no longer grant the shield by completion.
   reset("ST");until(6);manual();h.setPos("ST",.05,.88);until(7);
   const shieldWrongStart=copy();h.setPos("ST",-.12,.70);until(8);
   const shieldWrongEnd=copy(),shieldWrongLog=log();
   reset("D2");until(7);manual();const validShield=copy();h.setPos("D2",-.32,.24);until(7,6.5);
   const noManualShield=copy();until(8);const noManualEnd=copy(),noManualLog=log();
   reset("MT");until(6);manual();h.setPos("MT",-.60,-.65);until(7);
   const flareBadStart=copy(),bj=flareBadStart.bosses.bj,wt=flareBadStart.waterTornadoes.find(w=>w.id==="wt2"),d=Math.hypot(wt.x-bj.x,wt.y-bj.y);
   h.setPos("MT",bj.x+(wt.x-bj.x)/d*.095,bj.y+(wt.y-bj.y)/d*.095);until(8);
   const flareBadEnd=copy(),flareBadLog=log();
   reset("MT");until(11);const punchStart=copy();until(11,5);const punchTravel=copy();until(11,16);
   const punchLock=copy();manual();h.setPos("MT",.25,.65);until(11,17.5);
   const punchStill=copy();until(11,19);const punchBad=copy(),punchBadLog=log();
   reset("MT");until(12);const rayStart=copy();until(12,5);const rayHeld=copy();until(12,8);const rayResumed=copy();
   // Punch was already resolved: tanks can separate before the later jump.
   reset("MT");until(11,18.5);const punchDone=copy();manual();h.setPos("MT",-.72,-.16);until(12);const postPunch=copy();
   // This data-backed visual cast keeps updating its bait until the ability
   // effect; at the effect the location is snapshotted once and never follows.
   reset("D3");until(11,23.2);const beforeJump=copy();manual();h.setPos("D3",.84,-.24);until(12);const actualJump=copy();
   h.setPos("D3",.80,-.22);until(12,1);const afterJump=copy();
   reset("H1");until(11,23.2);manual();h.setPos("H1",.95,.20);until(12);const wrongJump=copy(),wrongJumpLog=log();
   reset("H1");until(11,23.2);manual();h.setPos("H1",.55,.22);until(12);const unsafeJump=copy(),unsafeJumpLog=log();
   reset("H1");until(11,22.5);manual();h.setPos("H1",.95,.20);until(11,23.2);const transientWrong=copy();
   h.setPos("H1",-.68,-.56);until(12);const correctedJump=copy();
   h.jumpToStage(12);const segmentRay=copy();
   return {punchDone,postPunch,beforeJump,actualJump,afterJump,wrongJump,wrongJumpLog,unsafeJump,unsafeJumpLog,transientWrong,correctedJump,segmentRay,spinStart,spinLock,spinLater,spinBad,spinBadLog,shieldWrongStart,shieldWrongEnd,shieldWrongLog,validShield,noManualShield,noManualEnd,noManualLog,flareBadStart,flareBadEnd,flareBadLog,punchStart,punchTravel,punchLock,punchStill,punchBad,punchBadLog,rayStart,rayHeld,rayResumed};
 });
 const xyz=b=>[b.x,b.y,b.facing],xy=b=>[b.x,b.y];
 assert.equal(result.spinStart.stageIdx,2);assert.equal(result.spinStart.spinLocked,false);
 assert.equal(result.spinLock.spinLocked,true);assert.ok(result.spinLock.bosses.cc.y>.5&&Math.sin(result.spinLock.bosses.cc.facing)>.7);
 assert.ok(dist(result.spinStart.bosses.cc,result.spinLock.bosses.cc)>.3);assert.equal(result.spinLater.stageIdx,2);
 assert.deepEqual(xyz(result.spinLock.bosses.cc),xyz(result.spinLater.bosses.cc));
 assert.ok(result.spinBad.ended);assert.match(result.spinBadLog[0].text,/迴旋碎踢鎖定時/);
 assert.equal(result.shieldWrongStart.stageIdx,7);assert.ok(Math.sin(result.shieldWrongStart.bosses.cc.facing)>.6);
 assert.ok(result.shieldWrongEnd.ended);assert.equal(result.shieldWrongEnd.shieldBroken,false);
 assert.ok(!result.shieldWrongEnd.shieldHitRoles.includes("D2")||!result.shieldWrongEnd.shieldHitRoles.includes("D4"));
 assert.match(result.shieldWrongLog[0].text,/電漿護盾/);
 assert.equal(result.noManualShield.shieldHitRoles.includes("D2"),false);assert.ok(result.noManualEnd.ended);assert.match(result.noManualLog[0].text,/電漿護盾/);
 assert.equal(result.flareBadStart.stageIdx,7);assert.ok(result.flareBadEnd.ended);assert.match(result.flareBadLog[0].text,/大火炎放射命中隊友/);
 assert.ok(dist(result.punchStart.bosses.bj,result.punchTravel.bosses.bj)>.2);
 assert.deepEqual(xyz(result.punchLock.bosses.bj),xyz(result.punchStill.bosses.bj));
 assert.ok(result.punchBad.ended);assert.match(result.punchBadLog[0].text,/雙重火箭拳擊/);
 assert.equal(result.rayHeld.stageIdx,12);assert.deepEqual(xy(result.rayStart.bosses.bj),xy(result.rayHeld.bosses.bj));
 assert.ok(dist(result.rayResumed.bosses.bj,result.rayHeld.bosses.bj)>.2);
 assert.ok(dist(result.rayStart.bosses.cc,result.rayHeld.bosses.cc)>.2);
 assert.ok(result.punchDone.punchResolved);assert.equal(result.postPunch.stageIdx,12);assert.ok(!result.postPunch.ended);
 assert.ok(dist(result.postPunch.players.MT,result.postPunch.players.ST)>.22);
 assert.equal(result.beforeJump.jumpSnapshot,null);assert.equal(result.actualJump.stageIdx,12);
 assert.deepEqual([result.actualJump.jumpSnapshot.role,result.actualJump.jumpSnapshot.x,result.actualJump.jumpSnapshot.y],["D3",.84,-.24]);
 assert.deepEqual(xy(result.actualJump.bosses.bj),[.84,-.24]);
 assert.deepEqual(result.actualJump.jumpSnapshot,result.afterJump.jumpSnapshot);
 assert.deepEqual(xy(result.afterJump.bosses.bj),[.84,-.24]);
 assert.equal(result.wrongJump.jumpSnapshot.role,"H1");assert.ok(result.wrongJump.ended);
 assert.deepEqual(xy(result.wrongJump.bosses.bj),[result.wrongJump.jumpSnapshot.x,result.wrongJump.jumpSnapshot.y]);
 assert.ok(result.wrongJumpLog.some(x=>/D3 未前往/.test(x.text)));
 assert.equal(result.unsafeJump.jumpSnapshot.role,"D3");assert.ok(result.unsafeJump.jumpSnapshot.nearby.includes("H1"));assert.ok(result.unsafeJump.ended);
 assert.deepEqual(xy(result.unsafeJump.bosses.bj),[result.unsafeJump.jumpSnapshot.x,result.unsafeJump.jumpSnapshot.y]);
 assert.ok(result.unsafeJumpLog.some(x=>/超級跳躍波及/.test(x.text)));
 assert.equal(result.transientWrong.jumpSnapshot,null);assert.equal(result.correctedJump.stageIdx,12);assert.equal(result.correctedJump.jumpSnapshot.role,"D3");
 assert.equal(result.segmentRay.stageIdx,12);assert.equal(result.segmentRay.jumpSnapshot,null);
 assert.deepEqual(errors,[]);console.log('actual pre-Spin pursuit/lock, wrong-spin/failed-shield/late-bait negatives, punch hold/separation, actual jump snapshot and isolation, post-ray movement',three?'3D':'2D');
 await page.close();
}
async function nativeSpinAndShield(){
 const {page,frame,errors}=await open('',true);
 async function ready(stage){
  await frame.evaluate(stage=>{const sim=__TEA_SIM__,h=sim.testHooks;h.resetDemoForTest(1,'ST','dps_to_tn');while(!sim.getState().ended&&sim.getState().stageIdx<stage)h.stepForTest(.05);document.querySelector('#demoBtn').click();},stage);
  await frame.focus('#p2-3d-canvas');
  if(!(await frame.evaluate(()=>__P2_3D__.snapshot().overhead)))await page.keyboard.press('v');
  await frame.waitForFunction(()=>__P2_3D__.snapshot().overhead);
 }
 // Native input via actual canvas raycast. Coach's existing path helper provides
 // the intermediate safe point, not movement; each click is a real input event.
 async function walk(goal,stage){
  for(let i=0;i<25;i++){
   const state=await get(frame);assert.equal(state.stage,stage);assert.equal(state.ended,false,JSON.stringify(await frame.evaluate(()=>__TEA_SIM__.testHooks.getLogs().slice(0,3))));
   if(dist(state.players.ST,goal)<.035)return;
   const next=await frame.evaluate(g=>__P2_VIEW__.coach().steer(g),goal);
   const c=await frame.$('#p2-3d-canvas'),r=await c.boundingBox(),ar=r.width/r.height;
   const sx=r.x+r.width*(.5+next.x*20/(50*Math.max(ar,1))),sy=r.y+r.height*(.5+next.y*20/(50*Math.max(1,1/ar)));
   await page.mouse.click(sx,sy);
   await frame.waitForFunction((g,stage)=>{let s=__TEA_SIM__.getState(),p=s.players.ST;return s.ended||s.stageIdx!==stage||Math.hypot(p.x-g.x,p.y-g.y)<.045;},{timeout:12000},next,stage);
   // Finish the short last step if the path helper returned the final target.
   if(dist(next,goal)<.005)await frame.waitForFunction(g=>{let s=__TEA_SIM__.getState(),p=s.players.ST;return s.ended||Math.hypot(p.x-g.x,p.y-g.y)<.035;},{timeout:10000},goal);
  }
  assert.fail('native path did not reach goal');
 }
 await ready(2);const start=await get(frame),side=start.players.ST.x<0?-.24:.24;
 await walk({x:side,y:.62},2);await walk({x:0,y:.84},2);
 await frame.waitForFunction(()=>__TEA_SIM__.getState().spinLocked||__TEA_SIM__.getState().ended,{timeout:30000});
 const locked=await get(frame);assert.equal(locked.ended,false);assert.ok(locked.bosses.cc.y>.5&&Math.sin(locked.bosses.cc.facing)>.7);
 const partner=locked.players.D2;await walk({x:partner.x,y:partner.y},2);
 await frame.waitForFunction(()=>__TEA_SIM__.getState().passedThisStage.includes('ST')||__TEA_SIM__.getState().ended,{timeout:10000});
 await walk({x:-.22,y:.62},2);
 const beforeResolve=await get(frame);assert.deepEqual([beforeResolve.bosses.cc.x,beforeResolve.bosses.cc.y,beforeResolve.bosses.cc.facing],[locked.bosses.cc.x,locked.bosses.cc.y,locked.bosses.cc.facing]);
 await frame.waitForFunction(()=>__TEA_SIM__.getState().stageIdx===3||__TEA_SIM__.getState().ended,{timeout:20000});assert.equal((await get(frame)).stage,3);
 console.log('native ST first pass: pulled from preceding actual position, outward lock, crossed behind and cleared');
 await ready(6);await walk({x:.05,y:.88},6);
 await frame.waitForFunction(()=>__TEA_SIM__.getState().stageIdx===7||__TEA_SIM__.getState().ended,{timeout:30000});
 const badStart=await get(frame);assert.equal(badStart.stage,7);assert.ok(Math.sin(badStart.bosses.cc.facing)>.6);
 await walk({x:-.12,y:.70},7);
 await frame.waitForFunction(()=>__TEA_SIM__.getState().ended||__TEA_SIM__.getState().stageIdx===8,{timeout:35000});
 const bad=await frame.evaluate(()=>({s:__TEA_SIM__.getState(),logs:__TEA_SIM__.testHooks.getLogs()}));assert.ok(bad.s.ended);assert.equal(bad.s.shieldBroken,false);assert.match(bad.logs[0].text,/電漿護盾/);
 assert.deepEqual(errors,[]);console.log('native ST wrong shield-facing pull failed as expected');await page.close();
}
async function nativeJumpAndPunch(){
 const {page,frame,errors}=await open('',true);
 async function prep(role,time){
  await frame.evaluate(({role,time})=>{const sim=__TEA_SIM__,h=sim.testHooks;h.resetDemoForTest(1,role,'dps_to_tn');while(!sim.getState().ended&&(sim.getState().stageIdx<11||sim.getState().stageIdx===11&&sim.getState().stageElapsed<time))h.stepForTest(.05);document.querySelector('#demoBtn').click();},{role,time});
  await frame.focus('#p2-3d-canvas');if(!(await frame.evaluate(()=>__P2_3D__.snapshot().overhead)))await page.keyboard.press('v');
  await frame.waitForFunction(()=>__P2_3D__.snapshot().overhead);
 }
 async function clickGoal(role,goal,stage){
  const canvas=await frame.$('#p2-3d-canvas'),r=await canvas.boundingBox(),ar=r.width/r.height;
  await page.mouse.click(r.x+r.width*(.5+goal.x*20/(50*Math.max(ar,1))),r.y+r.height*(.5+goal.y*20/(50*Math.max(1,1/ar))));
  await frame.waitForFunction((role,goal,stage)=>{let s=__TEA_SIM__.getState(),p=s.players[role];return s.ended||s.stageIdx!==stage||Math.hypot(p.x-goal.x,p.y-goal.y)<.035;},{timeout:12000},role,goal,stage);
 }
 const snapshot=()=>frame.evaluate(()=>{let s=__TEA_SIM__.getState();return {stage:s.stageIdx,t:s.stageElapsed,bj:s.bosses.bj,players:s.players,punch:s.punchResolved,jump:s.jumpSnapshot,ended:s.ended};});
 await prep("MT",18.5);const beforePunch=await snapshot();assert.ok(beforePunch.punch);
 await clickGoal("MT",{x:-.72,y:-.16},11);
 await frame.waitForFunction(()=>__TEA_SIM__.getState().stageIdx===12||__TEA_SIM__.getState().ended,{timeout:30000});const separated=await snapshot();
 assert.equal(separated.stage,12);assert.ok(dist(separated.players.MT,separated.players.ST)>.22);
 console.log('native MT legitimate departure after resolved Punch cleared');
 await prep("D3",23.2);assert.equal((await snapshot()).jump,null);
 await clickGoal("D3",{x:.84,y:-.24},11);
 await frame.waitForFunction(()=>__TEA_SIM__.getState().stageIdx===12||__TEA_SIM__.getState().ended,{timeout:25000});
 const landed=await snapshot();assert.equal(landed.stage,12);assert.equal(landed.jump.role,"D3");
 assert.ok(dist(landed.jump,{x:.84,y:-.24})<.04);assert.deepEqual([landed.jump.x,landed.jump.y],[landed.bj.x,landed.bj.y]);
 await clickGoal("D3",{x:.82,y:-.47},12);const moving=await snapshot();
 assert.deepEqual(landed.jump,moving.jump);assert.deepEqual([landed.bj.x,landed.bj.y],[moving.bj.x,moving.bj.y]);
 console.log('native D3 moved during visual cast; actual effect landing snapshot remains fixed after movement');
 assert.deepEqual(errors,[]);await page.close();
}
try {
 if(process.env.PULL_NATIVE_SPIN)await nativeSpinAndShield();
 if(process.env.PULL_NATIVE_JUMP)await nativeJumpAndPunch();
 if(!process.env.PULL_ONLY_LOCKS&&!process.env.PULL_NATIVE_SPIN&&!process.env.PULL_NATIVE_JUMP)for(const [locale,three,role] of [['',true,'MT'],['',true,'ST'],['en/',true,'MT'],['en/',true,'ST'],['',false,'MT'],['',false,'ST']].filter(([,three])=>!process.env.PULL_DIMENSION||process.env.PULL_DIMENSION===(three?'3D':'2D')))await manual(locale,three,role);
 if(!process.env.PULL_NATIVE_SPIN&&!process.env.PULL_NATIVE_JUMP)for(const three of [false,true].filter(t=>!process.env.PULL_DIMENSION||process.env.PULL_DIMENSION===(t?'3D':'2D'))){await checkLocks(three);await checkPursuitMechanics(three);}
}finally{await browser.close();server.close();}

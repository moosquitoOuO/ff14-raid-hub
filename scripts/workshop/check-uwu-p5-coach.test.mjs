import assert from 'node:assert/strict';
import {createTrial,roles} from '../../src/content/raids/uwu/realtime/engine.js';
import coach from '../../public/workshop/uwu-p5-3d/coach.mjs';
import late from '../../src/content/raids/uwu/p5-ultima-late/simulator/phase.js';

const route=(role,chapter,t,seed,snap)=>{
 const before=JSON.stringify(snap);
 const c=coach(snap);
 assert.equal(JSON.stringify(snap),before);
 assert.ok(c && typeof c.id==='string');
 if(c.marker){assert.ok(Number.isFinite(c.marker.x)&&Number.isFinite(c.marker.y));return [c.marker.x,c.marker.y];}
 return [snap.player.x,snap.player.y];
};
function run(role,chapter,seed){
 const trial=createTrial(late,{role,chapter,seed});trial.start();
 let last={}, doneVisits=0, previous=null;
 for(let n=0;n<8300&&trial.data().status==='running';n++){
  const t=trial.data().time+.00001;
  const stage=chapter==='all'?(t<45?['ann',0]:t<79?['sup',45]:t<105?['boom',79]:['final',105]):[chapter,0];
  const snap=trial.snapshot(), lesson=coach(snap);
  if(stage[0]==='boom'){
   const local=snap.time-stage[1];
   const sectors=role==='MT'?['AB','AD']:role==='ST'?['BC']:['CD'];
   const hits=snap.logs.filter(log=>log.type==='damage'&&log.time>=stage[1]+4.8);
   const allHit=sectors.every(name=>[1,2].every(j=>hits.some(log=>log.text.includes(name+'・'+j+' · '))));
   assert.equal(lesson.id==='boom-done',allHit,
      `${role} ${chapter} ${seed} ${local} ${lesson.id}`);
   if(local>=4.001&&local<4.8)assert.equal(lesson.id,'boom-kb');
   if(lesson.id==='boom-done'&&previous!=='boom-done')doneVisits++;
   previous=lesson.id;
  }
  const [x,y]=route(role,stage[0],t-stage[1],seed,snap);
  const p=trial.data().player,dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy),v=Math.min(1,d/(29*.02));
  function pulse(act,at,within=.1){at+=stage[1];if(Math.abs(t-at)<within&&!last[act+at]){trial.action(act);last[act+at]=true;}}
  if(stage[0]==='sup'){pulse('guard',5.7);pulse('guard',11.6);pulse('utility',4.15);pulse('utility',9.1);pulse('utility',27.8);pulse('hit',16.1);pulse('hit',17.1);pulse('hit',18.1);}
  if(stage[0]==='ann'){pulse('guard',23.4);pulse('guard',28.55);pulse('guard',40.15);pulse('utility',29.5);pulse('sprint',role==='D3'?9.1:13.55);}
  if(stage[0]==='boom'){pulse('utility',2.55);pulse('guard',5.8);pulse('guard',12.5);}
  if(stage[0]==='final'){pulse('guard',11);pulse('guard',26);pulse('guard',41);pulse('hit',49);pulse('hit',51);pulse('hit',53);}
  trial.advance(.02,d>0?{x:dx/d*v,y:dy/d*v}:{x:0,y:0});
 }
 if(chapter==='all'||chapter==='boom')assert.equal(doneVisits,1,role+' '+chapter+' '+seed);
 return trial.snapshot();
}
for(const chapter of ['ann','sup','boom','final','all']) for(const seed of [0,1302,2584]){
 const results=roles.map(r=>{const s=run(r,chapter,seed);return [r,s.status,s.time,s.resolution,Math.round(s.player.hp)];});
 assert.ok(results.every(r=>r[1]==='cleared'),chapter+' '+seed+' '+JSON.stringify(results));
 console.log(chapter,seed,JSON.stringify(results));
}
for(const chapter of ['ann','sup','boom','final']){
 const trial=createTrial(late,{role:'MT',chapter,seed:0});trial.start();trial.advance(300,{});assert.equal(trial.snapshot().status,'failed');assert.equal(coach(trial.snapshot()),null);console.log('idle rejected',chapter,trial.snapshot().resolution);
}

// Rounded 4.800 snapshot may be pre-event; absent units and unrelated or
// partial damage records never imply a successful assignment.
for(const role of roles){
 const trial=createTrial(late,{role,chapter:'boom',seed:3});trial.start();
 const initial=trial.snapshot();
 for(const time of [4,4.019,4.043,4.799,4.8,5,12,22.9]){
  assert.equal(coach({...initial,time,units:[],logs:[]}).id,'boom-kb');
  assert.equal(coach({...initial,time,units:[],logs:[{type:'damage',time:5,text:'紫球 BC・1 · 9 傷害'}]}).id,'boom-kb');
 }
 if(role==='MT'){
  assert.equal(coach({...initial,time:8,units:[{id:'purpleAD0',x:-48,y:-43}],logs:[]}).id,'boom-kb');
  assert.equal(coach({...initial,time:8,units:[{id:'purpleAD0',x:-48,y:-43}],logs:[{type:'damage',time:7,text:'Purple orb AB・1 · 13 damage'}]}).id,'boom-kb');
 }
 assert.equal(coach({...initial,status:'failed',time:22,units:[]}),null);
}
console.log('PASS role-assigned completion evidence, one completion transition per successful run, pre-spawn/partial/failed rejection');

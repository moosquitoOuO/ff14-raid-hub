import assert from 'node:assert/strict';
import test from 'node:test';
import phase from '../../src/content/raids/uwu/p3-titan/simulator/phase.js';
import {createTrial} from '../../src/content/raids/uwu/realtime/engine.js';
import coach from '../../public/workshop/uwu-p3-3d/coach.mjs';

const roles=['MT','ST','H1','H2','D1','D2','D3','D4'];
function run(role,seed,chapter='gaol'){
 const t=createTrial(phase,{role,chapter,seed});t.start();
 const visited=new Set();let dest;
 for(let i=0;i<8000;i++){
  const s=t.snapshot();
  if(s.status!=='running')return {s,visited};
  const hint=coach(s);
  if(hint&&!visited.has(hint.id)){
   const before=JSON.stringify(s);
   assert.deepEqual(coach(s),hint,'stable same-state cue');
   assert.equal(JSON.stringify(s),before,'coach does not mutate snapshot');
   visited.add(hint.id);dest=hint.marker;
   if(dest)assert.ok(Math.hypot(dest.x,dest.y)<=s.radius,'marker within arena');
   if(hint.id==='fan1')t.action('utility');
   if(hint.id==='raise')t.action('interact');
   if(hint.id==='guard'||hint.id.startsWith('guardMT')||hint.id.startsWith('guardST'))t.action('guard');
   if(hint.id==='break')t.action('hit');
  }
  const v=dest?{x:dest.x-s.player.x,y:dest.y-s.player.y}:{x:0,y:0};
  let dt=.02;
  const len=Math.hypot(v.x,v.y);
  if(len>0&&len<29*dt){t.advance(len/29,v);t.advance(dt-len/29,{x:0,y:0});}
  else t.advance(dt,v);
  if(hint?.id==='break'&&s.time%1<.021)t.action('hit');
 }
 throw new Error('test timeout');
}

test('Gaol teaching starts without exposing the gap; exact rotation and role marker revealed by fall of boulders',()=>{
 for(const seed of [0,1,8,9,16,17,24,25]){
  const t=createTrial(phase,{role:'H2',chapter:'gaol',seed});t.start();
  const start=t.snapshot(),a=coach(start);
  assert.equal(a.id,'rocks');
  const yaw=((seed>>>3)&3)*Math.PI/2;
  const rotate=(x,y)=>({x:Math.round(Math.cos(yaw))*x-Math.round(Math.sin(yaw))*y,y:Math.round(Math.sin(yaw))*x+Math.round(Math.cos(yaw))*y});
  assert.deepEqual(a.marker,{...rotate(0,-34),r:3});
  t.advance(2.32,{x:a.marker.x-start.player.x,y:a.marker.y-start.player.y});
  const s=t.snapshot(),b=coach(s);
  assert.equal(s.units.filter(u=>/^rock[0-4]$/.test(u.id)).length,5);
  assert.equal(b.id,'gap');
  assert.deepEqual(b.marker,{...rotate((seed&1?-1:1)*3.9,-38),r:1.5});
 }
});
test('Actual engine: gaol tutorial movement, role actions and timed decisions can clear the checkpoint',()=>{
 for(const role of roles)for(const seed of [0,1,8,9,16,17,24,25]){
  const {s,visited}=run(role,seed);
  assert.equal(s.status,'cleared',role+' seed '+seed+' '+s.resolution+' @'+s.time+' '+JSON.stringify([...visited]));
 }
});
test('Actual engine: full teaching path and post-awakening checkpoint',()=>{
 for(const role of roles)for(const seed of [0,1,8,9,16,17,24,25])for(const chapter of ['all','woken']){
  const {s,visited}=run(role,seed,chapter);
  assert.equal(s.status,'cleared',role+' '+seed+' '+chapter+' '+s.resolution+' @'+s.time+' '+JSON.stringify([...visited]));
 }
});

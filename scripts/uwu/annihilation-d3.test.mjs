import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrial} from '../../src/content/raids/uwu/realtime/engine.js';
import late from '../../src/content/raids/uwu/p5-ultima-late/simulator/phase.js';
import coach from '../../public/workshop/uwu-p5-3d/coach.mjs';

const route=t=>t<1.9?[-28,-46]:t<4.25?[27,-46]:t<6.15?[-28,-46]:t<9.05?[-10,3]:t<11.4?[63,17]:t<13.4?[64,-67]:[0,-90];
function moveTo(trial,target,seconds){
 for(let t=0;t<seconds-1e-7&&trial.snapshot().status==='running';){
  const dt=Math.min(.02,seconds-t),p=trial.data().player,dx=target[0]-p.x,dy=target[1]-p.y,d=Math.hypot(dx,dy);
  const speed=trial.data().buffs.get('sprint')>trial.data().time?43:29, v=Math.min(1,d/(speed*dt));
  trial.advance(dt,d?{x:dx/d*v,y:dy/d*v}:{});
  t+=dt;
 }
}
function runTo(trial,t,target){
 const dt=t-trial.data().time;
 if(dt>1e-7)moveTo(trial,target,dt);
}
for(const seed of [0,2,4,6,1302,2584])test('D3 three bait positions, actual tether, east detour and north marker 2 '+seed,()=>{
 const trial=createTrial(late,{role:'D3',chapter:'ann',seed});trial.start();
 let s=trial.snapshot();
 assert.equal(s.player.x,-28);assert.equal(s.player.y,-46);
 assert.deepEqual(s.units.filter(u=>u.waymark).map(u=>[u.label,u.x,u.y]),[['A',0,-36],['B',36,0],['C',0,36],['D',-36,0],['1',0,0],['2',0,-92],['3',65,-63]]);
 assert.ok(!s.units.some(u=>u.tetherTo)); assert.equal(coach(s).id,'ann-start');
 runTo(trial,1.9,route(1)); s=trial.snapshot();
 assert.equal(s.activeDangers.find(h=>h.label==='第一輪重量').shape.x,-28);
 runTo(trial,4.25,route(2));s=trial.snapshot();
 assert.ok(s.player.x>24); assert.ok(s.activeDangers.find(h=>h.label==='第二輪重量').shape.x>24);
 runTo(trial,5.95,route(4.5));s=trial.snapshot();
 assert.equal(s.status,'running'); assert.ok(s.player.x < -18);assert.ok(!s.units.some(u=>u.tetherTo));
 runTo(trial,6.15,route(5));s=trial.snapshot();
 assert.equal(coach(s).id,'ann-d3-retreat');const h=s.activeDangers.find(h=>h.label==='第三輪重量');
 assert.ok(h.shape.x < -20);assert.ok(!s.units.some(u=>u.tetherTo));
 runTo(trial,7.9,route(7));s=trial.snapshot();assert.ok(s.player.y>-15);assert.ok(s.units.some(u=>u.id==='line1'&&u.tetherTo==='D3'&&u.x===0&&u.y===86));
 runTo(trial,9.05,route(8));s=trial.snapshot();assert.equal(s.status,'running');assert.ok(!s.units.some(u=>u.tetherTo));assert.ok(s.activeDangers.some(h=>h.label==='第三輪重量'));assert.ok(s.logs.some(l=>JSON.stringify(l).includes('低氣壓已解除')));assert.ok(s.player.hp<100);assert.equal(trial.data().buffs.get('低氣壓'),trial.data().time);trial.action('sprint');
 runTo(trial,9.95,route(10));assert.ok(!trial.snapshot().activeDangers.some(h=>h.label==='第三輪重量'));runTo(trial,11.4,route(10));s=trial.snapshot();assert.ok(s.player.x>55&&s.player.y>10);
 runTo(trial,13.4,route(12));s=trial.snapshot();assert.ok(s.player.x>58&&s.player.y<-59);
 runTo(trial,18.29,route(16));s=trial.snapshot();assert.equal(s.status,'running');assert.ok(Math.hypot(s.player.x,s.player.y+92)<7);assert.ok(!s.units.some(u=>u.tetherTo));
});
test('D3 leaving before stack fails; third weight still resolves after split',()=>{
 const early=createTrial(late,{role:'D3',chapter:'ann',seed:0});early.start();
 runTo(early,1.9,route(1));runTo(early,4.25,route(2));runTo(early,6,[0,20]);assert.equal(early.snapshot().status,'failed');assert.match(early.snapshot().resolution,/火球分攤/);
 const stationary=createTrial(late,{role:'D3',chapter:'ann',seed:0});stationary.start();
 runTo(stationary,1.9,route(1));runTo(stationary,4.25,route(2));runTo(stationary,6.15,route(5));runTo(stationary,10,[-28,-46]);assert.equal(stationary.snapshot().status,'failed');assert.match(stationary.snapshot().resolution,/中高壓/);
});

test('D3 inner-east shortcut is caught by the green blast',()=>{ const trial=createTrial(late,{role:'D3',chapter:'ann',seed:0});trial.start();runTo(trial,1.9,route(1));runTo(trial,4.25,route(2));runTo(trial,6.15,route(5));runTo(trial,9.05,route(8));runTo(trial,13.4,[35,-12]);assert.equal(trial.snapshot().status,'failed');assert.match(trial.snapshot().resolution,/綠球/); });

test('MT dodge feather and intercept the second orb after the first; no forced premature contact',()=>{ const trial=createTrial(late,{role:'MT',chapter:'ann',seed:0});trial.start();runTo(trial,1.9,route(1));runTo(trial,4.25,route(2));runTo(trial,6.15,route(5));runTo(trial,11.05,[25,-37]);assert.ok(!trial.snapshot().units.some(u=>u.id==='green1'));runTo(trial,13.4,[0,-58]);assert.equal(trial.snapshot().status,'running');runTo(trial,14.4,[31,-40]);assert.ok(trial.snapshot().units.some(u=>u.id==='green2'));trial.action('guard');runTo(trial,16.75,[31,-40]);assert.equal(trial.snapshot().status,'running');assert.ok(!trial.snapshot().units.some(u=>u.id==='green2'));runTo(trial,18.2,[0,-90]);assert.equal(trial.snapshot().status,'running');assert.ok(trial.snapshot().player.hp>0); });

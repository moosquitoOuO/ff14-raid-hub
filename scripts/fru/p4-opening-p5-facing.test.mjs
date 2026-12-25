import test from 'node:test';
import assert from 'node:assert/strict';
import {getPhases} from '../../src/content/raids/fru/realtime/phases.mjs';
import {roles,resolve} from '../../src/content/raids/fru/realtime/rules.mjs';
import {visibleFrame} from '../../public/workshop/fru-shared/arena.mjs';
const clone=structuredClone, dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
test('P4 supports both source spawn sides, two corresponding inner markers, fixed true north fragment and reachable opening',()=>{
 const counts={};
 for(let seed=1;seed<=32;seed++){
  const phase=getPhases(seed).find(p=>p.id==='p4'),[bait,dodge]=phase.steps;
  assert.equal(bait.cueTeachOnly,true);assert.equal(dodge.cueTeachOnly,true);
  assert.equal(bait.nameLive,"聖光護甲");assert.equal(dodge.nameLive,"天光輪迴");
  const side=Math.sign(bait.props[1].y);counts[side]=(counts[side]||0)+1;
  assert.deepEqual([bait.props[0].x,bait.props[0].y],[0,-18.5]);
  assert.deepEqual([bait.props[1].x,bait.props[1].y],[0,side*10]);
  assert.deepEqual(dodge.props[1].to,[0,0]);
  const pos=clone(bait.initial),mem={};
  for(const k of roles){
   assert.ok(dist(bait.targets[k],[Math.sign(bait.targets[k][0])*7.071,side*7.071])<1.1);
   assert.ok(dist(pos[k],bait.targets[k])<bait.sec*6.4);
   assert.ok(dist(bait.targets[k],dodge.targets[k])<dodge.sec*6.4);
   assert.ok(Math.hypot(...dodge.targets[k])<20);
  }
  assert.deepEqual(resolve(bait,clone(bait.targets),mem),[]);
  assert.deepEqual(resolve(dodge,clone(dodge.targets),mem),[]);
  const bad=clone(dodge.targets);bad.D1=mem.p4Rhai.D1;
  assert.ok(resolve(dodge,bad,mem).some(e=>e.who==='D1'));
  assert.equal(Math.sign(dodge.targets.MT[1]),-side);
  const visible=visibleFrame({phase,step:bait,pos,mem,t:0,state:'running',hero:'MT'});
  assert.deepEqual(visible.props.map(p=>[p.x,p.y]),[[0,-18.5],[0,side*10]]);
 }
 assert.ok(counts['-1']>=2&&counts['1']>=2);
});
test('P5 Paradise Regained opening resets Pandora to true north, tower one and first wing do not leak',()=>{
 for(let seed=1;seed<=12;seed++){
  const phase=getPhases(seed).find(p=>p.id==='p5');
  const steps=phase.steps.filter(s=>s.name.includes('覆樂園')&&s.name.includes('讀條'));
  assert.equal(steps.length,2);
  for(const step of steps){
   const frame=visibleFrame({phase,step,pos:step.targets,mem:{},t:step.sec/2,state:'running',hero:'MT'});
   assert.deepEqual(frame.boss.p,[0,0]);assert.equal(frame.boss.facing,-Math.PI/2);assert.equal(frame.boss.wingCue,undefined);assert.equal(frame.props.length,0);
  }
 }
});

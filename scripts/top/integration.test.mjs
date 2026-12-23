import test from 'node:test';
import assert from 'node:assert/strict';
import {getPhases} from '../../src/content/raids/top/realtime/phases.mjs';
import {roles,resolve,hit} from '../../src/content/raids/top/realtime/rules.mjs';
test('all seeds expose all phase and checkpoint IDs, valid positions and positive clocks',()=>{
 for(let i=1;i<=128;i++){
  const phases=getPhases(i);
  assert.deepEqual(phases.map(x=>x.id),['p1','p2','p3','p4','p5','p6']);
  for(const p of phases){
   assert(p.steps.length&&p.checkpoints.length,p.id);
   for(const c of p.checkpoints){const opening=p.steps[c.index],initial=opening.initial;assert(initial,p.id+' '+c.name);for(const k of roles){const xy=initial[k];assert(xy?.length===2&&xy.every(Number.isFinite),p.id+' '+c.name+' missing initial '+k);assert((opening.arenaShape==='square'?Math.max(...xy.map(Math.abs)):Math.hypot(...xy))<=opening.arenaRadius+.001,p.id+' '+c.name+' initial outside '+k);}}
   for(const s of p.steps){
    assert(s.sec>0&&Number.isFinite(s.sec),p.id+' '+s.name);
    for(const k of roles){
     const xy=s.targets[k];assert(xy.length===2&&xy.every(Number.isFinite));
     assert((s.arenaShape==='square'?Math.max(...xy.map(Math.abs)):Math.hypot(...xy))<=s.arenaRadius+.001,p.id+' '+s.name+' '+k+' outside');
    }
   }
  }
 }
});
test('same seed is reproducible and different seed changes encounters',()=>{
 const snap=seed=>JSON.stringify(getPhases(seed),(_,v)=>typeof v==='function'?undefined:v);
 assert.equal(snap('123'),snap('123'));assert.notEqual(snap('123'),snap('456'));
});
test('movement paths judged by actual shapes, dynamic hazards and border',()=>{
 const pos=Object.fromEntries(roles.map(k=>[k,[0,0]]));pos.D1=[20.1,0];
 assert(resolve({arenaRadius:20},pos,{}).some(e=>e.who==='D1'));
 pos.D1=[10,0];assert(resolve({sec:3,hazardsAt:()=>[{kind:'circle',x:10,y:0,r:2}]},pos,{}).some(e=>e.who==='D1'));
 pos.D1=[13,0];assert(!resolve({sec:3,hazardsAt:()=>[{kind:'circle',x:10,y:0,r:2}]},pos,{}).some(e=>e.who==='D1'));
 assert.equal(hit({kind:'donut',x:0,y:0,r:20,inner:6},[0,0]),false);
});

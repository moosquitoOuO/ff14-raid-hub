import assert from 'node:assert/strict';
import {test} from 'node:test';
import {moonlight} from '../../src/content/raids/m8s/realtime/moonlight.mjs';
import {resolve,rng,roles} from '../../src/content/raids/m8s/realtime/rules.mjs';

test('Moonlight: four tells and separate hit packets; reachable paths across seeds',()=>{
 const seen=new Set();
 for(let i=0;i<500;i++){
  const steps=moonlight(rng(i));
  let pos=Object.fromEntries(roles.map(k=>[k,[0,0]]));
  const casts=steps.filter(s=>s.hazards);
  assert.equal(casts.length,4);
  seen.add(casts.map(s=>s.props[0].label).join('|'));
  assert.deepEqual(casts.map(s=>s.sec),[1.4,2,2,2]);
  for(const s of steps){
   for(const k of roles){
    if(!s.targets?.[k])continue;
    assert(Math.hypot(...s.targets[k])<=12);
    const d=pos[k].map((x,j)=>s.targets[k][j]-x);
    const r=Math.min(1,(s.sec*(k==='MT'?6.4:6.8))/(Math.hypot(...d)||1));
    pos[k]=pos[k].map((x,j)=>x+d[j]*r);
   }
   assert.deepEqual(resolve(s,pos,{}),[],i+' '+s.name);
   if(s.hazards)for(const k of roles){
    const h=s.hazards[0];
    assert(resolve(s,{...pos,[k]:[h.x,h.y]},{}).some(e=>e.who===k));
   }
   if(s.marks&&s.checks){
    const k=s.marks[0],other=s.marks[1];
    assert(resolve(s,{...pos,[k]:pos[other]},{}).some(e=>e.who===k));
   }
  }
 }
 assert(seen.size>=50,'must cover direction, start and independent tells');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {getPhases} from '../../src/content/raids/fru/realtime/phases.mjs';
import {roles,resolve} from '../../src/content/raids/fru/realtime/rules.mjs';
const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const copy=x=>structuredClone(x);
test('P3 hourglass tells reveal only at 11/21/31s, rotate in both directions and resolve exact ten pulses each',()=>{
 let shots=0,cues=0;const spins=new Set();
 for(let seed=1;seed<=16;seed++){
  const phase=getPhases(seed).find(p=>p.id==='p3'),steps=phase.steps.slice(1,30);
  const mem={facing:Object.fromEntries(roles.map(k=>[k,0])),action:{}};
  let start=0;const seen=new Map(),first=new Map();const key=p=>[p.x,p.y].map(v=>Math.round(v*1e5)).join(':');
  for(const s of steps){
   const end=start+s.sec;
   for(let t=0;t<s.sec;t+=.25){
    const now=start+t,props=s.propsAt?.(mem,s,t,s.targets)||[],rot=props.filter(p=>p.rotationCue);
    const expected=now>=11&&now<16?3:now>=21&&now<26?3:now>=31&&now<36?2:0;
    assert.equal(rot.length,expected,`seed ${seed}, time ${now}`);
    for(const p of rot){
     const {spin,angle}=p.rotationCue;assert([1,-1].includes(spin));spins.add(spin);
     const k=key(p);const prev=seen.get(k);
     if(prev){assert.equal(prev.spin,spin);assert(Math.abs(angle-prev.angle-spin*Math.PI*1.25*(now-prev.now))<1e-8);}
     seen.set(k,{spin,angle,now});cues++;
    }
   }
   const pos=copy(s.targets);resolve(s,pos,mem);
   for(const h of mem.resolvedShapes.filter(p=>p.relativityBeam)){
    const origin=[h.x-Math.cos(h.a)*h.w/2,h.y-Math.sin(h.a)*h.w/2],k=key({x:origin[0],y:origin[1]}),cue=seen.get(k);
    assert(cue,'laser origin must be a previously indicated hourglass');assert.equal(h.h,5);
    const prior=first.get(k);
    if(prior){assert.equal(h.w,50);assert(Math.abs(angleDiff(h.a,prior.a)-cue.spin*Math.PI/12)<1e-8);assert.equal(end-prior.end,prior.count===1?2:1);first.set(k,{a:h.a,count:prior.count+1,end});}
    else{assert.equal(h.w,60);first.set(k,{a:h.a,count:1,end});}
    shots++;
   }
   start=end;
  }
  assert.equal(first.size,8);for(const p of first.values())assert.equal(p.count,10);
 }
 assert.equal(shots,16*8*10);assert.equal(spins.size,2);assert(cues>0);
 console.log({shots,cues,spins:[...spins]});
});

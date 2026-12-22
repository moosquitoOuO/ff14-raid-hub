import {test} from 'node:test';
import assert from 'node:assert/strict';
import {zoo} from '../../src/content/raids/m6s/realtime/zoo.mjs';
import {roles,dist,resolve} from '../../src/content/raids/m6s/realtime/rules.mjs';
export function nominal(seed,hero){
 const waves=zoo(x=>seed%x);let pos=structuredClone(waves[0][1][0].initial),mem={hero,resolvedShapes:[]};
 let out=[];
 for(let w=0;w<4;w++){
  const s=waves[w][1][0],dt=1/120;
  for(let t=dt;t<=s.sec;t+=dt){
   for(const k of roles){
    if(s.isHeld(k,mem))continue;const a=pos[k],b=s.targetAt(k,t,pos,mem),d=dist(a,b);
    if(d>.01)pos[k]=a.map((x,i)=>x+(b[i]-x)*Math.min(1,(k===hero?6.4:6.8)*dt/d));
   }
   s.update({t,dt,pos,mem});
   const foreign=mem.zoo.actors.some(a=>a.alive&&a.kind==='fish'&&!a.tether&&a.owner!==hero);
   const own=mem.zoo.actors.some(a=>a.alive&&a.kind==='fish'&&!a.tether&&a.owner===hero);
   if(!foreign||own)s.input('attack',pos,mem,hero);
   const h=mem.zoo.actors.find(a=>a.kind==='horse'&&a.alive),order=w===2?['MT','D1','D2']:['ST','MT','D1'];
   if(h&&order[h.stuns]===hero&&mem.zoo.age>=h.spawn+5.8+h.stuns*4.1)s.input('stun',pos,mem,hero);
   for(const e of mem.zoo.events)out.push([w+1,t,e.who,e.msg]);
   mem.zoo.events=[];
  }
  for(const e of resolve(s,pos,mem,{},{}))out.push([w+1,s.sec,e.who,e.msg]);
 }
 return out;
}

test('all 8 roles can complete all 4 waves on the live engine across four seeds with no party faults',()=>{
 for(let seed=0;seed<4;seed++)for(const hero of roles){
  assert.deepEqual(nominal(seed,hero),[],'Nominal full run seed '+seed+' role '+hero);
 }
});
test('intermediate and final Ready Ore Not cannot clear while required enemies survive',()=>{
 const wave3=zoo(()=>0)[2][1][0],wave4=zoo(()=>0)[3][1][0],pos=structuredClone(wave3.initial);
 const mem={hero:'H2',resolvedShapes:[]};
 wave3.update({t:1/120,dt:1/120,pos,mem});
 mem.zoo.actors.push({alive:true,kind:'squirrel',owner:'MT',p:[0,0],hp:20});
 wave3.update({t:27,dt:1/120,pos,mem});
 assert.ok(mem.zoo.events.some(a=>a.msg.includes('松鼠活著')));
 assert.ok(resolve(wave4,pos,mem,{},{}).some(a=>a.msg.includes('最終原石前仍有小怪')));
});

test('all seven cat jumps snapshot actual current player position; seventh alone casts AoE',async()=>{
 const {catJump,newZoo}=await import('../../src/content/raids/m6s/realtime/zoo.mjs');
 const z=newZoo(1),targets=new Set();
 for(let seed=0;seed<100;seed++){
   const cat={id:'cat1',p:[0,0]};
   for(let i=1;i<=7;i++){
     const pos=Object.fromEntries(roles.map((k,j)=>[k,[j*2-7,i*2-8]]));cat.jumps=i;
     catJump(z,cat,pos,seed);targets.add(cat.lastJumpTarget);
     assert.deepEqual(cat.p,pos[cat.lastJumpTarget]);assert.notEqual(cat.p,pos[cat.lastJumpTarget]);
     pos[cat.lastJumpTarget][0]+=50;assert.notEqual(cat.p[0],pos[cat.lastJumpTarget][0]);
     assert.equal(cat.hitAt!==undefined,i===7);
   }
 }
 assert.deepEqual([...targets].sort(),[...roles].sort());
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getPhases} from '../../src/content/raids/m6s/realtime/phases.mjs';
import {obj,roles,resolve,dist,visibleRoleStatus} from '../../src/content/raids/m6s/realtime/rules.mjs';
import {tbs,drawingDeck,wings} from '../../src/content/raids/m6s/realtime/canvas.mjs';

test('same seed produces the same five phases; every checkpoint references a valid step',()=>{
 const snapshot=p=>p.map(x=>x.steps.map(s=>[s.name,s.marks,s.hazards,s.targets]));
 assert.deepEqual(snapshot(getPhases('raid')),snapshot(getPhases('raid')));
 for(let i=0;i<30;i++){
  const p=getPhases(i);
  assert.deepEqual(p.map(x=>x.id),['p1','p2','p3','p4','p5']);
  for(const phase of p)for(const c of phase.checkpoints){assert.ok(phase.steps[c.index]);assert.ok(phase.steps[c.index].sec>0);}
 }
});
test('Color Riot selects the closest and farthest actual players, enforces color change',()=>{
 const s=tbs('暖'),p=structuredClone(s.targets),mem={resolvedShapes:[]};
 assert.deepEqual(resolve(s,p,mem,{},{}),[]);
 assert.deepEqual([mem.MT,mem.ST],['暖','冷']);
 assert.equal(resolve(s,p,mem,{},{}).filter(f=>f.msg.includes('同色')).length,2);
 p.D1=[0,2.9];assert.ok(resolve(s,p,{resolvedShapes:[]},{},{}).some(f=>f.who==='D1'&&f.msg.includes('誤誘導')));
});
test('drawings use actual AoEs and 6m assigned stacks, not proximity to a solution point',()=>{
 for(let i=0;i<drawingDeck.length;i++)for(let type=0;type<2;type++){
  let n=0;const steps=wings(()=>n++===0?i:type),s=steps[2];
  assert.equal(steps[1].flight,34);
  assert.deepEqual(resolve(s,structuredClone(s.targets),{resolvedShapes:[]},{},{}),[]);
  const p=structuredClone(s.targets);p.D4=[20.2,20.2];
  assert.ok(resolve(s,p,{resolvedShapes:[]},{},{}).some(f=>f.who==='D4'));
 }
});
test('bomb assignment follows actual aim: reversed direction fails while facing into the sand passes',()=>{
 for(let i=0;i<12;i++){
  const phase=getPhases(i)[1],s=phase.steps.at(-4),last=phase.steps.at(-3);
  const hero=s.marks[0],p=structuredClone(s.targets),h=s.area[0],q=[h.x-p[hero][0],h.y-p[hero][1]],n=Math.hypot(...q),fac=obj(()=>q.map(x=>x/n));
  const mem={resolvedShapes:[],hero};
  assert.deepEqual(resolve(s,p,mem,fac,{}),[]);
  assert.deepEqual(resolve(last,structuredClone(last.targets),mem,fac,{}),[]);
  fac[hero]=fac[hero].map(x=>-x);resolve(s,p,mem,fac,{});
  assert.ok(resolve(last,structuredClone(last.targets),mem,fac,{}).some(a=>a.who===hero));
 }
});

test('four cactus layouts contain six real pulses and AI can reach a safe point at 6.8m/s',async()=>{
 const {cactusLayouts}=await import('../../src/content/raids/m6s/realtime/cactus.mjs');
 const {desert}=await import('../../src/content/raids/m6s/realtime/sand.mjs');
 for(let i=0;i<4;i++){
  assert.equal(cactusLayouts[i].length,6);
  let n=0;const [,steps]=desert(max=>n++===3?i:0)[0];
  const waves=steps.slice(1,7);let prior=[0,-16];
  for(const s of waves){
   assert.equal(s.hazards.length,5);
   assert.ok(s.hazards.every(h=>h.r===10&&dist([h.x,h.y],s.targets.MT)>10));
   assert.ok(dist(prior,s.targets.MT)<s.sec*6.8);prior=s.targets.MT;
  }
 }
});

test('sticky mousse all 15 pairs yield two separate four-person stacks',async()=>{
 const {sticky}=await import('../../src/content/raids/m6s/realtime/canvas.mjs');
 for(let a=0;a<6;a++)for(let b=0;b<5;b++){
  let n=0;const [first,second]=sticky(()=>n++===0?a:b);
  assert.equal(new Set(first.marks).size,2);
  assert.deepEqual(resolve(first,first.targets,{resolvedShapes:[]},{},{}),[]);
  assert.deepEqual(resolve(second,second.targets,{resolvedShapes:[]},{},{}),[]);
 }
});

test('river and lava sample plans satisfy geometry; unoccupied tower fails',async()=>{
 const {river}=await import('../../src/content/raids/m6s/realtime/river.mjs');
 const {rng}=await import('../../src/content/raids/m6s/realtime/rules.mjs');
 for(let i=0;i<12;i++)for(const [,steps] of river(rng(String(i)))){
  let pos=obj(()=>[0,0]),mem={resolvedShapes:[]};
  for(const s of steps){
   if(s.targets)pos=structuredClone(s.targets);
   if(s.flight)pos=obj(k=>pos[k].map((x,j)=>x+s.flyDirs[k][j]*s.flight));
   mem.resolvedShapes=[];
   assert.deepEqual(resolve(s,pos,mem,{},{}),[],s.name+' seed '+i);
   if(s.name.includes('一人一座塔')){
    const wrong={...pos,MT:pos.ST};
    assert.ok(resolve(s,wrong,{resolvedShapes:[]},{},{}).some(f=>f.msg.includes('塔')));
   }
  }
 }
});

test('fish spray and pool use two different snapshots and collision radii',async()=>{
 const {newZoo,fishSnapshot,fishDrop}=await import('../../src/content/raids/m6s/realtime/zoo.mjs');
 const z=newZoo(2),fish={tether:'H2'},first=obj(()=>[19,19]),later=structuredClone(first);
 first.H2=[10,-10];first.MT=[10,-2.1];
 z.age=12;fishSnapshot(z,fish,first);
 assert.equal(z.flashes[0].r,8);
 assert.ok(z.events.some(x=>x.who==='MT'&&x.msg.includes('易傷')));
 assert.equal(z.vuln.MT,20);assert.equal(fish.drop,14);
 assert.equal(z.waters.length,0);
 later.H2=[10,-17];z.age=14;fishDrop(z,fish,later);
 assert.equal(z.waters[0].r,9);
 assert.ok(dist([10,-8.5],[z.waters[0].x,z.waters[0].y])<z.waters[0].r);
 assert.deepEqual([z.waters[0].x,z.waters[0].y],[10,-17]);
});
test('cat bite uses actual 6m overlap and three complete misses trigger enrage',async()=>{
 const {newZoo,catHit}=await import('../../src/content/raids/m6s/realtime/zoo.mjs');
 const z=newZoo(1),a={p:[0,0],misses:0},pos=obj(()=>[12,12]);pos.H1=[0,5.9];
 catHit(z,a,pos);
 assert.ok(z.events.some(e=>e.who==='H1'&&e.msg.includes('HP 上限')));
 assert.equal(z.catDebuff.H1,30);assert.equal(a.misses,0);
 pos.H1=[0,6.1];
 for(let i=0;i<3;i++)catHit(z,a,pos);
 assert.equal(a.misses,3);assert.equal(a.enrage,3);
});
test('fourth wave spawns both fish and the horse on the same real-time clock',async()=>{
 const {zoo}=await import('../../src/content/raids/m6s/realtime/zoo.mjs');
 const s=zoo(()=>0)[3][1][0];
 const pos=obj(()=>[0,0]);pos.D3=[-15,0];pos.D4=[15,0];pos.H1=[17,17];
 const mem={hero:'D4'},dt=1/120;
 for(let i=1;i<=12/dt;i++){
   s.update({t:i*dt,dt,pos,mem});
   if(i===2){s.input('attack',pos,mem,'D4');s.input('attack',pos,mem,'H2');}
 }
 const animals=mem.zoo.actors;
 assert.equal(animals.find(a=>a.id==='eastFish').tether,'D4');
 assert.equal(animals.find(a=>a.id==='westFish').tether,'D3');
 assert.ok(animals.some(a=>a.kind==='horse'&&a.root));
 assert.ok(mem.zoo.waters.length>=2);
 assert.ok(animals.some(a=>a.kind==='cat'));
});

test('central sand has nine physical cactus circles and the full three-second countdown is fatal',async()=>{
 const {desert}=await import('../../src/content/raids/m6s/realtime/sand.mjs');
 for(let slot=0;slot<4;slot++){
  let i=0;
  const [heat,plants,preSink,sink]=desert(max=>i++===4?slot%max:0)[2][1];
  assert.equal(plants.hazards.length,9);assert.ok(plants.hazards.every(h=>h.r===10));
  assert.equal(plants.sec,.8);assert.equal(preSink.sec,.46);assert.equal(preSink.quicksand,undefined);assert.ok(sink.quicksand([0,0]));
  assert.deepEqual(resolve(plants,plants.targets,{resolvedShapes:[]},{},{}),[]);
  const lost={};for(let t=0;t<360;t++)lost.D1=(lost.D1||0)+1/120;
  const result=resolve(sink,{...sink.targets,D1:[0,0]},{resolvedShapes:[]},{},lost);
  assert.ok(result.some(a=>a.who==='D1'&&a.msg.includes('流沙')));
 }
});

test('ordinary bombs stay where deposited while players move and only N/S with either wing group can roll',async()=>{
 const {desert}=await import('../../src/content/raids/m6s/realtime/sand.mjs');
 const {rng}=await import('../../src/content/raids/m6s/realtime/rules.mjs');
 const combos=new Set();
 for(let i=0;i<20;i++){
  const [cast,exit,blast]=desert(rng(String(i)))[3][1];
  assert.equal(exit.sec,2.5);assert.equal(exit.quicksand,undefined);assert.equal(typeof blast.quicksand,'function');
  const sand=cast.area[0];assert.equal(Math.abs(sand.x),0);assert.ok(Math.abs(sand.y)===20);
  const wing=cast.marks,mem={hero:wing[0],resolvedShapes:[]};
  combos.add(sand.y+':'+(wing[0][0]==='D'?'DPS':'TH'));
  const pos=structuredClone(cast.targets),facing=obj(()=>[0,Math.sign(sand.y)]);
  assert.deepEqual(resolve(cast,pos,mem,facing,{}),[]);
  for(const k of roles)for(let j=0;j<2;j++)pos[k][j]=exit.targets[k][j];
  assert.deepEqual(resolve(exit,pos,mem,facing,{}),[]);
  assert.deepEqual(resolve(blast,pos,mem,facing,{}),[]);
  assert.equal(mem.resolvedShapes.filter(h=>h.r===15).length,0);
 }
 assert.equal(combos.size,4);
});

test('heavy heat split has a 5m radius rather than 6m',async()=>{
 const {desert}=await import('../../src/content/raids/m6s/realtime/sand.mjs');
 const step=desert(()=>0)[0][1].at(-1),mem={resolvedShapes:[]};
 assert.deepEqual(resolve(step,step.targets,mem,{},{}),[]);
 assert.deepEqual(mem.resolvedShapes.map(h=>h.r),[15,15,5]);
});


test('a wrong-facing wing bomb erupts at its retained position against party members only within 15m',async()=>{
 const {desert}=await import('../../src/content/raids/m6s/realtime/sand.mjs');
 const [cast,pre,blast]=desert(()=>0)[3][1],hero=cast.marks.find(k=>k==='MT')||cast.marks[0];
 const mem={hero,resolvedShapes:[]},pos=structuredClone(cast.targets);
 const north=Math.sign(cast.area[0].y),facing=obj(()=>[0,north]);
 facing[hero]=[0,-north];
 resolve(cast,pos,mem,facing,{});
 assert.ok(resolve(pre,pre.targets,mem,facing,{}).some(e=>e.who===hero&&e.msg.includes('未進流沙')));
 const [[owner,at]]=mem.unabsorbed;
 assert.equal(mem.unabsorbed.length,1);assert.equal(owner,hero);
 const near=roles.find(k=>k!==hero),other=roles.find(k=>k!==hero&&k!==near);
 const actual=obj(()=>[0,-19]);actual[near]=[at[0],at[1]-north*14.9];actual[other]=[at[0],at[1]+north*15.1];
 mem.resolvedShapes=[];
 const result=resolve(blast,actual,mem,facing,{});
 assert.deepEqual(mem.resolvedShapes.map(h=>h.r),[15]);
 assert.ok(result.some(e=>e.who===near&&e.msg.includes('波及')));
 assert.ok(!result.some(e=>e.who===other&&e.msg.includes('波及')));
});

test('MMW flight formation stays inner/outer and left/right for all drawings, both four-shot targets and two-shot stacks',async()=>{
 const {pairs,groups}=await import('../../src/content/raids/m6s/realtime/rules.mjs');
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
 for(let i=0;i<drawingDeck.length;i++)for(const [mode,markDps] of [[0,0],[0,1],[1,0]]){
  const draws=[i,mode,markDps];const [setup,flight,resolveStep]=wings(()=>draws.shift());
  const facing=flight.flyDir,lateral=[-facing[1],facing[0]],goal=resolveStep.targets;
  const land=Object.fromEntries(roles.map(k=>[k,setup.targets[k].map((x,j)=>x+facing[j]*34)]));
  assert.ok(roles.every(k=>dist(land[k],goal[k])<=resolveStep.sec*6.4));
  const together=structuredClone(goal);
  assert.deepEqual(resolve(resolveStep,together,{resolvedShapes:[]},{},{}),[], 'source formation '+i+' mode '+mode);
  const swap=(a,b)=>{for(const k of a)together[k]=goal[b[0]];for(const k of b)together[k]=goal[a[0]];};
  if(mode===0){
   assert.ok(resolveStep.marks.every(k=>markDps?k.startsWith('D'):!k.startsWith('D')));
   const [inner,mt,st,outer]=pairs.map(([k])=>goal[k]);
   assert.ok(dot(inner,facing)<dot(mt,facing)&&dot(inner,facing)<dot(st,facing));
   assert.ok(dot(outer,facing)>dot(mt,facing)&&dot(outer,facing)>dot(st,facing));
   assert.ok(dot(mt,lateral)>dot(inner,lateral)&&dot(st,lateral)<dot(inner,lateral));
   swap(pairs[0],pairs[3]);
   let result=resolve(resolveStep,together,{resolvedShapes:[]},{},{});
   assert.ok(result.some(f=>f.who==='H1'&&f.msg.includes('靠場心')));
   assert.ok(result.some(f=>f.who==='H2'&&f.msg.includes('靠場外')));
   assert.ok(result.every(f=>f.msg.startsWith('MMW 站位')));
   for(const k of roles)together[k]=goal[k];
   swap(pairs[1],pairs[2]);
   result=resolve(resolveStep,together,{resolvedShapes:[]},{},{});
   assert.ok(result.some(f=>f.who==='MT'&&f.msg.includes('左側')));
   assert.ok(result.some(f=>f.who==='ST'&&f.msg.includes('右側')));
  }else{
   assert.ok(dot(goal.MT,lateral)>dot(goal.ST,lateral));
   swap(...groups);
   assert.ok(resolve(resolveStep,together,{resolvedShapes:[]},{},{}).some(f=>f.who==='MT'&&f.msg.includes('MT 組在左')));
  }
 }
});

test('all checkpoints retain expected permanent tank colors, but continuous errors are not reset',()=>{
 for(let seed=0;seed<32;seed++){
   const p=getPhases(seed);
   const first=p[0].steps.find(s=>s.expectedTint),a=first.expectedTint,b={MT:a.ST,ST:a.MT};
   const want=[[{},a,a],p[1].checkpoints.map(()=>b),[b,a,a,a,a,a,a],p[3].checkpoints.map(()=>b),[b,a,a]];
   for(let j=0;j<p.length;j++)assert.deepEqual(p[j].checkpoints.map(c=>c.initialTint),want[j]);
   for(const phase of [p[0],p[2],p[4]])for(const cp of phase.checkpoints){
     let memory={...cp.initialTint,resolvedShapes:[]},s=phase.steps.slice(cp.index).find(s=>s.expectedTint);
     if(!s)continue;
     const initial=memory.MT;
     assert.equal(initial,s.initialTint.MT);
     assert.deepEqual(resolve(s,structuredClone(s.targets),memory,{},{}),[]);
     assert.deepEqual({MT:memory.MT,ST:memory.ST},s.expectedTint);
     if(initial)assert.equal(resolve(s,structuredClone(s.targets),memory,{},{}).filter(f=>f.msg.includes('同色')).length,2);
   }
 }
});


test('M6S P4 fire strategy destinations only appear with explicit hints, while real status and cue stay available',()=>{
 const first=getPhases('246824')[3].steps[0];
 assert.equal(first.cue,'火＋箭');
 assert.equal(first.strategyStatus,true);
 assert.deepEqual(first.marks,['H1','H2']);
 for(const role of roles){
   assert.equal(visibleRoleStatus(first,role), '');
   assert.match(visibleRoleStatus(first,role,true),/^MMW：/);
   assert.equal(visibleRoleStatus(first,role,true),first.status[role]);
 }
 assert.equal(visibleRoleStatus({status:{D1:'24 秒'}},'D1'), '24 秒');
});

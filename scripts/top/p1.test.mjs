import test from 'node:test';import assert from 'node:assert/strict';
import p1,{transferLoopTethers,loopTowerSchedule} from '../../src/content/raids/top/realtime/p1.mjs';import {resolve,rng,roles,dist} from '../../src/content/raids/top/realtime/rules.mjs';
const memAt=s=>({action:Object.fromEntries((s.action?.roles||[]).map(k=>[k,s.sec-.25]))});
function runLoop(seed,hero){
 const steps=p1(rng(seed))[0].sections[0].slice(1),pos=structuredClone(steps[0].initial),m={};
 for(const s of steps){
  for(let t=1/120;t<=s.sec+1/120;t+=1/120){
   for(const k of roles){const dest=s.targetAt(k,t,pos,m),d=dist(pos[k],dest),f=d?Math.min(1,(k===hero?6.4:6.8)/120/d):0;pos[k]=pos[k].map((x,j)=>x+(dest[j]-x)*f);}
   s.tickCheck(pos,m,t,s);
   assert.equal(new Set(m.loopOwners).size,2);
   if(t+1e-6>=s.sec)break;
  }
  assert.deepEqual(resolve(s,pos,m),[],seed+':'+hero+':'+s.name);
  assert.deepEqual(s.advice?.(pos,m,s)||[],[],seed+':'+hero+':'+s.name);
  s.effects?.(pos,m,s);
 }
 assert(!m.loopOwners,'fourth blast releases lines');
}
test('P1 all eight roles, four tower rounds, four flame assignments and five tank hits across 128 seeds',()=>{
 for(let i=0;i<128;i++)for(const section of p1(rng(i))[0].sections.slice(1)){
 const m={};for(const s of section.slice(1)){m.action=memAt(s).action;const p=structuredClone(s.targets);assert.deepEqual(resolve(s,p,m),[],s.name+' seed '+i);s.effects?.(p,m,s);}
 }
 for(let i=0;i<8;i++)for(const hero of roles)runLoop(i,hero);
});
test('P1 live tether: correct interception persists after moving away, wrong player can steal, one owner cannot take both',()=>{
 const pos=Object.fromEntries(roles.map(k=>[k,[12,12]])),mem={};
 pos.MT=[0,-10];pos.ST=[10,0];pos.H1=[1,-4];pos.D1=[4,1];
 transferLoopTethers(pos,mem,['MT','ST']);assert.deepEqual(mem.loopOwners,['MT','ST']);
 pos.H1=[0,-4];transferLoopTethers(pos,mem,['MT','ST']);assert.deepEqual(mem.loopOwners,['H1','ST']);
 pos.H1=[-4,-4];transferLoopTethers(pos,mem,['MT','ST']);assert.equal(mem.loopOwners[0],'H1');
 // Holder H1 enters other segment: no dual ownership; ordinary player D1 may acquire it.
 pos.H1=[3,0];transferLoopTethers(pos,mem,['MT','ST']);assert.deepEqual(mem.loopOwners,['H1','ST']);
 pos.D1=[5,0];transferLoopTethers(pos,mem,['MT','ST']);assert.equal(mem.loopOwners[1],'D1');
 // Wrong untethered player steals first line even after the planned handoff.
 pos.D2=[1.5,0];transferLoopTethers(pos,mem,['MT','ST']);assert.equal(mem.loopOwners[0],'D2');assert.equal(new Set(mem.loopOwners).size,2);
});
test('P1 wrong tether at blast, missed tower, overlapping tether and missing tank invulnerability all fail',()=>{
 const sections=p1(rng('bad'))[0].sections;
 const grab=sections[0][1],blast=sections[0][2],m={};
 const bs=roles.filter(k=>grab.status[k].includes('接線')),ts=roles.filter(k=>grab.status[k].includes('踩塔'));
 const outsider=roles.find(k=>!ts.includes(k)&&!bs.includes(k));
 m.loopOwners=[outsider,bs[1]];assert(resolve(blast,blast.targets,m).some(e=>e.who===bs[0]));
 m.loopOwners=[...bs];const bad=structuredClone(blast.targets);bad[ts[0]]=[0,0];bad[outsider]=bad[bs[0]];const failures=resolve(blast,bad,m);assert(failures.some(e=>e.who===ts[0]));assert(failures.some(e=>e.who===outsider));
 const ending=sections[2][1];assert(resolve(ending,ending.targets,{}).some(e=>e.msg.includes('坦克無敵')));
});
test('all eight Ballistic Impact circles snapshot actual positions before first numbered missile and repeat',()=>{
 const sec=p1(rng('ballistic-review'))[0].sections[1].slice(1), m={}, p=structuredClone(sec[0].targets);
 // Actual player changes the dropped location, separate from numbered Guided Missile.
 p.H1=[-2,-9];sec[0].effects(p,m);
 assert.equal(Object.keys(m.pantoPuddles).length,8);
 const flame=sec[1],first=sec[2], h=first.hazardsAt(first.targets,m);assert.equal(first.sec,.5);assert(!flame.hazardsAt);
 assert.equal(h.length,8);assert(h.every(a=>a.r===5));
 assert(h.some(a=>a.x===-2&&a.y===-9));
 const q=structuredClone(first.targets);q.D1=[-2,-9];
 assert(resolve(first,q,m).some(e=>e.who==='D1'&&e.msg.includes('飛彈命中P')));
 for(let i=2;i<sec.length-2;i+=2){
  const s=sec[i], actual=structuredClone(s.targets);actual.D4=[4,6];s.effects(actual,m);
  const circles=sec[i+2].hazardsAt(sec[i+2].targets,m);
  assert.equal(circles.length,8);assert(circles.some(a=>a.x===4&&a.y===6));
 }
});

test('Program Loop schedule: eight distinct slots consumed once, different cardinal each round and preview comes before resolution',()=>{
 const patterns=new Set();
 for(let i=0;i<512;i++){
  const schedule=loopTowerSchedule(rng(i)),slots=schedule.flat();
  assert.equal(schedule.length,4);assert.equal(slots.length,8);
  assert.equal(new Set(slots.map(q=>q.cardinal+':'+q.offset)).size,8);
  for(const pair of schedule){assert.equal(pair.length,2);assert(pair[0].cardinal<pair[1].cardinal);}
  for(const d of [0,90,180,270])assert.deepEqual(slots.filter(q=>q.cardinal===d).map(q=>q.offset).sort((a,b)=>a-b),[-10,10]);
  patterns.add(schedule.map(pair=>pair.map(q=>q.cardinal+':'+q.offset).join('/')).join('|'));
  const steps=p1(rng(i))[0].sections[0].slice(1),seen=[];
  for(let round=0;round<4;round++){
   const s=steps[2*round+1],current=s.props.filter(q=>q.label==='塔'),preview=s.propsAt({},s,s.sec-.1).filter(q=>q.label==='下輪塔');
   assert.equal(current.length,2);seen.push(...current.map(q=>[q.x,q.y]));
   assert.equal(preview.length,round<3?2:0);
   assert.equal(s.propsAt({},s,0).filter(q=>q.label==='下輪塔').length,0);
   if(round<3){assert(preview.every(q=>q.color==='#6abbfb55'));assert.deepEqual(preview.map(q=>[q.x,q.y]),steps[2*round+3].props.filter(q=>q.label==='塔').map(q=>[q.x,q.y]));}
  }
  assert.equal(new Set(seen.map(q=>q.join(','))).size,8);
 }
 assert(patterns.size>32);
});
test('Program Loop Looper state: previously cleansed co-occupants ignored, future and missed Looper still fail',()=>{
 const steps=p1(rng(1))[0].sections[0].slice(1),first=steps[1],next=steps[3],m={};
 const holders=s=>roles.filter(k=>s.status[k].includes('接線'));
 const tower=s=>roles.filter(k=>s.status[k].includes('踩塔'));
 m.loopOwners=holders(first);assert.deepEqual(resolve(first,first.targets,m),[]);first.effects(first.targets,m);
 assert.equal(m.loopCleared.size,2);assert(tower(first).every(k=>m.loopCleared.has(k)));
 m.loopOwners=holders(next);const cleared=tower(first)[0], t=tower(next)[0];
 const p=structuredClone(next.targets);p[cleared]=[...p[t]];
 assert.deepEqual(resolve(next,p,m),[],'cleared player must not count as tower occupant');
 const future=roles.find(k=>!m.loopCleared.has(k)&&!tower(next).includes(k)&&!holders(next).includes(k));
 const q=structuredClone(next.targets);q[future]=[...q[t]];
 assert(resolve(next,q,m).some(x=>x.who===future&&x.msg.includes('未解除')));
 const missed={loopOwners:holders(first)};const absent=structuredClone(first.targets);absent[cleared]=[0,0];resolve(first,absent,missed);first.effects(absent,missed);
 assert(!missed.loopCleared.has(cleared));missed.loopOwners=holders(next);
 assert(resolve(next,p,missed).some(x=>x.who===cleared&&x.msg.includes('未解除')),'missed prior tower still has Looper');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { river } from '../../src/content/raids/m6s/realtime/river.mjs';
import { hits, resolve, rng, roles, obj, dist } from '../../src/content/raids/m6s/realtime/rules.mjs';
const run=(step,pos)=>resolve(step,pos,{resolvedShapes:[]},{},obj(()=>0));
test('Storm: five cloud strikes, eight six-circle ground packets, one TH/DPS mark per player',()=>{
 const rotations=new Set();
 for(let seed=0;seed<40;seed++){
  const steps=river(rng('cold'+seed))[1][1],bolts=steps.filter(s=>s.name.includes('落雷')),clouds=steps.filter(s=>s.hazards?.some(h=>h.r===21));
  assert.equal(bolts.length,8); assert.equal(clouds.length,5);
  assert.deepEqual(clouds.slice(1).flatMap(s=>s.marks).sort(),[...roles].sort());
  for(let i=1;i<clouds.length;i++){
   const a=clouds[i-1].hazards[0],b=clouds[i].hazards[0];
   assert.ok(dist([a.x,a.y],[b.x,b.y])>20);
   rotations.add([a.x,b.x].join(','));
   assert.deepEqual(run(clouds[i],clouds[i].targets),[]);
  }
  for(const b of bolts){
   assert.equal(b.sec,3);assert.equal(b.hazards.length,6);assert.ok(b.showHazards);
   assert.ok(b.hazards.every(h=>h.r===4&&roles.every(k=>!hits(b.targets[k],h))));
   for(const k of roles)for(const h of b.hazards)assert.ok(run(b,{...b.targets,[k]:[h.x,h.y]}).some(f=>f.who===k));
  }
  for(let i=3;i<steps.length;i++){
   for(const k of roles)assert.ok(dist(steps[i-1].targets[k],steps[i].targets[k])<=steps[i].sec*6+.001);
  }
 }
 assert.equal(rotations.size,6);
});

test('lava separates third drip, nearest-four cones and the final drip',async()=>{
 const {river}=await import('../../src/content/raids/m6s/realtime/river.mjs');
 const {resolve}=await import('../../src/content/raids/m6s/realtime/rules.mjs');
 const plan=river(()=>0)[2][1], i=plan.findIndex(s=>s.name.endsWith('3/4'));
 const [third,cone,fourth]=plan.slice(i,i+3);
 assert.match(cone.name,/最近四人扇形/);
 assert.match(fourth.name,/4\/4$/);
 assert.deepEqual([cone.sec,fourth.sec],[1.9,.2]);
 const mem={resolvedShapes:[]};
 assert.deepEqual(resolve(third,third.targets,mem,{},{}),[]);
 assert.equal(mem.resolvedShapes.filter(h=>h.kind==='cone').length,0);
 const wrong={...cone.targets,D3:[0,11]};
 mem.resolvedShapes=[];
 assert.ok(resolve(cone,wrong,mem,{},{}).some(f=>f.who==='D3'&&f.msg.includes('引導扇形')));
 assert.equal(mem.resolvedShapes.filter(h=>h.kind==='cone').length,4);
 mem.resolvedShapes=[];
 assert.deepEqual(resolve(fourth,fourth.targets,mem,{},{}),[]);
 assert.equal(mem.resolvedShapes.filter(h=>h.kind==='cone').length,0);
});

test('authored tower positions resolve for all three second-round patterns and correct island populations',async()=>{
 const {river}=await import('../../src/content/raids/m6s/realtime/river.mjs');
 const {resolve,roles,dist}=await import('../../src/content/raids/m6s/realtime/rules.mjs');
 const cases=[
   {MT:[0,8],ST:[-2,17],H1:[-8,10],H2:[7,11],D1:[-9,17],D2:[5,17],D3:[-15,14],D4:[12,16]},
   {MT:[-10,-11],ST:[-17,-5],H1:[-8,10],H2:[17,-4],D1:[-6,-16],D2:[-17,4],D3:[5,17],D4:[10,-17]},
   {MT:[11,0],ST:[10,-9],H1:[-10,-2.5],H2:[-9,17],D1:[17,6],D2:[17,-15],D3:[-17,-12],D4:[7,11]}
 ];
 for(let variant=0;variant<3;variant++){
   const phase=river(n=>variant%n)[2][1],first=phase.find(s=>s.name==='第一輪塔：4／2／2');
   assert.deepEqual(first.targets.H1,[9,-3]);
   const swap={...first.targets,D1:first.targets.MT,MT:first.targets.D1};
   assert.deepEqual(resolve(first,swap,{resolvedShapes:[]},{},{}),[],'tower check must allow legal role swap');
   const [start,flight,wait,second]=phase.slice(-4),goal=cases[variant];
   const landed=Object.fromEntries(roles.map(k=>[k,start.targets[k].map((x,j)=>x+34*flight.flyDirs[k][j])]));
   assert.deepEqual(second.targets,goal);
   const m={resolvedShapes:[]};
   assert.deepEqual(resolve(flight,landed,m,{},{}),[]);
   for(const k of roles){
     assert.ok(dist(landed[k],wait.targets[k])<12.8,k+' can run to lightning bait');
     assert.ok(dist(wait.targets[k],goal[k])<second.sec*6.4,k+' can reach actual tower before snapshot');
     for(const [a,b] of [[landed[k],wait.targets[k]],[wait.targets[k],goal[k]]])for(let j=0;j<=100;j++){
       assert.equal(second.lavaCheck(a.map((x,d)=>x+(b[d]-x)*j/100)),false,k+' can walk without crossing lava');
     }
   }
   resolve(wait,wait.targets,m,{},{});
   assert.deepEqual(resolve(second,goal,m,{},{}),[]);
   const wrongLanding={...landed,MT:variant===0?[15,-12]:landed.H1};
   assert.ok(resolve(flight,wrongLanding,{resolvedShapes:[]},{},{}).some(x=>x.msg.includes('人數過多')));
 }
});

test('fire strategy defaults to southwest MT and central ST, but coordinated swap is mechanically legal',async()=>{
 const {river}=await import('../../src/content/raids/m6s/realtime/river.mjs');
 const {resolve,roles}=await import('../../src/content/raids/m6s/realtime/rules.mjs');
 for(const arrows of [0,1]){
   let i=0;const s=river(n=>(i++===1?arrows:0)%n)[0][1][0];
   assert.match(s.status.MT,/西南/);assert.match(s.status.ST,/場中/);
   assert.ok(s.targets.MT[0]<s.targets.ST[0]&&s.targets.MT[1]>s.targets.ST[1]);
   const moved=Object.fromEntries(roles.map(k=>[k,s.targets[k]===s.targets.MT?s.targets.ST:s.targets.MT]));
   assert.deepEqual(resolve(s,moved,{resolvedShapes:[]},{},{}),[]);
 }
});

test('whole 120Hz lava section keeps every ordinary player trajectory on dry land for all roles and seeds 0–7',async()=>{
 const {getPhases}=await import('../../src/content/raids/m6s/realtime/phases.mjs');
 const {roles,obj,dist,resolve}=await import('../../src/content/raids/m6s/realtime/rules.mjs');
 const {safeNpcTarget,markLavaExposure,lavaExposureEvents}=await import('../../src/content/raids/m6s/realtime/lava-walk.mjs');
 for(let seed=0;seed<8;seed++){
   const p=getPhases(seed)[3],lava=p.steps.slice(p.checkpoints.at(-1).index);
   for(const hero of roles){
     const pos=obj((k,i)=>[(i%4-1.5)*3,i<4?-4:5]),mem={hero,resolvedShapes:[]},dt=1/120;
     for(const step of lava){
       const init=structuredClone(pos),frames=Math.round(step.sec/dt);
       for(let frame=1;frame<=frames;frame++){
         if(step.flight){
           for(const k of roles)pos[k]=init[k].map((x,i)=>x+step.flyDirs[k][i]*step.flight*frame/frames);
         }else for(const k of roles){
           const at=pos[k],goal=k===hero?step.targets?.[k]:safeNpcTarget(step,k,at,step.targets?.[k],mem);
           if(goal){const d=dist(at,goal),f=d?Math.min(1,(k===hero?6.4:6.8)*dt/d):0;
             for(let i=0;i<2;i++)at[i]=Math.min(19.8,Math.max(-19.8,at[i]+(goal[i]-at[i])*f));
           }
         }
         markLavaExposure(step,pos,mem);
       }
       assert.deepEqual(lavaExposureEvents(mem),[],seed+' '+hero+' '+step.name);
       mem.resolvedShapes=[];
       assert.deepEqual(resolve(step,pos,mem,{},{}),[],seed+' '+hero+' '+step.name);
     }
   }
 }
});

test('lava exposure records a non-player actor and ignores legitimate travel over lava while airborne',async()=>{
 const {river}=await import('../../src/content/raids/m6s/realtime/river.mjs');
 const {obj}=await import('../../src/content/raids/m6s/realtime/rules.mjs');
 const {markLavaExposure,lavaExposureEvents,dryRoute,drySegment}=await import('../../src/content/raids/m6s/realtime/lava-walk.mjs');
 const steps=river(()=>0)[2][1], step=steps.at(-1), air=steps.find(s=>s.flight);
 const pos={...step.targets,D4:[0,0]},mem={hero:'MT'};
 assert.ok(step.lavaCheck([0,0]));markLavaExposure(air,pos,mem);assert.deepEqual(lavaExposureEvents(mem),[]);
 markLavaExposure(step,pos,mem);
 assert.deepEqual(lavaExposureEvents(mem),[{who:'D4',msg:'踩進熔岩'}]);
 const synthetic=([x,y])=>x>=-1&&x<=1&&y>=-1&&y<=1;
 const start=[-5,0],end=[5,0],route=dryRoute(start,end,synthetic);
 assert.ok(route.length>1);assert.deepEqual(route.at(-1),end);
 for(const [i,p] of route.entries())assert.ok(drySegment(i?route[i-1]:start,p,synthetic));
});

test('P5 final cast and enrage resolution are separate from a normal clear',async()=>{
 const {getPhases}=await import('../../src/content/raids/m6s/realtime/phases.mjs');
 const [cast,resolve]=getPhases('enrage')[4].steps.slice(-2);
 assert.deepEqual([cast.sec,resolve.sec],[8,3]);
 assert.match(cast.name,/狂暴詠唱/);assert.match(resolve.name,/沒有安全區/);assert.equal(resolve.enrage,true);
});

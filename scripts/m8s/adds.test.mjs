import test from 'node:test';
import assert from 'node:assert/strict';
import {addsSections,tickOrbContacts,tickWolves} from '../../src/content/raids/m8s/realtime/adds.mjs';
import {dist,roles,rng,resolve} from '../../src/content/raids/m8s/realtime/rules.mjs';

const vacancies=()=>Object.fromEntries(roles.map(k=>[k,[-10,-10]]));
const named=[{k:'D1',type:0,id:'風0'},{k:'D2',type:1,id:'土0'}];
const circles=[{type:0,p:[10,0],r:1.5},{type:1,p:[-10,0],r:1.5}];
test('An arbitrary nonmarked player and a wrong color are fatal',()=>{
 for(const k of ['H1','MT','D2']){
   const mem={},p=vacancies();p[k]=[10,0];
   tickOrbContacts(mem,p,circles,named,18,'風0');
   assert.ok(mem.orbFaults.some(e=>e.wipe&&e.who===k));
   assert.ok(!mem.contacts['風0']);
 }
});
test('Earth cooldown is relative to the actual Wind detonation timestamp',()=>{
 for(const [delay,success] of [[3.99,false],[4,true],[4.2,true]]){
  const mem={},p=vacancies();p.D1=[10,0];
  tickOrbContacts(mem,p,circles,named,15.7,'風0');
  assert.equal(mem.orbAt['風0'],15.7);
  p.D1=[10,0];p.D2=[-10,0];
  tickOrbContacts(mem,p,circles,named,15.7+delay,'土0');
  assert.equal(!!mem.orbAt['土0'],success);
  assert.equal(mem.orbFaults.some(e=>e.wipe),!success);
 }
});
test('Wolf movement visibly follows the live tanks instead of replaying a static rail',()=>{
 const p=vacancies(),mA={},mB={};
 const tracking=()=>[{tank:'MT',p:[13.5,0],sign:1},{tank:'ST',p:[-13.5,0],sign:1}];
 const q={...p,MT:[0,15]};
 for(let i=0;i<120;i++){tickWolves(mA,p,tracking,i/120,1/120);tickWolves(mB,q,tracking,i/120,1/120);}
 assert.ok(dist(mA.wolfPos[0],mB.wolfPos[0])>2);
 assert.deepEqual(mA.wolfPos[1],mB.wolfPos[1]);
});
test('All-AI paths actually consume both elements each round',()=>{
 const coverage=Object.fromEntries(roles.slice(2).map(k=>[k,new Set()]));
 for(let seed=0;seed<72;seed++){
  const [[,...steps]]=addsSections(rng('orb-'+seed)), ds=1/120;
  const owners=steps.find(s=>s.orbOwners).orbOwners;
  assert.equal(owners.find(o=>o.k==='H1').round,owners.find(o=>o.k==='H2').round);
  for(const k of roles.slice(2)){
    const e=owners.filter(o=>o.k===k);assert.equal(e.length,1);coverage[k].add(e[0].round);
  }
  for(const round of [0,1,2])assert.deepEqual(owners.filter(o=>o.round===round).map(o=>o.type),[0,1]);
  const p=structuredClone(steps[0].initial),mem={};
  let elapsed=0;
  for(const s of steps){
   for(let j=1;j<=Math.round(s.sec/ds);j++){
    const t=j*ds;elapsed+=ds;
    for(const k of roles){
     let dest=s.follow?.role===k?s.follow.target(t,mem,elapsed):s.targetAt?.[k](t)||s.targets[k];
     const a=p[k], vx=dest[0]-a[0],vy=dest[1]-a[1],den=vx*vx+vy*vy;
     const z=den?Math.max(0,Math.min(1,-(a[0]*vx+a[1]*vy)/den)):0;
     if((s.arenaInner||t>=(s.centralAt??Infinity))&&Math.hypot(a[0]+z*vx,a[1]+z*vy)<8.4){
       const p0=Math.atan2(a[1],a[0]),b=Math.atan2(dest[1],dest[0]),sign=Math.sign(Math.atan2(Math.sin(b-p0),Math.cos(b-p0)))||1;
       dest=[9.45*Math.cos(p0+sign*.22),9.45*Math.sin(p0+sign*.22)];
     }
     const d=dist(a,dest),mix=d?Math.min(1,6.8*ds/d):1;
     p[k]=a.map((v,i)=>v+(dest[i]-v)*mix);
    }
    if(s.wolfTrack)tickWolves(mem,p,s.wolfTrack,t,ds,s.orbsAt?.(t,mem));
    if(s.orbsAt)tickOrbContacts(mem,p,s.orbsAt(t,mem),s.orbOwners,elapsed,s.contacts?.id);
   }
   assert.deepEqual(resolve(s,p,mem),[],seed+' '+s.name);
   if(s.contacts)assert.ok(mem.contacts?.[s.contacts.id],seed+' '+s.name);
  }
  assert.deepEqual(mem.orbFaults,[],String(seed));
 }
 for(const k of roles.slice(2))assert.deepEqual([...coverage[k]].sort(),[0,1,2],k+' receives every debuff duration in complete real-time paths');
});

test('Kiting a wolf into same-element aether registers a wipe',()=>{
 const m={},p=vacancies();
 const tracking=()=>[{tank:'MT',p:[13.5,0],sign:1},{tank:'ST',p:[-13.5,0],sign:1}];
 tickWolves(m,p,tracking,0,1/120,[{type:0,p:[13.5,0],r:1.5}]);
 assert.ok(m.orbFaults.some(f=>f.wipe&&f.who==='MT'));
});

test('An aether orb stops for three seconds at its actual contact point',()=>{
 const [[,...ss]]=addsSections(rng('orb-stop')),step=ss.find(s=>s.contacts);
 const pooled={}, pos=vacancies(), before=step.orbsAt(1,pooled);
 const w=before.find(o=>o.type===0);pos[step.contacts.role]=w.p;
 tickOrbContacts(pooled,pos,before,step.orbOwners,15.7,step.contacts.id);
 for(const t of [1,2.9,4.0])assert.ok(dist(step.orbsAt(t,pooled).find(o=>o.type===0).p,w.p)<1e-7);
 assert.ok(dist(step.orbsAt(4.1,pooled).find(o=>o.type===0).p,w.p)>0.01);
});

test('Wolves always start west/east; orb poles can swap and the center closes after warning',()=>{
 const poles=new Set();
 for(let seed=0;seed<48;seed++){
   const [[,first,next]]=addsSections(rng(seed));
   const wind=first.props.find(a=>a.label==='風狼'), earth=first.props.find(a=>a.label==='土狼');
   assert.ok(wind.x<0&&earth.x>0&&Math.abs(wind.y)<1e-8&&Math.abs(earth.y)<1e-8);
   assert.equal(first.centralAt,5.6);assert.equal(first.arenaInner,undefined);assert.equal(next.arenaInner,8);
   const orbs=next.orbsAt(0,{});
   const w=orbs.find(a=>a.type===0), e=orbs.find(a=>a.type===1);
   assert.ok(Math.abs(w.p[0])<1e-8&&Math.abs(e.p[0])<1e-8);
   assert.equal(Math.sign(w.p[1]),-Math.sign(e.p[1]));poles.add(Math.sign(w.p[1]));
 }
 assert.equal(poles.size,2);
});

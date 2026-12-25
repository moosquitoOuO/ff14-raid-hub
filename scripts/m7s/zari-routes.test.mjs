import test from 'node:test';
import assert from 'node:assert/strict';
import {zariRoleRoutes,zariPairs,zariClock,octile} from '../../src/content/raids/m7s/realtime/zari-routes.mjs';
import {roles,dist,hit} from '../../src/content/raids/m7s/realtime/rules.mjs';
const permutations=a=>a.length===1?[a]:a.flatMap(k=>permutations(a.filter(x=>x!==k)).map(t=>[k,...t]));
const th=roles.slice(0,4),d=roles.slice(4);
const sourceGreen=[[[285,188],[380,93],[480,188],[453,216],[313,216]],[[913,93],[938,73],[1095,73],[1110,87],[1110,214],[1040,214]]];
function pointInSourceZone([x,y],polygon){const u=y*29.26+750.5,v=x*28.44+373.5;let sign=0;for(let i=0;i<polygon.length;i++){const [ax,ay]=polygon[i],[bx,by]=polygon[(i+1)%polygon.length],cross=(bx-ax)*(v-ay)-(by-ay)*(u-ax),q=Math.sign(cross);if(sign&&q!==sign)return false;sign=q;}return true;}
const lineSafe=(p,centers)=>centers.every(([x,y])=>[0,1,2,3].every(i=>!hit({kind:'rect',x,y,w:116,h:4,a:i*Math.PI/4},p)));

test('Zari role routes preserve source flower sites and final pair corners across all 24×24 orders for each wall and flare tank',()=>{
 let routes=0;const all=process.env.MMW_ALL_ZARI==='1';
 for(const shortNear of [true,false])for(const flare of ['MT','ST']){
   const sign=shortNear?1:-1,f=p=>p.map(v=>v*sign);
   const out=Object.fromEntries(roles.map(k=>[k,f([-10.4,shortNear?2:3])]));out[flare]=f([-11.4,-23.5]);out.D3=f(shortNear?[10.8,-23.2]:[-1.2,22.8]);out.D4=f([10.5,shortNear?3:8.7]);
   const odd={TH:[-11.5,0],melee:[-11.4,-23.5],D3:[shortNear?11.2:-11.2,shortNear?-23.5:23.5],D4:[11,0]};
   const even={TH:[-3.4,-3.4],melee:[-3.5,-21],D3:[-3.5,shortNear?-21:21],D4:[7.4,14.1]};
   const tOrders=permutations(th),dOrders=permutations(d);
   // Fast routine covers every role's mark in all 4 slots across both walls;
   // exhaustive release gate opts into every permutation pair and both flare tanks.
   for(const [t,i] of tOrders.map((t,i)=>[t,i]))for(const q of all?dOrders:[dOrders[i],dOrders[(i+13)%24]]){
    const plan=zariRoleRoutes({sign,shortNear,out,thOrder:t,dOrder:q});assert.ok(plan.ok,JSON.stringify(plan));
    const {preview,damage,lines,flare}=zariClock;
    for(const k of roles)assert.ok(octile(out[k],plan.preFlower[k])<=(preview[0]-flare)*6.4-.34);
    let previous=plan.preFlower,flowers=[];
    for(const [i,r] of plan.rounds.entries()){
      const s=i%2?even:odd;
      assert.deepEqual(r.bloom,[t[i],q[i]]);assert.deepEqual(r.wait[t[i]],f(s.TH));assert.deepEqual(r.wait[q[i]],f(s[q[i]]||s.melee));
      const fc=r.bloom.map(k=>r.wait[k]);
      for(const k of roles.filter(k=>!r.bloom.includes(k))){const p=f(r.wait[k]);if(th.includes(k))assert.ok(sourceGreen.some(z=>pointInSourceZone(p,z)),`${k} leaves source green zones`);else if(k==='D1'||k==='D2')assert.ok(pointInSourceZone(p,sourceGreen[0]),`${k} leaves boss-side source zone`);else if(k==='D3')assert.deepEqual(p,i%2&&shortNear&&['D1','D2'].includes(q[i])?[3.5,-21]:s.D3);else if(k==='D4')assert.deepEqual(p,s.D4);}
      for(const k of roles){assert.ok(octile(previous[k],r.wait[k])<=(i?lines[i-1]-preview[i]:damage[0]-preview[0])*6.4-.34);assert.ok(lineSafe(r.wait[k],flowers));assert.ok(fc.every((p,j)=>r.bloom[j]===k||dist(p,r.wait[k])>6));}
      previous=r.wait;flowers=fc;
    }
    const anchors=[odd.melee,odd.TH,odd.D3,odd.D4].map(f);
    for(const [i,[a,b]] of zariPairs.entries()){
      assert.deepEqual(plan.pairMap[b],anchors[i]);assert.deepEqual(plan.pairMap[a],anchors[i]);
      for(const k of [a,b]){assert.ok(octile(previous[k],plan.bridgeMap[k])<=(lines[3]-damage[3])*6.4-.34);assert.ok(lineSafe(plan.bridgeMap[k],flowers));assert.ok(octile(plan.bridgeMap[k],plan.pairMap[k])<=(damage[4]-preview[4])*6.4-.34);assert.ok(octile(plan.pairMap[k],plan.finish[k])<=(lines[4]-damage[4])*6.4-.34);assert.ok(lineSafe(plan.finish[k],anchors));}
    }
    routes++;
   }
 }
 assert.equal(routes,all?2304:192);console.log('MMW source route assignments checked:',routes,'×8 roles × source cue windows and final dodge');
});

// Match the real UI's 120Hz, normalized diagonal/key cardinal movement, not
// the analog NPC vector. This exercise validates reachable source points,
// including actual flower centers and tether damage, at unchanged speed.
import {getPhases} from '../../src/content/raids/m7s/realtime/phases.mjs';
import {resolve,stepMotion,liveTargets,updatePreviewTethers,tetherTick} from '../../src/content/raids/m7s/realtime/rules.mjs';
test('actual eight-direction simulation clears all roles on representative near/far walls and flare branches',()=>{
 const dt=1/120, bound=[12.5,25];let checked=0;
 for(const seed of ['1','2','8','9','1224','6851','19','49']){
  const p=getPhases(seed)[1],start=p.checkpoints.find(c=>c.id==='building').index,end=p.checkpoints.find(c=>c.id==='swing-2b').index;
  for(const controlled of roles){let frame=0;const mem={},pos=Object.fromEntries(roles.map(k=>[k,[...p.steps[start].initial[k]]]));
   for(const s of p.steps.slice(start,end)){
    const targets=liveTargets(s,mem);
    for(let n=0;n<Math.ceil(s.sec/dt-1e-8);n++){
     frame++;
     for(const k of roles){const d=targets[k].map((v,i)=>v-pos[k][i]);if(k===controlled){const keyboard=d.map(v=>Math.abs(v)>.04?Math.sign(v):0);stepMotion(pos[k],keyboard.map(v=>v*6.4*dt),6.4*dt,bound);}else stepMotion(pos[k],d,6.8*dt,bound);}
     if(mem.tethersPreview)updatePreviewTethers(mem,pos);
     if(s.tetherThreat&&frame%360===0)assert.deepEqual(tetherTick(mem,pos),[],`${seed}/${controlled}/${s.name} tether`);
    }
    assert.deepEqual(resolve(s,pos,mem),[],`${seed}/${controlled}/${s.name}`);
   }
   checked++;
  }
 }
 assert.equal(checked,64);console.log('8-way fixed speed complete checkpoint model:',checked,'role runs');
});

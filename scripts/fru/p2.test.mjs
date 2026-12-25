import {test} from 'node:test';
import assert from 'node:assert/strict';
import build,{p2Patterns} from '../../src/content/raids/fru/realtime/p2.mjs';
import {rng,roles,resolve,dist,roleSlideDistance,advanceSlide,actorSlide,carrySlides,slideActive} from '../../src/content/raids/fru/realtime/rules.mjs';
const check=(s,pos,mem)=>resolve({...s,arenaShape:'circle',arenaRadius:20},pos,mem);
const copy=x=>structuredClone(x);
const pose=(s,mem)=>{mem.facing=s.facing||Object.fromEntries(roles.map(k=>[k,0]));mem.action={};return copy(s.targets)};
const run=(phase,full=false,live=false)=>{
 let pos,mem={},fails=[],slides={};for(const [name,...steps] of phase.sections){
  if(!full||!pos){pos=copy(steps[0].initial);mem={};slides={}}
  for(const s of steps){
   if(live){
    let faults=new Map();
    const dt=1/120;
    for(let t=dt;t<=s.sec+dt/2;t+=dt){
      for(const k of roles){
       const target=s.targetAt?.(k,t,pos,mem)||s.targets[k], d=dist(target,pos[k]),f=Math.min(1,6.8*dt/(d||1));
       const input=s.slideNeeded?.(k,pos[k],s)===false||d<.01?[0,0]:target.map((v,i)=>v-pos[k][i]);
       const next=actorSlide(slides[k],input,s,k,dt);
       if(next){slides[k]=next.state;pos[k]=pos[k].map((v,i)=>v+next.movement[i]);}
       else {delete slides[k];pos[k]=pos[k].map((v,i)=>v+(target[i]-v)*f);}
      }
      for(const e of s.tickCheck?.(pos,mem,t,s)||[])faults.set(e.who+e.msg,e);
    }
    if(faults.size)fails.push([s.name,[...faults.values()]]);
    mem.facing=s.facing||Object.fromEntries(roles.map(k=>[k,0]));
    mem.action={};
   } else pos=pose(s,mem);
   const errors=check(s,pos,mem);if(errors.length)fails.push([s.name,errors]);
   s.effects?.(pos,mem,s);slides=carrySlides(slides);
  }
 } return fails;
};
test('valid random patterns: support/DPS ice, opposed red pair, arbitrary markers/weights but no invalid tether or stacks',()=>{
 const all=new Set(),mirror=new Set(),weights=new Set();for(let i=0;i<512;i++){
  const p=p2Patterns(rng(i)); assert.deepEqual(p,p2Patterns(rng(i)));
  assert.equal(p.iceGroup.length,4);assert.equal(new Set(p.iceGroup.map(k=>k.startsWith('D'))).size,1);
  assert.equal((p.reds[1]-p.reds[0]+360)%360,90);assert.ok(!p.reds.includes(p.blue));
  assert.equal(new Set(p.lrMarkers).size,2);assert.equal(p.ass.slots.length,6);
  assert.equal(new Set(Object.values(p.ass.tower)).size,6);
  assert.equal(p.weights.length,2);assert.ok(p.weights.every(k=>p.cycle.includes(k)));
  assert.equal(Object.values(p.stacks).reduce((a,b)=>a+b,0),6);
  all.add(p.lrMarkers.join());mirror.add(p.reds.join()+'|'+p.blue);weights.add(p.weights.slice().sort().join());
 }
 assert.equal(all.size,28);assert.equal(mirror.size,48);assert.ok(weights.size>20);
});
test('all endpoints and per-section checkpoint paths, 256 seeds',()=>{
 for(let i=0;i<256;i++)for(const phase of build(rng(i))){
  assert.deepEqual(run(phase),[],phase.id+' seed '+i);
  assert.deepEqual(run(phase,true),[],phase.id+' seed '+i+' full phase');
  for(const [name,...ss] of phase.sections){
   assert.ok(ss[0].initial,name+' checkpoint'); for(const s of ss){assert.ok(s.sec>0);for(const k of roles)assert.ok(Math.hypot(...s.targets[k])<=20.0001);}
  }
 }
});
test('live continuous AI movement, timed snapshots and tethers across seeds',()=>{
 for(let i=0;i<80;i++)for(const phase of build(rng(i)))assert.deepEqual(run(phase,true,true),[],phase.id+' seed '+i);
});
test('failure examples: cone assignment, wrong KB side, gaze, skating, mirrored cone overlap, towers, spread/stack, persistent puddle, crystal targeting',()=>{
 const [p,p25]=build(rng(7)),ss=p.sections.flat().filter(s=>s?.name),by=n=>ss.find(s=>s.name.includes(n));
 for(const n of ['迴旋踢（','極樂冰柱','紅鏡・','圈 ＋ 六塔','中央四人塔','光之海嘯']){
  const s=by(n),mem={facing:s.facing||{}},pos=Object.fromEntries(roles.map(k=>[k,[0,0]]));assert.ok(check(s,pos,mem).length>0,n);
 }
 const gaze=by('閃光護甲'),mem={facing:Object.fromEntries(roles.map(k=>[k,0]))};
 assert.ok(gaze.custom(gaze.targets,mem).length>0);
 const [one,two]=ss.filter(s=>s.name.includes('雙劍技・'));assert.ok(check(two,one.targets,{}).length>0,'wrong ice side');
 assert.equal(one.slideDistance,32);assert.equal(two.slideDistance,32);
 const drop=by('冰石・'),needle=by('冰針・'),m={};drop.effects(drop.targets,m);
 const pos=copy(needle.targets);pos.MT=[...m.ddIce[0]];assert.ok(needle.custom(pos,m).some(e=>e.who==='MT'));
 const cs=p25.sections[0].slice(1).find(s=>s.name.includes('罪大暴雪'));
 let cp=copy(cs.targets);cp.H2=[0,0];assert.ok(cs.custom(cp,{resolvedShapes:[]}).length>0);
});

test('Thin Ice real movement: both cleaves use exact displacement, direction locks and safe-side waits',()=>{
 const dt=1/120, eps=1e-6;
 function skate(s,start,input){
  let state=null,p=start.slice();const speed=s.slideSpeed??12;
  for(let t=dt;t<s.sec+dt/2;t+=dt){
   const next=advanceSlide(state,input(t),32,dt,speed); state=next.state;p=p.map((v,i)=>v+next.movement[i]);
  }
  return {p,state};
 }
 for(let i=0;i<128;i++){
  const [phase]=build(rng(i)),ss=phase.sections.flat().filter(s=>s?.name);
  const gaze=ss.find(s=>s.name.includes('閃光護甲')),prep=ss.find(s=>s.name.includes('薄冰・')), [first,second]=ss.filter(s=>s.name.includes('雙劍技・'));
  let pos=copy(gaze.targets),safe=0,moved=0;
  for(const [n,s] of [prep,first,second].entries()){
   const before=copy(pos);
   for(const k of roles){
    const p=before[k],dir=s.targets[k].map((v,i)=>v-p[i]),need=s.slideNeeded(k,p,s);
    const result=skate(s,p,t=>need?(t<dt*2?dir:[-dir[1],dir[0]]):[0,0]);
    pos[k]=result.p;
    assert.ok(dist(p,result.p)<eps||Math.abs(dist(p,result.p)-32)<eps);
    if(need){moved++;assert.ok(Math.abs(dist(p,result.p)-32)<eps);assert.ok(result.state.remaining<eps);assert.ok(dist(result.p,s.targets[k])<eps);}
    else{safe++;assert.equal(result.state,null);assert.ok(dist(p,result.p)<eps);}
    // Deliberately wrong heading may hit the other cleave or slide out of the arena;
    // test player-driven wrong vectors, not direct teleports to an endpoint.
    if(need){
     const wrong=skate(s,p,t=>t<dt*2?dir.map(v=>-v):[0,0]);
     let bad=copy(pos);bad[k]=wrong.p;
     assert.ok(check(s,bad,{}).some(e=>e.who===k),'wrong slide direction '+n+' '+k);
    }
   }
   assert.deepEqual(check(s,pos,{}),[],s.name+' '+i);
   if(n===2) for(const k of roles)assert.ok(Math.abs(dist(before[k],pos[k])-32)<eps,'everyone must slide second cleave');
  }
  assert.ok(moved>=8&&safe>=0);
 }
 const slide=advanceSlide(null,[0,0],32,dt,12);assert.equal(slide.state,null);
 // Direction cannot change even with target input released after the very first tick.
 const first=advanceSlide(null,[1,1],32,dt,12),next=advanceSlide(first.state,[0,0],32,dt,12);
 assert.deepEqual(next.state.dir,first.state.dir);
});

test('DD expires the first wave at Thin Ice, keeps actual remaining 6 pools through both cleaves; a safe endpoint cannot excuse crossing a live pool',()=>{
 for(let seed=0;seed<128;seed++){
  const [phase]=build(rng(seed)),ss=phase.sections.flat().filter(s=>s?.name);
  const stacks=ss.filter(s=>s.name.includes('雙四人分攤')),gaze=ss.find(s=>s.name.includes('閃光護甲')),prep=ss.find(s=>s.name.includes('薄冰・')),[first,second]=ss.filter(s=>s.name.includes('雙劍技・'));
  const mem={};
  for(let i=0;i<4;i++){
   assert.equal(stacks[i].persistentAt(mem).length,2*i);
   stacks[i].effects(stacks[i].targets,mem);
  }
  assert.equal(mem.ddPools.length,8);
  assert.equal(gaze.persistentAt(mem).length,8);
  const pos=Object.fromEntries(roles.map(k=>[k,gaze.targetAt(k,0,gaze.targets,mem)]));
  gaze.effects(pos,mem,gaze);assert.equal(mem.ddPools.length,6);
  for(const s of [prep,first,second]){
   assert.equal(s.persistentAt(mem).length,6);
   assert.ok(Number.isFinite(s.bossHeading));
   const steps=120,old=copy(pos);
   for(let i=0;i<=steps;i++){
    for(const k of roles)pos[k]=old[k].map((v,j)=>v+(s.targetAt(k,0,old,mem)[j]-v)*i/steps);
    assert.deepEqual(s.tickCheck(pos,mem),[],s.name+' '+seed+' path '+i);
   }
  }
  // Actual dropped puddles are the source, not the preplanned targets. Place a
  // center hazard directly in the 32-y chord: endpoints remain safe, transit fails.
  const a=first.targetAt('MT',0,pos,mem),b=second.targetAt('MT',0,pos,mem);
  const middle=a.map((x,i)=>(x+b[i])/2);
  const wrongMem={ddPools:[{p:middle,n:3}]};
  const onEnd=Object.fromEntries(roles.map(k=>[k,a]));
  assert.deepEqual(first.custom(onEnd,wrongMem),[]);
  assert.deepEqual(first.tickCheck(onEnd,wrongMem),[]);
  const crossing=copy(onEnd);crossing.MT=middle;
  assert.ok(first.tickCheck(crossing,wrongMem).some(e=>e.who==='MT'));
  assert.ok(second.tickCheck(crossing,wrongMem).some(e=>e.who==='MT'));
  first.effects?.(pos,mem,first);
  assert.equal(second.persistentAt(mem).length,6);
  second.effects(pos,mem,second);assert.equal(second.persistentAt(mem).length,0);
 }
});

test('Banish both four-orb branches are 8 individual 5y circles; either support or DPS can be the partner-stack recipient',()=>{
 let counts=[0,0],targets=[new Set(),new Set()];
 for(let i=0;i<128;i++){
  const p=p2Patterns(rng(i)),phase=build(rng(i))[0],ss=phase.sections.flat().filter(s=>s?.name);
  for(let n=0;n<2;n++){
   const s=ss.find(s=>s.name.startsWith('強放逐 '+(n+1)));
   const mem={},pos=copy(s.targets);
   assert.deepEqual(check(s,pos,mem),[]);
   if(s.name.includes('四小球')){
    counts[n]++;assert.equal(mem.resolvedShapes.length,8);assert.ok(mem.resolvedShapes.every(h=>h.r===5));
    // Stacked tanks and healers must fail even when DPS are all perfectly dispersed.
    pos.H1=[...pos.MT];const wrong=check(s,pos,{});
    assert.ok(wrong.some(e=>e.who==='MT')&&wrong.some(e=>e.who==='H1'));
   }else{
    const support=p['supportBanish'+(n+1)];targets[n].add(support);
    const pairRoles=support?['MT','ST','H1','H2']:['D1','D2','D3','D4'];
    assert.equal(mem.resolvedShapes.length,4);
    assert.ok(pairRoles.every(k=>mem.resolvedShapes.some(h=>h.r===5&&dist([h.x,h.y],pos[k])<1e-7)));
   }
  }
 }
 assert.ok(counts.every(n=>n>20));assert.ok(targets.every(s=>s.size===2));
});
test('Late slide continues across first-to-second snapshot and from last cleave into non-ice step, preserving actual position',()=>{
 const dt=1/120;
 const s={slideDistance:32,slideSpeed:12,sec:5.2},s2={...s,sec:4.3},normal={sec:5};
 let states={},pos=[-16,0];
 // start 0.2s before first attack's actual cast snapshot.
 for(let i=0;i<24;i++){
  const a=actorSlide(states.MT,[1,0],s,'MT',dt);states.MT=a.state;pos=pos.map((x,j)=>x+a.movement[j]);
 }
 assert.ok(Math.abs(pos[0]-(-13.6))<1e-6);
 assert.ok(slideActive(states.MT));
 // First snapshot sees partial movement instead of forced endpoint. At second
 // attack, the existing displacement still goes east regardless of input.
 states=carrySlides(states);
 for(let i=0;i<296;i++){
  const a=actorSlide(states.MT,[-1,0],s2,'MT',dt);states.MT=a.state;pos=pos.map((x,j)=>x+a.movement[j]);
 }
 assert.ok(Math.abs(pos[0]-16)<1e-6);assert.ok(!slideActive(states.MT));
 const back=actorSlide(states.MT,[-1,0],s2,'MT',dt);
 assert.ok(back.movement[0]<0);states.MT=back.state;pos=pos.map((x,j)=>x+back.movement[j]);
 states=carrySlides(states);
 for(let i=0;i<319;i++){
  const a=actorSlide(states.MT,[0,1],normal,'MT',dt);assert.ok(a);states.MT=a.state;pos=pos.map((x,j)=>x+a.movement[j]);
 }
 assert.ok(Math.abs(pos[0]+16)<1e-6);assert.ok(Math.abs(pos[1])<1e-6);
 assert.equal(actorSlide(states.MT,[0,1],normal,'MT',dt),null);
});
test('Physically valid alternate stacks are advisory only; missed/overlapping stacks and short Light Rampant tethers fail',()=>{
 const swap=(pos,a,b)=>{[pos[a],pos[b]]=[pos[b],pos[a]];return pos;};
 let pairCases=[0,0],tetherCase=0,towerCases=0;
 for(let seed=0;seed<128;seed++){
  const p=p2Patterns(rng(seed)),phase=build(rng(seed))[0],ss=phase.sections.flat().filter(s=>s?.name),by=n=>ss.find(s=>s.name.includes(n));
  for(let n=0;n<2;n++){
   const s=by('強放逐 '+(n+1)+'・大球');if(!s)continue;pairCases[n]++;
   // Swapping same-role type across pair positions still gives one support
   // and one DPS in every actual target circle, irrespective of target group.
   const alternate=swap(copy(s.targets),'MT','ST');
   assert.deepEqual(check(s,alternate,{}),[],s.name+' alternate physical pairs');
   assert.ok(s.advice(alternate).length>0,'must warn wrong Hino assignment');
   const miss=copy(s.targets);miss.MT=[0,0];assert.ok(check(s,miss,{}).length>0,'actual missing stack');
   const overlap=copy(s.targets);overlap.MT=[...overlap.ST];assert.ok(check(s,overlap,{}).length>0,'actual stack overlap');
  }
  const dd=by('罪神聖・第 2'),alt=swap(copy(dd.targets),'MT','ST');
  assert.deepEqual(check(dd,alt,{}),[]);
  assert.ok(dd.advice(alt).length>0);
  const ddMiss=copy(dd.targets);ddMiss.MT=[0,0];assert.ok(check(dd,ddMiss,{}).length>0);
  const lr=by('光爆・兩組四人分攤'),lrAlt=swap(copy(lr.targets),...p.lrMarkers);
  // The two marked, non-tethered roles may exchange camps without changing
  // weight target, actual membership count, their light stacks or tether geometry.
  assert.deepEqual(check(lr,lrAlt,{}),[]);
  assert.ok(lr.advice(lrAlt).length>0);
  const lrMiss=copy(lr.targets);lrMiss[p.lrMarkers[0]]=[0,0];assert.ok(check(lr,lrMiss,{}).length>0);
  const tethered=p.cycle.filter(k=>!p.weights.includes(k));
  for(let a=0;a<tethered.length;a++)for(let b=a+1;b<tethered.length;b++){
   const swapped=swap(copy(lr.targets),tethered[a],tethered[b]);
   if(dist(lr.targets[tethered[a]],lr.targets[tethered[b]])>5&&check(lr,swapped,{}).some(e=>e.msg.includes('連線過短')))tetherCase++;
  }
  const tower=by('圈 ＋ 六塔'),towerAlt=copy(tower.targets);
  for(const k of p.cycle) towerAlt[k]=towerAlt[k].map(x=>-x);
  assert.deepEqual(check(tower,towerAlt,{}),[],'opposite eligible towers preserve tether lengths and counts');
  assert.ok(tower.advice(towerAlt).length>0);towerCases++;
  const towerBad=swap(copy(tower.targets),p.cycle[0],p.lrMarkers[0]);
  assert.ok(check(tower,towerBad,{}).some(e=>e.msg.includes('六塔')||e.msg.includes('塔需')));
 }
 assert.ok(pairCases.every(n=>n>20));assert.ok(tetherCase>0);assert.equal(towerCases,128);
});
test('Mirror cone nearest four per source and DD knockback geometry: valid swaps are advisory, true overlap and blocked landings fail',()=>{
 const swap=(pos,a,b)=>{[pos[a],pos[b]]=[pos[b],pos[a]];return pos;};
 for(let i=0;i<128;i++){
  const phase=build(rng(i))[0],ss=phase.sections.flat().filter(s=>s?.name),by=n=>ss.find(s=>s.name.includes(n));
  for(const n of ['王與藍鏡・','紅鏡・']){
   const s=by(n),alt=swap(copy(s.targets),'D1','D3');
   assert.deepEqual(check(s,alt,{}),[],n+' physical assignments swap '+i);
   assert.ok(s.advice(alt).length>0,n+' strategy advice');
   const overlap=copy(s.targets);overlap.D1=[...overlap.D3];
   assert.ok(check(s,overlap,{}).some(e=>e.msg.includes('扇形')),n+' overlap');
  }
  const kb=by('極樂冰柱'),alt=swap(copy(kb.targets),'MT','ST');
  assert.deepEqual(check(kb,alt,{}),[],'KB safe opposite group '+i);
  assert.ok(kb.advice(alt).length>0);
  const bad=copy(kb.targets);bad.MT=bad.MT.map(v=>v*2.1);
  assert.ok(check(kb,bad,{}).some(e=>e.who==='MT'),'KB wall');
  const blocked=copy(kb.targets);blocked.MT=polarOffset(kb.targets.MT,45);
  assert.ok(check(kb,blocked,{}).some(e=>e.who==='MT'),'KB actual ice');
 }
 function polarOffset(p,deg){const z=deg*Math.PI/180;return[p[0]*Math.cos(z)-p[1]*Math.sin(z),p[0]*Math.sin(z)+p[1]*Math.cos(z)];}
});
test('P2.5 concurrent dark cone + ray puddle dynamics: actual nearest bait, 0.7s activation, lethal traversal and late cone pressure',()=>{
 const [,p25]=build(rng(5)),ss=p25.sections.flat().filter(s=>s?.name);
 const ray=ss.filter(s=>s.name.includes('嚴冬射線・')),final=ss.find(s=>s.name.includes('近戰 LB3'));
 const previous=ss.filter(s=>s.name.includes('圓形引導與罪大暴雪'))[1],mem={};
 previous.effects(previous.targets,mem);
 assert.equal(mem.crystalLinks.length,4);
 for(let n=0;n<3;n++){
  const s=ray[n],m={...mem,resolvedShapes:[]},pos=copy(s.targets);
  assert.deepEqual(s.custom(pos,m),[]);
  assert.equal(m.resolvedShapes.filter(h=>h.kind==='cone').length,4);
  if(n>0){
   assert.equal(s.persistentAt(mem,s,.69).length,4*(n-1));
   assert.equal(s.persistentAt(mem,s,.71).length,4*n);
   const last=mem.crystalRayPools.at(-1),cross=copy(pos);cross.MT=[...last.p];
   assert.ok(!s.tickCheck(cross,mem,.69).some(e=>e.who==='MT'),'newly dropped pool not active yet');
   assert.ok(s.tickCheck(cross,mem,.71).some(e=>e.who==='MT'),'lethal temporary crossing even when eventual endpoint safe');
   assert.ok(!s.tickCheck(pos,mem,s.sec).length);
  }
  const wrong=copy(pos);wrong.H2=[...wrong.D1];wrong.MT=[4,-4];
  assert.ok(s.custom(wrong,{...mem,resolvedShapes:[]}).some(e=>e.msg.includes('暗晶')||e.msg.includes('暗水晶')),'wrong nearest actual dark cone hits others/center');
  const alt=copy(pos);[alt.H2,alt.H1]=[alt.H1,alt.H2];
  assert.deepEqual(s.custom(alt,{...mem,resolvedShapes:[]}),[],'safe bait role swap not fake fatal');
  assert.ok(s.advice(alt).length>0);
  s.effects(pos,mem);
 }
 const m={...mem,resolvedShapes:[]};assert.deepEqual(final.custom(final.targets,m),[]);
 assert.equal(m.resolvedShapes.filter(h=>h.kind==='cone').length,4,'dark crystals continue after lights disappear');
 assert.equal(final.persistentAt(mem,final,1).length,12);
});
test('LR active pools render, activate after practice grace and punish transient crossing in every drop/stack/orb step',()=>{
 for(let i=0;i<32;i++){
  const phase=build(rng(i))[0],ss=phase.sections.flat().filter(s=>s?.name);
  const drops=ss.filter(s=>s.name.includes('光流侵蝕・第')),stack=ss.find(s=>s.name.includes('光爆・兩組')),orbs=ss.filter(s=>s.name.includes('爆炸・第'));
  const mem={};
  for(let n=0;n<5;n++){
   const s=drops[n];assert.ok(s.tickCheck,'even first drop step needs live collision API');
   assert.equal(s.persistentAt(mem,s,0).length,2*n);
   if(n>0){
    const q=mem.lrPools.at(-1),cross=copy(s.targets);cross.MT=[...q.p];
    assert.ok(!s.tickCheck(cross,mem,.5).some(e=>e.who==='MT'&&e.msg.includes('地板'))||
     mem.lrPools.slice(0,-2).some(o=>dist(o.p,q.p)<=6),'fresh grace does not waive older overlapping pools');
    assert.ok(s.tickCheck(cross,mem,1.01).some(e=>e.who==='MT'&&e.msg.includes('地板')));
    assert.ok(!s.tickCheck(s.targets,mem,s.sec).some(e=>e.msg.includes('地板')));
    if(n>1){
     const old=mem.lrPools[0].p;cross.MT=[...old];
     assert.ok(s.tickCheck(cross,mem,.01).some(e=>e.who==='MT'&&e.msg.includes('地板')),'old pool has no grace');
    }
   }
   s.effects(s.targets,mem);
  }
  assert.equal(mem.lrPools.length,10);
  for(const s of [stack,...orbs]){
   assert.ok(s.tickCheck&&s.persistentAt);
   assert.equal(s.persistentAt(mem,s,1.2).length,mem.lrPools.length);
   // Pick a pool and traverse it between two clean endpoints. A camera-frame
   // sample at the center of that movement must fail independently of end snap.
   const q=mem.lrPools[0].p,start=copy(s.targets),inside=copy(s.targets),end=copy(s.targets);
   const tangent=[-q[1],q[0]],scale=7/Math.hypot(...tangent);
   start.MT=q.map((x,j)=>x+tangent[j]*scale);end.MT=q.map((x,j)=>x-tangent[j]*scale);inside.MT=[...q];
   const only={lrPools:[mem.lrPools[0]]};
   assert.ok(!s.tickCheck(start,only,1.1).some(e=>e.who==='MT'&&e.msg.includes('地板')));
   assert.ok(s.tickCheck(inside,only,1.2).some(e=>e.who==='MT'&&e.msg.includes('地板')));
   assert.ok(!s.tickCheck(end,only,1.3).some(e=>e.who==='MT'&&e.msg.includes('地板')));
   assert.ok(!s.tickCheck(s.targets,mem,s.sec).some(e=>e.msg.includes('地板')));
   s.effects?.(s.targets,mem,s);
   if(s===orbs[0])assert.equal(mem.lrPools.length,8);
   if(s===orbs[1])assert.equal(mem.lrPools.length,0);
  }
 }
});

test('Final House of Light uses provisional observed 60-degree total cone, not a narrower artificial acceptance',()=>{
 const s=build(rng(0))[0].sections.flat().find(s=>s?.name?.startsWith('光之海嘯'));
 assert.deepEqual(check(s,s.targets,{}),[]);
 const mem={};check(s,s.targets,mem);assert.ok(mem.resolvedShapes.every(h=>Math.abs(h.arc-Math.PI/3)<1e-9));
 const crowded=copy(s.targets);crowded.D4=[10*Math.sin(25*Math.PI/180),-10*Math.cos(25*Math.PI/180)];
 assert.ok(check(s,crowded,{}).some(e=>e.msg.includes('扇形')));
});

test('P2.5 Swelling Frost distinguishes near-zero direction ambiguity from actual out-of-arena knockback',()=>{
 const step=build(rng(1225))[1].sections[0][1];
 const center='寒波：過於接近正中心，模擬器無法可靠判定擊退方向';
 const out='寒波擊退會出界';
 for(const [start,message,landing] of [
   [[0,0],center,0], [[0,-.005],center,10.005],
   [[.01,0],null,10.01], [[0,1],null,11],
   [[10,0],null,20], [[10.1,0],out,20.1]
 ]){
   const pos=copy(step.targets);pos.MT=start;
   const errors=check(step,pos,{}).filter(e=>e.who==='MT');
   assert.deepEqual(errors.map(e=>e.msg),message?[message]:[]);
   step.effects(pos,{});
   assert.ok(Math.abs(Math.hypot(...pos.MT)-landing)<1e-8);
 }
});

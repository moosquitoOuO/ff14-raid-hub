import assert from 'node:assert/strict';
import {test} from 'node:test';
import build,{earlyPatterns,assignMeteorTowers,assignFourTowers} from '../../src/content/raids/dsr/realtime/early.mjs';
import {rng,roles,resolve} from '../../src/content/raids/dsr/realtime/rules.mjs';
const move=(from,to,sec)=>{const d=Math.hypot(to[0]-from[0],to[1]-from[1]),f=Math.min(1,6.8*sec/(d||1));return from.map((v,i)=>v+(to[i]-v)*f)};
const solvedMem=step=>({facing:Object.fromEntries(roles.map(k=>[k,step.facing?.[k]||0])),action:Object.fromEntries((step.action?.roles||[]).map(k=>[k,step.sec-.1]))});
test('seed repeatability and constrained patterns',()=>{
 for(let i=0;i<128;i++){
  const p=earlyPatterns(rng(i));assert.deepEqual(p,earlyPatterns(rng(i)));
  assert.equal(p.marked.length,4);assert.equal(new Set(p.marked).size,4);
  assert.deepEqual(p.numberGroups.map(g=>g.length),[3,2,3]);
  assert.ok([1,2].includes(p.arrowGroups.length));for(const g of p.arrowGroups)assert.deepEqual(p.numberGroups[g].map(k=>p.arrows[k]).filter(Boolean).sort(),['↑','↓'].sort());
  assert.equal(p.pips.reduce((a,b)=>a+b,0),8);assert.ok(p.pips.every(n=>n>=1&&n<=4));
  assert.equal(p.meteorPlayers.length,2);assert.ok(p.meteorPlayers.every(k=>p.meteorCategory.includes(k)));assert.ok([5,6].includes(p.outerSlots.flat().length));assert.equal(p.innerSlots.length,8-p.outerSlots.flat().length);assert.equal(new Set(p.innerSlots).size,p.innerSlots.length);
  assert.ok(p.blues.every(k=>!['MT','ST'].includes(k)));
 }
});
test('all roles and target motion pass across 128 seeds and every checkpoint',()=>{
 for(let i=0;i<128;i++)for(const phase of build(rng(i)))for(const [title,...steps] of phase.sections){
  assert.ok(steps.length);assert.ok(steps[0].initial,phase.id+'/'+title+' has no initial map');
  let pos=structuredClone(steps[0].initial),mem={};
  for(const step of steps){
   assert.ok(step.sec>0);assert.deepEqual(Object.keys(step.targets).sort(),[...roles].sort());
   for(const k of roles){const t=step.targets[k];assert.ok(t.every(Number.isFinite));assert.ok(phase.id==='p2'?Math.hypot(...t)<=21.01:t.every(v=>Math.abs(v)<=22.01),phase.id+' '+step.name+' target outside modeled arena '+k);pos[k]=move(pos[k],t,step.sec)}
   Object.assign(mem,solvedMem(step));const result=resolve({...step,arenaShape:phase.id==='p2'?'circle':'square',arenaRadius:phase.id==='p1'?22:21},pos,mem);
   assert.deepEqual(result,[],phase.id+' '+title+' / '+step.name+' seed '+i);
   step.effects?.(pos,mem,step);
  }
 }
});
test('bad inputs detected for spread, stacks, facing and tower counts',()=>{
 const phases=build(rng(123)), p1=phases[0].sections.flat().find(s=>s?.name?.includes('拉斷聖鎖')),p3=phases[2].sections.flat().find(s=>s?.name==='四塔人數判定');
 const stacked=Object.fromEntries(roles.map(k=>[k,[0,0]]));
 assert.ok(resolve(p1,stacked,{}).length>0);assert.ok(p1.custom(stacked,{},p1).length>0);
 assert.ok(p3.custom(stacked,{},p3).length>0);assert.deepEqual(p3.custom(p3.targets,{},p3),[]);
 const face=phases[2].sections.flat().find(s=>s?.facing&&Object.keys(s.facing).length);
 const wrong={facing:Object.fromEntries(roles.map(k=>[k,Math.PI]))};assert.ok(face.custom(face.targets,wrong,face).length>0);
});

test('actual misplaced arrow tower persists and causes downstream miss',()=>{
 const phase=build(rng(123))[2];
 const steps=phase.sections[0].slice(1);
 const place=steps.find(s=>s.effects&&Object.keys(s.facing||{}).length>0);
 const round=place.name.includes('第一')?1:place.name.includes('第二')?2:3;
 const soak=steps.find((s,i)=>i>steps.indexOf(place)&&s.targetAt);
 const k=Object.keys(place.facing)[0],mem=solvedMem(place);
 place.effects(place.targets,mem);
 const original=structuredClone(mem.towers[round]);
 mem.facing[k]=Math.PI;
 place.effects(place.targets,mem);
 assert.notDeepEqual(mem.towers[round],original);
 assert.ok(soak.custom(soak.targets,mem,soak).length>0);
});

test('meteor drops remember actual location and reject repeated placement',()=>{
 const phase=build(rng(77))[1],drops=phase.sections.flat().filter(s=>/^隕石 [1-7]$/.test(s?.name||'')),mem={};
 drops[0].effects(drops[0].targets,mem);
 assert.equal(mem.meteors.length,2);
 assert.ok(drops[1].custom(drops[0].targets,mem,drops[1]).length>0);
 assert.deepEqual(drops[1].custom(drops[1].targets,mem,drops[1]),[]);
});

test('continuous whole-phase run with no reinitialization between sections',()=>{
 for(let i=0;i<32;i++)for(const phase of build(rng(i))){
  let pos=structuredClone(phase.sections[0][1].initial),mem={};
  for(const [title,...steps] of phase.sections)for(const step of steps){
   for(const k of roles){const target=step.targetAt?.(k,step.sec,pos,mem)||step.targets[k];pos[k]=move(pos[k],target,step.sec)}
   Object.assign(mem,solvedMem(step));
   const res=resolve({...step,arenaShape:phase.id==='p2'?'circle':'square',arenaRadius:phase.id==='p1'?22:21},pos,mem);
   assert.deepEqual(res,[],phase.id+'/'+title+'/'+step.name+' seed '+i);
   step.effects?.(pos,mem,step);
  }
 }
});

test('P1 slash reads actual mark direction, stores square-wall tears and checks persistent danger',()=>{
 const phase=build(rng(16))[0],steps=phase.sections[1].slice(1),first=steps[0],second=steps[1];
 const [a,b]=first.marks,mem={resolvedShapes:[]},badPose=structuredClone(first.targets);
 badPose[a]=[...badPose[b]];
 const fail=first.custom(badPose,mem);
 assert.ok(fail.some(e=>e.msg.includes('裂隙過近')));
 assert.ok(fail.some(e=>e.msg.includes('實際直線')));
 const goodMem={resolvedShapes:[]};first.effects(first.targets,goodMem);
 assert.equal(goodMem.tears.length,4);
 assert.ok(goodMem.tears.every(t=>Math.max(...t.pos.map(Math.abs))===22));
 const shifted=structuredClone(first.targets);shifted[a]=[7,6];
 const shiftedMem={};first.effects(shifted,shiftedMem);
 assert.notDeepEqual(goodMem.tears.find(t=>t.role===a).pos,shiftedMem.tears.find(t=>t.role===a).pos);
 const intoTear=structuredClone(second.targets);intoTear[second.marks[0]]=goodMem.tears[0].pos;
 assert.ok(second.tickCheck(intoTear,goodMem).some(e=>e.msg.includes('裂隙')));
 const unmarked=roles.find(k=>!first.marks.includes(k));
 const coneMiss=structuredClone(first.targets);coneMiss[unmarked]=[0,10];
 assert.ok(first.custom(coneMiss,{resolvedShapes:[]}).some(e=>e.who===unmarked&&e.msg.includes('分攤扇形')));
});
test('P2 six tower rejects tanks and charge rect checks non-tank actual collision',()=>{
 const p=build(rng(97))[1],steps=p.sections[1].slice(1);
 const tower=steps.find(s=>s.name.includes('六塔'));
 const bad=structuredClone(tower.targets);bad.MT=[...bad.D1];
 assert.ok(tower.custom(bad,{}).some(e=>e.who==='MT'&&e.msg.includes('禁止踩塔')));
 const charge=steps.find(s=>s.name.includes('交叉線、邪龍魔炎'));
 const [source,target]=charge.links[0],mid=source.map((x,i)=>(x+charge.targets[target][i])/2);
 const unsafe=structuredClone(charge.targets);unsafe.D1=mid;
 const mem={p2tethers:{MT:true,ST:true},resolvedShapes:[]};
 assert.ok(charge.custom(unsafe,mem).some(e=>e.who==='D1'&&e.msg.includes('衝鋒直線')));
 assert.equal(charge.hazards.filter(h=>h.kind==='circle'&&h.r===9).length,4);
});
test('P2 Broad Swing has three timed waves, behind stays safe first then fails third',()=>{
 const p=build(rng(7))[1],tail=p.sections.at(-1).slice(1),waves=tail.filter(s=>/第[123]擊/.test(s.name));
 assert.equal(waves.length,6);
 assert.deepEqual(waves.map(s=>s.sec),[.8,1,1,.8,1,1]);
 assert.ok(waves.every(s=>s.hazards[0].arc===2*Math.PI/3&&s.hazards[0].r===40));
 const behind=waves[0].targets;
 assert.ok(resolve(waves[2],behind,{}).length>0);
 assert.deepEqual(resolve(waves[2],waves[2].targets,{}),[]);
});
test('P3 next dodge uses actual stored aimed lane and checks all roles',()=>{
 const p=build(rng(53))[2],steps=p.sections[0].slice(1),bait=steps.find(s=>s.name==='最後龍槍引導'),dodge=steps.find(s=>s.name==='最後龍槍・移開');
 const mem={resolvedShapes:[]};bait.custom(bait.targets,mem);
 assert.equal(mem.lastLanes.length,3);assert.ok(mem.lastLanes.every(h=>h.h===8&&Math.abs(h.w-62)<1e-7));
 const h=mem.lastLanes[0],a=h.a,x=h.x-Math.cos(a)*31,y=h.y-Math.sin(a)*31;
 const unsafe=structuredClone(dodge.targets);unsafe.MT=[x+Math.cos(a)*2,y+Math.sin(a)*2];
 assert.ok(dodge.custom(unsafe,mem).some(e=>e.who==='MT'&&e.msg.includes('快照')));
 assert.deepEqual(dodge.custom(dodge.targets,mem),[]);
 const four=p.sections[1].slice(1).find(s=>s.name==='四塔人數判定');
 assert.ok(four.props.every(q=>q.r===5));
});
test('P1 persistent tear hazards never clip scripted paths at actual integration cadence',()=>{
 for(let i=0;i<16;i++){
  const phase=build(rng(i))[0],steps=phase.sections[1].slice(1),pos=structuredClone(steps[0].initial),mem={};
  for(const step of steps){
   for(let t=0;t<step.sec;t+=1/120){
    for(const k of roles)pos[k]=move(pos[k],step.targets[k],1/120);
    assert.deepEqual(step.tickCheck?.(pos,mem,t,step)||[],[],step.name+' seed '+i);
   }
   Object.assign(mem,solvedMem(step));step.effects?.(pos,mem,step);
  }
 }
});

test('P1 opens with random real tether; failed intercept retains victim; charge and six cone hits reject overlap',()=>{
 const seeds=Array.from({length:16},(_,i)=>i),victims=new Set(seeds.map(i=>earlyPatterns(rng(i)).openingVictim));
 assert.ok(victims.size>1);
 const seed=seeds.find(i=>earlyPatterns(rng(i)).openingVictim!=='MT');
 const steps=build(rng(seed))[0].sections[0].slice(1),grab=steps.find(s=>s.name.includes('截取連線')),charge=steps.find(s=>s.name.includes('無維空間、聖盾猛擊'));
 const blades=steps.filter(s=>s.name.includes('聖光劍舞'));
 assert.equal(blades.length,6);assert.equal(grab.links[0][1],grab.marks[0]);
 const miss=structuredClone(grab.targets),failMem={};miss.MT=[9,9];
 assert.ok(grab.custom(miss,failMem).some(e=>e.who==='MT'));assert.equal(failMem.openingTetherOwner,grab.marks[0]);
 assert.ok(charge.custom(charge.targets,failMem).some(e=>e.msg.includes('仍未')));
 const mem={resolvedShapes:[]};assert.deepEqual(grab.custom(grab.targets,mem),[]);assert.equal(mem.openingTetherOwner,'MT');
 const bad=structuredClone(charge.targets);bad.H1=[...bad.MT];
 assert.ok(charge.custom(bad,mem).some(e=>e.who==='H1'));
 assert.deepEqual(charge.custom(charge.targets,mem),[]);
 assert.ok(blades.every(b=>b.custom(bad,mem).some(e=>e.who==='H1')));
 assert.ok(blades.every(b=>b.custom(b.targets,mem).length===0));
});
test('P2 each actual Mercy snapshot and actual current-tank Might reject wrong positioning',()=>{
 const p=build(rng(14))[1],steps=p.sections[0].slice(1),snapshot=steps[0],dodge=steps[1],mem={resolvedShapes:[]};
 snapshot.effects(snapshot.targets,mem);assert.equal(mem.mercy.length,8);
 assert.ok(mem.mercy.every(h=>h.r===50&&h.arc===Math.PI/6));
 assert.deepEqual(dodge.custom(dodge.targets,mem),[]);
 const spread=structuredClone(snapshot.targets);spread.H1=[5,0];snapshot.effects(spread,mem);
 assert.ok(dodge.custom(dodge.targets,mem).some(e=>e.who==='H1'));
 const might=steps.filter(s=>s.name.includes('三連順劈')),strength=p.sections[1].slice(1);
 assert.equal(might.length,3);assert.equal(strength.filter(s=>s.name.includes('天踵後三連順劈')).length,3);
 const bad=structuredClone(might[0].targets);bad.H1=[...bad.MT];
 assert.ok(might.every(s=>s.custom(bad,{resolvedShapes:[]}).some(e=>e.who==='H1')));
 const b=s=>strength.find(x=>x.name.includes(s)),s3=b('第三圈'),s4=b('阿斯卡隆之仁・移開');
 const m={resolvedShapes:[]};s3.effects(s3.targets,m);assert.equal(m.mercy.length,8);
 assert.deepEqual(s4.custom(s4.targets,m),[]);
 const str=structuredClone(s3.targets);str.H1=[...s4.targets.H1];s3.effects(str,m);
 assert.ok(s4.custom(s4.targets,m).some(e=>e.who==='H1'));
});
test('P2 Strength stun snapshots crossed tank direction and tower window checks actual bladedance',()=>{
 const p=build(rng(9))[1],steps=p.sections[1].slice(1),charge=steps.find(s=>s.name.includes('交叉線、邪龍魔炎')),tower=steps.find(s=>s.name.includes('六塔'));
 const m={p2tethers:{MT:true,ST:true},resolvedShapes:[]};assert.deepEqual(charge.custom(charge.targets,m),[]);
 assert.equal(m.p2Blade.length,2);assert.equal(charge.freezeSeconds,4);
 const pose=structuredClone(tower.targets);pose.D1=[...pose.MT];
 assert.ok(tower.custom(pose,m).some(x=>x.who==='D1'&&x.msg.includes('聖光劍舞')));
 assert.ok(tower.tickCheck(pose,m,.4).some(x=>x.who==='D1'&&x.msg.includes('聖光劍舞')));
 pose.MT=[0,0];assert.ok(tower.tickCheck(pose,m,.5).some(x=>x.who==='MT'));
});
test('P3 random selected Drachenlance direction uses snapshot, actual range13 and full90 angle',()=>{
 const p=build(rng(8))[2],steps=p.sections[1].slice(1),snap=steps[0],dodge=steps[1],mem={resolvedShapes:[]},victim=snap.marks[0];
 snap.effects(snap.targets,mem);assert.equal(mem.p3Lance.r,13);assert.equal(mem.p3Lance.arc,Math.PI/2);
 const initial=mem.p3Lance.a,pose=structuredClone(snap.targets);pose[victim]=[8,7];
 snap.effects(pose,mem);assert.notEqual(mem.p3Lance.a,initial);
 assert.ok(dodge.custom(pose,mem).some(e=>e.who===victim));
 const ok=Object.fromEntries(roles.map(k=>[k,dodge.targetAt(k,0,pose,mem)]));assert.deepEqual(dodge.custom(ok,mem),[]);
 const last=steps.at(-1);assert.equal(last.hazards[0].a,Math.PI/2);assert.equal(last.hazards[0].r,13);
});

test('P1 final tank Skyblind snapshots actual 3y circles and rejects occupied bait areas',()=>{
 const phase=build(rng(42))[0],steps=phase.sections.at(-1).slice(1),last=steps.find(s=>s.name==='最後光圈'),stack=steps.at(-1);
 const mem={resolvedShapes:[]},bad=structuredClone(last.targets);
 bad.H1=[...bad.MT];
 assert.ok(last.custom(bad,mem).some(e=>e.who==='H1'&&e.msg.includes('最後坦克')));
 assert.ok(mem.resolvedShapes.some(h=>h.r===3&&h.x===bad.MT[0]&&h.y===bad.MT[1]));
 assert.ok(mem.resolvedShapes.some(h=>h.r===3&&h.x===bad.ST[0]&&h.y===bad.ST[1]));
 const shifted=structuredClone(last.targets);shifted.MT=[...stack.targets.H1];last.effects(shifted,mem);
 assert.deepEqual(mem.skyblind[0],shifted.MT);
 assert.ok(stack.custom(stack.targets,mem).some(e=>e.msg.includes('最後光圈未躲')));
 assert.equal(stack.propsAt(mem).filter(h=>h.label==='刻印').length,2);
 last.effects(last.targets,mem);assert.deepEqual(stack.custom(stack.targets,mem),[]);
});

test('P3 every simultaneous real jump emits 5y circle; other jumpers and non-jumpers are not exempt',()=>{
 const seed=78,pattern=earlyPatterns(rng(seed)),phase=build(rng(seed))[2],steps=phase.sections[0].slice(1);
 const jumps=[steps.find(s=>s.name.includes('第一跳與龍眼')),steps.find(s=>s.name.includes('第二次跳')),steps.find(s=>s.name.includes('第三跳與龍眼'))];
 for(const [i,step] of jumps.entries()){
  const rs=pattern.numberGroups[i],mem={facing:Object.fromEntries(rs.map(k=>[k,0])),resolvedShapes:[]};
  assert.deepEqual(step.custom(step.targets,mem),[]);
  assert.equal(mem.resolvedShapes.filter(h=>h.kind==='circle'&&h.r===5).length,rs.length);
  const bad=structuredClone(step.targets),jumper=rs[0],otherJumper=rs[1],nonJumper=roles.find(k=>!rs.includes(k));
  bad[otherJumper]=[...bad[jumper]];bad[nonJumper]=[...bad[jumper]];
  const result=step.custom(bad,mem);
  for(const who of [jumper,otherJumper,nonJumper])assert.ok(result.some(e=>e.who===who&&e.msg.includes('黑暗跳躍 5y')));
 }
});

test('P3 Soul Tether is two actual 5y tank circles; both tanks may overlap but all non-tanks must leave',()=>{
 const p=build(rng(38))[2],s=p.sections.at(-1).slice(1).find(s=>s.name==='追魂砲、三條武神槍');
 const mem={tethers:{MT:true,ST:true},resolvedShapes:[]};
 assert.deepEqual(s.custom(s.targets,mem),[]);
 assert.deepEqual(s.targets.MT,s.targets.ST);
 assert.ok(roles.filter(k=>k!=='MT'&&k!=='ST').every(k=>Math.hypot(...s.targets[k])>5));
 assert.equal(mem.resolvedShapes.filter(h=>h.kind==='circle'&&h.r===5).length,2);
 const bad=structuredClone(s.targets);bad.D1=[...s.targets.MT];
 assert.ok(s.custom(bad,mem).some(e=>e.who==='D1'&&e.msg.includes('追魂砲 5y')));
 const off=structuredClone(s.targets);off.MT=[1.8,0];off.H1=[6,0];
 assert.ok(s.custom(off,mem).some(e=>e.who==='H1'&&e.msg.includes('追魂砲 5y')));
 assert.ok(mem.resolvedShapes.some(h=>h.kind==='circle'&&h.r===5&&h.x===1.8&&h.y===0));
});

test('P1 Execution uses actual ST 5y circle rather than planned position',()=>{
 const p=build(rng(71))[0],s=p.sections[1].slice(1).find(s=>s.name==='處刑・副坦克承受');
 const mem={resolvedShapes:[]},good=s.targets;
 assert.deepEqual(s.custom(good,mem),[]);
 const bad=structuredClone(good),src=bad.ST,nearest=roles.filter(k=>k!=='ST').sort((a,b)=>Math.hypot(bad[a][0]-src[0],bad[a][1]-src[1])-Math.hypot(bad[b][0]-src[0],bad[b][1]-src[1]))[0],dst=bad[nearest],d=Math.hypot(dst[0]-src[0],dst[1]-src[1]);
 bad.ST=src.map((x,i)=>x+1.9*(dst[i]-x)/d);
 const hit=otherThanST=>Math.hypot(bad[otherThanST][0]-bad.ST[0],bad[otherThanST][1]-bad.ST[1])<=5;
 assert.ok(roles.some(k=>k!=='ST'&&hit(k)));
 assert.ok(s.custom(bad,mem).some(e=>e.who!=='ST'&&e.msg.includes('實際處刑')));
 assert.ok(mem.resolvedShapes.some(h=>h.kind==='circle'&&h.r===5&&h.x===bad.ST[0]&&h.y===bad.ST[1]));
});

test('P2 legal independent inner/outer sets cover all 4212 combinations with valid TUUF route even forced cursed',()=>{
 const masks=[[-1],[0],[1],[-1,0],[-1,1],[0,1]],meteor=['MT','H2','ST','H1'],non=['D3','D2','D4','D1'];
 const angle=p=>(Math.round(Math.atan2(p[0],-p[1])*180/Math.PI)+360)%360;
 const polar=(d,r)=>[r*Math.sin(d*Math.PI/180),-r*Math.cos(d*Math.PI/180)];
 const between=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 let total=0,cursed=0,flex=0;
 for(const a of masks)for(const b of masks)for(const c of masks)for(const d of masks){
  const outer=[a,b,c,d],n=outer.flat().length;if(n!==5&&n!==6)continue;
  for(let mask=1;mask<16;mask++){
   const inner=[0,1,2,3].filter(i=>mask&(1<<i));if(inner.length!==8-n)continue;
   total++;const plan=assignMeteorTowers(outer,inner,meteor,non);
   const actual=Object.values(plan.positions),expected=[...outer.flatMap((q,i)=>q.map(x=>polar(i*90+x*30,18))),...inner.map(i=>polar(i*90+45,6))];
   assert.equal(actual.length,8);assert.equal(new Set(actual.map(p=>p.map(x=>x.toFixed(3)).join(','))).size,8);
   for(const p of expected)assert.ok(actual.some(a=>between(a,p)<1e-5));
   const minPenalty=Math.min(...a.flatMap(x=>c.map(y=>Math.abs(x-y))));assert.equal(Math.abs(plan.best[0]-plan.best[1]),minPenalty);
   if(minPenalty===2){cursed++;assert.ok(plan.gaps.includes(120))}
   for(const q of plan.needsInner){const i=non.indexOf(q);if(inner.includes(i))assert.ok(between(plan.positions[q],polar(i*90+45,6))<1e-5);else flex++}
   const drops=[];
   for(const k of [meteor[0],meteor[2]]){
    const start=angle(plan.positions[k]);let last;
    for(let i=0;i<7;i++){const point=polar(start+i*plan.strides[k],20.3);if(last)assert.ok(plan.strides[k]*Math.PI/180*20.3<=1.4*6.4+1e-5);
      for(const previous of drops)assert.ok(between(previous,point)>=5-1e-5,'meteor layout overlaps');drops.push(point);last=point;}
    // Final opposite cardinal is reachable during final knockback + tower windows.
    const finish=polar(k===meteor[0]?180:0,18);assert.ok(between(last,finish)<=5.2*6.4+1e-5);
   }
  }
 }
 assert.equal(total,4212);assert.ok(cursed>0);assert.ok(flex>0);
});
test('P2 source example inner flex and forced 120° pattern assign real tower coordinates',()=>{
 const m=['MT','H2','ST','H1'],n=['D3','D2','D4','D1'],angle=p=>(Math.round(Math.atan2(p[0],-p[1])*180/Math.PI)+360)%360;
 // Example #2: west nonmeteor has no clockwise tower, thus flexes NE.
 const ex=assignMeteorTowers([[0,1],[-1],[0],[0]],[0,1,2],m,n);
 assert.equal(angle(ex.positions.D2),135);assert.equal(angle(ex.positions.D4),225);assert.equal(angle(ex.positions.D1),45);
 const forced=assignMeteorTowers([[-1],[0,1],[1],[0,-1]],[1,3],m,n);
 assert.deepEqual(forced.best,[-1,1]);assert.ok(forced.gaps.includes(120));
 assert.deepEqual([...forced.allowed.D3].sort(),['D3','D4']);assert.deepEqual([...forced.allowed.D4].sort(),['D3','D4']);
 const short=Object.entries(forced.strides).find(([k,v])=>v<20);assert.ok(short);assert.ok(Math.abs(short[1]-120/7)<1e-6);
});


test('P3 four towers validate fixed H/R and tank/melee priority, with all legal pip patterns',()=>{
 const fixed=['D3','D4','H2','H1'],flex=['MT','ST','D2','D1'];
 let patterns=0;
 for(let a=1;a<=4;a++)for(let b=1;b<=4;b++)for(let c=1;c<=4;c++)for(let d=1;d<=4;d++){
  const pips=[a,b,c,d];if(pips.reduce((x,y)=>x+y)!==8)continue;patterns++;
  const assigned=assignFourTowers(pips);assert.deepEqual(fixed.map(k=>assigned[k]),[0,1,2,3]);
  assert.deepEqual([0,1,2,3].map(i=>roles.filter(k=>assigned[k]===i).length),pips);
  // Independently resolve flex in reverse order to prove no legal ambiguous distribution is excluded.
  const remaining=pips.map(n=>Math.max(n-2,0)),reverse=Object.fromEntries(fixed.map((k,i)=>[k,i]));
  for(const i of [3,2,1,0])if(pips[i]>=2)reverse[flex[i]]=i;else{const next=[(i+1)%4,(i+3)%4,(i+2)%4].find(j=>remaining[j]>0);assert.notEqual(next,undefined);remaining[next]--;reverse[flex[i]]=next;}
  assert.deepEqual(assigned,reverse,`flex priority changed by ordering ${pips}`);
 }
 assert.equal(patterns,31);
 const cold=build(rng(1))[2].sections[1].find(s=>s?.name==='四塔人數判定');
 const swap=structuredClone(cold.targets);[swap.H1,swap.H2]=[swap.H2,swap.H1];
 const fixedErrors=resolve(cold,swap,{});assert.ok(fixedErrors.some(e=>e.who==='H1'&&e.msg.includes('固定塔')));assert.ok(fixedErrors.some(e=>e.who==='H2'&&e.msg.includes('固定塔')));
 assert.ok(!fixedErrors.some(e=>e.msg.includes('人數')),'regression preserves pips while changing fixed assignments');
 let flexFailure=false,alternatePosition=false;
 const seen=new Set();for(let seed=0;seed<300;seed++){
  const pattern=earlyPatterns(rng(seed));seen.add(pattern.pips.join(','));const step=build(rng(seed))[2].sections[1].find(s=>s?.name==='四塔人數判定'),map=assignFourTowers(pattern.pips);
  assert.deepEqual(resolve(step,step.targets,{}),[]);
  const alternate=structuredClone(step.targets);for(const k of roles){const q=step.props[map[k]];alternate[k]=[q.x+.8,q.y-.8];}
  assert.deepEqual(resolve(step,alternate,{}),[],'any position inside each assigned tower is legal');alternatePosition=true;
  const pair=flex.flatMap((k,i)=>flex.slice(i+1).map(j=>[k,j])).find(([k,j])=>map[k]!==map[j]);if(pair){const bad=structuredClone(step.targets);[bad[pair[0]],bad[pair[1]]]=[bad[pair[1]],bad[pair[0]]];const errors=resolve(step,bad,{});assert.ok(errors.some(e=>e.who===pair[0]&&e.msg.includes('優先序')));assert.ok(errors.some(e=>e.who===pair[1]&&e.msg.includes('優先序')));assert.ok(!errors.some(e=>e.msg.includes('人數')));flexFailure=true;}
 }
 assert.ok(flexFailure&&alternatePosition);assert.equal(seen.size,31);
});

test('P2 actual storm donut and four fire circles persist through KB, r7 ice/fire reject user ingress',()=>{
 const p=build(rng(92))[1],steps=p.sections[3].slice(1),storm=steps[0],first=steps[1],meteor=steps[2],kb=steps.at(-2),final=steps.at(-1),mem={resolvedShapes:[]};
 assert.equal(storm.hazards.filter(h=>h.kind==='circle'&&h.r===7).length,4);
 assert.ok(storm.hazards.some(h=>h.kind==='donut'&&h.inner===15&&h.r===30));
 storm.effects(storm.targets,mem);
 const bad=structuredClone(meteor.targets);bad.D1=[Math.SQRT1_2*12,-Math.SQRT1_2*12];
 assert.ok(meteor.custom(bad,mem).some(e=>e.who==='D1'&&e.msg.includes('火圈')));
 assert.ok(meteor.tickCheck(bad,mem).some(e=>e.who==='D1'&&e.msg.includes('火圈')));
 bad.D1=[...mem.ice[0]];
 assert.ok(meteor.tickCheck(bad,mem).some(e=>e.who==='D1'&&e.msg.includes('冰圈')));
 assert.ok(first.tickCheck(bad,mem,3).some(e=>e.who==='D1'&&e.msg.includes('冰圈')));
 assert.ok(kb.propsAt(mem).some(h=>h.label==='火圈'));
 kb.effects(structuredClone(kb.targets),mem);
 assert.equal(mem.ice.length,0);
 assert.ok(final.props.every(h=>h.label!=='火圈'&&h.label!=='冰圈'));
});
test('P2 fire-safe NPC paths at 120Hz for 96 seeds including cursed N/S, all actual collision checks',()=>{
 let cursed=0;
 for(let i=0;i<96;i++){
  const pat=earlyPatterns(rng(i));if(Math.min(...pat.outerSlots[0].flatMap(a=>pat.outerSlots[2].map(b=>Math.abs(a-b))))===2)cursed++;
  const p=build(rng(i))[1],steps=p.sections[3].slice(1),pos=structuredClone(steps[0].initial),mem={};
  for(const step of steps){
   for(let t=1/120;t<step.sec+1e-8;t+=1/120){
    for(const k of roles){const dst=step.targetAt?.(k,t,pos,mem)||step.targets[k];pos[k]=move(pos[k],dst,1/120)}
    assert.deepEqual(step.tickCheck?.(pos,mem,t,step)||[],[],step.name+' seed '+i+' time '+t);
   }
   Object.assign(mem,solvedMem(step));
   const result=resolve({...step,arenaShape:'circle',arenaRadius:21},pos,mem);
   assert.deepEqual(result,[],step.name+' seed '+i);step.effects?.(pos,mem,step);
  }
 }
 assert.ok(cursed>0);
});

test('P1 Heavensblaze locks actual farthest north-reference target and excludes actual charge owner',()=>{
 const p=build(rng(0))[0],steps=p.sections[0].slice(1),charge=steps.find(s=>s.name==='無維空間、聖盾猛擊'),stack=steps.find(s=>s.name==='團隊分攤');
 const reverse=Object.fromEntries(roles.map(k=>[k,k==='MT'?[0,5]:[0,-5]])),badMem={openingTetherOwner:'MT',resolvedShapes:[]};
 assert.ok(charge.custom(reverse,badMem).some(e=>e.who==='MT'&&e.msg.includes('蒼天熾焰點名')));
 assert.equal(badMem.heavensblaze.target,'MT');
 assert.ok(stack.custom(reverse,badMem).length>0);
 const valid=structuredClone(charge.targets);valid.MT=[-2,-4.5];valid.D1=[0,5.95];
 const good={openingTetherOwner:'MT',resolvedShapes:[]};
 assert.deepEqual(charge.custom(valid,good),[]);assert.equal(good.heavensblaze.target,'D1');
 assert.equal(good.heavensblaze.forbidden,'MT');assert.deepEqual(stack.custom(valid,good),[]);
 // Cast target must remain D1 even if a different ally later becomes the farthest.
 valid.D1=[0,4];valid.H1=[0,5.95];assert.deepEqual(stack.custom(valid,good),[]);assert.equal(good.heavensblaze.target,'D1');
 const missed=structuredClone(valid);missed.D1=[0,-4.5];
 assert.ok(stack.custom(missed,good).some(e=>e.who==='H1'&&e.msg.includes('實際蒼天熾焰')));
 assert.ok(stack.custom(missed,good).some(e=>e.who==='MT'&&e.msg.includes('不可進入')));
});
test('P1 Planar Prison pulls into west ring, true E H/R and true W M/T, and actual wing identity persists',()=>{
 const p=build(rng(7))[0],steps=p.sections.at(-1).slice(1),pull=steps[0],w1=steps[1],w2=steps[2],w3=steps[3],w4=steps[4],last=steps[5];
 const pos=structuredClone(pull.initial);pull.effects(pos,{});
 assert.ok(roles.every(k=>Math.hypot(pos[k][0]+11,pos[k][1])<2));
 assert.ok(w2.targets.H1[0]>-11&&w2.targets.H2[0]>-11);
 assert.ok(w3.targets.D1[0]<-11&&w3.targets.D2[0]<-11);
 assert.ok(w4.targets.D3[0]>-11&&w4.targets.D4[0]>-11);
 assert.ok(last.targets.MT[0]<-11&&last.targets.ST[0]<-11);
 const escaped=structuredClone(w1.targets);escaped.D1=[0,0];
 assert.ok(w1.tickCheck(escaped,{}).some(e=>e.who==='D1'&&e.msg.includes('空間牢獄')));
 const wrong=structuredClone(w1.targets);[wrong.D1,wrong.H1]=[wrong.H1,wrong.D1];
 const mem={resolvedShapes:[]};assert.ok(w1.custom(wrong,mem).some(e=>e.who==='D1'));
 w1.effects(wrong,mem);assert.ok(mem.brightBaits[0].includes('D1'));
 const actual=structuredClone(w2.targets);actual.D1=[-4.8,2.4];w2.effects(actual,mem);
 assert.ok(mem.skyblind.some(v=>v[0]===actual.D1[0]&&v[1]===actual.D1[1]));
});
test('P1 HMRT west ring full actual 120Hz movement remains inside circle',()=>{
 for(let i=0;i<8;i++){
  const p=build(rng(i))[0],steps=p.sections.at(-1).slice(1),pos=structuredClone(steps[0].initial),mem={};
  for(const s of steps){
   for(let t=1/120;t<=s.sec+1e-8;t+=1/120){
    for(const k of roles)pos[k]=move(pos[k],s.targets[k],1/120);
    assert.deepEqual(s.tickCheck?.(pos,mem,t,s)||[],[],s.name+' seed '+i+' time '+t);
   }
   Object.assign(mem,solvedMem(s));assert.deepEqual(resolve({...s,arenaShape:'square',arenaRadius:22},pos,mem),[],s.name);s.effects?.(pos,mem,s);
  }
 }
});

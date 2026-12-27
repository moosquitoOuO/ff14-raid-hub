import test from 'node:test';
import assert from 'node:assert/strict';
import {createEngine,getPhases,roles,DT,evaluate,hits} from '../../src/content/raids/m9s/realtime/engine.mjs';
import {visibleFrame} from '../../public/workshop/realtime-shared/arena.mjs';
const sampleSeeds=['0','1','2','3','5','7','mmw','early8'];
const follow=(e,role)=>{e.start();let ticks=0;while(e.view().state==='running'&&ticks++<14000){const f=e.view(),p=f.pos[role],d=f.step.targets[role].map((x,i)=>x-p[i]);e.tick(d.map(x=>x/Math.max(6.4*DT,Math.hypot(...d))));if(Number.isFinite(f.step.facingTargets?.[role]))e.face(f.step.facingTargets[role]);}assert.equal(e.view().state,'done');return e.view();};
test('source waymarks retain original world offsets and 4A1 vs 1A2',()=>{
 const p=getPhases('1'),m9=p.find(x=>x.id==='m9-half'),m10=p.find(x=>x.id==='m10-water'),m11=p.find(x=>x.id==='m11-weapons'),p1=p.find(x=>x.id==='m12a-orbs'),p2=p.find(x=>x.id==='m12b-kick');
 assert.deepEqual(m9.waymarks[0],['A',0,-7]);assert.deepEqual(m10.waymarks[1],['B',12.856,-.067]);assert.deepEqual(m11.waymarks[4],['1',-16.048,-11.208]);
 assert.deepEqual(p1.waymarks[1],['B',3.49,-6.998]);assert.deepEqual(p2.waymarks[4],['1',8,-8]);assert.equal(p1.steps[0].arenaHalfHeight,15);assert.equal(p2.steps[0].arenaShape,'circle');
});
for(const id of getPhases('1').map(p=>p.id)){
 test(id+' deterministic authored routes in all eight roles',()=>{
  for(const seed of sampleSeeds)for(const role of roles){const e=createEngine({phaseId:id,seed,role});const f=follow(e,role);assert.equal(f.fails,0,JSON.stringify({id,seed,role,events:f.events.filter(x=>x.result.length)}));}
 });
 test(id+' real failure when idle / actual position evaluated',()=>{
  let failed=0;
  for(const role of roles){const e=createEngine({phaseId:id,seed:'5',role});e.start();let ticks=0;while(e.view().state==='running'&&ticks++<14000)e.tick([0,0]);if(e.view().fails)failed++;}
  assert.ok(failed>0,'At least one idle role must trigger an actual failure');
 });
}
test('knockback travels ten yalms unless action activated, outside is failure',()=>{
 const a=createEngine({seed:'5',phaseId:'m10-wave',role:'MT'});a.start();let before,after;
 while(a.view().index===0){before=[...a.view().pos.MT];a.tick([0,0]);}
 after=a.view().pos.MT;assert.ok(Math.abs(Math.hypot(after[0]-before[0],after[1]-before[1])-10)<1e-6);
 const b=createEngine({seed:'5',phaseId:'m10-wave',role:'MT'});b.start();assert.ok(b.action());while(b.view().index===0)b.tick([0,0]);assert.deepEqual(b.view().pos.MT,b.view().phase.start.MT);
});
test('pause freezes all positions and time; reset retains seed selection',()=>{
 const e=createEngine({seed:'mmw',phaseId:'m12a-orbs',role:'D3'}),f=e.view();e.start();e.tick([1,0]);e.pause();const stopped=JSON.stringify(e.view().pos),t=e.view().t;
 for(let i=0;i<120;i++)e.tick([1,0]);assert.equal(e.view().t,t);assert.equal(JSON.stringify(e.view().pos),stopped);e.reset();assert.deepEqual(e.view().pos,e.view().phase.start);assert.equal(e.view().t,0);assert.equal(e.view().state,'ready');
});
test('native hazards not predicted except author-confirmed visible cones; positive checks use position not target proximity',()=>{
 for(const p of getPhases('1'))for(const s of p.steps)for(const h of s.hazards||[])if(h.show)assert.equal(p.id,'m9-aether');
 const positions=Object.fromEntries(roles.map((r,i)=>[r,[i*4,0]]));
 const result=evaluate({checks:[{kind:'tower',roles:['MT'],center:[0,0],r:4.1}]},positions,{poison:[]});assert.ok(result.result.some(x=>x.who==='ST'));
 assert.ok(hits({kind:'rect',x:0,y:0,a:0,w:40,h:10},[19,4.9]));assert.ok(!hits({kind:'rect',x:0,y:0,a:0,w:40,h:10},[19,5.1]));
});
test('Mortal Slayer source constraint: exact four each side and two purple same side',()=>{
 let same=false;
 for(const seed of sampleSeeds){const p=getPhases(seed).find(p=>p.id==='m12a-orbs'),waves=p.steps.map(s=>s.checks[0].orbs);
 const all=waves.flat(),purple=all.filter(o=>o.purple);assert.equal(all.length,8);assert.equal(purple.length,2);assert.equal(purple[0].side,purple[1].side);assert.equal(all.filter(o=>o.side===1).length,4);assert.equal(new Set(all.map(o=>o.expected)).size,8);same||=waves.some(x=>x[0].side===x[1].side);}
 assert.ok(same);
});
test('MMW third saw pair is east/west and every authored target avoids both lanes and cleave',()=>{
 for(const seed of sampleSeeds){const p=getPhases(seed).find(p=>p.id==='m9-saws');for(const s of p.steps.filter(s=>s.name.includes('Half Moon'))){
  const final=s.name.includes('3.');const h=s.hazards.at(-1);
  assert.equal(h.w,final?10:20);assert.equal(h.h,final?2*s.arenaHalfHeight:s.arenaHalfHeight);
  for(const k of roles)for(const h of s.hazards)assert.equal(hits(h,s.targets[k]),false,seed+' '+s.name+' '+k);
 }}
});
test('MMW finale replays clockwise? No: double water dodges counterclockwise',()=>{
 let seen=false;
 for(const seed of sampleSeeds){const p=getPhases(seed).find(p=>p.id==='m10-finale'),[a,b]=p.steps;if(a.name.startsWith('Reverse'))continue;seen=true;for(const k of roles){const delta=Math.atan2(b.targets[k][1],b.targets[k][0])-Math.atan2(a.targets[k][1],a.targets[k][0]);assert.ok(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta))+Math.PI/8)<1e-8);}}assert.ok(seen);
});
test('MMW Act1 absolute MT group left and melee north',()=>{
 for(const seed of sampleSeeds){const s=getPhases(seed).find(p=>p.id==='m12a-act1').steps.at(-1),spread=s.checks[0].roles;
  assert.ok(s.targets[spread[0]][0]<s.targets[spread[1]][0]);
  assert.ok(s.targets[spread[0]][1]<0&&s.targets[spread[1]][1]<0&&s.targets[spread[2]][1]>0&&s.targets[spread[3]][1]>0);
 }
});
test('Mortal Slayer native orb births are successive pairs without future markers',()=>{
 const s=getPhases('1').find(p=>p.id==='m12a-orbs').steps[0];
 assert.equal(s.sec,10.7);
 for(let i=0;i<4;i++)assert.equal(s.propsAt({},s,2*i).length,2*(i+1));
});
test('Stampede six-person route begins center then fixed arena A',()=>{
 for(const seed of sampleSeeds){const p=getPhases(seed).find(p=>p.id==='m11-stampede'),s=p.steps[1];
 const idle=roles.filter(k=>!s.status[k]);const mean=[0,1].map(i=>idle.reduce((n,k)=>n+s.targets[k][i],0)/idle.length);assert.ok(Math.abs(mean[0])<.0001&&Math.abs(mean[1]+9)<.0001);}
});
test('Orbital Omen second pair appears with cone cast, not before',()=>{
 const s=getPhases('1').find(p=>p.id==='m11-orbital').steps[0];
 assert.equal(s.propsAt({},s,0).length,2);assert.equal(s.propsAt({},s,4.69).length,2);
 assert.equal(s.propsAt({},s,4.7).length,4);assert.equal(s.propsAt({},s,7.9).length,8);
 assert.ok(s.propsAt({},s,4.7).every(p=>p.color==='#9d63c6'));
});
test('M12 orb opening does not pre-position players or AI for undisclosed purple side',()=>{
 const phases=sampleSeeds.map(seed=>getPhases(seed).find(p=>p.id==='m12a-orbs'));
 for(const p of phases)assert.deepEqual(p.start,phases[0].start);
 let checked=false;
 for(const p of phases){const s=p.steps[0],visible=s.propsAt({},s,0);if(visible.some(o=>o.label==='Purple'))continue;checked=true;for(const k of roles)assert.deepEqual(s.targetAt(k,0),p.start[k]);}
 assert.ok(checked);
});
test('M12 legal green alternate produces strategy advisory and actual poison; repeated hit fails',()=>{
 const phase=sampleSeeds.map(seed=>getPhases(seed).find(p=>p.id==='m12a-orbs')).find(p=>p.steps[0].checks[0].orbs.some(x=>!x.purple&&x.expected.startsWith('D'))),step=phase.steps[0],hit=step.checks[0].orbs.find(x=>!x.purple&&x.expected.startsWith('D'));
 assert.ok(hit);
 const other=['D1','D2','D3','D4'].find(k=>!step.checks[0].orbs.some(o=>o.expected===k));
 const pos=structuredClone(step.targets);[pos[hit.expected],pos[other]]=[pos[other],pos[hit.expected]];
 const mem={poison:[]};const outcome=evaluate(step,pos,mem);
 assert.deepEqual(outcome.result,[]);assert.ok(outcome.guidance.some(g=>g.who===other&&g.msg.includes(hit.expected)));assert.ok(mem.poison.includes(other));assert.ok(!mem.poison.includes(hit.expected));
 const next=phase.steps[1].statusAt(mem);assert.equal(next[other],'Poison');assert.equal(next[hit.expected],undefined);
 assert.ok(evaluate(step,pos,mem).result.some(f=>f.who===other&&f.msg.includes('毒易傷')));
});
test('Ultrasonic Amp and tank spread use observed full 100-degree cone (45983/47235)',()=>{
 const p=getPhases('1').find(p=>p.id==='m9-cage');
 for(const s of p.steps.filter(s=>s.name.startsWith('Ultrasonic'))){
  const h=s.checks[0];assert.ok(Math.abs(h.arc-100*Math.PI/180)<1e-8);
  assert.equal(hits({kind:'cone',x:0,y:0,a:0,r:40,arc:h.arc},[10*Math.cos(49*Math.PI/180),10*Math.sin(49*Math.PI/180)]),true);
  assert.equal(hits({kind:'cone',x:0,y:0,a:0,r:40,arc:h.arc},[10*Math.cos(51*Math.PI/180),10*Math.sin(51*Math.PI/180)]),false);
 }
});
test('Mortal Slayer splash recipients gain actual poison and cannot take another orb',()=>{
 const phase=getPhases('1').find(p=>p.id==='m12a-orbs'),step=phase.steps[0];
 const orb=step.checks[0].orbs[0],bait=orb.expected;
 const bystander=roles.find(k=>!step.checks[0].orbs.some(o=>o.expected===k));
 const pos=structuredClone(step.targets);
 // Put an unassigned player 4y behind the actual bait, so it is hit by
 // splash but not a closer target than the designated bait.
 const origin=step.checks[0].origin,p=pos[bait],d=[p[0]-origin[0],p[1]-origin[1]],n=Math.hypot(...d);
 pos[bystander]=[p[0]+4*d[0]/n,p[1]+4*d[1]/n];
 const mem={poison:[]},outcome=evaluate(step,pos,mem);
 assert.ok(outcome.result.some(f=>f.who===bystander&&f.msg.includes('爆炸波及')));
 assert.ok(mem.poison.includes(bystander));assert.equal(phase.steps[1].statusAt(mem)[bystander],'Poison');
 assert.equal(new Set(mem.poison).size,mem.poison.length);
 // A subsequent actual AoE (even as a bystander) must reject repeat poison.
 assert.ok(evaluate(step,pos,mem).result.some(f=>f.who===bystander&&f.msg.includes('毒易傷')));
});
test('Act 3 has both real island patterns, projects actual player position and freezes before 9y spread',()=>{
 const variants=new Set();
 for(let i=0;i<30;i++){
   const p=getPhases(String(i)).find(p=>p.id==='m12a-act3'),[floor,bind,spread,tower]=p.steps;
   variants.add(JSON.stringify(bind.arenaRects));
   const mem={data:{}},pos=structuredClone(bind.targets);
   bind.after(pos,mem);
   assert.equal(mem.data.act3Towers.length,8);
   for(const t of mem.data.act3Towers){const d=t.p.map((x,j)=>x-pos[t.from][j]);assert.ok((Math.abs(d[0])===30&&d[1]===0)||(Math.abs(d[1])===20&&d[0]===0));}
   assert.deepEqual(evaluate(spread,pos,mem).result,[]);
   assert.deepEqual(evaluate(tower,pos,mem).result,[]);
   assert.deepEqual(spread.frozenRoles,roles);assert.equal(spread.checks[1].r,9);
   pos.MT=pos.MT.map((x,j)=>x+(j===0?1:0));const original=mem.data.act3Towers.find(t=>t.from==='MT').p;bind.after(pos,mem);assert.deepEqual(mem.data.act3Towers.find(t=>t.from==='MT').p,[original[0]+1,original[1]]);
   pos.MT=[0,0];assert.ok(evaluate(floor,pos,mem).result.some(f=>f.who==='MT'));
 }
 assert.equal(variants.size,2);
});
test('Curtain Call retains overlapping three-second puddle cast snapshots and actual chain breaks',()=>{
 const p=getPhases('1').find(p=>p.id==='m12a-act4'),mem={data:{},tickFlash:[],tickFailures:[]},[s1,s2]=p.steps;
 const pos=structuredClone(p.start);
 s1.enter(pos,mem);assert.equal(mem.data.ccPuddles[0].due,3);
 for(const k of roles)pos[k]=[...s1.targets[k]];
 s2.enter(pos,mem);assert.equal(mem.data.ccPuddles[1].due,4.9);assert.equal(s2.propsAt(mem,s2,0).filter(q=>q.kind==='circle').length,2);
 const chain=p.steps.find(s=>s.name.includes('tether break'));chain.enter(pos,mem);assert.equal(chain.linksAt(mem).length,4);
 for(const k of roles)pos[k]=[...chain.targets[k]];chain.update(pos,mem);assert.equal(chain.linksAt(mem).length,0);assert.equal(mem.data.ccBroken.length,4);
 assert.equal(p.steps.at(-1).hazards.length,5);assert.ok(p.steps.at(-1).hazards.every(x=>x.r===12));
});
test('Gray Nine green replays alternating defam/stack with sample roles, actual player-target geometry and five-second paired cadence',()=>{
 const orders=new Set();
 for(let i=0;i<24;i++){
  const p=getPhases(String(i)).find(p=>p.id==='m12b-gray-green');
  const [recap,...waves]=p.steps;assert.equal(waves.length,4);
  assert.equal(recap.propsAt({},recap,0).length,5);
  assert.equal(recap.propsAt({},recap,3).length,9);
  const rs=waves.map(w=>evaluate(w,w.targets,{}));
  assert.ok(rs.every(r=>r.result.length===0));
  const types=rs.map(x=>x.flash[0].r);assert.deepEqual(types,types[0]===20?[20,5,20,5]:[5,20,5,20]);orders.add(types.join(','));
  const time=waves.reduce((a,w)=>a+w.sec,0);assert.ok(Math.abs(time-(25.5+(types[3]===20?1.2:0)))<1e-8);
 }
 assert.equal(orders.size,2);
});

test('M9 deadly first-wave source cast timing and native cues',()=>{
 const phase=getPhases('mmw').find(p=>p.id==='m9-deadly'),[s0,s1,s2,s3]=phase.steps;
 assert.equal(s0.sec,5.2);assert.ok(Math.abs(s0.sec+s1.sec-12.2)<1e-9);
 assert.ok(Math.abs(s0.sec+s1.sec+s2.sec-13.2)<1e-9);
 assert.deepEqual(s1.checks.map(c=>[c.roles[0],c.r]),[['MT',3],['ST',3]]);
 assert.equal(s0.propsAt({},s0,4).filter(p=>p.kind==='tower').length,0);
 assert.equal(s1.propsAt({},s1,0).filter(p=>p.kind==='tower').length,2);
 assert.equal(s1.propsAt({},s1,.9).filter(p=>p.kind==='circle').length,0);
 assert.equal(s1.propsAt({},s1,1).filter(p=>p.kind==='circle').length,1);
 assert.equal(s2.propsAt({},s2,0).filter(p=>p.label==='Fatal Flail').length,2);
 assert.equal(s3.propsAt({},s3,0).find(p=>p.kind==='circle').r,3);
 assert.equal(s3.propsAt({},s3,2).find(p=>p.kind==='circle').r,4);
 const y=t=>s0.propsAt({},s0,t).find(p=>p.kind==='saw'&&p.x===7.5).y;
 assert.ok(y(4)>y(2));
});
test('M9 deadly moving saw and puddle collisions use actual player coordinates',()=>{
 const phase=getPhases('mmw').find(p=>p.id==='m9-deadly'),s=phase.steps[0];
 const p=structuredClone(s.targets),m={tickFailures:[]};p.MT=[7.5,-17];
 s.update(p,m,1.1,DT);assert.ok(m.tickFailures.some(f=>f.who==='MT'&&f.msg.includes('電鋸')));
 const s3=phase.steps[3],q=structuredClone(s3.targets),mem={tickFailures:[]};q.MT=[-1.3,0];
 s3.update(q,mem,1,DT);assert.equal(mem.tickFailures.length,0);
 s3.update(q,mem,2,DT);assert.ok(mem.tickFailures.some(f=>f.who==='MT'&&f.msg.includes('電杖')));
});


test('Replication 2 synchronizes actual jump landing, cast cue timings and branch-neutral wait',()=>{
 const p=getPhases('1').find(x=>x.id==='m12b-replication2'),find=n=>p.steps.find(s=>s.name===n),times={};let t=3092.5;for(const s of p.steps){times[s.name]=[t,t+s.sec];t+=s.sec;}
 const position=structuredClone(find('Firefall Splash').targets),a=Object.keys(position).find(k=>position[k][0]===0&&position[k][1]===-12.5);assert.equal(a,'D4');position[a]=[4,-11];const mem={data:{},facing:{}};
 evaluate(find('Firefall Splash'),position,mem);assert.deepEqual(mem.data.repJump,[4,-11]);
 for(const s of p.steps.slice(p.steps.indexOf(find('Scalding Waves')))){const v=visibleFrame({phase:p,step:s,pos:position,mem,t:0,state:'running',hero:a,hints:false});assert.deepEqual(v.boss.p,[4,-11]);assert.equal(v.hint,null);assert.equal(v.hazards.length,0);}
 const near=find('Netherwrath Near');assert.ok(near);assert.ok(Math.abs(times[near.name][0]-3154.4)<1e-8);assert.ok(Math.abs(times[near.name][1]-3159.4)<1e-8);assert.ok(Math.abs(times['Reenactment'][1]-3151.3)<1e-8);assert.ok(Math.abs(times['Hemorrhagic Projection · Snaking Kick cast'][0]-3136.1)<1e-8);assert.equal(find('Hemorrhagic Projection · Snaking Kick cast').bossHeading,find('Snaking Kick').bossHeading);
 for(const label of ['Recovery','Reenactment','Reenactment · Await cast']){const s=find(label);assert.doesNotMatch(s.name,/Near|Far/);assert.deepEqual(s.targets,find('Recovery').targets);}
 const replay=find('Reenactment · 1/3'),frame=visibleFrame({phase:p,step:replay,pos:position,mem,t:0,state:'running',hero:a,hints:false});assert.equal(frame.props.filter(q=>q.model==='clone').length,8);assert.equal(frame.props.filter(q=>Number.isFinite(q.facingCue)).length,8);const h=replay.hazards[0],cue=frame.props.find(q=>Math.hypot(q.x-h.x,q.y-h.y)<1e-8);assert.equal(h.a,cue.facingCue);
});

test('Replication 2 rejects overlapping pairs and overfull replay stacks; valid splits and strategy advice stay distinct',()=>{
 const p=getPhases('1').find(x=>x.id==='m12b-replication2'),pair=p.steps.find(s=>s.name==='Timeless Spite / Mana Burst replay'),replay=p.steps.find(s=>s.name==='Heavy Slam replay · B/D');const mem={data:{repJump:[0,-12.5]},facing:{}};
 const overlap=Object.fromEntries(roles.map((q,i)=>[q,[14,-4.1-i*.06]]));overlap.D4=[0,-11];overlap.MT=[.5,-11];
 assert.ok(evaluate(pair,overlap,mem).result.some(q=>q.msg==='同時承受兩個分攤'));assert.equal(evaluate(pair,pair.targets,mem).result.length,0);
 const west=[-13,0],east=[13,0],bad=Object.fromEntries(roles.map((q,i)=>[q,i<5?west:east]));assert.ok(evaluate(replay,bad,mem).result.some(q=>q.msg==='投影分攤超過四人'));const empty=Object.fromEntries(roles.map(q=>[q,[0,-15]]));assert.ok(evaluate(replay,empty,mem).result.some(q=>q.msg==='投影分攤無人承受'));
 assert.equal(evaluate(replay,replay.targets,mem).result.length,0);
 const swapped=structuredClone(replay.targets);[swapped.MT,swapped.H1]=[swapped.H1,swapped.MT];const r=evaluate(replay,swapped,mem);assert.equal(r.result.length,0);assert.ok(r.guidance.some(q=>q.msg.startsWith('MMW 順位建議')));
 const actual=p.steps.find(s=>s.name==='Heavy Slam'),wrong=structuredClone(actual.targets);const [left,right]=Object.keys(wrong).reduce((acc,q)=>{acc[wrong[q][0]<0?0:1].push(q);return acc;},[[],[]]);[wrong[left[0]],wrong[right[0]]]=[wrong[right[0]],wrong[left[0]]];const r2=evaluate(actual,wrong,mem);assert.equal(r2.result.length,0);assert.ok(r2.guidance.length);
});


test('Replication 2 allows original MMW Near/Far partner swaps within 3C and A2',()=>{
 const p=getPhases('1').find(x=>x.id==='m12b-replication2'),pair=p.steps.find(s=>s.name==='Timeless Spite / Mana Burst replay'),mem={data:{repJump:[0,-12.5]},facing:{}};
 for(const partners of [['H1','MT'],['D3','D4']]){const pos=structuredClone(pair.targets);[pos[partners[0]],pos[partners[1]]]=[pos[partners[1]],pos[partners[0]]];const out=evaluate(pair,pos,mem);assert.deepEqual(out.result,[],JSON.stringify(partners));assert.deepEqual(out.guidance,[]);}
 const farPhase=getPhases('0').find(x=>x.id==='m12b-replication2');assert.ok(farPhase.steps.some(s=>s.name==='Netherwrath Far'));const farPair=farPhase.steps.find(s=>s.name==='Timeless Spite / Mana Burst replay');for(const partners of [['D1','H1'],['H2','D3']]){const pos=structuredClone(farPair.targets);[pos[partners[0]],pos[partners[1]]]=[pos[partners[1]],pos[partners[0]]];const out=evaluate(farPair,pos,mem);assert.deepEqual(out.result,[]);assert.deepEqual(out.guidance,[]);}
 const overlap=structuredClone(pair.targets);overlap.D4=[0,-11];overlap.MT=[.5,-11];for(const k of roles.filter(q=>!['D4','MT'].includes(q)))overlap[k]=[14,-4.3];assert.ok(evaluate(pair,overlap,mem).result.some(q=>q.msg==='同時承受兩個分攤'));
});

test('M11 Sword light parties are boss-relative left/right in y-down world coordinates',()=>{
 for(let seed=0;seed<64;seed++){const p=getPhases(String(seed)).find(x=>x.id==='m11-weapons'),s=p.steps.find(x=>x.name.startsWith('Sword'));const o=s.hazards[0],f=s.bossHeading;const center=rs=>rs.reduce((a,k)=>[a[0]+s.targets[k][0]/4,a[1]+s.targets[k][1]/4],[0,0]);const l=center(['MT','H1','D1','D3']),r=center(['ST','H2','D2','D4']);const cross=q=>Math.cos(f)*(q[1]-o.y)-Math.sin(f)*(q[0]-o.x);assert.ok(cross(l)<0,'MT must be on boss left');assert.ok(cross(r)>0,'ST must be on boss right');}
});

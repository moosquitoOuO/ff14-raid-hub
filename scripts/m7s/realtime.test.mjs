import assert from 'node:assert/strict';
import test from 'node:test';
import {getPhases} from '../../src/content/raids/m7s/realtime/phases.mjs';
import {resolve,dist,roles,liveTargets,stepMotion,tickP3Adds,tickP1Adds,updatePreviewTethers,tetherTick} from '../../src/content/raids/m7s/realtime/rules.mjs';
function runContinuous(phase,{controlled,checkpoint}={}){
 const i=checkpoint?phase.checkpoints.find(c=>c.id===checkpoint).index:0, mem={};
 const b=phase.id==='p2'?[12.5,25]:[20,20],dt=1/120;
 let pos=Object.fromEntries(roles.map(k=>[k,[...phase.steps[i].initial[k]]])), frames=0;const results=[];
 for(const s of phase.steps.slice(i)){
   const targets=liveTargets(s,mem);
   for(const k of roles)assert.ok(targets[k].every((v,i)=>Number.isFinite(v)&&Math.abs(v)<=b[i]-.2));
   for(let n=0;n<Math.ceil(s.sec/dt-1e-8);n++){
     frames++;
     for(const k of roles)stepMotion(pos[k],targets[k].map((v,i)=>v-pos[k][i]),(k===controlled?6.4:6.8)*dt,b);
     tickP3Adds(s,mem,pos,dt,controlled,Boolean(s.p3Aggro));
     tickP1Adds(s,mem,pos,dt,controlled,Boolean(s.p1Aggro));
     if(mem.tethersPreview)updatePreviewTethers(mem,pos);
     if(s.tetherThreat&&frames%360===0)for(const who of tetherTick(mem,pos))results.push({step:s.name,who,msg:'荊棘持續傷害：牆線太長'});
   }
   mem.actor=controlled;mem.actionTaken=Boolean(s.action);
   for(const f of resolve(s,pos,mem))results.push({step:s.name,...f});
 }
 return results;
}
test('seeded encounters have continuous incoming AI movement and no actual false tether ticks',()=>{
 for(let i=0;i<20;i++)for(const p of getPhases(i))assert.deepEqual(runContinuous(p),[],p.id+' seed '+i);
});
test('puddles follow actual positions rather than the strategy waypoint',()=>{
 const pos=Object.fromEntries(roles.map((k,i)=>[k,[i*4-14,0]]));
 const mem={};
 resolve({seedRoles:['MT']},pos,mem);
 pos.MT=[2,13];pos.ST=[-14,1];
 assert.equal(resolve({seedBlast:true},pos,mem).some(f=>f.who==='ST'),true);
});
test('a wall can take the wrong person and distance busters can be stolen',()=>{
 const pos=Object.fromEntries(roles.map((k,i)=>[k,[i*4-14,0]]));
 pos.H1=[0,-19];const mem={};
 assert.ok(resolve({tether:[{role:'D3',at:[0,-20]}]},pos,mem).some(f=>f.who==='H1'));
 assert.ok(resolve({buster:{boss:[0,0],far:true,tank:'MT'}},pos,mem).some(f=>f.who==='MT'));
});
test('separate overlapping seed and flower packets preserve the flower collision',()=>{
 const pos=Object.fromEntries(roles.map((k,i)=>[k,[i*3-10,10]]));
 pos.D3=[0,0];const mem={};
 resolve({bloom:['D3']},pos,mem);
 resolve({seedRoles:['MT']},pos,mem);
 resolve({seedBlast:true},pos,mem);
 pos.H1=[12,12];
 assert.ok(resolve({bloomBlast:true},pos,mem).some(f=>f.who==='H1'&&f.msg.includes('冰花')));
});
test('both spore rotations produce four spore impacts and twelve unique pollen centers',async()=>{
 const {spores,space}=await import('../../src/content/raids/m7s/realtime/extra.mjs');
 assert.deepEqual(space('p2'),[12.5,25]);
 for(const sign of [-1,1])for(const alternate of [false,true]){
   const v=spores(sign,alternate);
   assert.equal(v.steps[0].hazards.length,4);
   const h=v.steps[1].hazards;
   assert.equal(h.length,12);assert.equal(new Set(h.map(({x,y})=>[x,y].join(','))).size,12);
   assert.ok(h.every(h=>h.r===8));
   assert.deepEqual(resolve(v.steps[1],v.initial,{}),[]);
 }
});
test('P2 wall swings never use the entrance and P2/P3 resolve every Thunder before a distinct Gaze',()=>{
 for(let seed=0;seed<3;seed++){
   const [,p2,p3]=getPhases(seed);
   for(const s of p2.steps.filter(s=>s.wallTell)){
     assert.ok(s.wallTell[1]!==25);
     assert.notDeepEqual(s.wallTell,s.bossFrom);
   }
   for(const p of [p2,p3])for(const [i,s] of p.steps.entries()){
     if(!s.name.startsWith('雷擊'))continue;
     assert.deepEqual(s.marks,roles);
     assert.ok(s.checks.some(c=>c.kind==='spread'&&c.r===6&&c.roles.length===8));
     assert.equal(s.hazards,undefined);
     const gaze=p.steps[i+1];
     assert.match(gaze.name,/野蠻怒視/);
     assert.ok(gaze.hazards.some(h=>h.w===14||h.h===14));
     assert.ok(gaze.sec>0);
     const stationary=structuredClone(s.targets);stationary.D4=stationary.H1.slice();
     assert.ok(resolve(s,stationary,{}).some(f=>f.who==='D4'));
   }
   for(const s of [...p2.steps,...p3.steps].filter(s=>s.wallTell&&!s.name.startsWith('第二批'))){
     assert.ok(s.hazards.some(h=>h.kind==='circle'&&h.r===25||h.kind==='donut'&&h.inner===21.712));
   }
 }
});
test('bad distance prepositions change who receives ice flowers and chased puddles',()=>{
 const pos={MT:[1,0],ST:[2,0],D1:[3,0],D2:[14,0],H1:[11,0],H2:[12,0],D3:[13,0],D4:[4,0]};
 const mem={};const flower=['MT','ST','D1','D2'];
 const failed=resolve({seedSelect:{far:false,expected:flower}},pos,mem);
 assert.deepEqual(failed.map(f=>f.who).sort(),['D2','D4']);
 resolve({seedRoles:['H1','H2','D3','D4'],seedUse:true},pos,mem);
 assert.ok(mem.pending.some(p=>p[0]===pos.D2[0]));
 assert.ok(!mem.pending.some(p=>p[0]===pos.D4[0]));
});
test('P2 has three distinct beam sets, two true flare locations; P3 final casts have ordered quarter-team flowers',()=>{
 const [,p2,p3]=getPhases('coverage');
 assert.equal(p2.steps.filter(s=>s.name.startsWith('野蠻怒視')).length,3);
 assert.equal(p2.steps.filter(s=>s.flare).length,2);
 const pos=Object.fromEntries(roles.map(k=>[k,[11,0]]));pos.MT=[-17,0];
 assert.equal(resolve({flare:'MT'},pos,{}).length,0);
 pos.D2=[-16,0];assert.ok(resolve({flare:'MT'},pos,{}).some(f=>f.who==='D2'));
 const finalIdx=p3.checkpoints.find(x=>x.id==='double-3b').index;
 const cast=p3.steps.slice(finalIdx,finalIdx+5);
 assert.equal(cast[0].bloom.length,4);assert.equal(cast[0].hazards,undefined);
 assert.equal(cast[3].bloom.length,4);assert.equal(cast[3].hazards,undefined);
 assert.deepEqual(new Set([...cast[0].bloom,...cast[3].bloom]),new Set(roles));
 for(const i of [1,4])assert.ok(cast[i].bloomBlast&&cast[i].hazards.length===1);
 const wall=p3.steps.find(s=>s.name.includes('兩人分攤放冰花'));
 assert.deepEqual(wall.bloom,['D3','D1','D4','D2']);
});
test('P1 four-and-four impacts cannot pass on a flower ray, even with both group counts correct',()=>{
 const [p1]=getPhases('paired impacts');
 const paired=p1.steps.find(s=>s.bloomBlast&&s.checks?.filter(c=>c.kind==='stack').length===2);
 assert.ok(paired);
 const pos=structuredClone(paired.targets);
 for(const role of ['MT','H1','D1','D3'])pos[role]=[-14,0];
 for(const role of ['ST','H2','D2','D4'])pos[role]=[14,9];
 const results=resolve(paired,pos,{bloomFields:[{kind:'rect',x:0,y:0,w:116,h:4}]});
 assert.equal(results.length,4);
 assert.ok(results.every(f=>f.msg==='撞上冰花米字線'));
 assert.deepEqual(new Set(results.map(f=>f.who)),new Set(['MT','H1','D1','D3']));
});
test('third puddle and each flower use the same snapshot, with no movement opportunity between',()=>{
 for(const p of getPhases('same packet').filter(p=>p.id!=='p2')){
   const i=p.steps.findIndex(s=>s.seedBlast&&s.bloom?.length===4);
   assert.ok(i>=0);
   assert.ok(p.steps[i-1].seedRoles);
   assert.ok(p.steps[i+1].seedRoles);
   const s=p.steps[i], pos=Object.fromEntries(roles.map((k,i)=>[k,[-17+i*4.5,4]]));
   const flower=s.bloom[0], blastCenter=pos[flower].slice();
   const mem={pending:[blastCenter]};
   const failures=resolve(s,pos,mem);
   assert.ok(failures.some(f=>f.who===flower&&f.msg==='沒有走出黃圈'));
   assert.deepEqual(mem.flowers[0],blastCenter);
 }
});
test('preview tethers can be recovered, then lock to the wall and tick again on long distance',async()=>{
 const {updatePreviewTethers,tetherTick}=await import('../../src/content/raids/m7s/realtime/rules.mjs');
 const pos=Object.fromEntries(roles.map(k=>[k,[12,9]]));pos.D3=[0,-22];
 const mem={};
 resolve({tether:[{role:'D3',at:[0,-25]}],tetherPreview:true},pos,mem);
 pos.H1=[0,-24];updatePreviewTethers(mem,pos);assert.equal(mem.tethers[0].role,'H1');
 pos.D3=[0,-24.3];updatePreviewTethers(mem,pos);assert.equal(mem.tethers[0].role,'D3');
 assert.deepEqual(resolve({tetherFix:true,tetherLimit:5.5},pos,mem),[]);
 pos.H1=[0,-24.7];pos.D3=[0,9];updatePreviewTethers(mem,pos);
 assert.equal(mem.tethers[0].role,'D3');
 assert.deepEqual(tetherTick(mem,pos),['D3']);
 const tooLong={tethers:[{role:'D3',expected:'D3',at:[0,-25]}],tethersPreview:true};
 assert.ok(resolve({tetherFix:true,tetherLimit:5.5},pos,tooLong).some(f=>f.who==='D3'));
});
test('P2 weapon cue precedes first flare; wall jump overlaps cloud packet; actual source bloom and fifth-stack timing',()=>{
 const [,p2]=getPhases('overlaps');
 const tell=p2.steps.findIndex(s=>s.name.includes('先記住武器'));
 const firstFlare=p2.steps.findIndex(s=>s.flare);
 const jump=p2.steps.findIndex(s=>s.name.includes('第二批判定'));
 const swing=p2.steps.findIndex(s=>s.name.startsWith('孢子雲後野蠻橫掃'));
 assert.ok(tell<firstFlare&&firstFlare<jump&&jump<swing);
 assert.equal(p2.steps[tell].cue,p2.steps[swing].cue);
 assert.ok(p2.steps[jump].wallTell&&p2.steps[jump].bossFrom);
 assert.ok(p2.steps[jump].hazards.every(h=>h.r===8));
 for(const [i,s] of p2.steps.entries()){
   if(!s.name.includes('同時準備下一點名'))continue;
   assert.ok(s.sec>=4.60&&s.sec<=4.66);
   assert.ok(p2.steps[i+1].sec>=.33&&p2.steps[i+1].sec<=.39);
   assert.ok(s.bloomBlast&&p2.steps[i+1].bloom);
 }
 const fourth=p2.steps.find(s=>s.name.includes('第 4 輪花線：回安全區'));
 const wait=p2.steps.find(s=>s.name.includes('等待第五輪'));
 const stack=p2.steps.find(s=>s.name.includes('種彈重擊：第五輪'));
 const release=p2.steps.find(s=>s.name.includes('第五輪分攤後'));
 const last=p2.steps.find(s=>s.name.includes('離開最後一組花線'));
 assert.deepEqual(fourth.timeline,[308.997,313.647]);assert.equal(fourth.marks,undefined);assert.deepEqual(wait.timeline,[313.647,313.853]);assert.equal(wait.marks,undefined);assert.ok(wait.skipCoach);
 assert.deepEqual(stack.timeline,[313.853,318.842]);assert.equal(stack.sec,4.989);assert.equal(stack.marks.length,4);assert.equal(stack.tetherRelease,undefined);
 assert.deepEqual(release.timeline,[318.842,320.310]);assert.equal(release.sec,1.468);assert.ok(release.tetherRelease&&release.tetherThreat);
 assert.deepEqual(last.timeline,[320.310,323.532]);assert.equal(last.sec,3.222);assert.ok(last.bloomBlast&&!last.tetherThreat);
});
test('P1 ranged bait partners use the same available diagonal corners and flowers spawn before that first bait',async()=>{
 const {startP1Adds,moveP1Adds}=await import('../../src/content/raids/m7s/realtime/rules.mjs');
 for(const seed of [0,1,2,3]){
   const [p1]=getPhases(seed), spawnIndex=p1.steps.findIndex(s=>s.p1Spawn), firstIndex=p1.steps.findIndex(s=>s.seedRoles);
   assert.ok(spawnIndex>=0&&spawnIndex<firstIndex);
   const first=p1.steps[firstIndex], spawn=p1.steps[spawnIndex];
   assert.equal(spawn.p1Spawn.length,4);
   if(first.seedRoles.includes('D3')){
     assert.deepEqual(first.targets.D3,first.targets.D4);
     assert.deepEqual(first.targets.H1,first.targets.H2);
     assert.equal(first.targets.D3[0],-first.targets.H1[0]);
     assert.equal(first.targets.D3[1],-first.targets.H1[1]);
   }
   const pos=structuredClone(spawn.targets), mem={actor:'MT',actionTaken:false};
   assert.ok(resolve(spawn,pos,mem).some(e=>e.msg.includes('仇恨')&&e.who==='MT'));
   mem.p1Live=startP1Adds(spawn.p1Spawn);
   mem.actionTaken=true;resolve(spawn,pos,mem);
   assert.equal(mem.p1Live.filter(a=>a.active).length,4);
   const prior=structuredClone(mem.p1Live);
   moveP1Adds(mem,pos,0.75);
   assert.ok(mem.p1Live.some((a,i)=>dist(a.p,prior[i].p)>0));
 }
});
test('Spore Cloud uses each source-grid location exactly once per seeded 3 × 6 wave layout',()=>{
 for(const seed of [7,23]) {
   const [,p2]=getPhases(seed);
   const wave=p2.steps.filter(s=>s.name.includes('批孢子判定')||s.name.startsWith('第二批判定')||s.name.startsWith('第三批判定'));
   assert.equal(wave.length,3);
   for(const s of wave)assert.equal(s.hazards.length,6);
   const all=wave.flatMap(s=>s.hazards);
   assert.equal(new Set(all.map(h=>h.x+','+h.y)).size,18);
   assert.ok(all.every(h=>h.r===8));
 }
});
test('meteors reveal and retain all three deposits before the first recorded detonation, then resolve only the due location',()=>{
 for(const seed of [0,1,2,3]){
   const [p1]=getPhases(seed);
   const first=p1.checkpoints.find(k=>k.id==='meteors').index;
   const s=p1.steps.slice(first,first+7);
   assert.deepEqual(s.map(x=>x.props.length),[0,1,2,3,3,3,3]);
   assert.deepEqual(s.filter(x=>x.meteorImpact).map(x=>x.timeline[1]),[105.4,108,110.6]);
   assert.deepEqual(s.filter(x=>x.meteorImpact).map(x=>x.sec),[3.8,2.6,2]);
   assert.deepEqual(s[3].props.map(p=>p.label),['①','②','③']);
   assert.equal(s[4].props[0].kind,'meteor-done');
   assert.equal(s[5].props[1].kind,'meteor-done');
   assert.equal(s[3].hazards[0].r,22);
   const pos=structuredClone(s[3].targets);pos.D4=[s[3].props[0].x,s[3].props[0].y];
   pos.D3=[s[3].props[2].x,s[3].props[2].y];
   const bad=resolve(s[3],pos,{});
   assert.ok(bad.some(f=>f.who==='D4'));
   assert.ok(!bad.some(f=>f.who==='D3'));
   assert.ok(s[6].cue==='棍棒'||s[6].cue==='長刀');
 }
});
test('P3 ending uses eight distinct full-party cue snapshots and enrage only as a timer',()=>{
 const p3=getPhases(42)[2], cues=p3.steps.filter(s=>s.raidwideFirst===637.4);
 assert.deepEqual(cues.map(s=>s.raidwide),[1,2,3,4,5,6,7,8]);
 assert.deepEqual([cues[0].timeline[1],cues.at(-1).timeline[1]],[637.4,644.6]);
 assert.ok(cues.every(s=>!s.hazards&&!s.checks));
 const last=p3.steps.at(-1);
 assert.deepEqual(last.timeline,[665.6,669.5]);
 assert.ok(last.enrage&&last.enrageEnd&&!last.hazards&&!last.checks);
});
test('actual P3 wall checkpoint allows a stolen preview to be reclaimed before Spore Sac locks range and role',async()=>{
 const {updatePreviewTethers}=await import('../../src/content/raids/m7s/realtime/rules.mjs');
 const p3=getPhases('p3-dashed')[2], i=p3.checkpoints.find(c=>c.id==='wall-3').index;
 const [open,lock,spores,pollen,pairs]=p3.steps.slice(i,i+5);
 assert.ok(open.tetherPreview&&lock.tetherFix);
 assert.equal(lock.sec,5);
 assert.ok(!open.tetherThreat&&!lock.tetherThreat&&spores.tetherThreat&&pollen.tetherThreat&&pairs.tetherThreat);
 assert.ok(pairs.bloom.length===4&&spores.name.includes('孢囊'));
 const pos=structuredClone(open.targets);pos.MT=[0,-19];
 const mem={};assert.deepEqual(resolve(open,pos,mem),[]);
 assert.equal(mem.tethers.find(w=>w.expected==='D3').role,'MT');
 const unrecovered=structuredClone(mem);
 assert.ok(resolve(lock,pos,unrecovered).some(f=>f.who==='D3'&&f.msg.includes('沒有拿回')));
 pos.D3=[0,-19.4];updatePreviewTethers(mem,pos);
 assert.equal(mem.tethers.find(w=>w.expected==='D3').role,'D3');
 pos.MT=[0,0];
 assert.deepEqual(resolve(lock,pos,mem),[]);
 assert.equal(mem.tethersPreview,false);
 pos.MT=[0,-19.7];updatePreviewTethers(mem,pos);
 assert.equal(mem.tethers.find(w=>w.expected==='D3').role,'D3');
 pos.D3=[0,-12];
 const lateWeak=structuredClone(mem);
 assert.ok(resolve(lock,pos,lateWeak).some(f=>f.who==='D3'&&f.msg.includes('太遠')));
});
test('P3 original MMW role labels map to each retained wall in both seed patterns',()=>{
 const seen=new Set();
 for(const seed of [0,1,2,3,4,5]){
   const p3=getPhases(seed)[2], i=p3.checkpoints.find(c=>c.id==='seeds-3').index;
   const steps=p3.steps.slice(i,p3.checkpoints.find(c=>c.id==='impact-550').index);
   const prep=steps.find(s=>s.seedSelect).targets;
   assert.ok(prep.D3[1]<-15&&prep.D3[0]<0);
   assert.ok(prep.H1[0]<-15&&prep.H1[1]<0);
   assert.ok(prep.D4[1]>15&&prep.D4[0]>0);
   assert.ok(prep.H2[0]>15&&prep.H2[1]>0);
   const lock=steps.filter(s=>s.seedRoles), flowers=steps.find(s=>s.seedBlast&&s.bloom);
   assert.equal(lock.length,4);
   if(lock[0].seedRoles.includes('D3')){
     seen.add('ranged lanes');
     assert.ok(lock.every(s=>s.targets.D3[1]<-17&&s.targets.D4[1]>17&&s.targets.H1[0]<-17&&s.targets.H2[0]>17));
     assert.ok(lock[0].targets.D3[0]<lock[3].targets.D3[0]);
     assert.ok(lock[0].targets.D4[0]>lock[3].targets.D4[0]);
     assert.ok(lock[0].targets.H1[1]<lock[3].targets.H1[1]);
     assert.ok(lock[0].targets.H2[1]>lock[3].targets.H2[1]);
     assert.deepEqual(flowers.bloom,['MT','ST','D1','D2']);
   }else{
     seen.add('ranged flowers');
     assert.ok(flowers.targets.D3[1]<-16&&Math.abs(flowers.targets.D3[0])<2);
     assert.ok(flowers.targets.D4[1]>16&&Math.abs(flowers.targets.D4[0])<2);
     assert.ok(flowers.targets.H1[0]<-16&&Math.abs(flowers.targets.H1[1])<2);
     assert.ok(flowers.targets.H2[0]>16&&Math.abs(flowers.targets.H2[1])<2);
     assert.ok(lock.every(s=>['ST','D1','D2'].every(k=>dist(s.targets.MT,s.targets[k])<.25)));
     const angles=lock.map(s=>Math.atan2(s.targets.MT[1],s.targets.MT[0]));
     assert.ok(angles.every((a,i)=>i===0||a<angles[i-1]));
   }
 }
 assert.equal(seen.size,2);
});
test('all four P3 raidwide trains have source-clock anchors and independent hit counts',()=>{
 const p3=getPhases('raidwides')[2], by=new Map();
 for(const s of p3.steps.filter(s=>s.raidwide)){
   const list=by.get(s.raidwideFirst)||[];list.push(s);by.set(s.raidwideFirst,list);
 }
 assert.deepEqual([...by.keys()],[381.5,441.5,550,637.4]);
 assert.deepEqual([...by.values()].map(c=>c.length),[7,8,8,8]);
 for(const [first,cues] of by){
   assert.equal(cues[0].timeline[1],first);
   for(const [i,cue] of cues.entries()){assert.equal(cue.raidwide,i+1);assert.equal(cue.raidwideTotal,cues.length);assert.ok(!cue.hazards&&!cue.checks);}
 }
});
test('P1 and P3 Pulp Smash follow the marked player position with radius-6 steel and eight cones',async()=>{
 const {liveTargets}=await import('../../src/content/raids/m7s/realtime/rules.mjs');
 for(const p of getPhases(0).filter(p=>p.id!=='p2')){
   const i=p.steps.findIndex(s=>s.pulpLock), stack=p.steps[i], follow=p.steps[i+1];
   assert.ok(stack.pulpLock&&follow.pulpFollow&&follow.sec===2);
   const center=[-6.7,6.4], at=Object.fromEntries(roles.map(k=>[k,[...center]])), mem={};
   assert.deepEqual(resolve(stack,at,mem),[]);
   assert.deepEqual(mem.pulp.center,center);
   const legitimate=structuredClone(liveTargets(follow,mem));
   assert.ok(roles.every(k=>dist(legitimate[k],center)>6));
   assert.deepEqual(resolve(follow,legitimate,mem),[]);
   const culprits=structuredClone(legitimate);culprits.MT=[-6.364,6.364];
   const failures=resolve(follow,culprits,mem);
   assert.ok(failures.some(r=>r.who==='MT'&&r.msg.includes('6 米鋼鐵')));
   assert.equal(mem.resolvedShapes.filter(s=>s.kind==='cone').length,8);
   assert.ok(mem.resolvedShapes.every(s=>s.x===center[0]&&s.y===center[1]));
 }
});
test('P3 wall lines remain mechanically active during cover and seeds, then drop on third puddles plus flower placement only',()=>{
 const p=p3Only(), wall=p.checkpoints.find(c=>c.id==='wall-3').index, seed=p.checkpoints.find(c=>c.id==='seeds-3').index;
 const release=p.steps.findIndex(s=>s.tetherRelease);
 const pos=structuredClone(p.steps[seed].targets);
 const mem={tethers:[{at:[0,-20],role:'MT',expected:'D3'}],tethersPreview:false};
 assert.ok(p.steps.slice(wall,seed).some(s=>s.p3Cover&&s.tetherThreat));
 assert.ok(p.steps[seed].preserveTethers&&p.steps[seed].initialTethers.length===4);
 for(const s of p.steps.slice(seed,release)){
   assert.ok(s.tetherThreat);
   resolve(s,pos,mem);
   assert.deepEqual(mem.tethers.map(w=>w.role),['MT']);
 }
 assert.ok(p.steps[release].tetherRelease&&p.steps[release].bloom&&p.steps[release].seedBlast&&p.steps[release].tetherThreat);
 resolve(p.steps[release],pos,mem);
 assert.deepEqual(mem.tethers,[]);
 assert.ok(!p.steps[release+1].tetherThreat);
});
function p3Only(){return getPhases('retain-wall')[2];}
test('seeds 2, 8, and 9: each possible controlled role gets a clean continuous P2 building route, without a D3 tether tick',()=>{
 for(const seed of [2,8,9]){
   const p2=getPhases(seed)[1], i=p2.checkpoints.find(c=>c.id==='building').index;
   const before=p2.steps[i-1], entry=p2.steps[i], flare=p2.steps.slice(i).find(s=>s.flare);
   const release=p2.steps.findIndex(s=>s.tetherRelease);
   assert.deepEqual(entry.boss,before.boss);
   assert.equal(entry.tether.find(w=>w.role==='D3').at[1],-25);
   assert.ok(flare.targets.D3[1]<-20);
   assert.ok(p2.steps[release].name.includes('第五輪')&&!p2.steps[release+1].tetherThreat);
   for(const controlled of roles)assert.deepEqual(runContinuous(p2,{controlled,checkpoint:'building'}),[],seed+' '+controlled);
 }
});
test('P3 adds must really be aggroed and pulled to marker 1/3; moving away cannot create phantom blockers',()=>{
 const p3=getPhases('actual flowers')[2], pull=p3.steps.find(s=>s.p3Pull), cover=p3.steps.find(s=>s.p3Cover);
 const wrong=Object.fromEntries(roles.map(k=>[k,[19,19]]));
 let mem={};
 for(let i=0;i<780;i++)tickP3Adds(pull,mem,wrong,1/120,'MT',true);
 assert.deepEqual(resolve(pull,wrong,mem).map(f=>f.who).sort(),['MT','ST']);
 assert.ok(mem.p3Live.every(a=>dist(a.p,[-7,-7])>4));
 const fake=Object.fromEntries(roles.map(k=>[k,[-13.5,-13.5]]));
 assert.equal(resolve(cover,fake,mem).length,8);
 mem={};
 for(let i=0;i<780;i++)tickP3Adds(pull,mem,pull.targets,1/120,'MT',false);
 assert.ok(resolve(pull,pull.targets,mem).some(f=>f.who==='MT'));
 mem={};
 for(let i=0;i<780;i++)tickP3Adds(pull,mem,pull.targets,1/120,'MT',true);
 assert.deepEqual(resolve(pull,pull.targets,mem),[]);
 for(let i=0;i<510;i++)tickP3Adds(cover,mem,cover.targets,1/120,'MT',false);
 assert.deepEqual(resolve(cover,cover.targets,mem),[]);
});

test('P1 actual tracked flowers remain the same actors through the seed and pull checkpoints; each role can complete without phantom arrivals',()=>{
 for(const seed of [2,126]){
   const [p]=getPhases(seed);
   for(const controlled of roles){
     assert.deepEqual(runContinuous(p,{controlled}),[],controlled+' full seed '+seed);
     assert.deepEqual(runContinuous(p,{controlled,checkpoint:'plants-1'}),[],controlled+' plant seed '+seed);
   }
 }
 const [p]=getPhases(126),pull=p.steps.find(s=>s.name.startsWith('四四分攤後：兩坦')),mem={actor:'MT',actionTaken:true};
 // Deliberately fake a late aggro command with all buds still at their original spawn.
 const failures=resolve(pull,pull.targets,mem);
 assert.ok(failures.some(f=>f.msg.includes('實際拉花芽')));
 assert.equal(mem.p1AddsKilled,false);
 assert.ok(mem.p1Adds.every(a=>mem.p1Live.some(l=>l.id===a.id&&dist(l.p,a.p)===0)));
});

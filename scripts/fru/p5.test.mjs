import test from 'node:test';
import assert from 'node:assert/strict';
import p5,{exaPattern,exaHazards,exaProps,safePath} from '../../src/content/raids/fru/realtime/p5.mjs';
import {roles,rng,resolve,hit,dist,angle} from '../../src/content/raids/fru/realtime/rules.mjs';
import {groups} from '../../src/content/raids/fru/realtime/helpers.mjs';
const clone=x=>structuredClone(x);
const action=(s)=>Object.fromEntries((s.action?.roles||[]).map(k=>[k,s.sec-.1]));
const fresh=()=>({action:{},facing:{},arenaFaults:new Set()});
function trace(seed,sectionOnly=false) {
 const [{sections}]=p5(rng(seed));let mem=fresh(),prev=null;
 for(const [name,...steps] of sections){
  if(sectionOnly||!prev){mem=fresh();prev=clone(steps[0].initial||steps[0].targets);}
  for(const s of steps){
   const p=clone(prev),dt=1/60;
   mem.action=action(s);
   for(let t=0;t<s.sec-1e-8;){
    const d=Math.min(dt,s.sec-t);t+=d;
    for(const k of roles){
     const dst=s.targetAt?.(k,t,p,mem)||s.targets[k],v=[dst[0]-p[k][0],dst[1]-p[k][1]],len=Math.hypot(...v);
     if(len>0){const step=Math.min(len,6.4*d);p[k]=[p[k][0]+v[0]/len*step,p[k][1]+v[1]/len*step];}
    }
    const err=s.tickCheck?.(p,mem,t,s)||[];
    assert.equal(err.length,0,seed+' '+name+' '+s.name+' tick '+JSON.stringify(err));
   }
   for(const k of roles)assert.ok(Math.hypot(...p[k])<20,seed+' outside '+s.name+k);
   const err=resolve(s,p,mem);assert.deepEqual(err,[],seed+' '+name+' '+s.name+' '+JSON.stringify(err));
   s.effects?.(p,mem,s);prev=p;
  }
 }
}
test('P5 full sequence and standalone checkpoints are traversable at actual user speed',()=>{
 for(const seed of ['1','11','111','HINO','TC','FRU','Pandora','123456'])trace(seed);
 for(const seed of ['seedCheckpoint1','seedCheckpoint2'])trace(seed,true);
});
test('all 4 translation x 4 rotation x 2 starting order patterns have feasible geometric paths',()=>{
 for(let a=0;a<4;a++)for(let rot=0;rot<4;rot++)for(const f of [-1,1]){
  const anchor=[Math.cos(a*Math.PI/2)*7,Math.sin(a*Math.PI/2)*7],pat=exaPattern(anchor,rot,f),v=safePath(pat);
  assert.equal(pat.pairs.length,3);assert.ok(pat.pairs.every(x=>x.length===2));
  assert.ok(exaHazards(pat,0).length===4);assert.equal(exaHazards(pat,2).filter(h=>h.origin).length,4);assert.ok(exaHazards(pat,2).length>4);
  assert.equal(v.path.length,8);
  for(let i=0;i<8;i++){
   assert.ok(!exaHazards(pat,i).some(h=>hit(h,v.path[i])),'canonical waypoint hit');
   if(i)assert.ok(dist(v.path[i],v.path[i-1])<=12.8);
  }
  assert.ok(v.centers.every(p=>Math.hypot(...p)<20&&!exaHazards(pat,8).some(h=>hit(h,p))));
  assert.ok(dist(...v.centers)>=7.8);
 }
});
const phase=p5(rng('314159'))[0];
const waves=phase.sections[0].slice(1);
test('exaline actual rectangle catches any player, not a nominal answer point',()=>{
 const hitStep=waves.find(s=>s.name.includes('波動 1'));
 const hazards=hitStep.hazardsAt({}, {},hitStep,hitStep.sec);
 let bad=null;
 for(let x=-18;x<=18&&!bad;x++)for(let y=-18;y<=18&&!bad;y++)if(Math.hypot(x,y)<20&&hazards.some(h=>hit(h,[x,y])))bad=[x,y];
 assert.ok(bad);
 const pos=clone(hitStep.targets);pos.D1=bad;
 assert.ok(resolve(hitStep,pos,fresh()).some(e=>e.who==='D1'&&e.msg.includes('波動')));
});
test('Akh Morn uses locked MT direction, actual four-player composition and circle overlap',()=>{
 const lock=waves.find(s=>s.name.includes('波動 5')),finish=waves.at(-1),mem=fresh();
 const p=clone(lock.targets);lock.tickCheck(p,mem,1.7,lock);assert.ok(!Object.keys(mem).some(k=>k.startsWith('p5ExaHeading')));
 lock.tickCheck(p,mem,1.8,lock);const k=Object.keys(mem).find(k=>k.startsWith('p5ExaHeading'));
 assert.ok(Number.isFinite(mem[k]));const locked=mem[k];p.MT=[-p.MT[0],-p.MT[1]];lock.tickCheck(p,mem,2,lock);assert.equal(mem[k],locked);
 const good=clone(finish.targets);for(const role of roles)good[role]=finish.targetAt(role,2,good,mem);
 assert.deepEqual(resolve(finish,good,mem),[]);
 assert.deepEqual(finish.advice(good,mem),[]);
 // Exchanging one DPS from each group preserves exact physical geometry
 // and both four-player stacks, regardless of the random actual target.
 const swap=clone(good);[swap.D1,swap.D2]=[swap.D2,swap.D1];
 assert.deepEqual(resolve(finish,swap,mem),[]);
 assert.deepEqual(finish.advice(swap,mem).map(x=>x.who).sort(),['D1','D2']);
 const swappedAll=clone(good);
 for(const [a,b] of [['MT','ST'],['H1','H2'],['D1','D2'],['D3','D4']]) [swappedAll[a],swappedAll[b]]=[swappedAll[b],swappedAll[a]];
 assert.deepEqual(resolve(finish,swappedAll,mem),[]);
 assert.equal(finish.advice(swappedAll,mem).length,8);
 const bad=clone(good);bad.D2=[...good.D1];
 assert.ok(resolve(finish,bad,mem).some(e=>e.msg.includes('必須四人')||e.msg.includes('重疊')));
 const none=Object.fromEntries(roles.map(k=>[k,[...good.MT]]));
 assert.ok(resolve(finish,none,mem).some(e=>e.msg.includes('無分攤目標')));
 // Actual centers straddle the locked line, closer than r=4: each AoE
 // hits players in both clusters, so this must remain a true failure.
 const overlapping=Object.fromEntries(roles.map(k=>{
   const direction=locked+(groups[0].includes(k)?Math.PI/2:-Math.PI/2);
   return [k,[Math.cos(direction),Math.sin(direction)]];
 }));
 assert.ok(resolve(finish,overlapping,mem).some(e=>e.msg.includes('光暗分攤重疊')));
});
test('Paradise both wing orders and all tower rotations/orders resolve with actual towers and wrong-player tethers fail',()=>{
 const variants=new Set();
 for(let n=0;n<16;n++){
  const sections=p5(rng('towers'+n))[0].sections;
  for(const [name,...ss] of sections.filter(x=>x[0].includes('覆樂園'))){
   const first=ss.find(x=>x.name.includes('第一塔')&&x.action),second=ss.find(x=>x.name.includes('第二塔')),third=ss.find(x=>x.name==='覆樂園・第三塔');
   const variant=first.name.includes('光先')?'光先':'暗先',tower=first.props[0];
   variants.add(variant+':'+Math.round(angle([tower.x,tower.y])*180/Math.PI)+':'+Math.round(second.props[0].x)+'/'+Math.round(second.props[0].y));
   const mem=fresh();mem.action=action(first);
   assert.deepEqual(resolve(first,clone(first.targets),mem),[]);
   const bad=clone(first.targets);bad.H1=bad.D1;
   assert.ok(resolve(first,bad,{...fresh(),action:action(first)}).some(e=>e.msg.includes('塔需要')));
   const bad2=clone(first.targets);
   bad2.ST=variant==='光先'?[0,.5]:[18,0]; // deliberately not far OR close
   assert.ok(resolve(first,bad2,{...fresh(),action:action(first)}).some(e=>e.msg.includes('距線')||e.msg.includes('錯接')));
   const bad3=clone(first.targets);bad3.D4=[...first.targets.ST];
   assert.ok(resolve(first,bad3,{...fresh(),action:action(first)}).some(e=>e.msg.includes('死刑')||e.msg.includes('錯接')));
   assert.ok(resolve(first,clone(first.targets),fresh()).some(e=>e.msg.includes('挑釁')));
   assert.deepEqual(resolve(second,clone(second.targets),mem),[]);
   assert.deepEqual(resolve(third,clone(third.targets),mem),[]);
  }
 }
 assert.ok(variants.size>=10,'pattern coverage '+variants.size);
});
test('Polarizing depends on actual nearest, actual line and retained element debuff; aftershock stays where aimed',()=>{
 const section=phase.sections.find(x=>x[0]==='星靈之劍 1');const [,first,after,second]=section,mem=fresh();
 assert.deepEqual(resolve(first,clone(first.targets),mem),[]);
 const data=mem.p5Strikes1;assert.equal(data.debuff.MT,0);assert.equal(data.debuff.ST,1);
 assert.equal(data.shapes.length,2);
 const wrong=clone(after.targets);wrong.D1=[...first.targets.D1];
 assert.ok(resolve(after,wrong,mem).some(e=>e.who==='D1'));
 assert.deepEqual(resolve(after,clone(after.targets),mem),[]);
 const wrong2=clone(second.targets);wrong2.MT=[...second.targets.ST];
 const errors=resolve(second,wrong2,mem);
 assert.ok(errors.some(e=>e.who==='MT'&&e.msg.includes('耐性下降')));
 const mem2=fresh(),wrong3=clone(first.targets);
 wrong3.D1=wrong3.MT.map(v=>v*.8);
 assert.deepEqual(resolve(first,wrong3,mem2),[]);
 assert.ok(first.advice(wrong3,mem2).some(e=>e.who==='D1'&&e.msg.includes('指定首位')));
 assert.equal(mem2.p5Strikes1.debuff.D1,0);
});
test('LB windows require assigned user and reject early or missing tank action',()=>{
 const box=phase.sections.find(x=>x[0]==='潘朵拉魔盒')[1],mem=fresh();
 assert.ok(resolve(box,clone(box.targets),mem).some(e=>e.msg.includes('坦克 LB3')));
 mem.action[box.action.roles[0]]=1;
 assert.ok(resolve(box,clone(box.targets),mem).some(e=>e.msg.includes('坦克 LB3')));
 mem.action=action(box);assert.deepEqual(resolve(box,clone(box.targets),mem),[]);
 const melee=phase.sections.at(-1).find(x=>x.action);
 assert.ok(resolve(melee,clone(melee.targets),fresh()).some(e=>e.msg.includes('近戰 LB3')));
});

// Independent visual fixture: XIVJP original 525px example, Steps 4/5.
// Vertical line at x=300, dark and light strips move apart by 62px.
// Arena radius 249.5px. Project to x world, compare to ±2px drawing tolerance.
test('Observed XIVJP first and second pulses: both adjacent color bands, then separate; independent directional casts',()=>{
 const pat=exaPattern([-7,0],0,1),toPx=x=>262.5+x*12.475;
 assert.equal(pat.pairs.flat().length,6);
 assert.equal(pat.emissions.length,12);
 const bounds=(h)=>[toPx(h.x-2.5),toPx(h.x+2.5)];
 for(const [i,expected] of [[0,{暗:[237,300],光:[300,362]}],[1,{暗:[175,237],光:[362,425]}]]){
  const hits=exaHazards(pat,i).filter(h=>h.pair===0&&h.axis===0);
  assert.equal(hits.length,2);
  for(const h of hits)bounds(h).forEach((v,k)=>assert.ok(Math.abs(v-expected[h.element][k])<2));
 }
 assert.equal(exaHazards(pat,0).length,4);
 for(const prev of exaHazards(pat,0)){
  const next=exaHazards(pat,1).find(h=>h.pair===prev.pair&&h.axis===prev.axis&&h.element===prev.element);
  assert.ok(Math.abs(next.x-prev.x-5*Math.cos(prev.a))<1e-6);
  assert.ok(Math.abs(next.y-prev.y-5*Math.sin(prev.a))<1e-6);
 }
 assert.ok(exaHazards(pat,0).some(h=>hit(h,[.5,0])));
 assert.ok(exaHazards(pat,0).some(h=>hit(h,[5.5,0])));
 assert.ok(!exaHazards(pat,1).some(h=>hit(h,[2,-10])));
 const route=safePath(pat);
 for(const i of [2,3,4,5,6])assert.ok(dist(route.path[i-1],route.path[i])>=2.5,'observed dodge is not stationary');
 for(const p of route.centers)for(const i of [7,8])assert.ok(!exaHazards(pat,i).some(h=>hit(h,p)));
});

test('Paradise alternate fresh DPS tower pairing survives, previous actual soakers and tank fail',()=>{
 const sections=p5(rng('410'))[0].sections;
 const [, ...ss]=sections.find(x=>x[0].includes('覆樂園'));
 const first=ss.find(x=>x.name.includes('第一塔')&&x.action),second=ss.find(x=>x.name.includes('第二塔')),third=ss.find(x=>x.name==='覆樂園・第三塔');
 const mem=fresh();mem.action=action(first);
 assert.deepEqual(resolve(first,clone(first.targets),mem),[]);
 // Physically exchange D1 and D3 (opposite fresh towers) on both later steps.
 const alt2=clone(second.targets);[alt2.D1,alt2.D3]=[alt2.D3,alt2.D1];
 assert.deepEqual(resolve(second,alt2,mem),[]);
 assert.deepEqual(second.advice(alt2,mem).map(x=>x.who).sort(),['D1','D3']);
 const actual=mem.p5TowerHits1;assert.equal(actual.length,4);
 const alt3=clone(third.targets);[alt3.D1,alt3.D3]=[alt3.D3,alt3.D1];
 const prior=clone(mem);assert.deepEqual(resolve(third,alt3,mem),[]);
 assert.equal(mem.p5TowerHits1.length,6);
 assert.ok(third.advice(alt3,mem).length===2);
 // Same original scheduled D3/D1 pair would repeat actual earlier occupant.
 assert.ok(resolve(third,clone(third.targets),prior).some(e=>e.msg.includes('已有踩塔易傷')));
 const memTank=fresh(),tank=clone(third.targets);
 const point=[third.props[0].x,third.props[0].y],occupant=roles.find(k=>Math.hypot(tank[k][0]-point[0],tank[k][1]-point[1])<=3);
 [tank.MT,tank[occupant]]=[tank[occupant],tank.MT];
 assert.ok(resolve(third,tank,memTank).some(e=>e.who==='MT'&&e.msg.includes('不可代踩第三塔')));
});
test('Polarizing same-element free backline swap is advice only; actual repeat front, 3+5 and overlap fail',()=>{
 const [,first,after,second]=p5(rng('410'))[0].sections.find(x=>x[0]==='星靈之劍 1');
 const alt=clone(first.targets);[alt.D1,alt.D2]=[alt.D2,alt.D1];const mem=fresh();
 assert.deepEqual(resolve(first,alt,mem),[]);
 assert.deepEqual(first.advice(alt,mem).map(e=>e.who).sort(),['D1','D2']);
 assert.deepEqual(resolve(after,clone(after.targets),mem),[]);
 assert.deepEqual(resolve(second,clone(second.targets),mem),[]);
 const prior=fresh();resolve(first,clone(first.targets),prior);
 const repeat=clone(second.targets);
 [repeat.MT,repeat.D2]=[repeat.D2,repeat.MT]; // MT fronts opposite color; repeat bait forbidden
 assert.ok(resolve(second,repeat,prior).some(e=>e.who==='MT'&&e.msg.includes('不可重複站首位')));
 const uneven=clone(first.targets);uneven.D1=[...uneven.D2];
 assert.ok(resolve(first,uneven,fresh()).some(e=>e.msg.includes('實際直線需四人')));
 const overlap=Object.fromEntries(roles.map((k,i)=>{
   const dir=first.bossHeading+Math.PI+(i%2===0?.05:-.05);
   return [k,[Math.cos(dir)*8,Math.sin(dir)*8]];
 }));
 assert.ok(resolve(first,overlap,fresh()).some(e=>e.msg.includes('同時被兩條')));

});

test('Polarizing fourth shot: opposite-color veteran front succeeds with Hino advice; same-color still fails',()=>{
 for(const section of phase.sections.filter(x=>x[0].startsWith('星靈之劍'))){
  const hits=section.filter(s=>s.name?.includes('次直線分攤')),mem=fresh();
  assert.equal(hits.length,4);
  for(const s of hits.slice(0,3))assert.deepEqual(resolve(s,clone(s.targets),mem),[]);
  const last=hits[3], alternate=clone(last.targets);
  [alternate.H1,alternate.ST]=[alternate.ST,alternate.H1];
  [alternate.H2,alternate.MT]=[alternate.MT,alternate.H2];
  const prior=clone(mem);
  assert.deepEqual(resolve(last,alternate,mem),[]);
  assert.deepEqual(last.advice(alternate,mem).map(e=>e.who).sort(),['MT','ST']);
  assert.deepEqual(resolve(section.at(-1),clone(section.at(-1).targets),mem),[]);
  const wrong=clone(last.targets);
  [wrong.H1,wrong.MT]=[wrong.MT,wrong.H1];
  [wrong.H2,wrong.ST]=[wrong.ST,wrong.H2];
  const errors=resolve(last,wrong,prior);
  assert.ok(errors.some(e=>e.who==='MT'&&e.msg.includes('同色耐性下降')));
  assert.ok(errors.some(e=>e.who==='ST'&&e.msg.includes('同色耐性下降')));
 }
});
test('Paradise final tower accepts ST emergency backfill/overfill, but not second tether MT or prior tower soakers',()=>{
 for(const section of phase.sections.filter(x=>x[0].startsWith('覆樂園'))){
  const first=section.find(x=>x.name?.includes('第一塔')&&x.action),second=section.find(x=>x.name?.includes('第二塔')),third=section.find(x=>x.name==='覆樂園・第三塔'),mem=fresh();
  mem.action=action(first);
  assert.deepEqual(resolve(first,clone(first.targets),mem),[]);
  assert.deepEqual(resolve(second,clone(second.targets),mem),[]);
  const point=[third.props[0].x,third.props[0].y];
  const occupant=roles.find(k=>dist(third.targets[k],point)<=3);
  const fill=clone(third.targets);[fill.ST,fill[occupant]]=[fill[occupant],fill.ST];
  const backup=clone(mem);
  assert.deepEqual(resolve(third,fill,backup),[]);
  assert.ok(third.advice(fill,backup).some(e=>e.who==='ST'));
  const extra=clone(third.targets);extra.ST=point;
  assert.deepEqual(resolve(third,extra,clone(mem)),[]);
  const invalid=clone(third.targets);invalid.MT=point;
  assert.ok(resolve(third,invalid,clone(mem)).some(e=>e.who==='MT'&&e.msg.includes('不可代踩第三塔')));
  const repeat=clone(third.targets);repeat.H1=point;
  assert.ok(resolve(third,repeat,clone(mem)).some(e=>e.who==='H1'&&e.msg.includes('已有踩塔易傷')));
 }
});

test('Polarizing randomly aims at actual side player independent of closest in ray, and residual follows actual ray',()=>{
 const [,first,firstAfter]=phase.sections.find(x=>x[0]==='星靈之劍 1');
 const mem=fresh(); assert.deepEqual(resolve(first,clone(first.targets),mem),[]);
 let selected=first,after=firstAfter, data=mem.p5Strikes1, g=data.aims.findIndex((k,i)=>k!==data.fronts[i]);
 // In case this fixture randomly picks both front players, select a fixed
 // subsequent seeded fixture. Ensure the random aim is not forced nearest.
 for(let seed=0;g<0&&seed<8;seed++){
  [,selected,after]=p5(rng('aim'+seed))[0].sections.find(x=>x[0]==='星靈之劍 1');
  const next=fresh();assert.deepEqual(resolve(selected,clone(selected.targets),next),[]);
  data=next.p5Strikes1;g=data.aims.findIndex((k,i)=>k!==data.fronts[i]);
 }
 assert.ok(g>=0);
 const aim=data.aims[g],front=data.fronts[g],good=clone(selected.targets);
 const move=(a)=>{const d=Math.hypot(...good[aim]),theta=angle(good[aim])+a;return [d*Math.cos(theta),d*Math.sin(theta)];};
 const slight=clone(good);slight[aim]=move(.18);
 const m=fresh();assert.deepEqual(resolve(selected,slight,m),[]);
 const result=m.p5Strikes1;
 assert.equal(result.aims[g],aim);assert.equal(result.fronts[g],front);
 assert.equal(result.debuff[front],g);assert.equal(result.debuff[aim],undefined);
 assert.ok(Math.abs(Math.sin(result.rays[g].a-angle(slight[aim])))<1e-9);
 assert.ok(Math.abs(Math.sin(result.rays[g].a-angle(slight[front])))>.1);
 assert.deepEqual(after.hazardsAt({},m),result.shapes);
 // A badly angled random target directs the complete beam away from
 // other players even though the designated front remains on axis.
 const severe=clone(good),theta=angle(good[front]);
 const other=roles.find(k=>k!==aim&&k!==front&&hit(data.rays[g],good[k]));
 assert.ok(other);
 severe[aim]=[9*Math.cos(theta+Math.PI/12),9*Math.sin(theta+Math.PI/12)];
 severe[other]=[9*Math.cos(theta-Math.PI/12),9*Math.sin(theta-Math.PI/12)];
 // Old nearest-front ray would wrongly catch all four (9*sin(15°)<3).
 assert.ok(roles.filter(k=>hit(data.rays[g],severe[k])).length===4);
 const bad=fresh();const err=resolve(selected,severe,bad);
 assert.equal(bad.p5Strikes1.aims[g],aim);
 assert.ok(err.some(e=>e.msg.includes('實際直線需四人')||e.msg.includes('沒有進入直線分攤')));
 const again=fresh();resolve(selected,slight,again);
 assert.deepEqual(again.p5Strikes1,result);
});

// First-origin casts start at 0, 4, 8s and damage at 7, 11, 15s.
// The glow is a cast cue, not a new premature damage snapshot.
test('P5 exaline glow starts independently before previous pair resolves',()=>{
 const pat=exaPattern([-7,0],0,1);
 const glowing=(i,t)=>exaProps(pat,i,t).map((p,j)=>p.w===.5?Math.floor(j/2):null).filter(v=>v!==null);
 assert.deepEqual(glowing(-1,3),[]);
 assert.deepEqual(glowing(0,0),[0,0]);
 assert.deepEqual(glowing(0,3.99),[0,0]);
 assert.deepEqual(glowing(0,4),[0,0,1,1]);
 assert.deepEqual(glowing(1,0),[1,1]);
 assert.deepEqual(glowing(1,.99),[1,1]);
 assert.deepEqual(glowing(1,1),[1,1,2,2]);
 assert.deepEqual(glowing(2,1.99),[1,1,2,2]);
 assert.deepEqual(glowing(3,0),[2,2]);
 assert.deepEqual(glowing(5,0),[]);
 assert.deepEqual(exaHazards(pat,2).filter(h=>h.origin).map(h=>h.pair),[1,1,1,1]);
 assert.ok(exaHazards(pat,3).every(h=>!h.origin));
});

test('All 32 modeled variants: NPCs preposition without seeing firing order and run continuous snapshot-safe paths',()=>{
 for(let a=0;a<4;a++)for(let r=0;r<4;r++){
  let bases=[];
  for(let f=0;f<2;f++){
   const sequence=[(a+.5)/4,(r+.5)/4,(f+.5)/2],fallback=rng('exa-'+a+r+f);
   const [, ...steps]=p5(()=>sequence.length?sequence.shift():fallback())[0].sections[0];
   const raidwide=steps[0],base=steps[1],mem=fresh();bases.push(base.targets);
   let positions=clone(raidwide.initial);
   for(const s of steps){
    for(let t=0;t<s.sec-1e-8;){
     const dt=Math.min(1/120,s.sec-t);t+=dt;
     for(const k of roles){
      const dst=s.targetAt?.(k,t,positions,mem)||s.targets[k];
      const delta=dst.map((v,i)=>v-positions[k][i]),len=Math.hypot(...delta);
      if(len>1e-8)positions[k]=positions[k].map((v,i)=>v+delta[i]*Math.min(1,6.4*dt/len));
     }
     s.tickCheck?.(positions,mem,t,s);
    }
    assert.deepEqual(resolve(s,positions,mem),[],[a,r,f,s.name].join('/'));
    s.effects?.(positions,mem,s);
   }
  }
  assert.deepEqual(bases[0],bases[1],'no foreknowledge of first firing side');
 }
});

test('Observed directional arrows appear ~2s before only each new pair first hit, not each propagation',()=>{
 const pat=exaPattern([-7,0],0,1);
 const arrows=(i,t)=>exaProps(pat,i,t).filter(p=>p.directionCue);
 assert.deepEqual(arrows(0,4.99),[]);
 for(const [i,t,pair] of [[0,5,0],[0,6.99,0],[2,0,1],[2,1.99,1],[4,0,2],[4,1.99,2]]){
  const cue=arrows(i,t);assert.ok(cue.length>=4);
  assert.ok(cue.every(p=>p.pair===pair));
  for(const p of cue){
   const e=pat.emissions.find(h=>h.pair===pair&&h.axis===p.axis&&h.heading===p.heading);
   assert.ok(e);
   const along=(p.x-e.origin[0])*Math.cos(p.heading)+(p.y-e.origin[1])*Math.sin(p.heading);
   assert.ok(Math.abs(along-2.5)<1e-8,'arrow aligns with first danger band');
  }
 }
 for(const i of [1,3,5,6,7,8])assert.deepEqual(arrows(i,0),[]);
});

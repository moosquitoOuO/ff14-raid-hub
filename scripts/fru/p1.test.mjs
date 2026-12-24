import {test} from 'node:test';
import assert from 'node:assert/strict';
import build,{CLOCK,FOG_CLOCK,PRIO,p1Patterns,haloGroups,fallGroups,towerRoles} from '../../src/content/raids/fru/realtime/p1.mjs';
import {roles,resolve,rng,hit,delta} from '../../src/content/raids/fru/realtime/rules.mjs';
const phaseFor=seed=>build(rng(seed))[0];
const stepsOf=p=>p.sections.flatMap(v=>v.slice(1));
const copy=x=>structuredClone(x);
const check=(s,pos,mem={})=>resolve({arenaRadius:20,arenaShape:'circle',...s},pos,mem);
const roleMap=p=>Object.fromEntries(roles.map(k=>[k,[...p]]));
test('P1 patterns repeat and cover possible tower compositions, fire/lightning colors and four fog axes',()=>{
 const shapes=new Set(),fg=new Set(),colorSeq=new Set(),towerSides=new Set(),hSides=new Set();
 for(let seed=0;seed<1024;seed++){
  let p=p1Patterns(rng(seed));assert.deepEqual(p,p1Patterns(rng(seed)));
  assert.equal(p.raised.length,3);
  assert.equal(new Set(p.raised.map(d=>d%180)).size,3);
  assert.ok(p.raised.every(d=>d%180!==p.safeAxis));
  assert.equal(p.prey.length,2);assert.equal(new Set(p.prey).size,2);
  assert.equal(p.tethers.length,4);assert.equal(new Set(p.tethers).size,4);
  assert.equal(p.pips.reduce((a,b)=>a+b,0),6);
  assert.ok(p.pips.every(i=>i>=1&&i<=4));
  shapes.add(p.pips.join(''));fg.add(p.safeAxis);colorSeq.add(p.tetherElements.join(''));towerSides.add(p.towerSide+':'+p.towerElement);hSides.add([p.halo,p.redWest,p.redNorth].join(':'));
 }
 assert.equal(shapes.size,10);assert.equal(fg.size,4);assert.equal(colorSeq.size,16);assert.equal(towerSides.size,4);assert.equal(hSides.size,8);
 assert.deepEqual(CLOCK,{MT:0,D4:45,H2:90,D2:135,ST:180,D1:225,H1:270,D3:315});
 assert.equal(FOG_CLOCK.ST,45);assert.equal(FOG_CLOCK.D4,180);
});
test('all 28 double-prey combinations split four/four with one target per group; Hino swaps not role-pair rules',()=>{
 for(let i=0;i<roles.length;i++)for(let j=i+1;j<roles.length;j++){
  const pair=[roles[i],roles[j]], [n,s]=haloGroups(pair);
  assert.equal(n.length,4);assert.equal(s.length,4);
  assert.equal(new Set([...n,...s]).size,8);
  assert.equal(n.filter(k=>pair.includes(k)).length,1);assert.equal(s.filter(k=>pair.includes(k)).length,1);
 }
 assert.deepEqual(haloGroups(['MT','ST']),[['H1','H2','MT','D1'],['ST','D2','D3','D4']]);
 assert.deepEqual(haloGroups(['D1','D4']),[['H1','H2','ST','D1'],['MT','D2','D3','D4']]);
 assert.deepEqual(haloGroups(['H1','H2']),[['H1','MT','ST','D1'],['H2','D2','D3','D4']]);
});
test('all tower pip distributions fill H1/H2/D4 anchors and D123 in priority',()=>{
 for(let a=1;a<=4;a++)for(let b=1;b<=4;b++){
  const c=6-a-b;
  if(c<1||c>4)continue;
  const pools=towerRoles([a,b,c]);
  assert.deepEqual(pools.map(p=>p.length),[a,b,c]);
  assert.deepEqual(pools.map(p=>p[0]),['H1','H2','D4']);
  assert.deepEqual(pools.flatMap(p=>p.slice(1)),['D1','D2','D3']);
  assert.equal(new Set(pools.flat()).size,6);
 }
 assert.deepEqual(towerRoles([1,3,2]),[['H1'],['H2','D1','D2'],['D4','D3']]);
});
test('fall no-line conga assignments retain west-two/east-two and alternate tethers',()=>{
 for(let seed=0;seed<512;seed++){
  const t=p1Patterns(rng(seed)).tethers, g=fallGroups(t);
  const rest=PRIO.filter(k=>!t.includes(k));
  assert.deepEqual(g,[[t[0],t[2],...rest.slice(0,2)],[t[1],t[3],...rest.slice(2)]]);
 }
});
test('continuous 120 Hz movement at player speed; 80 seeded patterns from every checkpoint to phase end',()=>{
 for(let seed=1;seed<=80;seed++){
  const p=phaseFor(seed),steps=stepsOf(p);
  for(const cp of p.sections){
   assert.ok(cp[1].initial,'checkpoint must initialize independently');
   let pos=copy(cp[1].initial),mem={},elapsed=0;const frozen={};
   for(const s of steps.slice(steps.indexOf(cp[1]))){
    assert.ok(s.sec>0);assert.deepEqual(Object.keys(s.targets).sort(),[...roles].sort());
    for(const k of roles)assert.ok(s.targets[k].every(Number.isFinite)&&Math.hypot(...s.targets[k])<=20, s.name+' target '+k);
    const dt=1/120;mem.action={};
    for(let t=dt;t<=s.sec+dt;t+=dt){
      elapsed+=dt;
      for(const k of roles){
       if((frozen[k]??0)>elapsed||t>=(s.lockAt?.[k]??Infinity))continue;
       const dst=s.targetAt?.(k,t,pos,mem)||s.targets[k],v=dst.map((x,j)=>x-pos[k][j]),len=Math.hypot(...v);
       if(len>1e-7)pos[k]=pos[k].map((x,j)=>x+v[j]*Math.min(len,6.4*dt)/len);
      }
      if(s.action?.roles&&t>=s.sec-.24)for(const k of s.action.roles)if(!Number.isFinite(mem.action[k]))mem.action[k]=t;
      if(t>=s.sec-1e-6)break;
    }
    assert.deepEqual(check(s,pos,mem),[],seed+' '+cp[0]+' '+s.name);
    s.effects?.(pos,mem,s);
    for(const k of s.freeze||[])frozen[k]=elapsed+(s.freezeSeconds??1);
   }
  }
 }
});
test('first cone snapshots actual bait, repeat then rotates; initial overlap and late standing in old cone fail',()=>{
 const seq=phaseFor(11).sections[0].slice(1), [a,b,c,d]=seq, mem={};
 const altered=copy(a.targets);altered.MT=[.5,-7];
 assert.deepEqual(check(a,altered,mem),[]);
 assert.deepEqual(mem.p1Cyclone1.MT,[.5,-7]);
 const replay=b.hazardsAt(b.targets,mem);
 assert.ok(hit(replay.find(h=>hit(h,altered.MT)),altered.MT));
 assert.ok(check(a,roleMap([1,-3]),{}).length);
 assert.ok(check(b,a.targets,mem).length);
 const next=c.hazardsAt(c.targets,mem).map(h=>h.a);
 assert.ok(Math.abs(next[0]-replay[0].a-Math.PI/8)<1e-6);
 assert.ok(Math.abs(d.hazardsAt(d.targets,mem)[0].a-replay[0].a-Math.PI/4)<1e-6);
});
test('fog uses actual closest tank; signals and 16y beams reject wrong positions',()=>{
 const [bomb,signal,cleave]=phaseFor(5).sections[1].slice(1);
 const wrong=copy(bomb.targets);wrong.D3=wrong.MT;
 assert.ok(check(bomb,wrong).some(e=>e.msg.includes('最近隊友')));
 assert.deepEqual(check(signal,roleMap([0,0])),[]);
 assert.ok(signal.advice(roleMap([0,0])).some(e=>e.msg.includes('安全方')));
 const beam=cleave.hazards[0],a=[Math.cos(beam.a)*14,Math.sin(beam.a)*14],pos=copy(cleave.targets);
 pos.MT=a;
 assert.ok(check(cleave,pos).some(e=>e.who==='MT'&&e.msg.includes('爆破領域')));
 assert.ok(signal.props.every(p=>p.visibilityRadius===6.8));
});
test('knockback applies 15 yards to actual positions, reports wall and halo failures; wrong number tower fails',()=>{
 const p=phaseFor(9), ss=stepsOf(p),kb=ss.find(s=>s.name==='火燃爆・東西擊退 15 碼'),halo=ss.find(s=>s.name.startsWith('光炎'));
 const bad=copy(kb.targets);bad.MT=[18,0];assert.ok(check(kb,bad).some(x=>x.who==='MT'&&x.msg.includes('撞出場地')));
 const good=copy(kb.targets),orig=copy(good);kb.effects(good,{},kb);
 for(const k of roles){assert.equal(good[k][1],orig[k][1]);assert.ok(Math.abs(Math.abs(good[k][0]-orig[k][0])-15)<1e-6);}
 const h=halo.hazards.find(h=>h.r===10);good.MT=[h.x,h.y];
 assert.ok(check(halo,good).some(e=>e.who==='MT'&&e.msg.includes('光輪')));
 const tower=ss.find(s=>s.name==='爆炸・三座塔'),pos=copy(tower.targets);pos.MT=pos.H1;
 assert.ok(check(tower,pos).some(e=>e.msg.includes('塔')));
});
test('fall fire/雷 dynamically aimed cones and consecutive vulnerable targets fail',()=>{
 let samples={};
 for(let seed=0;seed<100;seed++){
  const p=phaseFor(seed),pat=p1Patterns(rng(seed));
  for(let i=0;i<4;i++)if(!samples[pat.tetherElements[i]])samples[pat.tetherElements[i]]=[stepsOf(p).find(s=>s.name==='罪壤斷・第'+(i+1)+'擊'),pat.tethers[i]];
  if(samples['火']&&samples['雷'])break;
 }
 for(const [col,[s,k]] of Object.entries(samples)){
   assert.ok(check(s,roleMap([0,0]),{}).length,col+' overlapped');
   const m={p1FallPrev:roles};assert.ok(check(s,copy(s.targets),m).some(e=>e.who===k&&e.msg.includes('魔法易傷')));
   const p=copy(s.targets);p[k]=[0,10];
   assert.ok(check(s,p,{}).length);
 }
});
const swap=(pos,a,b)=>{[pos[a],pos[b]]=[pos[b],pos[a]];return pos;};
test('tower 410 H1↔H2 alternate anchors are physically safe but get strategy feedback; count and bomb remain real',()=>{
 const ss=stepsOf(phaseFor(410)),s=ss.find(s=>s.name==='爆炸・三座塔'),b=ss.find(s=>s.name==='爆印・坦克死刑');
 const alternate=swap(copy(s.targets),'H1','H2');
 assert.deepEqual(check(s,alternate),[]);
 assert.deepEqual(check(b,alternate),[]);
 assert.ok(s.advice(alternate).some(e=>e.who==='H1'));
 const wrong=copy(alternate);wrong.H1=wrong.MT;
 assert.ok(check(s,wrong).length);
 const bombWrong=copy(alternate);bombWrong.D1=bombWrong.ST;
 assert.ok(check(b,bombWrong).some(e=>e.msg.includes('最近隊友')));
});
test('actual stack targets/counts reject overlap, not safe alternate party members',()=>{
 for(let seed=0;seed<80;seed++){
  const pat=p1Patterns(rng(seed)), phase=phaseFor(seed), ss=stepsOf(phase);
  if(pat.first==='火'){
   const a=phase.sections[0][1],s=phase.sections[0][2],mem={};
   assert.deepEqual(check(a,a.targets,mem),[]);
   const non=roles.filter(k=>!pat.firstCategory.includes(k)), alt=swap(copy(s.targets),non[0],non[1]);
   assert.deepEqual(check(s,alt,mem),[]);
   assert.ok(s.advice(alt).length);
   alt[non[0]]=alt[non[1]];
   assert.ok(check(s,alt,mem).some(e=>e.msg.includes('分攤')));
  }
  if(pat.fog==='火'){
   const s=phase.sections[1][3],a=['MT','H1','D1','D3'].find(k=>!pat.fogCategory.includes(k)), b=['ST','H2','D2','D4'].find(k=>!pat.fogCategory.includes(k));
   const alt=swap(copy(s.targets),a,b);
   assert.deepEqual(check(s,alt),[]);
   assert.ok(s.advice(alt).length);
   alt[a]=alt[b];
   assert.ok(check(s,alt).some(e=>e.msg.includes('分攤')));
  }
  const hs=ss.find(s=>s.name==='罪炎・兩組四人分攤'),[n,s]=haloGroups(pat.prey);
  const a=n.find(k=>!pat.prey.includes(k)),b=s.find(k=>!pat.prey.includes(k)),alt=swap(copy(hs.targets),a,b);
  assert.deepEqual(check(hs,alt),[]);
  assert.ok(hs.advice(alt).length);
  alt[a]=alt[b];assert.ok(check(hs,alt).some(e=>e.msg.includes('分攤')));
 }
});
test('mechanically safe mirrored four-link group still resolves, but Hino east/west convention is advised',()=>{
 for(let seed=0;seed<80;seed++){
  const ss=stepsOf(phaseFor(seed)).filter(s=>/^罪壤斷・第[1-4]擊$/.test(s.name)),mem={};
  for(const s of ss){
   const pos=Object.fromEntries(roles.map(k=>[k,[-s.targets[k][0],s.targets[k][1]]]));
   assert.deepEqual(check(s,pos,mem),[]);
   assert.ok(s.advice(pos).length);
  }
 }
});
test('Cyclonic rest cast rotation is derived once from first cast, not re-baited at each later player position',()=>{
 const [a,b,c,d]=phaseFor(4).sections[0].slice(1), mem={};
 const rotate=(pos,deg)=>Object.fromEntries(roles.map(k=>{
   const t=deg*Math.PI/180,[x,y]=pos[k];return [k,[x*Math.cos(t)-y*Math.sin(t),x*Math.sin(t)+y*Math.cos(t)]];
 }));
 assert.deepEqual(check(a,a.targets,mem),[]);
 const bMoved=rotate(b.targets,-8), cMoved=rotate(c.targets,10);
 assert.deepEqual(check(b,bMoved,mem),[]);
 // With the cast-validated rotation rule, the shifted third position is clear.
 // A fresh re-bait rule would instead incorrectly count it as hit.
 assert.deepEqual(check(c,cMoved,mem),[]);
 const third=c.hazardsAt(cMoved,mem), second=b.hazardsAt(bMoved,mem);
 for(let i=0;i<8;i++)assert.ok(Math.abs(third[i].a-second[i].a-Math.PI/8)<1e-8);
 assert.ok(check(c,b.targets,mem).length);
 // An actual first-bait change propagates to every subsequent cast. Later changes do not.
 const mem2={},aMoved=rotate(a.targets,5);
 assert.deepEqual(check(a,aMoved,mem2),[]);
 const thirdShifted=c.hazardsAt(c.targets,mem2);
 for(let i=0;i<8;i++)assert.ok(Math.abs(delta(thirdShifted[i].a,third[i].a+Math.PI/36))<1e-8);
 assert.ok(check(d,aMoved,mem2).length);
});
test('fire pairs are four clustered player bearings; third cast still contains eight separate rotating cones',()=>{
 for(let seed=0;seed<80;seed++){
   const pat=p1Patterns(rng(seed));if(pat.first!=='火')continue;
   const [a,b,c]=phaseFor(seed).sections[0].slice(1),mem={};
   assert.deepEqual(check(a,a.targets,mem),[]);assert.deepEqual(check(b,b.targets,mem),[]);
   const bearings=new Set(roles.map(k=>Math.atan2(b.targets[k][1],b.targets[k][0]).toFixed(6)));
   assert.equal(bearings.size,4);
   assert.equal(new Set(c.hazardsAt(c.targets,mem).map(h=>h.a.toFixed(6))).size,8);
   assert.deepEqual(check(c,c.targets,mem),[]);
 }
});
test('halo 4/4 returns inward after circles, all 8 patterns × 28 prey pairs, preserving real alternatives and fetters timing',()=>{
 const coverage=new Set();
 for(let seed=0;seed<4096;seed++){
  const p=p1Patterns(rng(seed)),key=[p.halo,p.redWest,p.redNorth,...PRIO.filter(k=>p.prey.includes(k))].join(':');
  if(coverage.has(key))continue;coverage.add(key);
  const steps=stepsOf(phaseFor(seed)),kb=steps.find(s=>s.name==='火燃爆・東西擊退 15 碼'),circles=steps.find(s=>s.name==='光炎・八光輪大小圓'),stack=steps.find(s=>s.name==='罪炎・兩組四人分攤');
  const land=copy(kb.targets);kb.effects(land,{},kb);
  assert.equal(circles.sec,2.1);assert.equal(stack.sec,4);
  for(const k of roles){
   assert.ok(Math.abs(land[k][0])>18-0.4);
   assert.equal(Math.sign(circles.targets[k][0]),Math.sign(land[k][0]));
   assert.ok(Math.abs(circles.targets[k][0])<14);
   assert.ok(Math.hypot(...stack.targets[k])<10);
   // Entire authored safe-gap adjustment fits prior to the circle snapshot.
   for(let t=0;t<=1;t+=.05){
    const pt=land[k].map((v,j)=>v+(circles.targets[k][j]-v)*t);
    assert.ok(!circles.hazards.some(h=>hit(h,pt)),seed+' '+k+' '+pt);
   }
   if(p.prey.includes(k))assert.ok(Math.hypot(...stack.targets[k].map((v,j)=>v-circles.targets[k][j]))<6.4*stack.lockAt[k]);
  }
  assert.deepEqual(check(circles,circles.targets,{}),[]);
  assert.deepEqual(check(stack,stack.targets,{}),[]);
  assert.deepEqual(stack.advice(stack.targets,{}),[]);
  // The outer-gap alternative remains mechanically valid, but not the selected strategy.
  assert.deepEqual(check(stack,land,{}),[]);
  assert.ok(stack.advice(land,{}).some(e=>e.msg.includes('回場中')));
  assert.ok(check(stack,roleMap([0,0]),{}).some(e=>e.msg.includes('重疊')));
  const [n,s]=haloGroups(p.prey),wrong=copy(stack.targets),runner=n.find(k=>!p.prey.includes(k));
  wrong[runner]=wrong[s[0]];assert.ok(check(stack,wrong,{}).some(e=>e.msg.includes('分攤')));
 }
 assert.equal(coverage.size,224);
});

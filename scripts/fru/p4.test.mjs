import test from 'node:test';
import assert from 'node:assert/strict';
import gen,{dragonsongAssignment,crystalAssignment} from '../../src/content/raids/fru/realtime/p4.mjs';
import {roles,resolve,rng} from '../../src/content/raids/fru/realtime/rules.mjs';

const stepsFor=seed=>gen(rng(seed))[0].sections.flatMap(s=>s.slice(1));
const find=(steps,name)=>steps.find(s=>s.name.includes(name));
const clone=structuredClone;
function trace(seed,mutate=()=>{}){
  const steps=stepsFor(seed); let pos=clone(steps[0].initial||steps[0].targets),mem={action:{}};
  for(const s of steps){
    const live=[];mem.action={};
    for(let j=1;j<=Math.ceil(s.sec*120);j++){
      const t=Math.min(s.sec,j/120);
      for(const k of roles){
        if(t>=(s.lockAt?.[k]??Infinity)) continue;
        const target=s.targetAt?.(k,t,pos,mem)||s.targets[k],v=target.map((x,i)=>x-pos[k][i]),d=Math.hypot(...v);
        if(d>1e-7)pos[k]=pos[k].map((x,i)=>x+v[i]*Math.min(6.4/120,d)/d);
      }
      if(s.action)for(const k of s.action.roles) mem.action[k]=t;
      const changes=mutate(s,pos,mem,t)||{};
      for(const e of s.tickCheck?.(pos,mem,t,s)||[])if(!live.some(x=>x.who===e.who&&x.msg===e.msg))live.push(e);
    }
    const errors=[...resolve(s,pos,mem),...live];
    if(errors.length)return {errors,step:s.name,mem,pos};
    s.effects?.(pos,mem,s);
  }
  return {errors:[],mem,pos};
}
test('three darklit graphs: H paired with unlinked opposite vertex; water split',()=>{
 for(let i=0;i<3;i++)for(let w=0;w<4;w++)for(let j=0;j<4;j++){
  const a=dragonsongAssignment('MT','H2',['D1','D4'],i,w,j);
  assert(a.nw.includes('H2'));
  assert(!a.links.some(([x,y])=>a.nw.includes(x)&&a.nw.includes(y)));
  assert(!a.links.some(([x,y])=>a.sw.includes(x)&&a.sw.includes(y)));
  assert.equal(new Set([...a.nw,...a.sw,...a.bN,...a.bS]).size,8);
  for(const grp of [[...a.nw,...a.bN],[...a.sw,...a.bS]]) assert.equal(grp.filter(x=>a.water.includes(x)).length,1);
 }
});
test('RNG covers both clock mirrors, all wave origins, and all colour roles',()=>{
 const patterns=new Set(),by=Object.fromEntries(roles.map(k=>[k,new Set()]));
 for(let i=1;i<=256;i++){
  const a=crystalAssignment(rng(i));
  patterns.add([a.northSide,a.EW,a.NS].join(','));
  roles.forEach(k=>by[k].add(a.type[k]));
  assert.equal(new Set(a.blue.concat(a.red)).size,8);
  assert.equal(new Set(a.mark).size,4);
 }
 assert.equal(patterns.size,8);
 for(const k of roles)assert.equal(by[k].size,6,k);
});
test('64 full real movement traces, all four dragon heads & all eight debuffs cleansed',()=>{
 for(let i=1;i<=64;i++){
  const r=trace(i);
  assert.deepEqual(r.errors,[],JSON.stringify({seed:i,step:r.step}));
  assert.equal(r.mem.ctClean.length,8);
  assert.equal(Object.keys(r.mem.ctPops).length,4);
  assert.equal(Object.keys(r.mem.ctConsumed).length,4);
  assert(!r.mem.ctExpired?.[1]&&!r.mem.ctExpired?.[4], 'both early floors collected before expiry');
  assert.equal(new Set(Object.values(r.mem.ctConsumed)).size,4);
  assert(Object.values(r.mem.ctImmune).every(Boolean));
 }
});
test('bad tower and bait geometry fail; 1:7 overlapping and missing mitigation fail',()=>{
 const steps=stepsFor(4), t=find(steps,'兩人塔'),p=clone(t.targets);
 const k=roles.find(k=>t.status[k].includes('連線'));p[k]=[0,0];
 assert(resolve(t,p,{}).some(e=>e.who===k && /塔/.test(e.msg)));
 const a=find(steps,'死亡輪迴 1'),q=clone(a.targets);q.MT=[0,0];
 assert(resolve(a,q,{action:{}}).some(e=>/1:7|減傷/.test(e.msg)));
});
test('an assigned red missing the live dragon head cannot clear',()=>{
 let target;
 const r=trace(1,(s,p,mem)=>{
  if(s.headSpecs&&s.name.includes('紅冰接')){
   target=s.headSpecs[0].role;p[target]=[0,0];
  }
 });
 assert(r.errors.some(e=>e.who===target&&/龍頭/.test(e.msg)));
});
test('misdirected red wind must not fake correct knockback',()=>{
 const r=trace(1,(s,p)=>{
   if(s.name.includes('黑暗大勁風')){
    const k=roles.find(k=>s.status[k].includes('紅風'));p[k]=[0,0];
   }
 });
 assert(r.errors.some(e=>/紅風|擊退/.test(e.msg)));
});
test('red wasting an available white bed is rejected',()=>{
 let who;
 const r=trace(2,(s,p,mem)=>{
  if(s.name.includes('光之巨浪・東西 1')&&mem.ctPuddle?.[1]&&!mem.ctConsumed?.[1]){
   who=roles.find(k=>s.status[k].includes('紅冰'));p[who]=mem.ctPuddle[1];
  }
 });
 assert(r.errors.some(e=>e.who===who&&/誤踩/.test(e.msg)));
});
test('wrong wave location, Y record too far back, missing anti-knockback fail',()=>{
 const steps=stepsFor(3),w=find(steps,'光之巨浪・東西 1'),p=clone(w.targets);
 p.D1=[w.hazards[0].x,0];assert(resolve(w,p,{}).some(e=>e.who==='D1'&&/光之巨浪/.test(e.msg)));
 const y=find(steps,'Y字記錄'),q=clone(y.targets);q.D2=[0,-Math.sign(q.D2[1])*6];
 assert(resolve(y,q,{ctClean:[...roles]}).some(e=>e.who==='D2'&&/出場/.test(e.msg)));
 const r=trace(5,(s,p,mem)=>{if(s.name.includes('減傷與防擊退')) delete mem.action.D1;});
 assert(r.errors.some(e=>e.who==='D1'&&/防擊退/.test(e.msg)));
});
test('crystal can fail due to an optional circular player attack',()=>{
 const step=find(stepsFor(3),'天光輪迴記錄'),p=clone(step.targets);p.D1=[0,-16.5];
 assert(resolve(step,p,{}).some(e=>e.who==='D1'&&/碎片/.test(e.msg)));
});

test('true overlapping EW+NS pulses, first purple, and return deadline are source-paced',()=>{
 const steps=stepsFor(15), wave=steps.filter(s=>Number.isFinite(s.ctWaveTime));
 const first=wave[0],overlap=wave.find(s=>s.name.includes('＋ 南北 1'));
 assert.equal(first.hazards.filter(h=>h.kind==='circle').length,2);
 assert.equal(first.hazards.filter(h=>h.kind==='rect').length,1);
 assert.equal(overlap.ctWaveTime,6.4);
 assert.equal(overlap.hazards.length,2);
 assert.equal(overlap.hazards.filter(h=>h.w===10&&h.h===40).length,1);
 assert.equal(overlap.hazards.filter(h=>h.w===40&&h.h===10).length,1);
 assert.deepEqual(wave.map(s=>s.ctWaveTime),[0,2.1,4.2,6.4,8.5,10.6,12.4,12.7]);
 const [x,y]=overlap.hazards;
 const p=clone(overlap.targets);
 // Individually safe against EW OR NS, but both must be assessed at this epoch.
 p.D1=[0,y.y];p.D2=[x.x,0];p.D3=[x.x/Math.SQRT2,y.y/Math.SQRT2];
 const errors=resolve(overlap,p,{});
 assert(errors.some(e=>e.who==='D1'&&/南北光之巨浪/.test(e.msg)));
 assert(!errors.some(e=>e.who==='D1'&&/東西光之巨浪/.test(e.msg)));
 assert(errors.some(e=>e.who==='D2'&&/東西光之巨浪/.test(e.msg)));
 assert(!errors.some(e=>e.who==='D2'&&/南北光之巨浪/.test(e.msg)));
 assert(errors.some(e=>e.who==='D3'&&/東西光之巨浪/.test(e.msg)));
 assert(errors.some(e=>e.who==='D3'&&/南北光之巨浪/.test(e.msg)));
 assert.equal(steps.filter(s=>s.name.includes('死亡輪迴')).length,8);
});
test('Y strategy role swap is non-fatal advice, both tanks spread at relative north',()=>{
 const steps=stepsFor(15),y=find(steps,'Y字記錄'),p=clone(y.targets),mem={ctClean:[...roles]};
 assert.deepEqual(resolve(y,p,mem),[]);
 assert.deepEqual(y.advice(p,mem),[]);
 [p.MT,p.ST]=[p.ST,p.MT];
 assert.deepEqual(resolve(y,p,mem),[]);
 assert.equal(y.advice(p,mem).length,2);
 const q=find(steps,'減傷與防擊退').targets;
 assert.equal(Math.sign(q.MT[1]),Math.sign(q.ST[1]));
 assert.equal(Math.sign(q.MT[1]),Math.sign(y.targets.MT[1]));
});
test('darklit active tether cannot briefly drift too close or too far',()=>{
 const steps=stepsFor(4),s=find(steps,'兩人塔'),p=clone(s.targets),[a,b]=s.links[0];
 p[a]=p[b];
 assert.deepEqual(s.tickCheck(p,{},1),[]);
 assert(s.tickCheck(p,{},4).some(e=>e.who===a&&/連線/.test(e.msg)));
 p[a]=[-18,0];p[b]=[18,0];
 assert(s.tickCheck(p,{},4).some(e=>e.who===a&&/連線/.test(e.msg)));
});

test('two distinct blue players may exchange beds: actual cleanse passes, number advice warns',()=>{
 const steps=stepsFor(7),s=find(steps,'光之巨浪・東西 1'),y=find(steps,'Y字記錄');
 const bs=roles.filter(k=>s.status[k].includes('attack me')).sort((a,b)=>+s.status[a].match(/attack me (\d+)/)[1]-+s.status[b].match(/attack me (\d+)/)[1]);
 const rest=roles.filter(k=>!bs.includes(k));
 const pools={1:[13,0],2:[9,9],3:[-9,9],4:[-13,0]};
 const p=Object.fromEntries(roles.map(k=>[k,[0,-16]]));
 p[bs[0]]=pools[2];p[bs[1]]=pools[1];p[bs[2]]=pools[3];p[bs[3]]=pools[4];
 const mem={ctPuddle:pools,ctClean:rest.slice()};
 assert.deepEqual(s.tickCheck(p,mem),[]);
 assert.equal(mem.ctConsumed[1],bs[1]);assert.equal(mem.ctConsumed[2],bs[0]);
 assert.equal(mem.ctClean.length,8);
 assert.equal(s.advice(p,mem).length,2);
 assert.deepEqual(resolve(y,clone(y.targets),mem),[]);
 // A consumed pool cannot cleanse a second player; if they miss remaining pool, Y fails.
 const missed={ctPuddle:pools,ctClean:[...rest,bs[0]],ctConsumed:{1:bs[0]}};
 const q=Object.fromEntries(roles.map(k=>[k,[0,-16]]));q[bs[1]]=pools[1];
 assert.deepEqual(s.tickCheck(q,missed),[]);assert(!missed.ctClean.includes(bs[1]));
 assert(resolve(y,clone(y.targets),missed).some(e=>e.who===bs[1]&&/未解除/.test(e.msg)));
 // Already-cleansed blue player wastes a new pool just like red.
 q[bs[1]]=[0,-16];q[bs[0]]=pools[2];
 assert(s.tickCheck(q,missed).some(e=>e.who===bs[0]&&/浪費/.test(e.msg)));
});
test('Y x-span is advisory if rank and actual knockback remain safe',()=>{
 const steps=stepsFor(15),y=find(steps,'Y字記錄'),p=clone(y.targets),mem={ctClean:[...roles]};
 const ew=steps.find(s=>s.name.includes('＋ 南北 1')).hazards[0];const EW=-Math.sign(ew.x);
 p.D1=[-EW*5.5,p.D1[1]];
 assert.deepEqual(resolve(y,p,mem),[]);
 assert(y.advice(p,mem).some(e=>e.who==='D1'&&/中間|之間/.test(e.msg)));
 assert(Math.abs(y.targets.MT[1])<=9&&Math.abs(y.targets.D1[1])<=7);
});
test('slow-side red wind may contact its second head after holy if not already consumed',()=>{
 let target;
 const r=trace(8,(s,p)=>{
   if(s.name.includes('黑暗神聖・無線砂漏')){
     target=s.headSpecs[0].role;
     p[target]=[Math.sign(s.headSpecs[0].to[0])*9.5,16.45];
   }
 });
 assert.deepEqual(r.errors,[],JSON.stringify({step:r.step,errors:r.errors}));
 assert(r.mem.ctClean.includes(target));
});

test('darklit water allows a coordinated nonmarked free-role side swap; counts and overlap remain fatal',()=>{
 for(let seed=1;seed<=16;seed++){
  const s=find(stepsFor(seed),'黑暗大水花・神聖之翼'),p=clone(s.targets);
  const free=roles.filter(k=>s.status[k].includes('扇形候選')&&!s.marks.includes(k));
  const a=free.find(k=>p[k][1]<0),b=free.find(k=>p[k][1]>0);
  assert(a&&b,'both north and south have a free non-target');
  assert.deepEqual(resolve(s,p,{}),[]);
  assert.deepEqual(s.advice(p,{}),[]);
  [p[a],p[b]]=[p[b],p[a]];
  assert.deepEqual(resolve(s,p,{}),[],'actual legal four+four remains valid');
  assert(s.advice(p,{}).some(e=>e.who===a));
  assert(s.advice(p,{}).some(e=>e.who===b));
  const missed=clone(s.targets);missed[a]=[0,0];
  assert(resolve(s,missed,{}).some(e=>e.who===a&&/未參與/.test(e.msg)));
  const double=clone(s.targets);double[s.marks[1]]=double[s.marks[0]];
  assert(resolve(s,double,{}).some(e=>/同時被兩個分攤/.test(e.msg)));
  const badTether=clone(s.targets), [x,y]=s.links[0],other=free.find(k=>Math.sign(badTether[k][1])===Math.sign(badTether[y][1]));
  [badTether[x],badTether[other]]=[badTether[other],badTether[x]];
  assert(resolve(s,badTether,{}).some(e=>e.who===x&&/連線/.test(e.msg)));
  const hitFragment=clone(s.targets);const holder=s.marks.find(k=>hitFragment[k][1]<0);hitFragment[holder]=[Math.sign(hitFragment[holder][0])*1.5,-14.5];
  assert(resolve(s,hitFragment,{}).some(e=>e.who===holder&&/碎片/.test(e.msg)));
  const wrongHalf=clone(s.targets);wrongHalf[a]=[-wrongHalf[a][0],wrongHalf[a][1]];
  assert(resolve(s,wrongHalf,{}).some(e=>e.who===a&&/神聖之翼/.test(e.msg)));
 }
});

test('darklit mirror towers are mechanically valid with Hino-side advice; tower eligibility and real cones still checked',()=>{
 for(let seed=1;seed<=16;seed++){
  const s=find(stepsFor(seed),'兩人塔'),p=clone(s.targets);
  const tied=roles.filter(k=>s.status[k].includes('連線')),free=roles.filter(k=>!tied.includes(k));
  assert.deepEqual(resolve(s,p,{}),[]);
  assert.deepEqual(s.advice(p,{}),[]);
  for(const k of tied)p[k][1]=-p[k][1]; // reflect only tower actors; tether distances preserved
  assert.deepEqual(resolve(s,p,{}),[],'mirror towers are legal under actual mechanics');
  assert.equal(s.advice(p,{}).length,4);
  const wrong=clone(s.targets);[wrong[tied[0]],wrong[free[0]]]=[wrong[free[0]],wrong[tied[0]]];
  assert(resolve(s,wrong,{}).some(e=>e.who===free[0]&&/只能由光之束縛/.test(e.msg)));
  assert(resolve(s,wrong,{}).some(e=>e.who===tied[0]&&/必須踩/.test(e.msg)));
  const cone=clone(s.targets);cone[free[0]]=[17,0];
  assert(resolve(s,cone,{}).some(e=>tied.includes(e.who)&&/過量光達五層/.test(e.msg)));
  const clip=clone(s.targets);clip[free[1]]=[...clip[free[0]]];
  assert(resolve(s,clip,{}).some(e=>/扇形掃中/.test(e.msg)));
  const fragment=clone(s.targets);fragment[free[0]]=[0,-2];
  assert(resolve(s,fragment,{}).some(e=>e.who===free[0]&&/碎片/.test(e.msg)));
 }
});

test('holy checks actual minimum five and allows ice partners to exchange / six players',()=>{
 const s=find(stepsFor(11),'黑暗神聖'),p=clone(s.targets);
 const ice=roles.filter(k=>s.status[k].includes('紅冰'));
 const mem=()=>({ctClean:[...ice],ctPops:{}});
 const holy=roles.find(k=>s.status[k].includes('藍神聖'));
 assert.deepEqual(resolve(s,p,mem()),[]);
 [p[ice[0]],p[ice[1]]]=[p[ice[1]],p[ice[0]]];
 const m=mem();assert.deepEqual(resolve(s,p,m),[]);
 assert(s.advice(p,m).some(e=>/分攤人員/.test(e.msg)));
 p[ice[0]]=[...p[holy]];p[ice[1]]=[...p[holy]];
 assert.deepEqual(resolve(s,p,mem()),[]);
 p[ice[0]]=[0,0];p[ice[1]]=[0,0];
 assert(resolve(s,p,mem()).some(e=>e.who===holy&&/至少 5 人/.test(e.msg)));
 const q=clone(s.targets);q[holy]=[0,-17];
 assert(resolve(s,q,mem()).some(e=>e.who===holy&&/碎片/.test(e.msg)));
 assert(resolve(s,clone(s.targets),{ctClean:[],ctPops:{}}).some(e=>/紅冰17秒/.test(e.msg)));
});
test('same-type red head exchange consumes both physical heads and warns without false failure',()=>{
 const s=find(stepsFor(1),'紅冰接龍頭'),p=clone(s.targets),[a,b]=s.headSpecs.map(h=>h.role);
 [p[a],p[b]]=[p[b],p[a]];
 const mem={};
 assert.deepEqual(resolve(s,p,mem),[]);
 assert.deepEqual(new Set(mem.ctClean),new Set([a,b]));
 assert.equal(Object.keys(mem.ctPops).length,2);
 assert.equal(s.advice(p,mem).length,2);
 const q=clone(s.targets),blue=roles.find(k=>s.status[k].startsWith('藍'));q[blue]=q[a];q[a]=[0,0];
 const missing={};
 assert(resolve(s,q,missing).some(e=>e.who===a&&/未在期限內/.test(e.msg)));
 assert(!missing.ctClean.includes(blue));
});
test('CT south water counts actual four+ without false group lock',()=>{
 const s=find(stepsFor(3),'黃線砂漏・黑暗大水花'),p=clone(s.targets);
 const water=roles.find(k=>s.status[k].includes('藍大水花'));
 const inGroup=roles.filter(k=>Math.hypot(p[k][0]-p[water][0],p[k][1]-p[water][1])<=6);
 const outside=roles.find(k=>!inGroup.includes(k)&&s.status[k].includes('紅風'));
 const old=inGroup.find(k=>s.status[k].includes('紅風'));
 [p[outside],p[old]]=[p[old],p[outside]];
 assert.deepEqual(resolve(s,p,{}),[]);
 assert(s.advice(p,{}).some(e=>e.who===old));
 p[old]=[...p[water]];
 assert.deepEqual(resolve(s,p,{}),[]);
 p[old]=[0,0];p[outside]=[0,0];
 assert(resolve(s,p,{}).some(e=>e.who===water&&/至少 4 人/.test(e.msg)));
});
test('Somber Dance accepts either actual invulnerable tank but not wrong/missing action',()=>{
 const steps=stepsFor(4),first=find(steps,'真夜舞蹈一'),second=find(steps,'真夜舞蹈二'),p=clone(first.targets);
 [p.MT,p.ST]=[p.ST,p.MT];
 const mem={action:{ST:4.9}};
 assert.deepEqual(resolve(first,p,mem),[]);
 assert.equal(mem.p4DanceTank,'ST');
 assert.deepEqual(resolve(second,p,mem),[]);
 const bad={action:{MT:4.9}};
 assert(resolve(first,p,bad).some(e=>e.who==='ST'&&/無敵/.test(e.msg)));
 const q=clone(p);[q.MT,q.ST]=[q.ST,q.MT];
 assert(resolve(second,q,mem).some(e=>e.who==='MT'&&/仍在無敵/.test(e.msg)));
});

test('earlier east/west floor pair expires after second NS wave, later pair remains available',()=>{
 const steps=stepsFor(1),before=find(steps,'光之巨浪・南北 2'),after=find(steps,'光之巨浪・南北 3'),y=find(steps,'Y字記錄');
 const bs=roles.filter(k=>before.status[k].includes('attack me')).sort((a,b)=>+before.status[a].match(/attack me (\d+)/)[1]-+before.status[b].match(/attack me (\d+)/)[1]);
 const pools={1:[13,0],2:[9,9],3:[-9,9],4:[-13,0]};
 const clean=roles.filter(k=>!bs.includes(k)),make=()=>({ctClean:[...clean],ctPuddle:clone(pools)});
 const pos=Object.fromEntries(roles.map(k=>[k,[0,-16]])),mem=make();
 before.effects(pos,mem);
 assert.deepEqual(mem.ctExpired,{1:true,4:true});
 assert(!after.propsAt(mem,after,0).some(x=>x.label==='白1'||x.label==='白4'));
 for(let i=0;i<4;i++)pos[bs[i]]=pools[i+1];
 assert.deepEqual(after.tickCheck(pos,mem),[]);
 assert(!mem.ctClean.includes(bs[0])&&!mem.ctClean.includes(bs[3]));
 assert(mem.ctClean.includes(bs[1])&&mem.ctClean.includes(bs[2]));
 assert(resolve(y,clone(y.targets),mem).some(e=>e.who===bs[0]&&/未解除/.test(e.msg)));
 const early=make();assert.deepEqual(before.tickCheck(pos,early),[]);before.effects(pos,early);
 assert.equal(early.ctClean.length,8);assert.deepEqual(early.ctExpired,{});
});

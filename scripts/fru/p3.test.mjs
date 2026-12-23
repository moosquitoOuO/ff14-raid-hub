import test from 'node:test';
import assert from 'node:assert/strict';
import phase,{relativityPattern,apocalypsePattern,apocalypseZones,apEruptionTargets} from '../../src/content/raids/fru/realtime/p3.mjs';
import {roles,rng,resolve,hit,dist} from '../../src/content/raids/fru/realtime/rules.mjs';
const cp=p=>phase(rng(p))[0];
const copy=positions=>Object.fromEntries(roles.map(k=>[k,[...positions[k]]]));
const blank=()=>({facing:Object.fromEntries(roles.map(k=>[k,0])),action:{}});
const sections=p=>cp(p).sections;
test('UR: two ice variants, correct role timer and mark constraints, all compass rotations',()=>{
 const dirs=new Set(),ice=new Set(),markersByRole={};
 for(let seed=0;seed<256;seed++){
  const {data,holy,base,iceTH}=relativityPattern(rng(seed));dirs.add(base);ice.add(iceTH);
  assert.equal(new Set(Object.values(data).map(r=>r.dir)).size,8);
  assert.equal(Object.values(data).filter(r=>r.ret===16).length,5);
  assert.equal(Object.values(data).filter(r=>r.end==='erupt').length,4);
  assert.equal(Object.values(data).filter(r=>r.end==='eye').length,3);
  assert.equal(Object.values(data).filter(r=>r.end==='water').length,1);
  // Author's Nov 13 2026 correction (Tuufless c1b200b3), matching
  // the Atobe macro: counts alone would also permit a wrong role mapping.
  for(const k of roles){
    const r=data[k],th=['MT','ST','H1','H2'].includes(k);
    const early=r.fire===10||(r.fire==='ice'&&th);
    const late=r.fire===30||(r.fire==='ice'&&!th);
    assert.equal(r.end,early||th&&r.fire===20?'erupt':late?'eye':'water',k+' '+r.marker);
    assert.equal(r.ret,late?26:16);
    assert.equal(r.wave,late?1:early?2:3);
  }

  for(const [t,k] of Object.entries(holy))assert.notEqual(data[k].fire,+t);
  assert.equal(new Set(Object.values(holy)).size,3);
  assert.equal(data[Object.keys(data).find(k=>data[k].fire==='ice')].ret,iceTH?16:26);
  for(const k of roles){(markersByRole[k]??=new Set()).add(data[k].marker);}
 }
 assert.equal(ice.size,2);assert.equal(dirs.size,8);
 for(const k of roles)assert.equal(markersByRole[k].size,4,k);
});
test('Apocalypse: all timer duplicate patterns balance 4+4 and assignment covers every color/origin/rotation',()=>{
 const swapcounts=new Set(),dirs=new Set(),spins=new Set();
 for(let seed=0;seed<512;seed++){
  const p=apocalypsePattern(rng(seed));swapcounts.add(p.swapped.length);dirs.add(p.origin);spins.add(p.spin);
  for(const group of p.gs)assert.deepEqual(group.map(k=>p.water[k]).sort((a,b)=>a-b),[0,10,29,38]);
  assert.deepEqual(p.gs.flat().sort(),[...roles].sort());
  const a=p.axes[0];assert.ok(a>=270||a<=45);
  const h=apocalypseZones(p.origin,p.spin,1),t=apEruptionTargets(p);
  for(const k of roles){
    assert.ok(!h.some(z=>hit(z,t[k])),k);
    for(const v of roles.filter(x=>x!==k)) assert.ok(dist(t[k],t[v])>6,k+' '+v);
  }
 }
 assert.deepEqual([...swapcounts].sort(),[0,2,4]);assert.equal(dirs.size,8);assert.equal(spins.size,2);
});
test('Apocalypse waves: exact observed 9y circles and center only first two waves',()=>{
 assert.deepEqual([0,1,2,3,4,5].map(i=>apocalypseZones(0,45,i).length),[3,5,6,6,6,6]);
 assert.deepEqual([0,1,2,3,4,5].map(i=>apocalypseZones(0,-45,i).some(h=>hit(h,[0,0]))),[true,true,false,false,false,false]);
 for(let w=0;w<6;w++)for(const zone of apocalypseZones(0,45,w))assert.equal(zone.r,9);
});
test('actual movement and snapshots: 120Hz bots solve independent sections across 96 random seeds',()=>{
 const errors=[];
 for(let seed=0;seed<96;seed++)for(const [name,...steps] of sections(seed)){
  const pos=copy(steps[0].initial),mem=blank(),frozen={};let elapsed=0;
  for(const s of steps){
   assert.ok(s.sec>0);for(const k of roles)assert.ok(Math.hypot(...s.targets[k])<=20,k);
   mem.action={};mem.arenaFaults=new Set();mem.liveFaults=new Map();
   const dt=1/120;
   for(let tick=1;tick<=Math.ceil(s.sec/dt);tick++){
    const t=Math.min(s.sec,tick*dt);elapsed+=dt;
    for(const k of roles){
     if((frozen[k]??0)>elapsed||t>=(s.lockAt?.[k]??Infinity))continue;
     const d=s.targetAt?.(k,t,pos,mem)||s.targets[k],v=d.map((x,j)=>x-pos[k][j]),n=Math.hypot(...v);
     if(n>1e-8){const scale=Math.min(n,6.8*dt)/n;pos[k]=pos[k].map((x,j)=>x+v[j]*scale);mem.facing[k]=Math.atan2(v[1],v[0]);}
     if(Number.isFinite(s.facing?.[k]))mem.facing[k]=s.facing[k];
    }
    if(s.action?.roles&&t>=s.sec-Math.min(.25,s.sec/2))for(const k of s.action.roles)if(!Number.isFinite(mem.action[k]))mem.action[k]=t;
    if(s.tickCheck)for(const f of s.tickCheck(pos,mem,t,s)||[])mem.liveFaults.set(f.who+f.msg,f);
   }
   for(const e of [...resolve(s,pos,mem),...mem.liveFaults.values(),...(s.advice?.(pos,mem,s)||[])])errors.push({seed,section:name,step:s.name,...e});
   if(s.effects)s.effects(pos,mem,s);for(const k of s.freeze||[])frozen[k]=elapsed+(s.freezeSeconds??1);
  }
 }
 assert.deepEqual(errors,[]);
});
test('negative: wrong fire, bait advice, stored return, gaze and real boss knockback',()=>{
 const p=cp(3),[ur,ap]=p.sections.map(s=>s.slice(1));
 // Wrong fire player joins middle. Do not merely compare target positions.
 const fire=ur.find(s=>s.name.includes('早火與神聖')),pos=copy(fire.targets),k=fire.marks[0];
 pos[k]=[0,0];
 assert.ok(resolve(fire,pos,blank()).some(e=>e.msg.includes('黑暗大火焰')));
 const bait=ur.find(s=>s.name.includes('回返①'));
 const r=p.pattern.ur.data,w=roles.find(k=>r[k].wave===1),other=roles.find(k=>r[k].wave!==1);
 const wrong=copy(bait.targets);wrong[other]=[...wrong[w]];wrong[w]=[0,0];const m=blank();
 resolve(bait,wrong,m);
 assert.ok(bait.advice(wrong,m).some(e=>e.msg.includes('錯誤引導沙漏')));
 assert.equal(m.p3Rays[w].target,other);
 // The altered player actually returns to its stored location, not a correct default slot.
 const ret=roles.find(k=>r[k].ret===16),snap=[16,0];wrong[ret]=snap;
 resolve(bait,wrong,m);
 const recall=ur.find(s=>s.name.startsWith('回返・強制')),returnPos=copy(recall.targets);recall.effects(returnPos,m,recall);
 assert.deepEqual(returnPos[ret],snap);
 // Exact gaze from actual eye position.
 const gaze=ur.find(s=>s.name.startsWith('暗影之眼')),gpos=copy(gaze.targets),eye=roles.find(k=>r[k].end==='eye'),look=roles.find(k=>k!==eye);
 const mem=blank();mem.p3Facing={...gaze.facing,[look]:Math.atan2(gpos[eye][1]-gpos[look][1],gpos[eye][0]-gpos[look][0])};
 assert.ok(resolve(gaze,gpos,mem).some(e=>e.who===look&&e.msg.includes('暗影之眼')));
 const jump=ap.find(s=>s.name.includes('跳躍死刑')),jpos=copy(jump.targets),jmem=blank();jpos.MT=[0,0];jpos.D1=[19,0];
 assert.ok(resolve(jump,jpos,jmem).some(e=>e.who==='D1'&&e.msg.includes('最遠')));
 jump.effects(jpos,jmem,jump);assert.deepEqual(jmem.p3DanceBoss,[19,0]);
 const kb=ap.find(s=>s.name.includes('不可防擊退')),kp=copy(kb.targets);kp.D1=[19.4,0];
 assert.ok(resolve(kb,kp,jmem).some(e=>e.who==='D1'&&e.msg.includes('出界')));
 kb.effects(kp,jmem,kb);assert.ok(Math.hypot(...kp.D1)>20);
});
test('negative: wrong water group and entering center before explosion 2 both fail',()=>{
 const p=cp(369),ap=p.sections[1].slice(1),water=ap.find(s=>s.name.includes('第一次黑暗大水花')),pos=copy(water.targets);
 const g=p.pattern.ap.gs;pos[g[0][0]]=[...pos[g[1][0]]];assert.ok(resolve(water,pos,blank()).some(e=>e.msg.includes('分攤')));
 const stage=ap.find(s=>s.name.includes('爆炸②')),bad=copy(stage.targets);bad.MT=[0,0];assert.ok(resolve(stage,bad,blank()).some(e=>e.who==='MT'&&e.msg.includes('啟示')));
});

test('Hino advice: safe MT/D4 Z-position swap warns without failing the encounter',()=>{
 let p,group;
 for(let seed=0;seed<512;seed++){
  const candidate=cp(seed),g=candidate.pattern.ap.gs.find(g=>g.slice(0,2).includes('MT')&&g.slice(2).includes('D4'));
  if(g){p=candidate;group=g;break;}
 }
 assert.ok(p&&group);
 const stage=p.sections[1].slice(1).find(s=>s.name.includes('爆炸②'));
 assert.deepEqual(stage.advice(copy(stage.targets),blank()),[]);
 const pos=copy(stage.targets);
 [pos.MT,pos.D4]=[pos.D4,pos.MT];
 assert.deepEqual(resolve(stage,pos,blank()),[]);
 const adv=stage.advice(pos,blank());
 assert.ok(adv.some(e=>e.who==='MT'&&e.msg.includes('內側')));
 assert.ok(adv.some(e=>e.who==='D4'&&e.msg.includes('外側')));
 // Non-pixel comparison: a nearby legal adjustment generates neither failure nor advice.
 const near=copy(stage.targets);for(const k of roles)near[k]=[near[k][0]*.99,near[k][1]*.99];
 assert.deepEqual(resolve(stage,near,blank()),[]);
 assert.deepEqual(stage.advice(near,blank()),[]);
 // The group's relative left/right swaps are also advice, never impact failure.
 const swapped=copy(stage.targets),[left,right]=group.slice(0,2);
 [swapped[left],swapped[right]]=[swapped[right],swapped[left]];
 assert.deepEqual(resolve(stage,swapped,blank()),[]);
 assert.ok(stage.advice(swapped,blank()).some(e=>e.who===left&&e.msg.includes('左側')));
});

test('Hino advice respects actual adjusted four-player groups and does not punish a flexible fire placement',()=>{
 const p=cp(369),ap=p.sections[1].slice(1),stage=ap.find(s=>s.name.includes('爆炸②')),pos=copy(stage.targets),g=p.pattern.ap.gs;
 assert.ok(p.pattern.ap.swapped.length>0);
 assert.deepEqual(stage.advice(pos,blank()),[]);
 [pos[g[0][0]],pos[g[1][0]]]=[pos[g[1][0]],pos[g[0][0]]];
 assert.deepEqual(resolve(stage,pos,blank()),[]);
 assert.ok(stage.advice(pos,blank()).some(e=>e.who===g[0][0]&&e.msg.includes('換組後')));
 const ur=p.sections[0].slice(1),fire=ur.find(s=>s.name.includes('早火與神聖')),firepos=copy(fire.targets),[a,b]=fire.marks;
 [firepos[a],firepos[b]]=[firepos[b],firepos[a]];
 assert.deepEqual(resolve(fire,firepos,blank()),[]);
 assert.ok(fire.advice(firepos,blank()).some(e=>e.who===a&&e.msg.includes('宏標記')));
});

test('Apocalypse water: all three rounds accept safe cross-group swaps, but fail missing or doubled soak',()=>{
  const p=cp(369),ap=p.sections[1].slice(1),g=p.pattern.ap.gs;
  for(const [n,stage] of [[10,ap.find(s=>s.name.includes('第一次黑暗大水花'))],
                         [29,ap.find(s=>s.name.includes('第二次黑暗大水花'))],
                         [38,ap.find(s=>s.name.includes('第三次黑暗大水花'))]]){
    const targets=copy(stage.targets),[a,b]=g.map(rs=>rs.find(k=>p.pattern.ap.water[k]!==n));
    const [c,d]=g.map(rs=>rs.find(k=>p.pattern.ap.water[k]===n));
    assert.deepEqual(resolve(stage,targets,blank()),[]);
    [targets[a],targets[b]]=[targets[b],targets[a]];
    assert.deepEqual(resolve(stage,targets,blank()),[],String(n));
    assert.ok(stage.advice(targets,blank()).some(e=>e.who===a&&e.msg.includes('換組後')));
    assert.ok(stage.advice(targets,blank()).some(e=>e.who===b&&e.msg.includes('換組後')));
    // Stack anchors are real expiring players, not arbitrary group target points.
    const overlap=copy(stage.targets);overlap[c]=[...overlap[d]];
    assert.ok(resolve(stage,overlap,blank()).some(e=>e.who===c&&e.msg.includes('雙重命中')));
    const missed=copy(stage.targets);missed[a]=[19.5,0];
    if([c,d].some(k=>dist(missed[a],missed[k])<=6))missed[a]=[-19.5,0];
    assert.ok(resolve(stage,missed,blank()).some(e=>e.who===a&&e.msg.includes('未進入任何')));
    assert.ok(resolve(stage,missed,blank()).some(e=>e.msg.includes('不足四人')));
  }
});

test('Holy: five actual recipients suffice, sixth non-fire player may omit safely with strategy reminder',()=>{
  let p;
  for(let seed=0;seed<256;seed++){const x=cp(seed);if(x.pattern.ur.iceTH){p=x;break;}}
  assert.ok(p);
  const stage=p.sections[0].slice(1).find(s=>s.name.includes('早火與神聖'));
  const nonfire=roles.filter(k=>!stage.marks.includes(k)&&k!==p.pattern.ur.holy[10]),[a,b]=nonfire;
  let safe;
  for(let dir=0;dir<360;dir+=5){
    const pos=copy(stage.targets);pos[a]=[13*Math.cos(dir*Math.PI/180),13*Math.sin(dir*Math.PI/180)];
    if(!resolve(stage,pos,blank()).length){safe=pos;break;}
  }
  assert.ok(safe);assert.ok(stage.advice(safe,blank()).some(e=>e.who===a&&e.msg.includes('黑暗神聖')));
  safe[b]=[...safe[a]];
  assert.ok(resolve(stage,safe,blank()).some(e=>e.msg.includes('至少五人')));
});

test('Knockback side is advice, out-of-arena remains a real failure',()=>{
  const p=cp(369),stage=p.sections[1].slice(1).find(s=>s.name.includes('不可防擊退')),pos=copy(stage.targets);
  const [a,b]=p.pattern.ap.gs.map(g=>g[0]);
  [pos[a],pos[b]]=[pos[b],pos[a]];
  assert.deepEqual(resolve(stage,pos,blank()),[]);
  assert.ok(stage.advice(pos,blank()).some(e=>e.who===a&&e.msg.includes('擊退後分攤')));
});


test('Relativity same-wave bait swaps preserve geometry and locked rays, warn instead of fail',()=>{
 const p=cp(11),ur=p.sections[0].slice(1),r=p.pattern.ur.data;
 for(const [wave,name] of [[1,'回返①'],[2,'回返②'],[3,'慢沙漏引導']]){
   const stage=ur.find(s=>s.name.includes(name)),base=copy(stage.targets),swapped=copy(stage.targets);
   const [a,b]=roles.filter(k=>r[k].wave===wave);
   [swapped[a],swapped[b]]=[swapped[b],swapped[a]];
   const m=blank(),actual=blank();
   assert.deepEqual(resolve(stage,base,m),[]);
   assert.deepEqual(resolve(stage,swapped,actual),[]);
   assert.deepEqual(actual.resolvedShapes,m.resolvedShapes);
   assert.equal(actual.p3Rays[a].target,b);
   assert.equal(actual.p3Rays[b].target,a);
   assert.equal(actual.p3Rays[a].angle,m.p3Rays[a].angle);
   assert.equal(actual.p3Rays[b].angle,m.p3Rays[b].angle);
   assert.ok(stage.advice(swapped,actual).some(e=>e.who===a&&e.msg.includes('錯誤引導沙漏')));
   assert.ok(stage.advice(swapped,actual).some(e=>e.who===b&&e.msg.includes('錯誤引導沙漏')));
   const next=ur[ur.indexOf(stage)+1],saved=structuredClone(actual.p3Rays);
   resolve(next,copy(next.targets),actual);
   for(const k of [a,b])assert.deepEqual(actual.p3Rays[k],saved[k]);
 }
 const stage=ur.find(s=>s.name.includes('回返①'));
 const [baiter]=roles.filter(k=>r[k].wave===1),victim=roles.find(k=>r[k].wave!==1);
 const pos=copy(stage.targets);pos[victim]=[...pos[baiter]];
 assert.ok(resolve(stage,pos,blank()).some(e=>e.msg.includes('罪熔毀光束命中')));
});

test('Black Halo solo tank is a mitigation assumption and Darkest Dance can choose either tank',()=>{
 const p=cp(11),ur=p.sections[0].slice(1),ap=p.sections[1].slice(1);
 const halo=ur.find(s=>s.name==='黑色光環'),hp=copy(halo.targets);
 assert.deepEqual(resolve(halo,hp,blank()),[]);
 assert.deepEqual(halo.advice(hp,blank()),[]);
 hp.ST=[0,5];
 assert.deepEqual(resolve(halo,hp,blank()),[]);
 assert.ok(halo.advice(hp,blank()).some(e=>e.who==='ST'&&e.msg.includes('單吃')));
 hp.D1=[...hp.MT];
 assert.ok(resolve(halo,hp,blank()).some(e=>e.who==='D1'&&e.msg.includes('黑色光環')));
 const jump=ap.find(s=>s.name.includes('跳躍死刑')),jp=copy(jump.targets),m=blank();
 [jp.MT,jp.ST]=[jp.ST,jp.MT];
 assert.deepEqual(resolve(jump,jp,m),[]);
 assert.ok(jump.advice(jp,m).some(e=>e.who==='ST'&&e.msg.includes('引導暗夜舞蹈')));
 jump.effects(jp,m);
 assert.deepEqual(m.p3DanceBoss,jp.ST);
 jp.D1=[...jp.ST];jp.D1=jp.D1.map(v=>v*1.02);
 assert.ok(resolve(jump,jp,m).some(e=>e.who==='D1'&&e.msg.includes('不是坦克')));
 assert.ok(resolve(jump,jp,m).some(e=>e.who==='ST'&&e.msg.includes('死刑波及')));
});


test('Relativity fire resistance is actual damage history, not marker eligibility',()=>{
 const p=cp(11),ur=p.sections[0].slice(1),r=p.pattern.ur.data;
 const fire=ur.find(s=>s.name.includes('早火與神聖')),bait=ur.find(s=>s.name.includes('回返①'));
 const early=fire.marks[0],late=roles.find(k=>r[k].wave===1),m=blank(),pos=copy(bait.targets);
 assert.deepEqual(resolve(fire,copy(fire.targets),m),[]);
 assert.equal(m.p3FireResist[early],22);
 [pos[early],pos[late]]=[pos[late],pos[early]];
 assert.ok(resolve(bait,pos,m).some(e=>e.who===early&&e.msg.includes('火屬性耐性降低')));
 assert.equal(m.p3Rays[late].target,early);
 const baseline=blank();assert.deepEqual(resolve(fire,copy(fire.targets),baseline),[]);
 assert.deepEqual(resolve(bait,copy(bait.targets),baseline),[]);
 assert.equal(baseline.p3FireResist[late],28);
 const nextBait=ur.find(s=>s.name.includes('回返②'));
 assert.deepEqual(resolve(nextBait,copy(nextBait.targets),baseline),[]);
 // Actual second bait while still vulnerable, not the actor's assigned time.
 const wrong=copy(nextBait.targets),earlyBait=roles.find(k=>r[k].wave===2);
 [wrong[late],wrong[earlyBait]]=[wrong[earlyBait],wrong[late]];
 const newMem=blank();resolve(bait,copy(bait.targets),newMem);
 assert.ok(resolve(nextBait,wrong,newMem).some(e=>e.who===late&&e.msg.includes('火屬性耐性降低')));
});

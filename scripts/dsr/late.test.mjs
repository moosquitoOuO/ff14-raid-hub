import assert from 'node:assert/strict';
import late from '../../src/content/raids/dsr/realtime/late.mjs';
import {rng,roles,resolve,dist,hit} from '../../src/content/raids/dsr/realtime/rules.mjs';
for(let seed=0;seed<100;seed++){
 for(const phase of late(rng(seed))){for(const [title,...steps] of phase.sections){let mem={};for(const s of steps){
 assert(s.sec>0);for(const k of roles){assert(s.targets[k]&&s.targets[k].every(x=>Math.abs(x)<=21),`${seed} ${phase.id} ${s.name} ${k} ${s.targets[k]}`)}
 mem.action=Object.fromEntries((s.action?.roles||[]).map(k=>[k,s.sec-.5]));
 const result=[...resolve({...s,arenaShape:'square',arenaRadius:21},s.targets,mem),...(s.custom?.(s.targets,mem,s)||[])];
 s.effects?.(s.targets,mem,s);
 assert.equal(result.length,0,`${seed} ${phase.id} ${s.name}: ${JSON.stringify(result)} ${JSON.stringify(s.targets)}`);
 }}}
}
console.log('late: 100 seeds all planned positions pass');

for(let seed=0;seed<100;seed++)for(const phase of late(rng(seed))){let pos,mem={};for(const [title,...steps] of phase.sections)for(const s of steps){
 if(!pos)pos=structuredClone(s.initial||s.targets);
 for(const k of roles){const p=pos[k],q=s.targets[k],d=dist(p,q),l=Math.min(d,s.sec*6.8);pos[k]=d===0?p:p.map((v,i)=>v+(q[i]-v)*l/d);}
 mem.action=Object.fromEntries((s.action?.roles||[]).map(k=>[k,s.sec-.5]));
 assert.equal(resolve({...s,arenaShape:'square',arenaRadius:21},pos,mem).length,0,`bot movement ${seed} ${s.name}`);s.effects?.(pos,mem,s);
 }}
const [p6,p7]=late(rng('bad'));
const flat=p=>p.sections.flatMap(s=>s.slice(1));
const wrong=(s,k,p)=>{const x=structuredClone(s.targets);x[k]=p;assert(resolve({...s,arenaShape:'square',arenaRadius:21},x,{}).some(e=>e.who===k),`bad position should fail ${s.name}`);};
const pass=flat(p6).find(s=>s.name.startsWith('傳毒')); wrong(pass,'H1',pass.targets[Object.keys(pass.status)[0]]);
const wb=flat(p6).find(s=>s.name.startsWith('冰火線 2')); wrong(wb,'D3',[0,-18]);
const wings=flat(p6).find(s=>s.name.startsWith('神聖之翼'));wrong(wings,'D4',[0,0]);
const ex=flat(p7).find(s=>s.name.startsWith('百京火光劍'));wrong(ex,'D1',ex.hazards[0]?[ex.hazards[0].x,ex.hazards[0].y]:[0,0]);
const tr=flat(p7).find(s=>s.name.startsWith('三劍一體'));wrong(tr,'D4',[0,0]);
const tw=flat(p7).find(s=>s.name.includes('第 1 擊'));wrong(tw,'H2',[0,16]);
console.log('late: sequential 100-seed bot routes and invalid geometry tests pass');
for(const variant of ['elemental','tw-pf'])for(let seed=0;seed<100;seed++){
 const phases=late(rng(seed),variant);
 assert.equal(phases.some(p=>flat(p).some(s=>s.name==='冰火線 2・固定')),variant==='tw-pf');
 for(const phase of phases){let pos,mem={};for(const [title,...steps] of phase.sections)for(const s of steps){
 if(!pos)pos=structuredClone(s.initial||s.targets);
 for(let t=0;t<s.sec;t+=1/30){for(const k of roles){const p=pos[k],q=s.targetAt?.(k,t,pos,mem)||s.targets[k],d=dist(p,q),l=Math.min(d,6.8/30);pos[k]=d===0?p:p.map((v,i)=>v+(q[i]-v)*l/d);}const e=s.tickCheck?.(pos,mem,t,s)||[];assert.equal(e.length,0,`${variant} seed ${seed} ${s.name} tick ${t} ${JSON.stringify(e)}`);}
 mem.action=Object.fromEntries((s.action?.roles||[]).map(k=>[k,s.sec-.5]));
 assert.equal(resolve({...s,arenaShape:'square',arenaRadius:21},pos,mem).length,0,`${variant} seed ${seed} ${s.name}`);s.effects?.(pos,mem,s);
 }}
}
console.log('late: both Elemental and TW-PF variants pass 100 seeded 30Hz bot routes incl. continuous checks');
// Cold-audit regression cases: each must fail specifically for the manipulated player.
const hp=flat(p6).find(s=>s.name.includes('44 分攤'));
assert(hp.targets.H1[1]<0&&hp.targets.H2[1]>0);
wrong(hp,'H1',[10,0]);wrong(hp,'D1',hp.targets.H2);
for(const s of flat(p6).filter(s=>s.name.startsWith('神聖之翼')))wrong(s,'ST',s.targets.MT);
const wf=flat(p6).filter(s=>s.name.startsWith('十字火'));
for(const s of wf.filter(s=>s.hazards.filter(h=>h.message?.includes('十字火')).length))assert.equal(s.hazards.filter(h=>h.message?.includes('十字火')).length,6);
const w1=wf[0],wm={};const live=structuredClone(w1.targets),anchor=w1.checks[0].target;live[anchor]=[-5,8];w1.effects(live,wm);assert.deepEqual(wm.wrothPuddles,[[-5,8]]);
const w2=wf[1],badP=structuredClone(w2.targets);badP.H2=[-5,8];assert(w2.custom(badP,wm).some(e=>e.who==='H2'));assert(w2.tickCheck(badP,wm,1.4).some(e=>e.who==='H2'));
const dive=flat(p6).find(s=>s.name.startsWith('雙龍衝'));const fire=roles.find(k=>dive.status[k]?.startsWith('火'));
wrong(dive,fire,[0,0]);wrong(dive,fire,[-Math.sign(dive.targets[fire][0])*10,20.5]);wrong(dive,fire,[dive.targets[fire][0],-20.5]);
const firstGiga=flat(p7).find(s=>s.name.includes('十億火光劍'));const meteor=firstGiga.hazards.find(h=>h.message?.includes('隕石'));wrong(firstGiga,'D1',[meteor.x,meteor.y]);
const sac=flat(p7).find(s=>s.name.startsWith('無盡頓悟劍'));wrong(sac,'D1',sac.targets.H1);
// Verify human movement speed 6.4 y/s with actual 120Hz timestep and mem effects.
for(const variant of ['elemental','tw-pf'])for(const hero of roles){for(const seed of [2,4])for(const phase of late(rng(seed),variant)){
 let pos,mem={};for(const [title,...steps] of phase.sections)for(const s of steps){if(!pos)pos=structuredClone(s.initial||s.targets);const dt=1/120;
 for(let t=0;t<s.sec;t+=dt){for(const k of roles){const p=pos[k],q=s.targetAt?.(k,t,pos,mem)||s.targets[k],d=dist(p,q),l=Math.min(d,(k===hero?6.4:6.8)*dt);pos[k]=d===0?p:p.map((v,i)=>v+(q[i]-v)*l/d);}
 const err=s.tickCheck?.(pos,mem,t,s)||[];assert.equal(err.length,0,`${variant} ${hero} seed ${seed} ${s.name} tick ${t} ${JSON.stringify(err)}`);}
 mem.action=Object.fromEntries((s.action?.roles||[]).map(k=>[k,s.sec-.5]));const err=resolve({...s,arenaShape:'square',arenaRadius:21},pos,mem);assert.equal(err.length,0,`${variant} ${hero} seed ${seed} ${s.name} ${JSON.stringify(err)}`);s.effects?.(pos,mem,s);
 }}
}
console.log('late: cold negative tests and seed2/4 120Hz human-speed oracle all roles and variants pass');

// TUUF forbids roaming poison pairs even if the two participants are within 5y.
for(const variant of ['elemental','tw-pf']){const [p]=late(rng(0),variant);const passes=flat(p).filter(s=>s.name.startsWith('傳毒・'));assert.equal(passes.length,4);for(let i=0;i<passes.length;i++){const s=passes[i],pair=s.checks.find(c=>c.kind==='stack').roles,x=structuredClone(s.targets),wrongSpot=i<3?[18,18]:[0,0];for(const k of pair)x[k]=[...wrongSpot];const err=resolve({...s,arenaShape:'square',arenaRadius:21},x,{});for(const k of pair)assert(err.some(e=>e.who===k&&e.msg.includes(i<3?'中央傳毒':'北側集合區')),`roaming poison pair accepted ${variant} ${i} ${k}`);}}
console.log('late: all four poison passes reject off-strategy paired positions in both variants');

// A line originating only ~4y away must not pass Elemental's 5-1 stretch drill.
const ewb=flat(late(rng(2),'elemental')[0]).find(s=>s.name==='冰火線 2・5-1');const short=structuredClone(ewb.targets);short.D3=[21,4];const shortErr=resolve({...ewb,arenaShape:'square',arenaRadius:21},short,{});assert(shortErr.some(e=>e.who==='D3'&&e.msg.includes('吐息線過短')));
console.log('late: 5-1 rejects D3 short tether; separate fixed mode keeps its short-line convention');

// The full square arena including x=±21 and y=±21 is covered by Hot Wing flanks.
const coldEdge=flat(late(rng(10))[0]).find(s=>s.name==='神聖之翼 2');const edgePos=structuredClone(coldEdge.targets);edgePos.D1=[-21,-21];assert(resolve({...coldEdge,arenaShape:'square',arenaRadius:21},edgePos,{}).some(e=>e.who==='D1'&&e.msg.includes('Hot Wing')));
for(let seed=0;seed<30;seed++)for(const step of flat(late(rng(seed))[0])){const wings=step.hazards?.filter(h=>h.message==='Hot Wing 外側')||[],tails=step.hazards?.filter(h=>h.message==='Hot Tail 中線')||[];if(wings.length)for(const x of [-21,0,21])for(const y of [-21,-10,10,21])assert(wings.some(h=>hit(h,[x,y])),`Hot Wing missed ${step.name} ${x},${y}`);if(tails.length)for(const x of [-21,0,21])assert(tails.some(h=>hit(h,[x,0])),`Hot Tail missed ${step.name} ${x},0`);}
console.log('late: Hot Wing/Tail hazards cover full arena flanks and seam including edge-coordinate regression');

const eastWB=flat(late(rng(2),'elemental')[0]).find(s=>s.name==='冰火線 2・5-1');assert(eastWB.props.some(p=>p.label==='聖龍亮嘴'));assert(eastWB.targets.D3[0]>0);const wrongSide=structuredClone(eastWB.targets);wrongSide.D3=[-2,16];assert(resolve({...eastWB,arenaShape:'square',arenaRadius:21},wrongSide,{}).some(e=>e.who==='D3'&&e.msg.includes('偏向亮嘴的龍')));
console.log('late: 5-1 D3 must use glowing-mouth side; both glow allows either side');
const westWB=flat(late(rng(1),'elemental')[0]).find(s=>s.name==='冰火線 2・5-1');assert(westWB.props.some(p=>p.label==='邪龍亮嘴'));const wrongWest=structuredClone(westWB.targets);wrongWest.D3=[2,16];assert(westWB.custom(wrongWest,{}).some(e=>e.who==='D3'&&e.msg.includes('偏向亮嘴的龍')));
const bothWB=flat(late(rng(0),'elemental')[0]).find(s=>s.name==='冰火線 2・5-1');assert(bothWB.props.filter(p=>p.label.endsWith('亮嘴')).length===2);for(const side of [-1,1]){const p=structuredClone(bothWB.targets);p.D3=[side*7,13];assert(!bothWB.custom(p,{}).some(e=>e.who==='D3'&&e.msg.includes('偏向亮嘴的龍')));}

for(const variant of ['elemental','tw-pf']){const d=flat(late(rng(4),variant)[0]).find(s=>s.name.startsWith('雙龍衝'));const ice=roles.filter(k=>d.status[k]?.startsWith('冰')),fire=roles.filter(k=>d.status[k]?.startsWith('火'));assert.equal(ice.length,3);assert.equal(d.sec,12.5);assert.deepEqual(d.lockAt,Object.fromEntries(ice.map(k=>[k,12])));const mm={},before=structuredClone(d.targets);assert.equal(d.tickCheck(before,mm,11.99).length,0);assert.equal(d.tickCheck(before,mm,12).length,0);const moved=structuredClone(before);moved[fire[0]][0]+=.5;assert(d.tickCheck(moved,mm,12.1).some(e=>e.who===fire[0]));}
console.log('late: ice deep-freeze movement locks at 12s; fire movement fails after 12s; both modes');

for(const variant of ['elemental','tw-pf'])for(let seed=0;seed<30;seed++){const [phase]=late(rng(seed),variant);for(const wing of flat(phase).filter(s=>s.name.startsWith('神聖之翼'))){const pos=structuredClone(wing.targets);[pos.MT,pos.ST]=[pos.ST,pos.MT];const err=resolve({...wing,arenaShape:'square',arenaRadius:21},pos,{});assert(err.some(e=>e.who==='MT'&&e.msg.includes('TUUF MT'))&&err.some(e=>e.who==='ST'&&e.msg.includes('TUUF ST')),`wing swaps pass ${variant} ${seed}`);}}
const nwb=flat(late(rng(1),'elemental')[0]).find(s=>s.name==='冰火線 2・5-1');const north=roles.find(k=>nwb.status[k]?.includes('正北'));assert(['H1','H2','D4'].includes(north));const melee=['D1','D2'].find(k=>nwb.status[k]?.slice(0,2)===nwb.status[north].slice(0,2));assert(melee);const wrongNorth=structuredClone(nwb.targets);[wrongNorth[north],wrongNorth[melee]]=[wrongNorth[melee],wrongNorth[north]];const northErrors=resolve({...nwb,arenaShape:'square',arenaRadius:21},wrongNorth,{});assert(northErrors.some(e=>e.who===north&&e.msg.includes('正北'))&&northErrors.some(e=>e.who===melee&&e.msg.includes('正北')));
console.log('late: TUUF wings MT edge/ST center and designated healer/caster north roles reject swapped assignments');

for(const variant of ['elemental','tw-pf'])for(let seed=0;seed<30;seed++){for(const step of flat(late(rng(seed),variant)[0]).filter(s=>s.name.startsWith('冰火線'))){const glow=step.props.filter(q=>q.label.endsWith('亮嘴')),hs=(step.hazards||[]).filter(h=>h.message==='亮嘴龍正面吐息');assert.equal(hs.length,glow.length===1?1:0);if(hs.length){const h=hs[0];assert.equal(h.r,50);assert(Math.abs(h.arc-Math.PI/6)<1e-6);const p=structuredClone(step.targets);p.D2=[-17,-6];if(h.x<0)p.D2=[17,-6];assert(resolve({...step,arenaShape:'square',arenaRadius:21},p,{}).some(e=>e.who==='D2'&&e.msg==='亮嘴龍正面吐息'));}}}
console.log('late: sole glowing mouth adds 50y frontal cone WB1/WB2 (both variants); two glowing mouths do not; exact edge regression rejects');

// An active tank must position at the prescribed N/S cardinal before Exaflare cast.
for(const variant of ['elemental','tw-pf'])for(let seed=0;seed<30;seed++){const p=late(rng(seed),variant)[1],preps=flat(p).filter(s=>s.name.startsWith('地火前・面向準備'));assert.equal(preps.length,3);for(const [i,s] of preps.entries()){const active=i%2?'ST':'MT';assert(s.status[active]);if(i>0)assert.deepEqual(s.action.roles,[active]);const good=structuredClone(s.targets),mem={action:{[active]:s.sec-.2}};assert.equal(resolve({...s,arenaShape:'square',arenaRadius:21},good,mem).length,0);for(const bad of [[0,0],[9,0],[7,good[active][1]],good[active].map(v=>-v)]){const wrong=structuredClone(good);wrong[active]=bad;assert(resolve({...s,arenaShape:'square',arenaRadius:21},wrong,mem).some(e=>e.who===active&&e.msg.includes('方向引導面向')));}}}
console.log('late: P7 active tank N/S setup gates reject center, east, diagonal, wrong cardinal; 30 seeds each mode');

// Independent section/checkpoint reset, mirroring phases.mjs initial fallback.
// All actors use the slower human speed at actual 120Hz; run every seed and variant.
for(const variant of ['elemental','tw-pf'])for(let seed=0;seed<100;seed++)for(const phase of late(rng(seed),variant)){let prior;for(const [title,...steps] of phase.sections){let pos=structuredClone(steps[0].initial||prior||steps[0].targets),mem={};
 for(const s of steps){for(let t=0;t<s.sec;t+=1/120){for(const k of roles){if(t>=(s.lockAt?.[k]??Infinity))continue;const p=pos[k],q=s.targetAt?.(k,t,pos,mem)||s.targets[k],d=dist(p,q),l=Math.min(d,6.4/120);if(d)pos[k]=p.map((v,i)=>v+(q[i]-v)*l/d);}const e=s.tickCheck?.(pos,mem,t,s)||[];assert.equal(e.length,0,`standalone ${variant} seed${seed} ${phase.id} ${title} ${s.name} tick ${t} ${JSON.stringify(e)}`);}
 mem.action=Object.fromEntries((s.action?.roles||[]).map(k=>[k,s.sec-.25]));const err=resolve({...s,arenaShape:'square',arenaRadius:21},pos,mem);assert.equal(err.length,0,`standalone ${variant} seed${seed} ${phase.id} ${title} ${s.name}: ${JSON.stringify(err)}`);s.effects?.(pos,mem,s);}
 prior=steps.at(-1).targets;}}
console.log('late: every P6/P7 standalone checkpoint, 100 seeds in both modes, all actors human speed at 120Hz, passes');

// After every Exaflare both tank swaps keep the same N/S lock for Akh towers.
for(const variant of ['elemental','tw-pf'])for(let seed=0;seed<20;seed++){const p=late(rng(seed),variant)[1];for(const [title,...steps] of p.sections.filter(s=>s[0].includes('輪・地火'))){const prep=steps[0],active=Object.keys(prep.status)[0],autos=steps.filter(s=>s.name.startsWith('三劍一體'));assert.equal(autos.length,2);for(const [i,s] of autos.entries()){const wrong=structuredClone(s.targets);wrong[active]=[9,0];assert(resolve({...s,arenaShape:'square',arenaRadius:21},wrong,{}).some(e=>e.who===active&&e.msg.includes('須維持王朝正北／正南')));if(i===1){const other=active==='MT'?'ST':'MT';const q=structuredClone(s.targets);q[other]=[-9,0];assert(resolve({...s,arenaShape:'square',arenaRadius:21},q,{}).some(e=>e.who===other&&e.msg.includes('須維持王朝正北／正南')));}}}}
console.log('late: post-Exaflare Trinity keeps active N/S and both tanks positioned for Akh swap');

// The source pre-cast delay is distinct from the actual cast. Q and facing at the gate
// must pass before tanks are allowed to move into the rear Akh tower.
for(const variant of ['elemental','tw-pf'])for(let seed=0;seed<30;seed++){const p=late(rng(seed),variant)[1],gates=flat(p).filter(s=>s.name.includes('換坦面向準備')||s.name==='時間切前・面向準備');assert.equal(gates.length,6);const akh=gates.filter(s=>s.name.startsWith('死亡輪迴劍'));assert.equal(akh.length,3);for(const [i,g] of akh.entries()){const k=i%2?'MT':'ST';assert.deepEqual(g.action.roles,[k]);assert(g.sec>1.8&&g.sec<2.1);assert.equal(g.action.window,g.sec);}
 for(const g of gates){const k=Object.keys(g.status)[0],bad=structuredClone(g.targets),mem={action:{[k]:g.sec-.25}};bad[k]=g.targets[k].map(v=>-v);assert(resolve({...g,arenaShape:'square',arenaRadius:21},bad,mem).some(e=>e.who===k&&e.msg.includes('保持王正')));assert.equal(resolve({...g,arenaShape:'square',arenaRadius:21},g.targets,mem).length,0);if(g.action?.require)assert(resolve({...g,arenaShape:'square',arenaRadius:21},g.targets,{action:{}}).some(e=>e.who===k&&e.msg.includes('挑釁')));else assert.equal(g.name,'時間切前・面向準備');}}
console.log('late: pre-cast Akh/Giga gates require timely provoke and heading; enrage keeps existing tank heading; 30 seeds each mode');

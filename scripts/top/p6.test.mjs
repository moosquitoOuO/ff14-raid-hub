import {test} from 'node:test';
import assert from 'node:assert/strict';
import p6,{arrowHazards,arrowCastSeconds,arrowInitialDelay,arrowPreviewReveal,arrowWarning} from '../../src/content/raids/top/realtime/p6.mjs';
import {roles,rng,resolve,hit,dist} from '../../src/content/raids/top/realtime/rules.mjs';
const clone=x=>structuredClone(x);
function memory(s,m={}){
 return {...m,action:Object.fromEntries((s.action?.roles||[]).map(k=>[k,Math.max(0,s.sec-.1)]))};
}
const section=(phase,prefix)=>phase.sections.find(x=>x[0].startsWith(prefix)).slice(1);
test('P6 covers all arrow combinations, all 16 ground starts/directions, all 56 flare triples; AI paths resolve',()=>{
 const patterns=new Set, exa1=new Set, exa2=new Set, flares=new Set;
 let assertions=0;
 for(let n=0;n<1024;n++){
  const phase=p6(rng('p6-'+n))[0];let m={};
  const arrows=phase.sections.filter(s=>s[0].startsWith('宇宙天箭'));
  patterns.add(arrows.map(s=>s.filter(t=>t.name?.startsWith('宇宙天箭')).length).join('/'));
  const exas=phase.sections.filter(s=>s[0].startsWith('波動砲：限制解除'));
  exas.forEach((s,i)=>{const tele=s.filter(t=>t.name==='觀察地火箭頭').at(-1).props;
   (i?exa2:exa1).add(tele.map(p=>[p.x.toFixed(2),p.y.toFixed(2)]).join('/'));
  });
  flares.add(Object.entries(section(phase,'宇宙流星').at(-1).status).filter(([,v])=>v==='距離衰減').map(([k])=>k).sort().join('/'));
  for(const [name,...ss] of phase.sections){
   let previous=ss[0].initial||ss[0].targets;
   for(const s of ss){
    assert(s.sec>0);
    for(const k of roles){
     assert(Math.hypot(...s.targets[k])<=20);
     assert(dist(previous[k],s.targets[k])<=6.4*s.sec+.05, `${name} ${s.name} ${k} moves too fast`);
    }
    const p=clone(s.targets);
    m=memory(s,m);
    assert.deepEqual(resolve(s,p,m),[],`${n}: ${name} ${s.name}`);
    s.effects?.(p,m,s);
    previous=p;assertions++;
   }
  }
 }
 assert.equal(patterns.size,4);assert.equal(exa1.size,16);assert.equal(exa2.size,16);assert.equal(flares.size,56);
 assert(assertions>60000);
});
test('Arrow checks actual lines and random initial pattern',()=>{
 assert(arrowHazards(true,0).some(h=>hit(h,[0,0])));
 assert(!arrowHazards(true,0).some(h=>hit(h,[8,8])));
 assert(arrowHazards(false,0).some(h=>hit(h,[15,0])));
 assert(!arrowHazards(false,0).some(h=>hit(h,[0,0])));
});
test('Actual closest/furthest dragonfire, wrong charge and targeted beam overlap fail',()=>{
 const phase=p6(rng('fail'))[0];
 const d=section(phase,'宇宙天箭①').at(-1),pos=clone(d.targets);
 [pos.MT,pos.H1]=[pos.H1,pos.MT];assert(resolve(d,pos,{}).length>0);
 const charge=section(phase,'宇宙天箭②').at(-1),c=clone(charge.targets);
 [c.ST,c.D1]=[c.D1,c.ST];assert(resolve(charge,c,{}).length>0);
 const beam=section(phase,'波動砲：限制解除①').find(s=>s.name.includes('雷射①'));
 const b=clone(beam.targets);for(const k of roles)b[k]=[0,-14];
 assert(resolve(beam,b,{}).length>0);
});
test('Yellow circle is placed by real players, not predetermined solution coordinates',()=>{
 const phase=p6(rng('baits'))[0],ss=section(phase,'波動砲：限制解除①');
 const snap=ss.find(s=>s.name==='黃圈 1 · 放置'),det=ss.find(s=>s.name==='黃圈 1 · 爆炸');
 const m={},p=clone(snap.targets);p.D1=[11,4];snap.effects(p,m,snap);
 const q=clone(det.targets);q.H1=[11,4];
 assert(resolve(det,q,m).some(e=>e.who==='H1'&&e.msg.includes('黃圈')));
});
test('Meteor LB actions and Magic Number LB actions cannot be skipped',()=>{
 const phase=p6(rng('magic'))[0],steps=phase.sections.flatMap(s=>s.slice(1));
 const actions=steps.filter(s=>s.action?.require);
 assert.equal(actions.length,7);
 for(const s of actions){
  const pos=clone(s.targets);
  assert(resolve(s,pos,{}).some(e=>s.action.roles.includes(e.who)&&e.msg.includes('未於正確時間')));
 }
 const last=section(phase,'魔數與狂暴').filter(s=>s.action);
 assert.deepEqual(last.map(s=>s.action.roles[0]),['MT','H1','ST','H2']);
});

test('P6 boss target ring is 12y and C-side advice is not a lethal check',()=>{
 const phase=p6(rng('charge-review'))[0];
 assert(phase.sections.every(sec=>sec.slice(1).every(step=>step.bossRadius===12)));
 const charge=section(phase,'宇宙天箭②').at(-1), p=clone(charge.targets);
 for(const k of roles)p[k]=p[k].map(x=>-x);
 assert.deepEqual(resolve(charge,p,{}),[]);
 assert.equal(charge.advice(p,{}).length,8);
 const meteor=section(phase,'宇宙流星').at(-1);
 assert.equal(Object.values(meteor.status).filter(v=>v==='距離衰減').length,3);
 assert(['距離衰減','五人分攤','五人分攤點名'].includes(meteor.status.D3));
 assert.equal(meteor.lockAt.D3,0);
});

test('P6 Q auto-target geometry: real source snapshot hits both meteor hitboxes and centered caster hits eight',()=>{
 const meteor=section(p6(rng('LB-geometry'))[0],'宇宙流星');
 const caster=meteor.find(s=>s.name.startsWith('法系 LB3')), ranged=meteor.find(s=>s.name.startsWith('遠敏 LB3'));
 const p=clone(caster.targets), m={action:{D4:2.9},actionPosition:{D4:[...p.D4]}};
 assert.deepEqual(resolve(caster,p,m),[]);
 const circle=m.resolvedShapes.find(h=>h.positive&&h.r===15);
 assert(circle);assert.equal(caster.props.length,8);assert(caster.props.every(o=>hit(circle,[o.x,o.y])));
 const q=clone(ranged.targets), a={action:{D3:2.9},actionPosition:{D3:[...q.D3]},facing:{D3:0}};
 assert.deepEqual(resolve(ranged,q,a),[]);
 const line=a.resolvedShapes.find(h=>h.positive&&h.w===30&&h.h===8);
 assert(line);assert(ranged.props.every(o=>hit(line,[o.x,o.y])));
 const off={action:{D3:2.9},actionPosition:{D3:[18,0]},facing:{D3:Math.PI/2}};
 assert(resolve(ranged,q,off).some(e=>e.msg.includes('未貫穿')));
 const final=meteor.at(-1);
 assert.equal(Object.values(final.status).filter(v=>v==='五人分攤點名').length,1);
});

// Independently express BossMod's 10y initial and 5y subsequent bands rather
// than blessing current target coordinates with the production hit helper.
function referenceArrowHit(crossFirst,pulse,[x,y]){
 const a=pulse-(crossFirst?0:1), b=pulse-(crossFirst?1:0);
 const ax=Math.abs(x), ay=Math.abs(y);
 const band=(center,half)=>Math.abs(ax-center)<=half||Math.abs(ay-center)<=half;
 return (a===0?band(0,5):a>0&&a<4?band(7.5+(a-1)*5,2.5):false)||
  (b===0?band(15,5):b>0&&b<7?band(Math.abs(7.5-(b-1)*5),2.5):false);
}
test('Arrow: both patterns and volleys have 6s cast + 2s delay; opposite telegraph is visible before, not damaging until pulse 2',()=>{
 assert.equal(arrowCastSeconds,6);assert.equal(arrowInitialDelay,2);
 assert(arrowPreviewReveal>0&&arrowPreviewReveal<arrowCastSeconds);
 for(const first of [true,false]){
  assert.deepEqual(arrowWarning(first,0),[]);
  assert.deepEqual(arrowWarning(first,arrowPreviewReveal-.001),[]);
  const preview=arrowWarning(first,arrowPreviewReveal);
  assert(preview.length);assert(preview.every(h=>h.color==='#ffcb7650'));
  assert.deepEqual(preview.map(({color,...h})=>h),arrowHazards(!first,0));
  assert.equal(arrowWarning(first,7.999).length,preview.length);
  assert.deepEqual(arrowWarning(first,8),[]);
  const p=first?[11,11]:[0,0];
  assert(preview.some(h=>hit(h,p)));
  assert(!referenceArrowHit(first,0,p));
  assert(referenceArrowHit(first,1,p));
 }
 let checked=0, count={true:0,false:0};
 for(let n=0;n<1024;n++){
  const phase=p6(rng('p6-'+n))[0];
  for(const sec of phase.sections.filter(s=>s[0].startsWith('宇宙天箭'))){
   const steps=sec.filter(t=>t.name?.startsWith('宇宙天箭')),first=steps.length===8;
   count[first]++;
   assert.equal(steps[0].sec,8);
   assert(steps.slice(1).every(s=>s.sec===2));
   assert.deepEqual(steps[0].propsAt({},steps[0],arrowPreviewReveal),arrowWarning(first,arrowPreviewReveal));
   assert(steps.slice(1).every(s=>!s.propsAt));
   assert(steps[0].cue.includes('尚未判定')&&steps[0].cue.includes('等首擊'));
   assert(steps[1].cue.includes(first?'向內穿':'向外穿'));
   assert(steps[2].cue.includes('留在目前安全區'));
   for(const s of steps)assert.deepEqual(resolve(s,clone(s.targets),{}),[]);
   for(let i=0;i<steps.length;i++)for(const k of roles){
    assert(!referenceArrowHit(first,i,steps[i].targets[k]),'physical reference unsafe: '+n+' '+sec[0]+' '+i+' '+k);checked++;
   }
   const previewOnly=first?[11,11]:[0,0];
   for(const k of roles){
    // The future warning is not a collision even when occupied at the first pulse.
    const p=clone(steps[0].targets);p[k]=previewOnly;
    assert(!resolve(steps[0],p,{}).some(e=>e.who===k));
    // Crossing ahead of the first resolve, or waiting through the second, is lethal.
    const early=clone(steps[0].targets);early[k]=steps[1].targets[k];
    assert(resolve(steps[0],early,{}).some(e=>e.who===k));
    const late=clone(steps[1].targets);late[k]=steps[0].targets[k];
    assert(resolve(steps[1],late,{}).some(e=>e.who===k));
    // The next waypoint initially holds, then leaving before its repeated pulse hits is lethal.
    assert.deepEqual(steps[1].targets[k],steps[2].targets[k]);
    const rush=clone(steps[2].targets);rush[k]=steps[3].targets[k];
    assert(resolve(steps[2],rush,{}).some(e=>e.who===k));
   }
  }
 }
 assert(count.true>0&&count.false>0);assert(checked>120000);
});

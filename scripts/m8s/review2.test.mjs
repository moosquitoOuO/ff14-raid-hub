import test from 'node:test';
import assert from 'node:assert/strict';
import {getPhases,islands} from '../../src/content/raids/m8s/realtime/phases.mjs';
import {roles,resolve,dist,islandAt,lockSigilThreat,lockCollapse,watchLamentLinks} from '../../src/content/raids/m8s/realtime/rules.mjs';

test('Bomb rolls all six earth targets and either wind tank; ST input controls lock and cone',()=>{
 const earth=new Set(),wind=new Set();
 for(let i=0;i<48;i++){
   const p4=getPhases('sigil-'+i)[3];
   const lock=p4.steps.find(s=>s.lockSigil);
   const dots=p4.steps.find(s=>s.name==='定時震擊／定時風擊');
   const cone=p4.steps.find(s=>s.name.startsWith('貪狼之劍'));
   const [windRole,earthRole]=dots.marks;
   wind.add(windRole);earth.add(earthRole);
   assert.equal(dots.checks[0].r,6);
   assert.equal(dots.checks[1].r,16);
   const good={sigilProvoke:windRole==='MT'};
   const locked=lockSigilThreat(lock,dots.targets,good,'ST');
   assert.notEqual(locked.role,windRole);
   assert.deepEqual(resolve(dots,dots.targets,good),[]);
   assert.deepEqual(resolve(cone,cone.targets,good),[]);
   assert.equal(good.resolvedShapes[0].arc,210*Math.PI/180);
   const wrong={sigilProvoke:windRole==='ST'};
   assert.equal(lockSigilThreat(lock,dots.targets,wrong,'ST').role,windRole);
   assert.ok(resolve(cone,cone.targets,wrong).some(f=>f.who===windRole));
   const t=structuredClone(dots.targets);
   t[windRole]=t[earthRole];
   assert.ok(resolve(dots,t,good).some(f=>f.who===earthRole));
   const mid=islands[islandAt(t[earthRole],islands)];
   t[windRole]=dots.targets[windRole];t[earthRole]=[mid[0]+7.85,mid[1]];
   assert.ok(resolve(dots,t,good).some(f=>f.who===earthRole));
 }
 assert.equal(wind.size,2);assert.equal(earth.size,6);
});
test('Quake uses healer’s full platform and four roles rather than healer proximity',()=>{
 const q=getPhases('quake')[3].steps[0], pos=structuredClone(q.targets);
 for(const [k,ix,d] of [['H1',1,-7.8],['MT',1,7.8],['H2',4,-7.8],['ST',4,7.8]])
   pos[k]=[islands[ix][0]+d,islands[ix][1]];
 assert.deepEqual(resolve(q,pos),[]);
 pos.D1=[...islands[0]];assert.ok(resolve(q,pos).some(f=>f.who==='D1'));
});
test('P3 Fanged Charge, both spreads, and residual blades are independent snapshots with reachable positions',()=>{
 for(let i=0;i<44;i++){
   const a=getPhases('shadow-'+i)[2].steps;
   assert.deepEqual(a.slice(0,5).map(s=>!!s.hazards),[true,false,true,false,true]);
   assert.deepEqual(a.slice(0,5).map(s=>!!s.checks),[false,true,false,true,false]);
   assert.deepEqual([a[1].sec,a[2].sec,a[4].sec],[1.4,1.2,.3]);
   for(let j=0;j<5;j++){
      assert.deepEqual(resolve(a[j],a[j].targets),[]);
      if(j>0)for(const k of roles)assert.ok(dist(a[j].targets[k],a[j-1].targets[k])<=a[j].sec*6.4+.01,i+' '+j+' '+k);
   }
   const positions=structuredClone(a[1].targets);
   positions.D1=positions.H1;
   assert.ok(resolve(a[1],positions).length);
 }
});
test('Hero’s Blow uses radius-17.5 island centers and the 22 / 15–30 effects',()=>{
 const types=new Set();
 assert.ok(islands.every(v=>Math.abs(Math.hypot(...v)-17.5)<1e-6));
 for(let i=0;i<24;i++)for(const p of getPhases('sleeves-'+i).filter(x=>['p4','p6'].includes(x.id))){
   const s=p.steps.find(v=>v.name.startsWith('鎧袖一觸'));
   assert.ok(roles.every(k=>islandAt(s.targets[k],islands)>=0));
   assert.deepEqual(resolve(s,s.targets),[]);
   const radial=s.hazards.find(a=>a.kind==='circle'||a.kind==='donut');
   types.add(radial.kind);
   if(radial.kind==='donut')assert.deepEqual([radial.inner,radial.r],[15,30]);
   else assert.equal(radial.r,22);
 }
 assert.equal(types.size,2);
});
test('All Howling Eight rounds hit the platform; the final one has an enrage cast',()=>{
 const p=getPhases('final')[6], s=p.steps.filter(x=>x.name.includes('第 5 輪 第'));
 assert.equal(s.length,8);assert.equal(p.steps.at(-1).sec,10);
 assert.match(p.steps.at(-1).name,/狂暴/);
 const hit=s[0], mark='H1', other='D4', pos=structuredClone(hit.targets);
 const [x,y]=islands[hit.checks[0].island];
 pos[mark]=[x-7.8,y];pos[other]=[x+7.8,y];
 assert.deepEqual(resolve(hit,pos),[]);
 pos[other]=islands[(hit.checks[0].island+1)%5];assert.ok(resolve(hit,pos).some(r=>r.who===other));
 assert.deepEqual(s.map(v=>v.sec),[6.1,1,.9,.8,.6,.5,.4,1.8]);
});
test('Alice has a single Magic checkpoint in the full run',()=>{
 const p=getPhases('alice-single-magic')[5];
 const hits=p.steps.filter(s=>s.name.startsWith('魔光・一島'));
 assert.equal(hits.length,1);
 const cp=p.checkpoints.find(v=>v.name==='魔光');
 assert.match(p.steps[cp.index].name,/^魔光・以王正面/);
 assert.deepEqual(p.steps[cp.index].initial,p.steps[cp.index-1].targets);
 assert.equal(p.steps[cp.index+1],hits[0]);
 assert.equal(p.steps.at(-1),hits[0]);
});
test('Mooncleaver previews and destroys the actual marked occupant’s island, not a rote one',()=>{
 const p=getPhases('dynamic-collapse');
 for(const ph of [p[3],p[6]]){
   const s=ph.steps.find(k=>k.breakTarget);
   const pos=structuredClone(s.targets);
   const choose=(s.breaking+3)%5, companion=roles.find(k=>k!==s.breakTarget);
   pos[s.breakTarget]=[...islands[choose]];pos[companion]=[...islands[choose]];
   const mem={};assert.equal(lockCollapse(s,pos,mem).actual,choose);
   pos[s.breakTarget]=[...islands[(choose+1)%5]];
   assert.ok(resolve(s,pos,mem).some(f=>f.who===companion&&f.msg.includes('實際')));
 }
});
test('Breaking a Lament link during the hold is registered even if fixed at the endpoint',()=>{
 const [a,b]=roles, links=[[a,b,true]], mem={}, pos={[a]:[0,0],[b]:[8,0]};
 assert.equal(watchLamentLinks(mem,pos,links).size,0);
 pos[b]=[20,0];assert.equal(watchLamentLinks(mem,pos,links).size,2);
 pos[b]=[8,0];assert.equal(watchLamentLinks(mem,pos,links).size,2);
});
test('Blue ray half-island cutters use local radial orientation',()=>{
 const s=getPhases('ray')[3].steps.find(s=>s.rayShapes);
 assert.deepEqual(resolve(s,s.targets),[]);
 assert.equal(s.rayShapes.length,5);assert.ok(s.rayShapes.every(h=>h.w===31&&h.h===8));
 for(const [i,h] of s.rayShapes.entries()){
   const k=roles.find(r=>islandAt(s.targets[r],islands)===i);if(!k)continue;
   const p=structuredClone(s.targets);
   p[k]=[h.x+5.5*Math.cos(h.a),h.y+5.5*Math.sin(h.a)];
   assert.ok(resolve(s,p).some(e=>e.who===k&&e.msg.includes('閃光炮')));
 }
});

test('Post-Moonlight Weal has four simultaneous six-meter lanes; cardinal edges pass and diagonals fail',()=>{
 const p=getPhases('four-lanes')[2], snaps=p.steps;
 const i=snaps.findIndex(s=>s.name.includes('四條六米直線'));
 const s=snaps[i];
 assert.equal(snaps[i-1].sec+s.sec,4.2);
 assert.deepEqual(s.hazards.map(h=>h.h),[6,6,6,6]);assert.equal(s.props.length,4);
 assert.ok(s.props.every(h=>h.y<0));
 assert.match(snaps[i+1].name,/之魔技/);assert.equal(snaps[i+1].sec,4.9);
 assert.deepEqual(resolve(s,s.targets),[]);
 const pos=structuredClone(s.targets);pos.MT=[7.6,7.6];pos.H1=[0,0];
 const bad=resolve(s,pos);assert.ok(bad.some(f=>f.who==='MT'));assert.ok(bad.some(f=>f.who==='H1'));
 assert.deepEqual(snaps.filter(s=>s.raidwide).map(s=>s.sec),[5.9,14.8,4]);
 assert.equal(snaps.at(-1).enrage,true);
});

test('Every front-half step stays in R12, including the real Moonlight repro seed 6851',()=>{
 for(const seed of ['6851','1','edge','clamp']){
   const front=getPhases(seed).slice(0,3);
   for(const ph of front)for(const s of ph.steps){
      assert.equal(s.arenaRadius,12,ph.id+' '+s.name);
      for(const positions of [s.targets,s.initial].filter(Boolean))
        for(const k of roles)assert.ok(Math.hypot(...positions[k])<=12+1e-6,ph.id+' '+s.name+' '+k);
   }
   const moon=front[2].steps.find(s=>s.name==='幻狼劍・第 1 刀');
   const p=structuredClone(moon.targets);
   const d=Math.hypot(...p.H1), n=p.H1.map(v=>v/d);
   p.H1=n.map(v=>v*11.763);
   assert.deepEqual(resolve(moon,p),[]);
   p.H1=n.map(v=>v*25.457);
   assert.ok(resolve(moon,p).some(f=>f.who==='H1'&&f.msg==='走出場地外緣'));
 }
});

test('One opening Fang roll leads into Wolves’ Reign; seeded drills still cover both variants',()=>{
 const opens=new Set();
 for(let i=0;i<20;i++){
  const p=getPhases(i)[0];
  const opening=p.checkpoints.find(x=>x.name==='土／風魔技');
  const wolves=p.checkpoints.find(x=>x.name==='群狼劍');
  assert.equal(wolves.index,opening.index+1);
  opens.add(p.steps[opening.index].name);
  assert.match(p.steps[wolves.index].name,/群狼劍.*三角幻影/);
 }
 assert.deepEqual([...opens].sort(),['土之魔技','風之魔技']);
});

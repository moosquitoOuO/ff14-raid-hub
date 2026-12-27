import test from 'node:test';
import assert from 'node:assert/strict';
import {getPhases,roles,createEngine,DT} from '../../public/workshop/realtime-shared/ucob.engine.generated.mjs';
import {hit,resolve} from '../../src/content/raids/ucob/realtime/rules.mjs';
function drive(seed,p,checkpoint,role,follow=true){
 const engine=createEngine({seed,phaseId:p.id,role,checkpoint});engine.start();let ticks=0,events=[];
 while(engine.view().state==='running'&&ticks++<30000){
  const {step,t,pos,mem}=engine.view();
  const goal=follow?(step.targetAt?.(role,t+DT,pos,mem)??step.targets[role]):pos[role],d=goal.map((x,i)=>x-pos[role][i]),n=Math.hypot(...d);
  if(follow&&step.action?.roles?.includes(role)&&t>step.sec-.2)engine.action();
  const event=engine.tick(n>0?d.map(x=>x/Math.max(n,6.4*DT)):[0,0]);if(event)events.push(event);
 }
 assert.equal(engine.view().state,'done');return {engine,events};
}
test('H3 party and deterministic checkpoint geometry, 64 seeds',()=>{
 assert.deepEqual(roles,['MT','ST','H1','H2','H3','D1','D2','D3']);
 for(let seed=0;seed<64;seed++){
  const p=getPhases(seed),q=getPhases(seed);assert.equal(p.length,5);
  for(let i=0;i<p.length;i++){assert.deepEqual(p[i].waymarks,q[i].waymarks);assert.deepEqual(p[i].steps.map(s=>s.targets),q[i].steps.map(s=>s.targets));for(const s of p[i].steps)for(const k of roles)assert.ok(Math.hypot(...s.targets[k])<=22);}
 }
});
test('actual time integration: representative H2 path on every checkpoint and selected tank/DPS roles',()=>{
 let strokes=0;
 for(const seed of [1,42])for(const p of getPhases(seed))for(const cp of p.checkpoints){
  const {engine,events}=drive(seed,p,cp.index,'H2');assert.equal(engine.view().fails,0,JSON.stringify({seed,phase:p.id,checkpoint:cp.name,events:events.filter(e=>e.result.length)}));strokes++;
  assert.equal(engine.view().index,(p.checkpoints[p.checkpoints.indexOf(cp)+1]?.index??p.steps.length)-1);
 }
 for(const p of getPhases(42).filter(p=>['p4','p5'].includes(p.id)))for(const cp of p.checkpoints)for(const r of ['MT','ST','D3']){
  const {engine,events}=drive(42,p,cp.index,r);assert.equal(engine.view().fails,0,JSON.stringify({phase:p.id,checkpoint:cp.name,role:r,events:events.filter(e=>e.result.length)}));strokes++;
 }
 console.log('checkpoint input traces',strokes);
});
test('intentional wrong neurolink and no movement cause failure, retry clears',()=>{
 const p=getPhases(1)[2],cp=p.checkpoints.find(c=>c.name.includes('以太失控'));
 const e=drive(1,p,cp.index,'MT',false).engine;assert.ok(e.view().fails>0);e.reset();assert.equal(e.view().fails,0);
 const p5=getPhases(42)[4];const cp5=p5.checkpoints.find(c=>c.name.includes('車道'));assert.ok(drive(42,p5,cp5.index,'H2',false).engine.view().fails>0);
});
test('P4 Moon coach agrees with actual H3 macro and H1 stays center on dive',()=>{
 const found=[];
 for(let seed=0;seed<12;seed++)for(const s of getPhases(seed)[3].steps.filter(s=>s.cueForRole)){
  if(s.name==='月環'){assert.match(s.cueForRole('H1'),/外側/);assert.match(s.cueForRole('D3'),/外側/);assert.match(s.cueForRole('D1'),/內圈/);found.push('moon');}
  if(s.name==='奈爾俯衝'){assert.match(s.cueForRole('H1'),/中心/);assert.match(s.cueForRole('D3'),/外側/);found.push('dive');}
 }
 assert.ok(found.includes('moon')&&found.includes('dive'));
});
test('Tenstrike second orb wave has no new marker; both orb waves only display generated orbs',()=>{
 const p=getPhases(1)[2],s=p.steps.filter(x=>x.name.startsWith('連擊・黑球'));assert.equal(s.length,2);assert.equal(s[0].marks.length,3);assert.equal(s[1].marks.length,0);for(const d of s)assert.equal(d.propsAt({},d,0).length,3);
});
test('Grand Octet opening green mark is present at actual opening and no future green marks appear',()=>{
 const p=getPhases(1)[2],s=p.steps.find(x=>x.name==='群龍・奈爾俯衝');assert.equal(s.marksAt({},s,0).length,1);assert.equal(s.marksAt({},s,1).length,0);assert.equal(s.marksAt({},s,2).length,1);
});
test('Golden first Exaflare impact anchored to source +25s',()=>{
 const p=getPhases(1)[4],i=p.checkpoints[0].index;let sec=0;let found=false;for(const s of p.steps.slice(i,p.checkpoints[1].index)){sec+=s.sec;if(s.name==='地火'){assert.ok(Math.abs(sec-25)<1e-8);found=true;break;}}assert.ok(found);
});

test('Quickmarch source-order drill: 8/12/14/16/18/20s hits, every role and wrong input',()=>{
 const offsets=[8,12,14,16,18,20];
 for(let seed=0;seed<64;seed++){const p=getPhases(seed)[2],cp=p.checkpoints[0],stages=p.steps.slice(cp.index,p.checkpoints[1].index);let sum=0;
  assert.deepEqual(stages.map(s=>sum+=s.sec),offsets);
  for(const k of roles){const {engine,events}=drive(seed,p,cp.index,k);
   assert.equal(engine.view().fails,0,JSON.stringify({seed,k,events:events.filter(x=>x.result.length)}));
   assert.equal(events.length,6);
   assert.deepEqual(new Set(engine.view().mem.quickTethers),new Set(['MT','ST']));
  }
  assert.ok(drive(seed,p,cp.index,'H2',false).engine.view().fails>0);
 }
});

test('Fellruin both source-order quotes, six boss permutations, relative links and all roles',()=>{
 const seenQuotes=new Set(),seenBosses=new Set();
 for(let seed=0;seed<64;seed++){const p=getPhases(seed)[2],cp=p.checkpoints.find(c=>c.name.includes('以太失控')),i=p.checkpoints.indexOf(cp),stages=p.steps.slice(cp.index,p.checkpoints[i+1].index);let sum=0;
  assert.deepEqual(stages.map(s=>Math.round((sum+=s.sec)*10)/10),[4.6,9.1,12.1,15.1,16.1,19.1]);
  seenQuotes.add(stages[1].quote);
  seenBosses.add(JSON.stringify(stages[0].propsAt({},stages[0],3).slice(-3).map(x=>[Math.round(x.x),Math.round(x.y)])));
  for(const k of roles){const {engine,events}=drive(seed,p,cp.index,k);assert.equal(engine.view().fails,0,JSON.stringify({seed,k,events:events.filter(x=>x.result.length)}));
   assert.equal(events.length,6);assert.deepEqual(new Set(engine.view().mem.fellTethers),new Set(['MT','ST']));
   assert.ok(engine.view().mem.fellNael);
  }
  assert.ok(drive(seed,p,cp.index,'H2',false).engine.view().fails>0);
 }
 assert.equal(seenQuotes.size,2);assert.equal(seenBosses.size,6);
});

test('Quickmarch tank teaching routes use opposing angular sweeps and reverse-route advice is nonlethal',()=>{
 for(let seed=0;seed<64;seed++){
  const p=getPhases(seed)[2],s=p.steps.find(x=>x.name==='進軍・百萬核爆分攤'),f=p.steps.find(x=>x.name==='進軍・風暴之翼');
  const mem={quickTethers:['H1','H3']},pos={...s.targets,MT:[2.7,0],ST:[4,0]};
  for(const [k,r,sign] of [['MT',2.7,1],['ST',4,-1]]){
   const target=s.targetAt(k,1,pos,mem),cross=pos[k][0]*target[1]-pos[k][1]*target[0];
   assert.ok(cross*sign>0);assert.ok(Math.abs(Math.hypot(...target)-r)<1e-8);
  }
  const wrong={...pos,H1:[0,-18],H3:[0,18],MT:[2.7,0],ST:[4,0]};
  s.tickCheck(wrong,mem,0);wrong.MT=[2.7*Math.cos(-.5),2.7*Math.sin(-.5)];wrong.ST=[4*Math.cos(.5),4*Math.sin(.5)];s.tickCheck(wrong,mem,.3);
  assert.deepEqual(f.advice(wrong,mem).map(x=>x.who),['MT','ST']);
  assert.ok(f.custom(wrong,mem).some(x=>x.msg.includes('非坦克')));
 }
});

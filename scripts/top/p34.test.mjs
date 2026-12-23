import test from 'node:test';
import {strict as assert} from 'node:assert';
import p3,{helloPattern,monitorPattern} from '../../src/content/raids/top/realtime/p3.mjs';
import p4,{stackGroups} from '../../src/content/raids/top/realtime/p4.mjs';
import {rng,resolve,roles,dist} from '../../src/content/raids/top/realtime/rules.mjs';
const clone=p=>Object.fromEntries(roles.map(k=>[k,[...p[k]]]));
const go=(p,q,amount)=>{const d=dist(p,q);return d<=amount?[...q]:[p[0]+(q[0]-p[0])*amount/d,p[1]+(q[1]-p[1])*amount/d];};
function simulate(mod,seed,hero){
 const phase=mod(rng(seed))[0];let pos,mem={facing:{}};
 for(const [name,...steps] of phase.sections){
  if(!pos)pos=clone(steps[0].initial||steps[0].targets);
  for(const s of steps){
   const live=[];
   for(let t=0;t<s.sec;){
    const dt=Math.min(1/30,s.sec-t);t+=dt;
    for(const k of roles){const dst=s.targetAt?.(k,t,pos,mem)||s.targets[k];pos[k]=go(pos[k],dst,(k===hero?6.4:6.8)*dt);if(Number.isFinite(s.facing?.[k]))mem.facing[k]=s.facing[k];}
    live.push(...(s.tickCheck?.(pos,mem,t,s)||[]));
   }
   assert.deepEqual([...live,...resolve(s,pos,mem)],[],seed+':'+hero+':'+s.name);
   s.effects?.(pos,mem,s);
  }
 }
}
test('P3/P4 1000 deterministic seeds: target geometry, movement distance, temporal state',()=>{
 for(let seed=0;seed<1000;seed++)for(const mod of [p3,p4]){
  let prev,mem={};
  for(const [name,...steps] of mod(rng(seed))[0].sections)for(const s of steps){
   mem.facing=s.facing||{};assert.deepEqual(resolve(s,s.targets,mem),[],seed+':'+s.name);
   assert.ok(Math.max(...roles.map(k=>dist(prev?.[k]??s.initial?.[k]??s.targets[k],s.targets[k])))/s.sec<=6.401,s.name);
   prev=s.targets;
  }
 }
});
test('P3/P4 32 seeds × eight roles continuously moving at UI simulation speeds',()=>{
 for(let seed=0;seed<32;seed++)for(const hero of roles){simulate(p3,seed,hero);simulate(p4,seed,hero);}
});
test('P3 initial roles and colours cover legal assignments, monitor priority and directions',()=>{
 const cols=new Set(),side=new Set(),members=new Set();
 for(let seed=0;seed<256;seed++){
  const p=helloPattern(rng(seed));for(let i=0;i<4;i++)assert.equal(Object.values(p.initial).filter(x=>x===i).length,2);
  cols.add(p.bigRed);const m=monitorPattern(rng(seed));side.add(m.bossSide);assert.equal(m.m.length,3);assert.equal(m.n.length,5);
  for(const k of m.m)members.add(k);
 }
 assert.equal(cols.size,2);assert.equal(side.size,2);assert.equal(members.size,8);
});
test('P3 misses tower, wrong poison and wrong monitor facing are rejected',()=>{
 const sections=p3(rng(100))[0].sections,all=sections[0].slice(1);
 const towers=all.find(s=>s.name.includes('四塔'));
 const pos=clone(towers.targets);const big=roles.find(k=>towers.status[k].startsWith('大圈'));pos[big]=[0,0];
 assert.ok(resolve(towers,pos,{}).length);
 const pass=all.find(s=>s.name.endsWith('・傳毒'));let bad=clone(pass.targets);
 const local=roles.find(k=>pass.status[k].startsWith('紅綠線'));bad[local]=[0,0];assert.ok(resolve(pass,bad,{}).length);
 const monitor=sections[1][1],facing={...monitor.facing},m=Object.keys(facing)[0];facing[m]+=Math.PI;
 assert.ok(resolve(monitor,monitor.targets,{facing}).length);
});
test('P4 all 28 marker pairs assign distinct groups, southmost swaps with opposing melee',()=>{
 for(let i=0;i<8;i++)for(let j=i+1;j<8;j++){
  const marks=[roles[i],roles[j]],groups=stackGroups(marks);for(const g of groups){assert.equal(g.length,4);assert.equal(g.filter(k=>marks.includes(k)).length,1);}
  assert.equal(new Set(groups.flat()).size,8);
 }
 assert.deepEqual(stackGroups(['MT','H1']),[['MT','D3','D2','D1'],['ST','D4','H2','H1']]);
 assert.deepEqual(stackGroups(['ST','D2']),[['MT','D3','H1','D2'],['ST','D4','H2','D1']]);
});
test('P4 wrong spread, delayed replay, double stack and ring hit are rejected',()=>{
 const ss=p4(rng(12))[0].sections[0].slice(1),bait=ss.find(s=>s.name.includes('引導')),replay=ss.find(s=>s.name.includes('延遲波動砲')),stack=ss.find(s=>s.name.includes('雙直線分攤')),ring=ss.find(s=>s.name.includes('第2圈'));let mem={};
 let bad=clone(bait.targets);bad.MT=[...bad.ST];assert.ok(resolve(bait,bad,mem).length);
 assert.deepEqual(resolve(bait,bait.targets,mem),[]);assert.ok(resolve(replay,bait.targets,mem).length);assert.deepEqual(resolve(replay,replay.targets,mem),[]);
 bad=clone(stack.targets);bad[stack.marks[0]]=[...bad[stack.marks[1]]];assert.ok(resolve(stack,bad,mem).length);
 bad=clone(ring.targets);bad.MT=[0,9];assert.ok(resolve(ring,bad,mem).length);
});
test('Moogle monitor staging: priority north to south on west 4→3 line and target ring matches unmarked 1/4',()=>{
 const priority=['H1','MT','ST','D1','D2','D3','D4','H2'];
 for(let seed=0;seed<128;seed++){
 const ss=p3(rng(seed))[0].sections, queue=ss[0].at(-1),monitor=ss[1][1];
 assert.deepEqual(queue.targets,monitor.initial);
 for(let i=0;i<8;i++){
  const k=priority[i],pt=queue.targets[k];
  assert(Math.abs(pt[0]+13/Math.SQRT2)<.001);
  assert(Math.abs(pt[1]-(i/7*2-1)*13/Math.SQRT2)<.001);
 }
 for(const k of roles.filter(k=>['無點名1','無點名4'].includes(monitor.status[k]))) assert(Math.abs(dist(monitor.targets[k],[0,0])-monitor.bossRadius)<.001);
 assert(monitor.bossRadius>10&&monitor.bossRadius<11);
 }
});

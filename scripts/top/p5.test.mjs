import assert from 'node:assert/strict';
import {test} from 'node:test';
import p5 from '../../src/content/raids/top/realtime/p5.mjs';
import {roles,rng,dist,resolve,hit,delta} from '../../src/content/raids/top/realtime/rules.mjs';
function run(seed){
 const phase=p5(rng(seed))[0],mem={facing:{}},reports=[];let pos,count=0;
 for(const [name,...ss] of phase.sections){
  pos??=structuredClone(ss[0].initial);
  for(const step of ss){
   if(step.name.includes('組 M/F'))assert.ok(step.hazards.some(h=>h.message==='被擴散波動砲命中'),'Omega concurrent diffuse absent '+seed);
   for(const k of roles){
    const d=dist(pos[k],step.targets[k]),r=Math.min(1,6.4*step.sec/(d||1));
    pos[k]=pos[k].map((v,j)=>v+(step.targets[k][j]-v)*r);
    if(Number.isFinite(step.facing?.[k]))mem.facing[k]=step.facing[k];
   }
   assert.deepEqual(resolve(step,pos,mem),[],seed+' '+step.name);
   count+=roles.length;step.effects?.(pos,mem,step);
   if(step.name.includes('第二次傳遞'))reports.push(Object.values(mem.p5Stacks).sort().join(','));
  }
 }
 assert.deepEqual(reports[0],'0,0,1,1,1,1,1,1');
 assert.deepEqual(reports[1],'1,1,1,1,2,2,2,2');
 assert.deepEqual(reports[3],'3,3,3,3,3,3,3,3');
 return count;
}
test('P5 whole-run continuous movement, four world passes, 64 deterministic seeds',()=>{
 let count=0;for(let i=0;i<64;i++)count+=run('p5-'+i);
 assert.equal(count,28160);console.log('P5 role snapshots',count);
});
test('P5 collision catches deliberate wrong world, tower shortage, and laser line',()=>{
 const phase=p5(rng('p5-negative'))[0],s=phase.sections.flatMap(x=>x.slice(1));
 for(const name of ['一傳・世界起爆','二運・擊退後踩塔','二運・背環雷射 1/14']){
  const step=s.find(x=>x.name===name);assert.ok(step,name);
  const pos=structuredClone(step.targets);
  if(name.includes('世界')){for(const k of roles)pos[k]=[0,0];}
  else if(name.includes('塔')){pos.MT=[0,0];}
  else pos.MT=[0,0];
  assert.ok(resolve(step,pos,{}).length>0,name);
 }
});
test('Moogle source fixtures: actual mid/remote tower placement / midpoint exclusion / forced landing',()=>{
 const seen=new Set();for(let i=0;i<32;i++){
 const ss=p5(rng('sigma-fixture-'+i))[0].sections[1].slice(1);
 const spread=ss.find(s=>s.name.includes('八方波動砲')),turn=ss.find(s=>s.name.includes('22.5')),kb=ss.find(s=>s.name.includes('強制擊退')),land=ss.find(s=>s.name.includes('擊退後踩塔'));
 const remote=spread.status.MT.includes('故障：遠'),m=spread.props.find(p=>p.label==='Ω-M'),north=Math.atan2(m.x,-m.y)*180/Math.PI;
 const dir=p=>(Math.atan2(p[0],-p[1])*180/Math.PI-north+360)%360,angleDiff=(a,b)=>Math.abs(((a-b+540)%360)-180);
 const actual=land.props.map(t=>[Math.round(dir([t.x,t.y])*10)/10,parseInt(t.label)]).sort((a,b)=>a[0]-b[0]);
 const base=remote?[[0,2],[90,1],[144,2],[216,2],[270,1]]:[[22.5,1],[112.5,2],[157.5,1],[202.5,1],[247.5,2],[337.5,1]];
 const flip=base.map(([a,n])=>[(a+180)%360,n]).sort((a,b)=>a[0]-b[0]);
 assert.ok(JSON.stringify(actual)===JSON.stringify(base)||JSON.stringify(actual)===JSON.stringify(flip));
 seen.add((remote?'far':'mid')+JSON.stringify(actual));
 for(const k of roles){
  const before=dir(spread.targets[k]),mid=dir(turn.targets[k]),end=dir(land.targets[k]);
  assert.ok(angleDiff(mid,before+22.5)<.01);assert.ok(angleDiff(mid,end)>1,'midpoint decoy incorrectly chosen');
  assert.ok(Math.abs(dist(land.targets[k],[0,0])-dist(kb.targets[k],[0,0])-13)<.01);
 }
 const wrong=structuredClone(kb.targets),decoy=roles.find(k=>actual.some(([d])=>angleDiff(d,dir(turn.targets[k]))<.1));
 if(decoy){wrong[decoy]=turn.targets[decoy].map(x=>x*dist(kb.targets[decoy],[0,0])/dist(turn.targets[decoy],[0,0]));assert.ok(resolve(kb,wrong,{}).some(e=>e.who===decoy));}
 const bad=structuredClone(spread.targets),marked=roles.find(k=>spread.status[k].includes('波動砲點名')),other=roles.find(k=>k!==marked);
 bad[marked]=bad[other].map(x=>x*.8);assert.ok(resolve(spread,bad,{}).some(e=>e.msg==='被其他人的波動砲打中'&&e.who===other));
 }
 assert.equal(seen.size,4);
});
test('Delta shield targets both inner blue roles and Omega two memorized pairs become visible before the first cast',()=>{
 for(let i=0;i<16;i++){
 const phase=p5(rng('p5-source-'+i))[0],d=phase.sections[0].slice(1),shield=d.find(s=>s.name.includes('雙人靠近引導'));
 const close=roles.slice().sort((x,y)=>dist(shield.targets[x],[0,0])-dist(shield.targets[y],[0,0])).slice(0,2);
 assert.ok(close.every(k=>shield.status[k].includes('藍線｜內組')));
 const mem={};assert.deepEqual(resolve(shield,shield.targets,mem),[]);assert.ok(close.includes(mem.deltaShield));
 const wrong=structuredClone(shield.targets),outer=roles.find(k=>shield.status[k].includes('藍線｜外組'));
 [wrong[close[0]],wrong[outer]]=[wrong[outer],wrong[close[0]]];assert.ok(resolve(shield,wrong,{}).some(e=>e.msg==='盾擊引導錯人'));
 const first=phase.sections[2][1];assert.equal(first.propsAt({},first,0).filter(p=>p.label.startsWith('1 Ω')||p.label.startsWith('2 Ω')).length,2);assert.equal(first.propsAt({},first,2).filter(p=>p.label.startsWith('1 Ω')||p.label.startsWith('2 Ω')).length,4);
 assert.ok(first.propsAt({},first,2).some(p=>p.label.startsWith('2 Ω-M')));
 }
});
test('Delta actual break state: inner blue before outer, premature green and last long tether fail; Blaster player-centered range',()=>{
 const q=p5(rng('p5-tether-fixture'))[0],d=q.sections[0].slice(1),init=d.find(s=>s.name.includes('辨識連線')),activation=d.find(s=>s.name.includes('先斷內側長藍線')),mem={};
 assert.deepEqual(resolve(activation,activation.targets,mem),[]);assert.equal(mem.deltaBroken[3],true);assert.equal(mem.deltaBroken[2],undefined);
 const early=structuredClone(activation.targets),green=roles.filter(k=>activation.status[k].includes('綠線｜外組'));early[green[1]]=early[green[0]].slice();
 assert.ok(activation.tickCheck(early,{}).some(e=>e.msg.includes('過早斷裂')));
 const inner=roles.filter(k=>activation.status[k].includes('藍線｜內組')),short=structuredClone(activation.targets);short[inner[1]]=short[inner[0]].slice();assert.ok(resolve(activation,short,{}).some(e=>e.msg.includes('尚未斷開')));
 const finish=d.find(s=>s.name.includes('最後長綠線靠近'));assert.ok(resolve(finish,init.targets,{deltaBroken:{1:true,2:true,3:true}}).some(e=>e.msg.includes('尚未斷開')));
 const omega=q.sections[2].slice(1),catcher=omega.find(s=>s.name.includes('取得甲蟲隨機雙線')),blast=omega.find(s=>s.name.includes('四傳標記及甲蟲雙線')),m={};
 assert.deepEqual(resolve(catcher,catcher.targets,m),[]);assert.ok(m.omegaTethers.every(k=>blast.status[k].includes('禁止')));
 assert.deepEqual(resolve(blast,blast.targets,m),[]);const wrong=structuredClone(blast.targets),bait=m.omegaTethers[0],innocent=roles.find(k=>!m.omegaTethers.includes(k));wrong[innocent]=[...wrong[bait]];assert.ok(resolve(blast,wrong,m).some(e=>e.who===innocent&&e.msg.includes('15碼')));
});
test('Omega identical clone combinations have two distinct physical diffuse axes, both matching actual cones',()=>{
 const patterns=new Map();
 for(let i=0;i<512&&[...patterns.values()].filter(v=>v.size===2).length<16;i++){
  const [_,s1,s2]=p5(rng('omega-axis-'+i))[0].sections[2];
  const signature=s1.props.map(p=>[p.label,p.x.toFixed(3),p.y.toFixed(3)]).join('|'),axes=patterns.get(signature)||new Map();
  const first=s1.propsAt({},s1,2).filter(p=>p.label==='擴散砲口'),second=s2.props.filter(p=>p.label==='擴散砲口');
  assert.equal(first.length,2);assert.equal(second.length,2);
  for(const [step,marks] of [[s1,first],[s2,second]]){
   const cones=step.hazards.filter(h=>h.message==='被擴散波動砲命中');
   assert.equal(cones.length,2);
   for(const mark of marks)assert.ok(cones.some(h=>Math.abs(delta(h.a,mark.a))<1e-9&&hit(h,[mark.x,mark.y])));
  }
  assert.ok(Math.abs(Math.abs(delta(first[0].a,second[0].a))-Math.PI/2)<1e-9);
  const axis=Math.round(((first[0].a*180/Math.PI)%180+180)%180);
  if(!axes.has(axis))axes.set(axis,s1);patterns.set(signature,axes);
 }
 assert.equal(patterns.size,16);
 for(const axes of patterns.values()){
  assert.equal(axes.size,2);
  const [a,b]=[...axes.values()];
  assert.ok(b.hazards.filter(h=>h.message==='被擴散波動砲命中').some(h=>hit(h,a.targets.MT)));
 }
});
test('Delta rendered telegraph follows actual moved arm sample and rotates identically to attack geometry',()=>{
 const d=p5(rng('delta-moving-arm'))[0].sections[0].slice(1),bait=d.find(s=>s.name.includes('六支手臂取樣')),shots=d.filter(s=>s.name.includes('旋轉超能脈衝'));
 const memA={},memB={};resolve(bait,bait.targets,memA);
 const moved=structuredClone(bait.targets),k=roles.find(k=>dist(moved[k],[0,0])>18);
 const p=moved[k];moved[k]=[p[0]*.998-p[1]*.06,p[0]*.06+p[1]*.998];resolve(bait,moved,memB);
 assert.notDeepEqual(memA.deltaArms,memB.deltaArms);
 for(const mem of [memA,memB])for(const shot of shots){
  const visible=shot.propsAt(mem,shot).filter(p=>p.color==='#eac77e35'),h=shot.hazardsAt({},mem);
  assert.equal(visible.length,6);assert.deepEqual(visible.map(({x,y,w,h,a})=>({x,y,w,h,a})),h.map(({x,y,w,h,a})=>({x,y,w,h,a})));
 }
});

test('P5 HUD uses actual world hits after mistakes and a single dynamis count, with legal checkpoint fallback',()=>{
 const [, ...delta]=p5(rng('p5-actual-hud'))[0].sections[0];
 const first=delta.find(s=>s.name==='一傳・世界起爆'),second=delta.find(s=>s.name==='一傳・第一次傳遞'),third=delta.find(s=>s.name==='一傳・第二次傳遞');
 const p=structuredClone(first.targets),m={};
 resolve(first,p,m);first.effects(p,m);
 // Deliberately place an already-hit far-world origin on the near origin.
 const [near,far]=m['一傳last'];p[far]=[...p[near]];
 assert.ok(resolve(second,p,m).some(e=>e.msg.includes('重複命中')));
 second.effects(p,m);
 assert.ok(m.p5Stacks[far]>=2);
 assert.equal(third.statusAt(m,far,third).split('潛能量高漲 ').length,2);
 assert.ok(third.statusAt(m,far,third).endsWith('潛能量高漲 '+m.p5Stacks[far]));
 const phase=p5(rng('p5-actual-hud'))[0];
 const sigma=phase.sections[1].find(s=>s?.name==='二傳・第一次傳遞');
 for(const k of roles){
  assert.equal(sigma.statusAt({},k,sigma).split('潛能量高漲 ').length,2);
  assert.ok(sigma.statusAt(m,k,sigma).endsWith('潛能量高漲 '+(m.p5Stacks[k]||0)));
 }
 const final=phase.sections[2].at(-1);
 assert.ok(final.statusAt(m,far,final).endsWith('潛能量高漲 '+m.p5Stacks[far]));
 assert.equal(final.statusAt({},far,final),'潛能量高漲 3');
});

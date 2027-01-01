import test from 'node:test';import assert from 'node:assert/strict';
import {makeGame,tick,skill,target,lcFacing} from '../../public/sims/tea/p3-inception/engine.mjs';
import {createCoach} from '../../public/workshop/tea-p3-3d/coach.mjs';
const run=(g,c,until=Infinity)=>{const ids=new Set();let count=0;while(!g.done&&g.total<until&&count++<25000){const a=g.actors[g.role];if(a.armAt!=null&&g.t>=a.armAt&&a.armCd<=g.total)skill(g,'arm');if(a.sprintAt!=null&&g.t>=a.sprintAt&&a.sprintCd<=g.total)skill(g,'sprint');if(g.current==='finish'&&a.i<2&&g.t>=113.5&&g.lbAt===null)skill(g,'lb');const f=lcFacing(g,a);tick(g,1/60,{point:target(a),face:f});const before=JSON.stringify(g),h=c.update(g),m=c.marker(g);assert.equal(JSON.stringify(g),before,'Coach cannot mutate authoritative engine');if(h){assert.ok(!ids.has(h.id));ids.add(h.id);assert.ok(h.reason.length>5);assert.ok(h.p.every(Number.isFinite));}if(m)assert.deepEqual(m.p,target(g.actors[g.role]));}return {g,ids};};
test('all eight selected numbers across eight Wormhole variants: same input engine passes even with read-only coach',()=>{for(let n=1;n<=8;n++)for(let pattern=0;pattern<8;pattern++){const g=makeGame({phase:'wormhole',role:(n-1)%8,number:n,pattern,seed:n*17+pattern,mode:'guided'}),{ids}=run(g,createCoach());assert.equal(g.passed,true,`number ${n} pattern ${pattern}: ${g.logs.filter(x=>x.bad).map(x=>x.text)}`);assert.ok([...ids].some(k=>k.includes('route:')));assert.ok([...ids].some(k=>k.includes('face:')));}});
test('coach stays completely hidden in challenge/demo; clones own lesson target',()=>{for(const mode of ['challenge','demo']){const g=makeGame({mode}),c=createCoach();for(let i=0;i<12;i++){tick(g,1/60);assert.equal(c.update(g),null);assert.equal(c.marker(g),null)}}const g=makeGame(),c=createCoach();tick(g,1/60);const h=c.update(g);const p=[...target(g.actors[g.role])];h.p[0]+=1;assert.deepEqual(target(g.actors[g.role]),p);assert.equal(c.update(g),null);c.reset();assert.ok(c.update(g));});
test('actual generated stage/ability anchors: stasis frozen, Wormhole timing; refuse fictitious full clear on segment',()=>{const g=makeGame({phase:'wormhole'}),e=g.events;const en=e.find(e=>e.name==='末世宣言連續判定');assert.equal(en.t,24);assert.equal(e.filter(e=>e.name==='末世宣言連續判定').length,5);const st=makeGame({phase:'stasis',mode:'guided'});while(st.t<5.1)tick(st,1/60);assert.equal(st.locked,true);const p=[...st.actors[0].p];tick(st,.1,{vector:[1,0]});assert.deepEqual(st.actors[0].p,p);});

test('Temporal Stasis coaching gives role-specific north/south positions and regroup, without mutating game',()=>{
 for(const role of [0,1,4]){
  const g=makeGame({phase:'stasis',role,mode:'guided',seed:23}),c=createCoach(),hints=[];
  while(!g.done){tick(g,1/60,{point:target(g.actors[role])});const before=JSON.stringify(g),h=c.update(g);assert.equal(JSON.stringify(g),before);if(h)hints.push(h);}
  assert.equal(g.passed,true);
  assert.deepEqual(hints.map(h=>h.id),['stasis:route:0','stasis:route:1','stasis:route:2']);
  assert.match(hints[1].reason,role===0?/A 北側/:/本體南側/);
  assert.match(hints[2].reason,/回中央/);
  assert.equal(hints[1].p[1],role===0?32:62);
 }
});

test('Inception second tankbuster lessons use ST north, party south and post-Spear regroup in both coach locales',()=>{
 for(const locale of ['tc','en'])for(const role of [0,1,4]){
  const g=makeGame({phase:'inception',role,pattern:2,seed:124,mode:'guided'}),c=createCoach({locale}),hints=[];
  while(!g.done){
   tick(g,1/60,{point:target(g.actors[role])});
   const before=JSON.stringify(g),h=c.update(g);
   assert.equal(JSON.stringify(g),before);
   if(h&&g.t>=61)hints.push(h);
  }
  assert.equal(g.passed,true);
  assert.deepEqual(hints.map(h=>h.id),['inception:route:6','inception:route:7']);
  assert.equal(hints[0].p[1],role===1?32:62);assert.equal(hints[1].p[1],53);
  assert.match(hints[0].reason,role===1?/北側/:/南側/);
  assert.match(hints[1].reason,/中央/);
  if(locale==='tc'){
   assert.equal(hints[0].voiceContext.recordId,'tea-p3-inception-resume');
   assert.equal(hints[1].voiceContext.recordId,'tea-p3-inception-done');
   assert.match(hints[0].voiceContext.why,/ST/);
   assert.match(hints[1].voiceContext.why,/次元斷絕/);
  }
 }
});

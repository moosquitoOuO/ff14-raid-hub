import test from 'node:test';import assert from 'node:assert/strict';import {makeGame,tick,skill,dist,C,target,lcFacing,sawVisuals} from '../src/content/raids/tea/p3-inception/simulator/engine.mjs';
const run=(g,until=Infinity,input=()=>({}))=>{let count=0;while(!g.done&&g.t<until&&count++<25000)tick(g,1/60,input(g));return g};
test('Every role, representative party assignment and every selected dice role clears each module and full run',()=>{for(let pattern=0;pattern<8;pattern++)for(let role=0;role<8;role++)for(const phase of ['stasis','inception','wormhole','finish','full'])for(const number of phase==='wormhole'?[1,2,3,4,5,6,7,8]:[1+role]){const g=run(makeGame({phase,role,pattern,number,mode:'demo'}));assert.equal(g.passed,true,phase+' '+pattern+' '+role+' '+number+': '+g.logs.filter(l=>l.bad).map(l=>l.text));}});
test('actual snapshots: stasis lock freezes the user; failure if not spread',()=>{const g=makeGame({phase:'stasis',mode:'guided'});run(g,5.1);assert.equal(g.locked,true);const p=g.actors[0].p;tick(g,1,{vector:[1,0]});assert.deepEqual(g.actors[0].p,p);run(g,12.5);assert.ok(g.failed)});
test('wrong crystal placement or early orb; no golden heart',()=>{for(let role of [0,4]){const g=run(makeGame({phase:'inception',role,mode:'guided'}),21,()=>({point:role===4?[13,34]:[90,50]}));assert.ok(g.failed);if(role===0)assert.equal(g.heart,false)}});
test('early flight bait and unattended tower fail automatically',()=>{const early=run(makeGame({phase:'wormhole',mode:'challenge'}),18,()=>({vector:[1,0]}));assert.ok(early.failed);const g=run(makeGame({phase:'wormhole',number:5,mode:'guided'}),26.5);assert.ok(g.logs.some(l=>l.bad&&l.text.includes('懺悔')))});
test('knockback expiry matters; humanoid forced displacement after missed prevention',()=>{const g=makeGame({phase:'wormhole',number:1,mode:'guided'});g.actors[0].p=[50,50];run(g,21.61,x=>{const to=x.actors[0].route[x.actors[0].cmd]?.ps[0];return {point:to}});assert.ok(g.logs.some(l=>l.bad&&l.text.includes('防擊退')));assert.ok(g.actors[0].kb||g.actors[0].dead)});
test('three-player enumeration requires actual participants',()=>{const g=run(makeGame({phase:'finish',role:0,mode:'challenge'}));assert.ok(g.failed);assert.ok(g.logs.some(l=>l.bad&&l.text.includes('三人圈')))});

test('Human movement and explicit skills can independently clear each of eight Wormhole numbers on all variants',()=>{for(let pattern=0;pattern<8;pattern++)for(let number=1;number<=8;number++){let g=makeGame({phase:'wormhole',number,pattern,mode:'guided'});run(g,Infinity,x=>{const a=x.actors[x.role];if(a.armAt!=null&&x.t>=a.armAt&&a.armCd===0)skill(x,'arm');if(a.sprintAt!=null&&x.t>=a.sprintAt&&a.sprintCd===0)skill(x,'sprint');return {point:target(a),face:lcFacing(x,a)}});assert.equal(g.passed,true,pattern+' / '+number+' '+g.logs.filter(l=>l.bad).map(l=>l.text));}});

test('Selected tank must time LB3 for Divine Judgment; early or missing LB fails',()=>{for(let lb of [null,103,113.5]){let g=makeGame({phase:'finish',role:0,mode:'guided'});run(g,Infinity,x=>{if(lb!==null&&x.t>=lb&&x.lbAt===null)skill(x,'lb');return {point:target(x.actors[0])}});assert.equal(g.passed,lb===113.5);}});

test('Six enumeration pairs, both lightning DPS, randomized status permutations and N+E saw paths',()=>{const pairs=new Set(),assignments=new Set();for(let seed=0;seed<576;seed++){const st=makeGame({phase:'stasis',pattern:seed%8,seed,mode:'demo'});assignments.add(st.actors.map(a=>a.status).join('|'));assert.equal(run(st).passed,true);const f=makeGame({phase:'finish',seed,mode:'demo'});pairs.add(f.actors.filter(a=>a.status==='人數圈').map(a=>a.role).join(','));if(seed<24){const ip=makeGame({phase:'inception',seed,pattern:seed%8,mode:'demo'});run(ip,44);assert.equal(ip.actors.filter(a=>a.status==='雷').length,2);run(ip);assert.equal(ip.passed,true)}}assert.equal(pairs.size,6);assert.equal(assignments.size,576);for(let pattern=0;pattern<4;pattern++){const g=run(makeGame({phase:'wormhole',pattern,mode:'demo'}),16.2);assert.deepEqual(g.special.saws.map(s=>s.a),[[50,6],[94,50]]);assert.equal(g.special.saws[1].b[0],6);run(g);assert.equal(g.passed,true)}});
test('A non-tethered orb contact detonates early; raidwide does not impose fictitious central stack',()=>{const g=makeGame({phase:'inception',role:4,mode:'guided'});const o=g.orbs.find(o=>o.a.i!==4);run(g,8,()=>({point:o.p}));assert.ok(g.logs.some(l=>l.bad&&l.text.includes('非連線')));const f=makeGame({phase:'finish',role:4,mode:'guided'});run(f,5,x=>({point:target(x.actors[4])}));run(f,Infinity,()=>({point:[89,50]}));assert.equal(f.passed,true);assert.ok(f.logs.some(l=>l.text.includes('J Wave')));});
test('All 70 legal four-orb role subsets have a passing route; human input clears all phase variants',()=>{const sets=new Set();for(let seed=0;seed<40320;seed++){const g=makeGame({phase:'inception',seed,pattern:seed%8,mode:'demo'}),k=g.actors.filter(a=>a.status.startsWith('綠球')).map(a=>a.role).join(',');if(sets.has(k))continue;sets.add(k);assert.equal(run(g).passed,true,k)}assert.equal(sets.size,70);for(let pattern=0;pattern<8;pattern++)for(let role=0;role<8;role++)for(const phase of ['stasis','inception','finish']){const g=makeGame({phase,role,pattern,seed:pattern*73+role,mode:'guided'});run(g,Infinity,x=>{if(x.current==='finish'&&role<2&&x.t>=113.5&&x.lbAt==null)skill(x,'lb');return {point:target(x.actors[role])}});assert.equal(g.passed,true,phase+' '+pattern+' '+role+' '+g.actors.flatMap(a=>a.issues));}});
test('Ray baiter must actually evade after lock: standing still is hit by the continuing beam',()=>{const g=makeGame({phase:'wormhole',number:1,pattern:0,mode:'guided'});let locked=null;run(g,27,x=>{const a=x.actors[x.role];if(a.armAt!=null&&x.t>=a.armAt&&a.armCd===0)skill(x,'arm');if(x.ray&&!locked)locked=[...a.p];return {point:locked||target(a)}});assert.ok(g.actors[0].issues.includes('末世宣言廣扇'));});
test('Missile Command reveals exactly two DPS marked for Enumeration before stack and carries those identities across phase transition',()=>{for(let seed=0;seed<48;seed++){const g=makeGame({phase:'full',seed,pattern:seed%8,mode:'demo'});while(!g.done&&g.current!=='wormhole')tick(g,1/60);run(g,37.2);const marked=g.enumMarks.map(a=>a.role);assert.equal(marked.length,2);assert.ok(marked.every(r=>r.startsWith('D')));assert.equal(g.stackMark,null);run(g,39.4);assert.ok(g.stackMark);assert.deepEqual(g.enumMarks.map(a=>a.role),marked);while(!g.done&&g.current==='wormhole')tick(g,1/60);assert.equal(g.current,'finish');assert.deepEqual(g.enumMarks.map(a=>a.role),marked);assert.deepEqual(g.actors.filter(a=>a.status==='人數圈').map(a=>a.role),marked);run(g,4.6);assert.equal(g.enumMarks.length,0);assert.equal(g.failed,false);}});


test('Wormhole even facing CC prevents knockback without Arm; odd inward facing is rejected',()=>{
 for(const number of [2,4,6,8]){let g=makeGame({phase:'wormhole',number,pattern:1,mode:'guided'});run(g,Infinity,x=>{const a=x.actors[x.role];if(a.sprintAt!=null&&x.t>=a.sprintAt&&a.sprintCd===0)skill(x,'sprint');return {point:target(a),face:lcFacing(x,a)}});assert.equal(g.passed,true,number+' / '+g.actors[0].issues);assert.equal(g.actors[0].armCd,0)}
 let g=makeGame({phase:'wormhole',number:1,mode:'guided'});run(g,22,x=>{const a=x.actors[0],f=lcFacing(x,a);if(a.armAt!=null&&x.t>=a.armAt&&a.armCd===0)skill(x,'arm');return {point:target(a),face:f===null?null:f+Math.PI}});assert.ok(g.actors[0].issues.includes('奇數號須面向場外引導扇形'));
});
test('Wormhole ray has five actual damage snapshots beginning at 24.0, anchored to log timeline',()=>{const g=makeGame({phase:'wormhole',mode:'demo'}),hits=g.events.filter(e=>e.name==='末世宣言連續判定');assert.equal(hits.length,5);assert.ok(Math.abs(hits[0].t-24)<1e-9);run(g);assert.equal(g.logs.filter(l=>l.text==='末世宣言連續判定').length,5);assert.equal(g.passed,true)});

test('Temporal Stasis: Prime returns to center with MT facing it north and seven on the south side',()=>{
 for(let pattern=0;pattern<8;pattern++){
  const g=makeGame({phase:'stasis',pattern,seed:pattern*31,mode:'demo'});
  assert.deepEqual(g.bosses.find(b=>b.name==='本體').p,C);
  run(g,13.1);assert.equal(g.locked,false);assert.equal(g.bosses.length,1);assert.deepEqual(g.bosses[0].p,C);
  run(g,14.1);assert.deepEqual(g.bosses[0].p,C);
  run(g,20);assert.deepEqual(g.actors[0].p,[50,32]);assert.ok(g.actors.slice(1).every(a=>a.p[1]>50));
  assert.ok(Math.abs(g.bosses[0].face+Math.PI/2)<1e-6);
  run(g,26.6);const heat=g.hazards.find(h=>h.kind==='circle');assert.deepEqual(heat.p,g.actors[0].p);assert.equal(heat.r,11);assert.equal(g.failed,false);
  run(g,29.7);const spear=g.hazards.find(h=>h.kind==='cone');assert.deepEqual(spear.a,C);assert.deepEqual(spear.b,g.actors[0].p);assert.equal(spear.half,45);assert.ok(Math.abs(spear.len-53.24)<1e-8);assert.equal(g.failed,false);
  run(g);assert.equal(g.passed,true);assert.ok(g.actors.every(a=>dist(a.p,C)<6));
  assert.deepEqual(g.events.filter(e=>e.name.startsWith('三連槍')||e.name==='神罰熱線').map(e=>e.t),[26.5,29.6,31.7,33.8]);
 }
});
test('Temporal Stasis: manual unsafe bait and party clipping both fail; rear-side positions pass',()=>{
 const drive=(role,dest,start=13)=>{
  const g=makeGame({phase:'stasis',mode:'challenge',role,pattern:1,seed:33});
  run(g,Infinity,x=>({point:x.t>=start?dest:target(x.actors[role])}));return g
 };
 let a=drive(0,[50,62]);assert.equal(a.passed,false);assert.ok(a.logs.some(l=>l.bad&&l.text.includes('坦重擊／槍擊波及')));
 a=drive(4,[51,32]);assert.equal(a.passed,false);assert.ok(a.actors[4].issues.includes('坦重擊／槍擊波及'));
 a=drive(4,[50,29],27);assert.equal(a.passed,false);assert.ok(a.actors[4].issues.includes('坦重擊／槍擊波及'));assert.ok(a.logs.some(l=>l.text==='三連槍 1'));assert.ok(a.hazards.some(h=>h.kind==='cone'));
 a=drive(4,[55,64]);assert.equal(a.passed,true);
 a=drive(4,[50,12],27);assert.equal(a.passed,false);assert.ok(a.actors[4].issues.includes('坦重擊／槍擊波及'));
 a=drive(4,[59,32]);assert.equal(a.passed,false);assert.ok(a.logs.some(l=>l.text==='神罰熱線'));assert.ok(a.hazards.some(h=>h.kind==='circle'));
});

test('Wormhole challenge displays outer-edge/moving wheel bodies only; tutorial retains optional path',()=>{
 for(const pattern of [0,1,2,3]){
  const g=makeGame({phase:'wormhole',pattern,mode:'demo'});
  run(g,16.0);assert.deepEqual(sawVisuals(g),[]);
  run(g,16.2);assert.deepEqual(sawVisuals(g).map(w=>w.p),[[50,6],[94,50]]);
  for(const mode of ['challenge','guided','demo']){
   g.mode=mode;assert.ok(sawVisuals(g).every(w=>!!w.prediction===(mode!=='challenge')));
  }
  g.mode='demo';run(g,18.5);const wheels=sawVisuals(g);
  assert.equal(wheels.length,2);assert.ok(wheels[0].p[1]>6&&wheels[1].p[0]<94);
  g.mode='challenge';assert.ok(sawVisuals(g).every(w=>w.prediction===null));
  assert.deepEqual(sawVisuals(g).map(w=>w.p),wheels.map(w=>w.p));
  g.mode='demo';run(g,20.3);assert.deepEqual(sawVisuals(g),[]);
  run(g);assert.equal(g.passed,true);
 }
});

test('Inception second Heat and Spears use the same geometry and original timing as after Stasis',()=>{
 for(let pattern=0;pattern<8;pattern++){
  const g=makeGame({phase:'inception',pattern,seed:pattern*31,mode:'demo'});
  run(g,60.5);assert.equal(g.bosses.length,1);assert.deepEqual(g.bosses[0].p,C);
  run(g,70);assert.deepEqual(g.actors[1].p,[50,32]);assert.ok(g.actors.filter(a=>a.i!==1).every(a=>a.p[1]>50));
  assert.ok(Math.abs(g.bosses[0].face+Math.PI/2)<1e-6);assert.equal(g.hazards.length,0);
  run(g,73.1);const heat=g.hazards.find(h=>h.kind==='circle');
  assert.deepEqual(heat.p,g.actors[1].p);assert.equal(heat.r,11);assert.equal(g.failed,false);
  for(const at of [78.1,80.2,82.3]){
   run(g,at+.1);const spear=g.hazards.find(h=>h.kind==='cone');
   assert.deepEqual(spear.a,C);assert.deepEqual(spear.b,g.actors[1].p);
   assert.equal(spear.half,45);assert.ok(Math.abs(spear.len-53.24)<1e-8);assert.equal(g.failed,false);
  }
  assert.deepEqual(g.events.filter(e=>e.name.startsWith('三連槍')||e.name==='神罰熱線').map(e=>e.t),[73,78.1,80.2,82.3]);
  run(g);assert.equal(g.passed,true);assert.ok(g.actors.every(a=>dist(a.p,C)<6));
 }
});

test('Inception: manual tank and party geometry rejects Heat splash and each frontal Spear; safe facing is not a fixed coordinate',()=>{
 const drive=(role,dest,start=61,pattern=0)=>{
  const g=makeGame({phase:'inception',mode:'challenge',role,pattern,seed:124});
  run(g,Infinity,x=>({point:x.t>=start&&x.t<83.2?dest:target(x.actors[role])}));return g;
 };
 // Close to ST but outside the former short cone: target-centered Heat must hit.
 let g=drive(4,[59,32]);assert.equal(g.passed,false);assert.ok(g.actors[4].issues.includes('坦重擊／槍擊波及'));assert.equal(g.logs[1].text,'神罰熱線');assert.ok(g.hazards.some(h=>h.kind==='circle'));
 // North of Prime beyond the Heat radius, but in the actual frontal Spear.
 for(const [start,expected] of [[73.1,'三連槍 1'],[78.7,'三連槍 2'],[80.8,'三連槍 3']]){
  // Last two cases approach from the safe lateral lane until the requested time.
  g=makeGame({phase:'inception',mode:'challenge',role:4,pattern:1,seed:124});
  run(g,Infinity,x=>({point:x.t>=start?[50,12]:x.t>=61?[27,35]:target(x.actors[4])}));
  assert.equal(g.passed,false);assert.ok(g.actors[4].issues.includes('坦重擊／槍擊波及'));assert.ok(g.logs.some(l=>l.text===expected));assert.ok(g.hazards.some(h=>h.kind==='cone'));
 }
 g=drive(1,[50,76]);assert.equal(g.passed,false);assert.ok(g.logs.some(l=>l.text==='三連槍 1'));assert.ok(g.hazards.some(h=>h.kind==='cone'));
 g=drive(4,[50,50]);assert.equal(g.passed,false);assert.ok(g.logs.some(l=>l.text==='三連槍 1'));
 g=drive(4,[50,50.01]);assert.equal(g.passed,true);
 g=drive(4,[55,64]);assert.equal(g.passed,true);
 g=drive(1,[30,50]);assert.equal(g.passed,true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import * as dsr from '../../public/workshop/realtime-shared/dsr.engine.generated.mjs';
import * as top from '../../public/workshop/realtime-shared/top.engine.generated.mjs';
import {adapterFor} from '../../public/workshop/realtime-shared/dsr-top.mjs';
import {visibleFrame} from '../../public/workshop/realtime-shared/arena.mjs';
import {lessonRoute} from '../../public/workshop/shared/lina-lesson-pages.mjs';
import {realtimeLesson} from '../../public/workshop/shared/realtime-lesson-2d.mjs';

test('native engines are exactly generated from existing 2D source',()=>{
 execFileSync(process.execPath,['scripts/workshop/generate-dsr-top-3d-engines.mjs','--check'],{stdio:'pipe'});
});

test('all authored phases and checkpoints initialize all roles, use same rule set and seed',()=>{
 for(const [raid,engine] of [['dsr',dsr],['top',top]])for(const variant of raid==='dsr'?['tw-pf','elemental']:['moogle'])for(const phase of engine.getPhases('42',variant)){
  const a=adapterFor(raid);
  assert.deepEqual(lessonRoute('/workshop/'+raid+'-'+phase.id+'-3d/index.html'),{raid,phase:phase.id,family:'dsr-top'});
  for(const cp of phase.checkpoints){
   const role=engine.roles[cp.index%engine.roles.length];
   const e=engine.createEngine({seed:'42',phaseId:phase.id,role,checkpoint:cp.index,variant});
   const d=e.view();
   assert.deepEqual(d.pos[role],phase.steps[cp.index].initial[role]);
   assert.equal(d.elapsed,0);assert.equal(d.index,cp.index);assert.equal(d.state,'ready');assert.equal(e.status(false).length,8);
   const v=visibleFrame(a({...d,hints:false}));assert.equal(v.radius,d.step.arenaRadius);
   assert.equal(v.square,d.step.arenaShape==='square');
   assert.equal(v.hint,null);
   const lesson=realtimeLesson({...d,raid});
   assert(lesson?.key&&lesson.body&&lesson.title);
  }
 }
});

test('DSR default and optional P7 variants keep original authored profiles',()=>{
 const get=v=>dsr.createEngine({seed:'42',phaseId:'p7',variant:v}).view().phase;
 const tw=get('tw-pf'),el=get('elemental');
 assert.notDeepEqual(tw.steps.map(s=>s.targets),el.steps.map(s=>s.targets));
 assert(tw.steps.some(s=>s.action?.label==='藍塔無敵／紅塔全減'));
 assert(!el.steps.some(s=>s.action?.label==='藍塔無敵／紅塔全減'));
});

test('DSR P5 native thunder reveal and knights happen together at 9.5 s, no future hazards',()=>{
 const e=dsr.createEngine({seed:'42',phaseId:'p5'}),adapt=adapterFor('dsr');
 e.start();
 let early,late;
 for(let i=0;i<9.6/dsr.DT;i++){
  e.tick([0,0]);
  const d=e.view();
  if(!early&&d.t>=9.4)early={status:e.status(false),view:visibleFrame(adapt({...d,hints:false}))};
  if(!late&&d.t>=9.51)late={status:e.status(false),view:visibleFrame(adapt({...d,hints:false}))};
 }
 assert.equal(early.status.filter(v=>v.includes('雷點')).length,0);
 assert.equal(late.status.filter(v=>v.includes('雷點')).length,2);
 assert.equal(early.view.props.length,3);
 assert.equal(late.view.props.filter(x=>x.label==='斧騎'||x.label==='黑魔騎士').length,2);
 assert.equal(early.view.hazards.length,0);
});

test('DSR P4 actual 120Hz input pass/fail is not altered by camera rendering',()=>{
 for(const wrong of [false,true]){
  const e=dsr.createEngine({seed:'42',phaseId:'p4'});e.start();let resolved;
  for(let i=0;i<1000&&!resolved;i++)resolved=e.tick(wrong?[0,-1]:[0,0]);
  assert.equal(resolved.index,0);
  assert.equal(resolved.involved.length>0,wrong,JSON.stringify(resolved));
 }
});

test('DSR P4.5 opening force displacement and freeze persist; original movement resumes after 1s',()=>{
 const e=dsr.createEngine({seed:'42',phaseId:'p45'});e.start();while(e.view().index===0)e.tick([0,0]);
 const before=[...e.view().pos.MT],freezeUntil=e.view().frozen.MT;
 while(e.view().elapsed<freezeUntil-.01)e.tick([0,-1]);
 assert.deepEqual(e.view().pos.MT,before);
 for(let i=0;i<20;i++)e.tick([0,-1]);
 assert(e.view().pos.MT[1]<before[1]-.05);
});

test('TOP P6 native preview appears at existing cast cue time, not early or as hidden hazard preview',()=>{
 const e=top.createEngine({seed:'42',phaseId:'p6'}),d=e.view(),p=d.phase;
 const s=p.steps.find(s=>s.name.startsWith('宇宙天箭 1')&&s.propsAt);assert(s);
 const adapt=adapterFor('top'),before=visibleFrame(adapt({...d,step:s,hints:false,t:3.99,state:'running'})),after=visibleFrame(adapt({...d,step:s,hints:false,t:4.01,state:'running'}));
 assert.equal(before.props.length,0);
 assert(after.props.length>0);assert.deepEqual(after.props.map(x=>[x.kind,x.x,x.y,x.w,x.h]),s.propsAt(d.mem,s,4.01,d.pos).map(x=>[x.kind,x.x,x.y,x.w,x.h]));
 assert(after.hazards.every(h=>s.showHazards||h.show));
});

test('challenge presentation retains actual status words but not authored advice',async()=>{
 const {nativeStatus,nativeProp}=await import('../../public/workshop/realtime-shared/dsr-top.mjs');
 assert.equal(nativeStatus('近端世界｜潛能量高漲 1 · 潛能量高漲 2・保持北面向'),'近端世界 · 潛能量高漲 2');
 assert.equal(nativeStatus('×｜故障：中｜波動砲點名'),'× · 故障：中 · 波動砲點名');
 assert.equal(nativeStatus('小電視2・左'),'小電視左');
 assert.equal(nativeStatus('Fire debuff: stop moving · Holding Tether'),'Fire debuff · Holding Tether');
 assert.equal(nativeStatus('無職 禁1｜接毒｜外組｜保持正北面向'),'—');
 assert.equal(nativeProp({label:'正北 面向'}),false);
 assert.equal(nativeProp({label:'龍衝寬軸'}),false);
 assert.equal(nativeProp({label:'青色騎士'}),true);
});

test('native Wroth displays only actual randomized flame type and Hot Wing/Tail tell, both variants',async()=>{
 const {nativeStatus,dsrChallengeCue}=await import('../../public/workshop/realtime-shared/dsr-top.mjs');
 for(const variant of ['tw-pf','elemental'])for(const seed of ['1','3']){
  const e=dsr.createEngine({seed,phaseId:'p6',variant}),d=e.view(),s=d.phase.steps.find(s=>s.name.startsWith('十字火・四散'));
  assert(s);
  const terms=Object.values(s.status).map(v=>nativeStatus(v,d,'dsr'));
  assert.equal(terms.filter(v=>v==='紫火').length,4);assert.equal(terms.filter(v=>v==='白火').length,2);assert.equal(terms.filter(v=>v==='—').length,2);
  const cue=dsrChallengeCue({...d,step:s});assert.equal(cue,seed==='1'?'Hot Tail':'Hot Wing');
  const v=visibleFrame(adapterFor('dsr')({...d,step:s,hints:false,t:1,state:'running'}));
  assert.equal(v.props.filter(p=>p.dragonTell===cue.split(' ')[1].toLowerCase()).length,1);
  assert.equal(v.hazards.length,0,'no predicted hazard region');
  // Hallowed wing pose and dive location are observable, not destination.
  for(const w of d.phase.steps.filter(s=>s.name.startsWith('神聖之翼'))){
   assert.equal(dsrChallengeCue({...d,step:w}),w.cue);
  }
 }
 const d={phase:{id:'p6'}};
 assert.equal(nativeStatus('Spread 4',d,'dsr'),'紫火');
 assert.equal(nativeStatus('Stack chain 2',d,'dsr'),'白火');
 assert.equal(nativeStatus('No debuff Ignore 2',d,'dsr'),'—');
});

test('native cast and authored fixed facing cues distinguish seeded DSR prep and TOP real statuses',async()=>{
 const {nativeStatus,dsrChallengeCue}=await import('../../public/workshop/realtime-shared/dsr-top.mjs');
 for(const variant of ['tw-pf','elemental'])for(const seed of ['1','3']){
  const d=dsr.createEngine({seed,phaseId:'p7',variant}).view();
  const cue=dsrChallengeCue(d);
  assert(cue.includes(seed==='1'?'南':'北'),cue);
  assert(cue.includes('固定情境'),cue);
 }
 for(const seed of ['1','3']){
  const d=dsr.createEngine({seed,phaseId:'p3'}).view();
  for(const s of d.phase.steps.filter(s=>s.name.startsWith('銳牙／邪尾'))){
   const cue=dsrChallengeCue({...d,step:s});assert(/銳牙／邪尾：(?:月環 → 鋼鐵|鋼鐵 → 月環)$/.test(cue),cue);
  }
 }
 assert.equal(nativeStatus('△ · 中間故障',{phase:{id:'p2'}},'top'),'△ · 中間故障');
 assert.equal(nativeStatus('Stack · Gather for stack',{phase:{id:'p3'}},'top'),'Stack');
 assert.equal(nativeStatus('分攤 · 中央站位',{phase:{id:'p3'}},'top'),'分攤');
 assert.equal(nativeStatus('分攤 · 中央站位',{phase:{id:'p2'}},'top'),'—');
});

test('source-native cues retain P7 sword colour, P2 opening swing, P1 real marker, P5 practice target proxy',async()=>{
 const {nativeStatus,dsrChallengeCue,topChallengeCue}=await import('../../public/workshop/realtime-shared/dsr-top.mjs');
 const swordColors=new Set(),swingSides=new Set(),rotations=new Set();
 for(const seed of ['1','2','3','5']){
  for(const variant of ['tw-pf','elemental']){
   let d=dsr.createEngine({seed,phaseId:'p7',variant}).view();
   for(const step of d.phase.steps.filter(s=>/^(紅刀|藍刀)；/.test(s.cue||''))){
    const native=dsrChallengeCue({...d,step});assert.equal(native,step.cue.split('；')[0]);swordColors.add(native);
   }
   d=dsr.createEngine({seed,phaseId:'p2',variant}).view();
   for(const step of d.phase.steps.filter(s=>/^(先右後左|先左後右)$/.test(s.cue||''))){
    const native=dsrChallengeCue({...d,step});assert.equal(native,step.cue==='先右後左'?'右側起手（練習讀招）':'左側起手（練習讀招）');swingSides.add(native);
   }
  }
  const d=top.createEngine({seed,phaseId:'p1'}).view();
  for(const step of d.phase.steps.filter(s=>/^(順時針|逆時針)火焰/.test(s.cue||''))){
   const native=topChallengeCue({...d,step});assert.equal(native,step.cue.startsWith('順')?'火炎放射順時針（練習讀招）':'火炎放射逆時針（練習讀招）');rotations.add(native);
  }
 }
 assert.equal(swordColors.size,2);assert.equal(swingSides.size,2);assert.equal(rotations.size,2);
 for(const [v,w] of [['紅刀；116 三座塔','紅刀'],['Blue sword; 332 towers','Blue sword']])assert.equal(dsrChallengeCue({phase:{id:'p7'},step:{cue:v}}),w);
 assert.equal(nativeStatus('Actual Heavensblaze stack marker',{phase:{id:'p1'}},'dsr'),'蒼天熾焰點名');
 assert.equal(nativeStatus('接線坦克／勿分攤',{phase:{id:'p1'}},'dsr'),'—');
 assert.equal(nativeStatus('Four fire AoEs',{phase:{id:'p5'}},'dsr'),'聖壇火光（練習點名）');
 assert.equal(nativeStatus('五連地火',{phase:{id:'p5'}},'dsr'),'蒼天火液（練習點名）');
 assert.equal(nativeStatus('近端世界 · 攻擊1 · 鎖鏈2 · 禁止1',{phase:{id:'p5'}},'top'),'近端世界');
 assert.equal(nativeStatus('Attack 1 · 個人圈',{phase:{id:'p2'}},'top'),'個人圈');
 assert.equal(nativeStatus('Bind 2 · Two-player Stack',{phase:{id:'p2'}},'top'),'分攤點名');
 assert.equal(nativeStatus('2號 · 持線 · 塔狀態已解除',{phase:{id:'p1'}},'top'),'2號 · 持線 · 塔狀態已解除');
});

test('required action windows expose actual encounter cast/event names without skill or role answer',async()=>{
 const {nativeActionEvent,dsrChallengeCue,nativeStatus}=await import('../../public/workshop/realtime-shared/dsr-top.mjs');
 for(const variant of ['tw-pf','elemental'])for(const seed of ['1','2','3']){
  for(const [module,ids] of [[dsr,['p1','p2','p3','p4','p45','p5','p6','p7']],[top,['p1','p2','p3','p4','p5','p6']]])for(const phaseId of ids){
   const d=module.createEngine({seed,phaseId,variant}).view();
   for(const step of d.phase.steps.filter(s=>s.action?.require)){
    const name=nativeActionEvent({...d,step});
    assert(name,phaseId+' '+step.name);
    assert(!/(?:LB3|LB2|無敵|換坦|治療 NPC|D[1-4]|MT|ST|H[12]|tank swap|healer|skill)/iu.test(name),name);
   }
  }
 }
 assert.equal(nativeActionEvent({step:{name:'Magic Number ① · tank LB3',action:{require:true}}}),'魔數');
 assert.equal(nativeActionEvent({step:{name:'Cosmo Memory · tank LB3',action:{require:true}}}),'宇宙記憶');
 assert.equal(nativeActionEvent({step:{name:'Spear of the Fury · destroy',action:{require:true}}}),'戰女神之槍 · Pierce');
 assert.equal(nativeActionEvent({step:{name:'Pure of Heart · heal Haurchefant',action:{require:true}}}),'純潔心靈');
 assert.equal(nativeActionEvent({step:{name:'Magic Number ① · tank LB3'}}),'');
 assert.equal(dsrChallengeCue({phase:{id:'p7'},step:{cue:'No. 1 Trinity attacks'}}),'Trinity');
 assert.equal(nativeStatus('Hit by Beyond Defense · Leave Group',{phase:{id:'p2'}},'top'),'Hit by Beyond Defense');
 const d={phase:{id:'p6'},step:{name:'Double Cauterize · opposite-element cleanse'},t:10.1};
 assert.equal(nativeStatus('Fire debuff: stop moving',d,'dsr'),'火 debuff 2 秒');
 assert.equal(nativeStatus('Ice debuff: Freeze',d,'dsr'),'冰 debuff 2 秒');
 assert.equal(nativeStatus('Fire debuff',{...d,t:12},'dsr'),'灼熱');
});

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {getPhases} from '../../src/content/raids/dsr/realtime/phases.mjs';
import {roles,resolve} from '../../src/content/raids/dsr/realtime/rules.mjs';
const names=p=>p.map(x=>x.name);
const links=(s,mem={})=>s.linksAt(mem);
test('P4 visible tethers use the initial assignment and actual contact colour, never expected strategy colour',()=>{
 for(let seed=1;seed<=32;seed++){
  const p=getPhases(seed).find(x=>x.id==='p4'),[buff,spread,initial,swap,yellow,transfer,blue]=p.steps;
  assert.equal(buff.linksAt,undefined);
  assert.equal(spread.linksAt,undefined);
  assert.equal(links(initial).length,8);
  assert.deepEqual(links(initial).filter(l=>l[2]==='#f06472').map(l=>l[1]),roles.filter(k=>initial.status[k]==='紅線'));
  const mem={eyeRed:['H1','D2','D3','D4']};
  for(const s of p.steps.slice(3)){
   assert.equal(links(s,mem).length,8,s.name);
   assert.deepEqual(links(s,mem).filter(l=>l[2]==='#f06472').map(l=>l[1]),mem.eyeRed);
   assert.ok(links(s,mem).every(l=>l[0][0]===(mem.eyeRed.includes(l[1])?11:-11)));
  }
  assert.equal(transfer.props.filter(x=>x.label.includes('黃球')).length,0);
  assert.equal(transfer.props.filter(x=>x.label.includes('藍球')).length,4);
  assert.ok(transfer.props.filter(x=>x.label.includes('藍球')).every(x=>x.r===1.1));
 }
});
test('P6 only two dragons are visible during wings and Wroth, not an extra stationary duplicate',()=>{
 for(const v of ['elemental','tw-pf'])for(let seed=1;seed<=32;seed++){
  const p=getPhases(seed,v).find(x=>x.id==='p6');
  for(const s of p.steps.filter(s=>s.name.startsWith('神聖之翼')||s.name.startsWith('十字火'))){
   const props=s.propsAt?.({},s,0)||s.props;
   assert.equal(props.filter(x=>['邪龍','聖龍'].includes(x.label)).length,2,s.name);
   assert.equal(props.filter(x=>x.label==='邪龍').length,1);
   assert.equal(props.filter(x=>x.label==='聖龍').length,1);
   assert.equal(props.filter(x=>x.label==='俯衝').length,0);
  }
 }
});
test('P5 Wrath shows actual opening marks; thunder and two knights appear together at existing 9.5s guide event, regardless of hints',()=>{
 for(const variant of ['tw-pf','elemental'])for(const seed of [1,2,3,4,5,6,7,8,1228]){
  const p=getPhases(seed,variant).find(p=>p.id==='p5'),first=p.steps.find(s=>s.name==='風槍・白龍相對北');
  assert.equal(first.sec,11.9);
  const show=t=>Object.fromEntries(roles.map(k=>[k,first.statusAt({},k,first,t)]));
  const before=show(9.499),after=show(9.5),at0=show(0);
  assert.deepEqual(at0,before);
  assert.equal(roles.filter(k=>before[k].includes('藍點')).length,1);
  assert.equal(roles.filter(k=>before[k].includes('連線')).length,2);
  assert.equal(roles.filter(k=>before[k].includes('雷點')).length,0);
  assert.equal(roles.filter(k=>after[k].includes('雷點')).length,2);
  assert.deepEqual(after,first.status);
  for(const k of roles)assert.equal(after[k].split('・').filter(x=>x!=='雷點').join('・'),at0[k]);
  assert.deepEqual(first.propsAt({},first,9.499),first.props);
  assert.equal(first.propsAt({},first,9.5).filter(p=>p.label==='斧騎'||p.label==='黑魔騎士').length,2);
  assert.equal(first.propsAt({},first,0).length,3);
  assert.ok(first.cueTeachOnly);
  for(const s of p.steps.filter(s=>s.name==='俯衝與旋風'||s.name==='阿斯卡隆之仁・揭示'||s.name.startsWith('蒼天火液')||s.name==='月環、雷光鏈與雙龍衝'||s.name==='古代地震・團傷'))assert.ok(s.cueTeachOnly,s.name);
 }
});

test('P7 Trinity challenge conceals the assigned next soaker without changing teacher cue or geometry',()=>{
 for(const variant of ['tw-pf','elemental'])for(const seed of [1,2,42,1229]){
  const p=getPhases(seed,variant).find(p=>p.id==='p7');
  const trinity=p.steps.filter(s=>s.name.startsWith('三劍一體・'));
  assert.equal(trinity.length,16);
  for(const step of trinity){
   const who=step.name.split('・')[1];
   assert.equal(step.challengeName,'三劍一體');
   assert.deepEqual(step.challengeStatus,{[who]:'—'});
   assert.deepEqual(step.status,{[who]:'本次最近接刀'});
   assert.match(step.cue,/^第 [12] 次 Trinity$/);
   assert.equal(resolve(step,structuredClone(step.targets),{}).length,0);
   const wrong=structuredClone(step.targets),other=roles.find(k=>!['MT','ST',who].includes(k));
   [wrong[who],wrong[other]]=[wrong[other],wrong[who]];
   const errors=resolve(step,wrong,{});
   assert.ok(errors.some(e=>e.who===who&&e.msg==='未接到指定普攻'));
   assert.ok(errors.some(e=>e.who===other&&e.msg==='最近接刀者錯誤'));
  }
 }
});

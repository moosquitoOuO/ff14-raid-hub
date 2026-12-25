import assert from 'node:assert/strict';
import {test} from 'node:test';
import {getPhases} from '../../src/content/raids/dsr/realtime/phases.mjs';
import {roles} from '../../src/content/raids/dsr/realtime/rules.mjs';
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

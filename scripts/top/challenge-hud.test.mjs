import test from 'node:test';
import assert from 'node:assert/strict';
import {getPhases} from '../../src/content/raids/top/realtime/phases.mjs';
import {getPhases as dsrPhases} from '../../src/content/raids/dsr/realtime/phases.mjs';
import {roles} from '../../src/content/raids/top/realtime/rules.mjs';
test('Program Loop native status tracks actual tether holders and cleared stacks without solver role',()=>{
 for(const seed of ['1','12212255','123']){
  const p=getPhases(seed)[0];
  for(const s of p.steps.slice(0,8)){
   const mem={loopOwners:['H1','D4'],loopCleared:new Set(['D3'])};
   for(const role of roles){
    const native=s.challengeStatusAt(mem,role,s);
    assert.match(native,/^[1-4]號/);
    assert.doesNotMatch(native,/踩塔|接線/);
    assert.equal(native.includes('持線'),mem.loopOwners.includes(role));
    assert.equal(native.includes('塔狀態已解除'),mem.loopCleared.has(role));
    assert.equal(s.statusAt(mem,role,s).includes('持線'),mem.loopOwners.includes(role));
   }
  }
 }
});
test('Delta native status removes only inner/outer and preserves actual stacks',()=>{
 const p=getPhases('12212255').find(p=>p.id==='p5');
 const end=p.checkpoints[1].index;
 for(const s of p.steps.slice(0,end))for(const role of roles){
  const mem={p5Stacks:{[role]:2}};
  const raw=s.statusAt(mem,role,s);
  const expected=raw.split(/[｜|]/).filter(label=>!['外組','內組'].includes(label.trim())).join('｜');
  assert.equal(s.challengeStatusAt(mem,role,s),expected);
  assert.match(expected,/潛能量高漲 2/);
 }
});
test('DSR pre-cast assigned movement stays in coaching fields only, preserving later actual cue data',()=>{
 for(const variant of ['tw-pf','elemental']){
  const p=dsrPhases('12212255',variant).find(p=>p.id==='p7');
  const setup=p.steps.filter(s=>s.cueTeachOnly);
  assert.ok(setup.length>=3);
  for(const s of setup){
   assert.match(s.cue,/讀條前/);
   assert.deepEqual(Object.values(s.challengeStatus),['—']);
  }
  assert.ok(p.steps.some(s=>!s.cueTeachOnly&&/^[紅藍]刀/.test(s.cue||'')));
 }
});

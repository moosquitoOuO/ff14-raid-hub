import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getPhases} from '../src/content/raids/fru/realtime/phases.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const guide='src/content/raids/tea/p3-inception/guide/tea-p3-guide.md';
test('Wormhole fixed 3/4 wait for teammate soaks; wrong action is stepping into another circle',()=>{
 for(const [path,wait,wrong,rule,order] of [
  [guide,'等隊友完成第三次懺悔判定，再回中','誤踩別人的懺悔圈','3、4 號不踩懺悔圈','左 5 → 7 → 1；右 6 → 8 → 2'],
  ['locales/en/markdown/'+guide,'regroup after teammates’ third Repentance soak resolves','stealing someone else’s Repentance soak','Numbers 3 and 4 do not soak Repentance','West 5 → 7 → 1; east 6 → 8 → 2'],
 ]){
  const s=read(path);
  for(const n of [3,4]){const row=s.split('\n').find(l=>l.startsWith('| **'+n+'** |'));assert.ok(row);const [,number,route,mistake]=row.split('|');assert.ok(route.includes(wait));assert.ok(mistake.includes(wrong));assert.equal(number.trim(),'**'+n+'**');}
  assert.ok(s.includes(rule)&&s.includes(order));
 }
});
test('Quickmarch shows eight distinct movement paths, each terminating in its own arrow',()=>{
 const s=read('src/content/raids/ucob/guide/images/quickmarch.svg');
 const group=s.match(/<g[^>]+marker-end="url\(#a\)"[^>]*>(.*?)<\/g>/s)?.[1]??'';
 const paths=[...group.matchAll(/<path d="([^"]+)"\s*\/>/g)].map(m=>m[1]);
 assert.deepEqual(paths,['M83 147v-28','M57 190h35','M57 250h35','M83 295v28','M317 147v-28','M343 190h-35','M343 250h-35','M317 295v28']);
});
test('all Ult. Relativity countdown steps keep solution cues teaching-only but retain actual debuff status',()=>{
 for(const seed of [1,17,42]) {
  const p=getPhases(seed).find(p=>p.id==='p3');
  assert.ok(p.steps[0].cueTeachOnly);
  for(const step of p.steps.slice(1,30)){
   assert.equal(step.cueTeachOnly,true,step.name);assert.equal(step.cueLive,'',step.name);
   assert.ok(step.cue&&step.status&&Object.keys(step.status).length===8&&step.statusAt,step.name);
  }
 }
});
test('Heavyweight teaches only the relevant cue and avoids asserting unspawned yellow circles',()=>{
 const rows=JSON.parse(read('public/workshop/shared/lesson-details/heavyweight.json'));
 const m9=rows.find(r=>r.id==='m9-half'),m12=rows.find(r=>r.id==='m12a-act3');
 assert.match(m9.tc.observe,/王偏.*第一刀靠王那側安全.*判定後再穿/);
 assert.match(m9.en.observe,/boss is offset.*safe for the first slash.*after it resolves/);
 assert.match(m9.tc.why,/未強化的基本半場刀/);
 assert.match(m9.en.why,/basic, unenhanced/);
 assert.match(m12.tc.observe,/還沒出現.*看到黃圈後.*左上有圈.*十字.*左上沒有圈.*斜角.*箭頭固定/);
 assert.match(m12.en.observe,/before the yellow circle tell appears.*Once it appears.*upper left means cardinal.*no circle.*intercardinal.*arrows are fixed/);
});
test('all Heavyweight packets expose valid waymarks; split uses the exact M10 preset, not pair roles',async()=>{
 const {getPhases}=await import('../src/content/raids/m9s/realtime/phases.mjs');
 const expected=[['A',-.124,-12.909],['B',12.856,-.067],['C',.063,12.974],['D',-12.643,.129],['1',-12.58,-12.865],['2',12.643,-13.188],['3',12.526,12.907],['4',-12.647,12.888]];
 for(const seed of ['early8',1,17,42,20261228]){
  const phases=getPhases(seed);assert.equal(phases.length,26);
  for(const p of phases){assert.ok(Array.isArray(p.waymarks),p.id);assert.equal(p.waymarks.length,8,p.id);assert.ok(p.waymarks.every(m=>m.length===3&&typeof m[0]==='string'&&m.slice(1).every(Number.isFinite)),p.id);assert.ok(p.steps.length&&p.start&&p.checkpoints.length,p.id);if(p.id.startsWith('m10-'))assert.deepEqual(p.waymarks,expected,p.id);}
  const split=phases.find(p=>p.id==='m10-split');assert.equal(split.steps.length,4);assert.deepEqual(split.steps[3].checks.map(c=>c.roles),[['MT','D3'],['ST','D4'],['H1','D1'],['H2','D2']]);
 }
});

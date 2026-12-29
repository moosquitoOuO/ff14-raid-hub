import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {getPhases as dsr} from '../../src/content/raids/dsr/realtime/phases.mjs';
import {getPhases as top} from '../../src/content/raids/top/realtime/phases.mjs';
import {selectLesson} from '../../public/workshop/shared/lina-lesson-pages.mjs';
import {realtimeLesson} from '../../public/workshop/shared/realtime-lesson-2d.mjs';
const rows=JSON.parse(fs.readFileSync(new URL('../../public/workshop/shared/lesson-details/dsr-top.json',import.meta.url)));
test('every DSR and TOP authored step resolves its TC lesson in seeded variants',()=>{
 let seen=new Set(),checked=0;
 for(const [raid,fn,variants] of [['dsr',dsr,['elemental','tw-pf']],['top',top,['elemental']]])for(const variant of variants)for(const seed of [1,3,5,7,11,15])for(const phase of fn(seed,variant)){
  for(const step of phase.steps){const row=selectLesson(rows,{raid,phase:phase.id,variant},'tc',step.name);assert.ok(row,raid+' '+variant+' '+seed+' '+phase.id+' '+step.name);seen.add(row.id);checked++;}
 }
 assert.equal(seen.size,111);assert.ok(checked>1000);
});
const roles=['MT','ST','H1','H2','D1','D2','D3','D4'];
const mk=(raid,phase,p,{actual=[0,0],...opts}={})=>realtimeLesson({raid,phase:{id:phase},step:{name:'fixture',targets:Object.fromEntries(roles.map(r=>[r,p])),...opts},pos:Object.fromEntries(roles.map(r=>[r,actual])),hero:'MT',mem:{}});
test('marker explanation uses actual DSR P1 layout and normal TOP/cardinal marks, never invents a marker for an oblique target',()=>{
 assert.match(mk('dsr','p1',[-5,-8.5]).body,/靠近 A 標/);
 assert.match(mk('dsr','p1',[5,-8.5]).body,/靠近 1 標/);
 assert.match(mk('dsr','p6',[0,-17]).body,/A 標朝場邊/);
 assert.match(mk('top','p2',[0,-8]).body,/A 標朝場中央/);
 assert.doesNotMatch(mk('top','p2',[10,-4]).body,/練習提示點在/);
 assert.match(mk('top','p2',[0,-8],{actual:[0,-8]}).body,/已在青色提示點附近/);
});
test('locked or sliding actor never gets misleading move or marker instruction',()=>{
 const body=mk('dsr','p6',[0,-17],{lockAt:{MT:0}}).body;
 assert.match(body,/目前不能移動/);assert.doesNotMatch(body,/練習提示點|前往/);
});
test('critical variant and cue ordering lessons include explicit role maps and retain nonuniversal strategy warning',()=>{
 const text=id=>rows.find(r=>r.id===id).tc.why;
 assert.match(text('dsr-p6-6'),/繁中固定：H1 正北、H2 正南.*5-1：D3 南邊/);
 assert.match(text('dsr-p7-towers-116-2'),/ST 到王右前紅塔全減，MT 到王背後藍塔開無敵.*不是所有野團通用/);
 assert.match(text('dsr-p7-towers-116-3'),/MT 到王右前紅塔全減，ST 到王背後藍塔開無敵.*不是所有野團通用/);
 assert.match(text('top-p2-4'),/以眼睛為北.*三男為新北/);
 assert.match(text('top-p1-0'),/H1＞MT＞ST＞D1＞D2＞D3＞D4＞H2/);
 assert.match(text('top-p5-5'),/雙點組左組上北下南、右組上西下東/);
});

test('P7 facing checkpoints select specific bilingual reasons, not late enrage during opening or earlier casts',()=>{
 const expectations={
  'dsr-p7-0':['背後的第一發地火','first rear exaflare'],
  'dsr-p7-pre-towers':['三座塔會依王','three towers are placed relative'],
  'dsr-p7-pre-giga':['隕石出現後','Once the meteors appear'],
  'dsr-p7-pre-enrage':['不用換坦','Do not swap tanks']
 };
 for(const [id,[tc,en]] of Object.entries(expectations)){
  const expected=rows.find(r=>r.id===id);
  for(const [locale,needle] of [['tc',tc],['en',en]])for(const title of expected.match[locale]){
   const selected=selectLesson(rows,{raid:'dsr',phase:'p7',variant:'tw-pf'},locale,'MT · '+title);
   assert.equal(selected.id,id);assert(selected[locale].why.includes(needle));
   if(id!=='dsr-p7-pre-enrage')assert.doesNotMatch(selected[locale].why,/時間切|enrage/i);
  }
 }
});
test('P7 tower lesson chooses only current round strategy and diagram in both languages',()=>{
 const base=rows.find(r=>r.id==='dsr-p7-3');
 for(const locale of ['tc','en'])for(const variant of ['elemental','tw-pf'])for(const title of base.match[locale]){
  const round=+title.match(/ ([123])(?:・| ·)/)[1];
  const row=selectLesson(rows,{raid:'dsr',phase:'p7',variant},locale,'ST · '+title);
  const is116=variant==='tw-pf'&&round>1;
  assert.equal(row.id,is116?'dsr-p7-towers-116-'+round:'dsr-p7-3');
  assert.equal(row.diagrams.length,1);
  assert.match(row.diagrams[0].path,is116?/p7-116\.svg$/:/p7-towers\.svg$/);
  if(is116)assert.match(row[locale].why,round===2?/ST.*MT/:/MT.*ST/);
 }
});
test('Q action windows use display precision only, preserving the authoritative number',()=>{
 const window=8.6-6.7,action={roles:['MT'],label:'挑釁換坦',window};
 const result=mk('dsr','p7',[0,-8],{action});
 assert.match(result.body,/距判定 1\.9 秒內/);
 assert.equal(action.window,1.8999999999999995);
});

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
  for(const step of phase.steps){const row=selectLesson(rows,{raid,phase:phase.id},'tc',step.name);assert.ok(row,raid+' '+variant+' '+seed+' '+phase.id+' '+step.name);seen.add(row.id);checked++;}
 }
 assert.equal(seen.size,106);assert.ok(checked>1000);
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
 assert.match(text('dsr-p7-3'),/第二輪 ST 右前全減、MT 後塔無敵.*第三輪反過來.*不是所有野團通用/);
 assert.match(text('top-p2-4'),/以眼睛為北.*三男為新北/);
 assert.match(text('top-p1-0'),/H1＞MT＞ST＞D1＞D2＞D3＞D4＞H2/);
 assert.match(text('top-p5-5'),/雙點組左組上北下南、右組上西下東/);
});

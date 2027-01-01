import assert from 'node:assert/strict';
import test from 'node:test';
import {lessonRoute,selectLesson} from '../../public/workshop/shared/lina-lesson-pages.mjs';
test('paths preserve raid identity, including UWU route aliases and EN subdirectory',()=>{
 for(const [path,phase,raid,id] of [
 ['/ff14-raid-hub/en/sims/tea/p15-1211/tea-1211-simulator.html','','tea','p15'],
 ['/en/workshop/uwu-p4-3d/index.html','','uwu','p4a'],
 ['/sims/uwu/p5-ultima-late/index.html','','uwu','p4b'],
 ['/workshop/fru-p25-3d/index.html','','fru','p25'],
 ['/sims/m8s/index.html','p7','m8s','p7'],
 ['/workshop/tea1211-3d/index.html','','tea','p15'],
 ['/sims/dsr/index.html','p45','dsr','p45']
 ])assert.deepEqual([lessonRoute(path,phase)?.raid,lessonRoute(path,phase)?.phase],[raid,id]);
 assert.equal(lessonRoute('/'),null);
 assert.equal(lessonRoute('/workshop/tea1211-multiplayer/index.html'),null);
});
test('specific matching precedes phase fallback and never crosses raid, phase, or locale',()=>{
 const make=(id,tc,en,phase='p2',raid='tea')=>({id,raid,phase,match:{tc,en},source:'fixture',tc:{observe:'測試',why:'測試'},en:{observe:'Test',why:'Test'}});
 const rows=[make('wrong',['飛輪'],['wheel'],'p1'),make('specific',['飛輪'],['wheel']),make('fallback',[],[])];
 const route=lessonRoute('/workshop/tea-p2-3d/index.html');
 assert.equal(selectLesson(rows,route,'tc','第 2 段｜飛輪').id,'specific');
 assert.equal(selectLesson(rows,route,'en','WHEEL').id,'specific');
 assert.equal(selectLesson([make('body',['原因'],['reason']),...rows],route,'en',['Wheel','reason']).id,'specific');
 assert.equal(selectLesson(rows,route,'en','飛輪').id,'fallback');
 assert.equal(selectLesson(rows.slice(0,2),route,'en','wrong'),null);
 assert.equal(selectLesson(rows,lessonRoute('/workshop/fru-p2-3d/index.html'),'en','wheel'),null);
 assert.equal(selectLesson([{...rows[1],source:''}],route,'en','wheel'),null);
 assert.equal(selectLesson(null,route,'en','wheel'),null);
});

import fs from 'node:fs';
test('all 47 existing 2D phase routes have bilingual source-backed catalog entries',()=>{
 const files=['tea-uwu','fru','dsr-top','mmw'].map(name=>new URL('../../public/workshop/shared/lesson-details/'+name+'.json',import.meta.url));
 const rows=files.flatMap(file=>JSON.parse(fs.readFileSync(file,'utf8')));
 const phases={tea:['p1','p15','p2','p3','p4'],uwu:['p2','p3','p4a','p4b'],fru:['p1','p2','p25','p3','p4','p5'],dsr:['p1','p2','p3','p4','p45','p5','p6','p7'],top:['p1','p2','p3','p4','p5','p6'],m5s:['p1','p2','p3'],m6s:['p1','p2','p3','p4','p5'],m7s:['p1','p2','p3'],m8s:['p1','p2','p3','p4','p5','p6','p7']};
 const expected=Object.entries(phases).flatMap(([raid,ids])=>ids.map(phase=>raid+':'+phase));
 assert.equal(expected.length,47);
 const identities=new Set();
 for(const row of rows){
  const phase=row.raid+':'+row.phase,id=phase+':'+row.id;
  assert(expected.includes(phase),phase);assert(!identities.has(id),id);identities.add(id);
  assert(typeof row.source==='string'&&row.source.trim(),id+' source');
  for(const lang of ['tc','en']){
   assert(Array.isArray(row.match[lang])&&row.match[lang].every(x=>typeof x==='string'&&x.trim()),id+' match '+lang);
   assert(row[lang].observe.trim()&&row[lang].why.trim(),id+' copy '+lang);
  }
 }
 assert.deepEqual([...new Set(rows.map(r=>r.raid+':'+r.phase))].sort(),expected.sort());
});

test('P2 opening title matches the original bilingual illustrated catalog independently of action prose',()=>{
 const rows=JSON.parse(fs.readFileSync(new URL('../../public/workshop/shared/lesson-details/tea-uwu.json',import.meta.url),'utf8'));
 for(const path of ['/sims/tea/p2-sep/index.html','/workshop/tea-p2-3d/index.html']){
  const route=lessonRoute(path);
  assert.equal(selectLesson(rows,route,'tc','開場八方站位')?.id,'tea-p2-open');
  const en=selectLesson(rows,route,'en','Opening Clock Spots');
  assert.equal(en?.id,'tea-p2-open');assert.ok(en.diagrams?.length>0);
 }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {lessonRoute,selectLesson,lessonDiagrams,buildLessonSequence} from '../../public/workshop/shared/lina-lesson-pages.mjs';

const rows=JSON.parse(fs.readFileSync(new URL('../../public/workshop/shared/lesson-details/ucob.json',import.meta.url),'utf8'));
const route=lessonRoute('/ff14-raid-hub/workshop/ucob-p3-3d/index.html','p3');
const opening='ucob-quickmarch-opening';

test('New Minto H3 Quickmarch opener maps to a specific bilingual lesson and canonical diagram',()=>{
 for(const [locale,identity] of [['tc','進軍・三王俯衝'],['tc','進軍的三重奏'],['en','Quickmarch · Three dives'],['en','Quickmarch Trio']]){
  const r=selectLesson(rows,route,locale,[identity,'p3:0']);
  assert.equal(r?.id,opening);
  const sequence=buildLessonSequence(r,locale,identity);
  assert.equal(sequence[0].kind,'observe');
  assert.ok(sequence.some(page=>page.kind==='why'));
  assert.ok(sequence.some(page=>page.kind==='diagram'));
  assert.equal(sequence.at(-1).kind,'action');
  const url=lessonDiagrams(r,locale,'https://example.test/ff14-raid-hub/'+(locale==='en'?'en/':'')+'workshop/shared/lina-lesson-pages.mjs')[0].url;
  assert.ok(url.endsWith('/guides/ucob/images/quickmarch.svg'));
  assert.equal(fs.existsSync(new URL('../../src/content/raids/ucob/guide/images/quickmarch.svg',import.meta.url)),true);
 }
});

test('Opening lesson describes actual cast and fixed macro without stealing later decisions',()=>{
 const r=selectLesson(rows,route,'tc','進軍・三王俯衝');
 assert.match(r.tc.observe,/H1、MT、ST、H2/);
 assert.match(r.tc.observe,/D1、D2、D3、H3/);
 assert.match(r.tc.why,/讀條完成/);
 assert.match(r.tc.why,/H2／H3 向南/);
 assert.match(r.en.why,/cast completes/);
 assert.match(r.en.why,/H2\/H3 south/);
 for(const [locale,identity] of [['tc','進軍・旋風與散開'],['tc','進軍・地面核爆'],['tc','黑炎'],['tc','進軍・三補地震'],['en','Quickmarch · Twisters and spread'],['en','Blackfire'],['en','Quickmarch · Megaflare stack']]){
  assert.notEqual(selectLesson(rows,route,locale,identity)?.id,opening);
 }
 assert.notEqual(selectLesson(rows,lessonRoute('/workshop/ucob-p2-3d/index.html'),'tc','進軍・三王俯衝')?.id,opening);
});

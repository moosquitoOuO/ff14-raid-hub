import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {buildLessonSequence,splitLessonSpeech,spokenObservation,lessonDiagrams} from '../../public/workshop/shared/lina-lesson-pages.mjs';
const dir=new URL('../../public/workshop/shared/lesson-details/',import.meta.url);
test('complete sentences preserve original words, punctuation, and conditional relationships',()=>{
 const text='D1，你看！先看王的面向。\n如果是火，和自己的搭檔兩人靠在一起分傷。如果是雷，每個人都有自己的傷害圈，要互相離遠。';
 const parts=splitLessonSpeech(text,'tc');assert.equal(parts.length,3);assert.equal(parts.join(''),text);
 assert.match(parts[1],/^如果是火，/);assert.match(parts[2],/^如果是雷，/);
 assert.deepEqual(splitLessonSpeech('你看你身上！有水弱標識欸，這次不能再吃水分攤。','tc'),['你看你身上！有水弱標識欸，這次不能再吃水分攤。']);
 const sample={raid:'fru',phase:'p1',tc:{observe:'你看，八個人都在王的周圍。王會朝每個人現在站的方向攻擊。',why:'先想像時鐘。'},match:{tc:['暴風破']}};
 const actual=buildLessonSequence(sample,'tc','D1 · 暴風破・第一輪扇形','');assert.match(actual[0].text,/^D1，現在我們來看暴風破的第一輪扇形。\n你看，八個人都在王的周圍。/);
 assert.deepEqual(splitLessonSpeech('This is a sentence. Keep the original English.','en'),['This is a sentence. Keep the original English.']);
});
test('every actual catalog record preserves content, one image per page, and only one final action',()=>{
 let records=0,images=0;
 for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.json'))){
  for(const record of JSON.parse(fs.readFileSync(new URL(file,dir))))for(const locale of ['tc','en']){
   const title='D1 · test',voiceLine='',sequence=buildLessonSequence(record,locale,title,voiceLine);
   assert.equal(sequence.filter(p=>p.kind==='observe').map(p=>p.text).join(''),spokenObservation(title,voiceLine,record[locale].observe,locale));
   assert.equal(sequence.filter(p=>p.kind==='why').map(p=>p.text).join(''),record[locale].why);
   assert.equal(sequence.filter(p=>p.kind==='action').length,1);assert.equal(sequence.at(-1).kind,'action');
   if(locale==='tc')assert(sequence.filter(p=>p.text).slice(1).every(p=>p.text.trim().length<=70),record.id);
   const diagrams=lessonDiagrams(record,locale);assert.deepEqual(sequence.filter(p=>p.kind==='diagram').map(p=>p.diagram),diagrams);
   assert(sequence.every(p=>p.kind!=='diagram'||(!p.text&&!!p.diagram.url)));
   records++;images+=diagrams.length;
  }
 }
 assert(records>800&&images>100);console.log({records,images});
});

test('long generated titles still contain a substantive first observation, never a metadata-only page',()=>{
 const rows=JSON.parse(fs.readFileSync(new URL('dsr-top.json',dir)));
 for(const [id,title,cue] of [
  ['dsr-p3-1','銳牙／邪尾：月環 → 鋼鐵（第一擊）','讀這次技能順序'],
  ['top-p4-0','第1輪・八方波動砲（引導）','王的波動砲會對你們八個人'],
 ]){
  const record=rows.find(r=>r.id===id),sequence=buildLessonSequence(record,'tc',title,'');
  assert(sequence[0].text.includes(title));assert(sequence[0].text.includes(cue));
  assert.equal(sequence.filter(p=>p.kind==='observe').map(p=>p.text).join(''),spokenObservation(title,'',record.tc.observe,'tc'));
 }
 const record=rows.find(r=>r.id==='dsr-p3-1'),title='D1 · 銳牙／邪尾：月環 → 鋼鐵（第一擊）',live='你看你身上！有水弱標識欸，這次不能再吃水分攤。';
 const seq=buildLessonSequence(record,'tc',title,live);assert(seq[0].text.includes(live));
 assert.equal(seq.filter(p=>p.kind==='observe').map(p=>p.text).join(''),spokenObservation(title,live,record.tc.observe,'tc'));
 const authored={...record,tc:{...record.tc,observe:'現在來看王。\n下一個獨立提示。'}};
 assert.equal(buildLessonSequence(authored,'tc','下一個站位','')[0].text,'現在來看王。\n');
});

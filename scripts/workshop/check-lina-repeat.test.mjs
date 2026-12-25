import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {createLessonHistory,buildLessonSequence,liveLessonLine} from '../../public/workshop/shared/lina-lesson-pages.mjs';
const dir=new URL('../../public/workshop/shared/lesson-details/',import.meta.url);
const records=fs.readdirSync(dir).filter(f=>f.endsWith('.json')).flatMap(f=>JSON.parse(fs.readFileSync(new URL(f,dir))));
test('read history is per root record/locale/phase; all 459 records across both languages are first full, then action only, reset full',()=>{
 const h=createLessonHistory();
 for(const locale of ['tc','en'])for(const record of records){
  const args=[record,locale,'D1 · first decision','',null];
  const first=h.sequence(...args);
  assert.deepEqual(first,buildLessonSequence(...args.slice(0,4)),record.id);
  assert.deepEqual(h.sequence(...args),first,'not seen before completed '+record.id);
  h.complete(record,locale,'',null);
  const repeat=h.sequence(record,locale,'D1 · later decision','',null);
  assert.deepEqual(repeat.map(p=>p.kind),['action'],record.id);
 }
 h.reset();
 for(const record of records)assert(h.sequence(record,'tc','new attempt','',null).length>1,record.id);
});
test('new visible status or round remains, even after the general explanation is read',()=>{
 const record=records.find(r=>r.id==='tea-p2-water2'),locale='tc',route={raid:'tea',phase:'p2'};
 const h=createLessonHistory(); const context={kind:'tea-p2-vuln',stage:6,water:true,lightning:false};
 const line=liveLessonLine(route,locale,context);
 h.complete(record,locale,'',null);
 assert.deepEqual(h.sequence(record,locale,'new role decision',line,context).map(p=>p.kind),['observe','action']);
 h.complete(record,locale,line,context);
 assert.equal(h.sequence(record,locale,'same visible status',line,context).length,1);
 const next={...context,stage:9};
 assert.equal(h.sequence(record,locale,'same status new round',line,next)[0].text,line);
 const lightning={...context,water:false,lightning:true};
 const newLine=liveLessonLine(route,locale,lightning);
 assert.equal(h.sequence(record,locale,'changed status',newLine,lightning)[0].text,newLine);
 assert.equal(h.sequence(record,locale,'no visible status','',null).length,1);
});
test('same dice reminder is not endlessly repeated; newly visible numbering stays intact',()=>{
 const record=records.find(r=>r.id.includes('worm')&&r.raid==='tea'),locale='tc';
 assert(record);const h=createLessonHistory(),ctx={kind:'tea-p3-dice',number:4};
 const line=liveLessonLine({raid:'tea',phase:'p3'},locale,ctx);
 h.complete(record,locale,'',null);
 assert.match(h.sequence(record,locale,'dice shown',line,ctx)[0].text,/4 號/);
 h.complete(record,locale,line,ctx);
 assert.equal(h.sequence(record,locale,'same dice',line,ctx).length,1);
 const other={...ctx,number:7},otherLine=liveLessonLine({raid:'tea',phase:'p3'},locale,other);
 assert.match(h.sequence(record,locale,'new dice',otherLine,other)[0].text,/7 號/);
});

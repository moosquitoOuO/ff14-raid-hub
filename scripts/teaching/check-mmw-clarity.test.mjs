import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {lessonBody,travelHint,roleReason} from '../../src/content/raids/m5s/realtime/coach.mjs';
import {getPhases} from '../../public/sims/m8s/phases.mjs';
import {applyLiterals} from '../i18n/tokens.mjs';
import {dictionary} from '../i18n/dictionaries.mjs';
test('MMW teaching describes the current visible waypoint direction and distance',()=>{
 assert.equal(travelHint([0,0],[3,-4]),'青色提示點在你現在位置的東北方，約 5 碼。先看沿途有沒有已出現的攻擊，再往該處移動；到位後確認分工。');
 assert.match(travelHint([0,0],[-2,2],true),/西南方，約 2.8 碼。沿可走的路線/);
 assert.equal(travelHint([0,0],[.1,0]),'你已接近建議站位。');
 assert.equal(travelHint([0,0],null),'');
 assert.equal(travelHint(null,[2,2]),'');
 const base={step:{name:'測試'},hero:'MT',at:[1,1],target:[3,1]};
 assert.match(lessonBody({...base,route:true}),/東方，約 2 碼。沿可走的路線/);
 assert.doesNotMatch(lessonBody({...base,held:true}),/青色/);
});
const otherPair={kind:'pair',roles:['H1'],target:'D3'},ownPair={kind:'pair',roles:['D2'],target:'ST'};
const twoPair={checks:[otherPair,ownPair]};
test('Own stack or pair takes precedence over other groups without contradictory exclusions',()=>{
 const p4=getPhases('82117').find(p=>p.id==='p4');
 const steps=p4.steps.filter(s=>s.name==='大地槌・四四分攤');
 assert.ok(steps.length>0);
 for(const step of steps){
  assert.equal(roleReason(step,'D2'),'你的分組：ST / D2 / D4 / H2。留在指定區域，讓正確人數分攤。\n只跟自己的組分攤，不要混入其他組。');
 }
 assert.equal(roleReason(twoPair,'D2'),'與 ST 合併，別波及其他組。');
 assert.equal(roleReason(twoPair,'ST'),'與 D2 合併，別波及其他組。');
 assert.equal(roleReason(twoPair,'MT'),'這組配對不是你；不要靠近正在結算的配對。');
 assert.equal(roleReason({checks:[{kind:'stack',roles:['ST','D2'],target:'ST'},otherPair]},'D2'),'你的分組：ST / D2。留在指定區域，讓正確人數分攤。\n只跟自己的組分攤，不要混入其他組。');
});
test('English locale has complete translations and original action wording',async()=>{
 const path='src/content/raids/m5s/realtime/coach.mjs';
 const out=applyLiterals(fs.readFileSync(path,'utf8'),path,dictionary(path),{strict:false});
 assert.deepEqual(out.missing,[]);
 const mod=await import('data:text/javascript;base64,'+Buffer.from(out.source).toString('base64'));
 const prior=Object.getOwnPropertyDescriptor(globalThis,'location');
 try{
  Object.defineProperty(globalThis,'location',{value:{pathname:'/ff14-raid-hub/en/sims/m8s/index.html'},configurable:true});
  assert.equal(mod.travelHint([0,0],[3,-4]),'Move toward the cyan marker, then confirm your assignment.');
  assert.equal(mod.travelHint([0,0],[3,-4],true),'');
  assert.equal(mod.travelHint([0,0],[.1,0]),'You are close to the suggested position.');
  assert.equal(mod.roleReason(twoPair,'D2'),'Join ST for the pair stack without hitting other groups.');
  const checks=[{kind:'islandStack',roles:['MT','H1'],target:'H1'},{kind:'islandStack',roles:['ST','D2'],target:'ST'}];
  assert.equal(mod.roleReason({checks},'D2'),'Your group: ST / D2。Stay in the assigned area so the right number of players share damage.\nStack with your own group only; keep clear of the others.');
 }finally{if(prior)Object.defineProperty(globalThis,'location',prior);else delete globalThis.location;}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {drawBloomCues} from '../../src/content/raids/m7s/realtime/bloom-cues.mjs';
import {resolve,roles} from '../../src/content/raids/m7s/realtime/rules.mjs';
test('normal flower telegraph paints actual star bodies without long prediction lines; hints preserve shapes and beam still resolves',()=>{
 const pos=Object.fromEntries(roles.map((k,i)=>[k,[i*5-17.5,10]])),mem={};
 pos.MT=[0,0];pos.ST=[0,9];resolve({bloom:['MT']},pos,mem);
 const make=()=>{const calls=[],ctx=new Proxy({}, {get(_,k){return (...args)=>calls.push([k,...args]);},set(){return true;}});return {ctx,calls};};
 const normal=make(),normalShapes=[];drawBloomCues(normal.ctx,mem,false,h=>normalShapes.push(h));assert.equal(normalShapes.length,0);
 assert.deepEqual(normal.calls.filter(c=>c[0]==='translate'),[['translate',0,0]]);assert.equal(normal.calls.filter(c=>c[0]==='lineTo').length,15);
 const hints=make(),hintShapes=[];drawBloomCues(hints.ctx,mem,true,h=>hintShapes.push(h));assert.equal(hintShapes.length,4);assert.ok(hintShapes.every(h=>h.w===116&&h.h===4));
 const failures=resolve({bloomBlast:true},pos,mem);assert.ok(failures.some(f=>f.who==='ST'&&f.msg.includes('冰花')));assert.equal(mem.resolvedShapes.length,4);
 const after=make();drawBloomCues(after.ctx,mem,false,()=>assert.fail('resolved flower should not retain prediction'));assert.equal(after.calls.length,0);
});

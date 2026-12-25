import test from 'node:test';
import assert from 'node:assert/strict';
import {waymarks,m7PhysicalPoint} from '../../src/content/raids/m5s/realtime/waymarks.mjs';
import {getPhases} from '../../src/content/raids/m7s/realtime/phases.mjs';

test('MMW preset axes and diagonal positions independently checked against published map diagrams and UISAVE.DAT',()=>{
 const asMap=(raid,p)=>Object.fromEntries(waymarks(raid,p).map(([m,x,y])=>[m,[x,y]]));
 assert.deepEqual(asMap('m5s','p1'),{A:[0,-10],B:[10,0],C:[0,10],D:[-10,0],1:[-12.5,-12.5],2:[12.5,-12.5],3:[12.5,12.5],4:[-12.5,12.5]});
 assert.deepEqual(asMap('m6s','p4'),{A:[0,-10],B:[10,0],C:[0,10],D:[-10,0],1:[-10,-10],2:[10,-10],3:[10,10],4:[-10,10]});
 assert.deepEqual(asMap('m7s','p1'),{});
 assert.deepEqual(asMap('m7s','p2'),{B:[3.4,-3.4],D:[-3.401,3.399]});
 assert.deepEqual(asMap('m7s','p3'),{A:[0,-10],C:[0,10],1:[-10,-10],2:[10,-10],3:[10,10],4:[-10,10]});
 assert.deepEqual(asMap('m8s','p3'),{A:[0,-8.5],B:[8.5,0],C:[0,8.5],D:[-8.5,0],1:[-6,-6],2:[6,-6],3:[6,6],4:[-6,6]});
 for(const p of ['p4','p5','p6','p7'])assert.deepEqual(asMap('m8s',p),{});
 // The engine's canonical diagram orientation is reflected in X, and inputs
 // use the same involution. B is visibly east/north (not west/north).
 assert.deepEqual(m7PhysicalPoint('p2',[-3.4,-3.4]),[3.4,-3.4]);
 assert.deepEqual(m7PhysicalPoint('p2',m7PhysicalPoint('p2',[1,0])),[1,0]);
 assert.deepEqual(m7PhysicalPoint('p3',[-3.4,-3.4]),[-3.4,-3.4]);
});
test('MMW fixed-field second dual-weapon flowers target each actual waymark for both TN/DPS patterns',()=>{
 const want={MT:[-10,-10],D3:[-10,-10],ST:[10,-10],D4:[10,-10],H1:[-10,10],D1:[-10,10],H2:[10,10],D2:[10,10]};
 for(const seed of ['1','2','1224','6851']){
  const p=getPhases(seed).find(p=>p.id==='p3');
  const flowers=p.steps.filter(s=>s.name.includes('被點的四人分開放冰花'));
  assert.equal(flowers.length,2);
  const seen=new Set();for(const s of flowers)for(const k of s.marks){seen.add(k);assert.deepEqual(s.targets[k],want[k],seed+'/'+k);}
  assert.equal(seen.size,8);
 }
});

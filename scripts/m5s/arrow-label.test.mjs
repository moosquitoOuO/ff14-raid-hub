import test from 'node:test';
import assert from 'node:assert/strict';
import {drawArrowLabel} from '../../src/content/raids/m5s/realtime/arrow-label.mjs';
const labels=['→','↘','↓','↙','←','↖','↑','↗'];
function spy(){
 const calls=[];
 const context=new Proxy({},{
   get:(_,name)=>(...args)=>calls.push([name,...args]),
   set:(_,name,value)=>{calls.push([name,value]);return true;}
 });
 return {context,calls};
}
for(const [index,label] of labels.entries()){
 test(`Canvas arrow ${label} matches Y-down direction ${index*45}°`,()=>{
   const {context,calls}=spy();
   assert.equal(drawArrowLabel(context,label,6,-7,'#10333b',1.05),true);
   assert.deepEqual(calls.slice(0,5),[['save'],['translate',6,-7],['rotate',index*Math.PI/4],['fillStyle','#10333b'],['beginPath']]);
   const tip=calls.find(call=>call[0]==='lineTo'&&call[1]===.79*1.05);
   assert.deepEqual(tip,['lineTo',.79*1.05,0]);
   assert.deepEqual(calls.slice(-3),[['closePath'],['fill'],['restore']]);
   assert.ok(!calls.some(call=>call[0]==='fillText'));
 });
}
test('all other labels are untouched for original text fallback',()=>{
 for(const label of ['王','蛙','Frog','→↘','← ','','↑↓']){
   const {context,calls}=spy();
   assert.equal(drawArrowLabel(context,label,0,0,'#fff',1),false);
   assert.deepEqual(calls,[]);
 }
});

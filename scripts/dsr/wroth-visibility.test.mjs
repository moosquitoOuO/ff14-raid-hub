import assert from 'node:assert/strict';
import {test} from 'node:test';
import {getPhases} from '../../src/content/raids/dsr/realtime/phases.mjs';

const eyes=props=>props.filter(p=>/^[123]$/.test(p.label));
test('Wroth first checkpoint reveals the three sets in order without changing the four stack windows',()=>{
 for(const variant of ['elemental','tw-pf'])for(const seed of ['719023',1,2,3,4,5,17,99]){
  const p=getPhases(seed,variant).find(x=>x.id==='p6');
  const start=p.checkpoints.find(c=>c.id==='p6-1').index;
  const s=p.steps[start], complete=eyes(p.steps[start+1].props);
  assert.deepEqual(eyes(s.props),complete.slice(0,3)); // fallback before any time-dependent drawing
  for(const [time,count] of [[0,3],[1.999,3],[2,6],[2.001,6],[4.999,6],[5,9],[5.001,9],[16.2,9]]){
   assert.deepEqual(eyes(s.propsAt({},s,time)),complete.slice(0,count),variant+' '+seed+' '+time);
  }
  assert.deepEqual(p.steps.slice(start,start+4).map(x=>x.sec),[16.2,1.7,1.6,1.6]);
  assert.equal(s.hazards.length,1);
  assert.equal(p.steps[start+2].hazards.length,6);
  assert.equal(p.steps[start+3].hazards.length,6);
  assert.equal(p.steps[start+4].hazards.length,6);
 }
});

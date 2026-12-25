import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getPhases,HINO_WAYMARKS} from '../../src/content/raids/fru/realtime/phases.mjs';

test('JP Lily/Nukemaru inner-ring preset shared by all six Hino phases',()=>{
 const exact=[['A',0,-10],['B',10,0],['C',0,10],['D',-10,0],
 ['1',7.071,-7.071],['2',7.071,7.071],['3',-7.071,7.071],['4',-7.071,-7.071]];
 assert.deepEqual(HINO_WAYMARKS,exact);
 for(const seed of [5,17,1224]){
  const phases=getPhases(seed);
  assert.equal(phases.length,6);
  for(const phase of phases)assert.equal(phase.waymarks,HINO_WAYMARKS);
 }
 for(const [,x,y] of HINO_WAYMARKS)assert.ok(Math.abs(Math.hypot(x,y)-10)<.001);
});

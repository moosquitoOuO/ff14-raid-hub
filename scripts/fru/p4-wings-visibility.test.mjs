import test from 'node:test';
import assert from 'node:assert/strict';
import {getPhases} from '../../src/content/raids/fru/realtime/phases.mjs';
import {hit} from '../../src/content/raids/fru/realtime/rules.mjs';
import {visibleFrame} from '../../public/workshop/fru-shared/arena.mjs';

test('Darklit Dragonsong Hallowed Wings: physical side tell, not predicted hitbox',()=>{
 for(const [seed,wing] of [['5',-1],['7',1]]){
  const phase=getPhases(seed).find(p=>p.id==='p4'), step=phase.steps[5];
  assert.equal(step.name,'黑暗大水花・神聖之翼');assert.equal(step.sec,5);assert.equal(step.cueTeachOnly,true);
  const hazard=step.hazards[0];assert.deepEqual([hazard.kind,hazard.x,hazard.y,hazard.a,hazard.w,hazard.h],['rect',wing*10,0,0,20,40]);
  assert.equal(hit(hazard,[wing*12,0]),true);assert.equal(hit(hazard,[-wing*12,0]),false);
  for(const t of [0,.1,2.5,4.99]){
   const f={phase,step,pos:step.targets,mem:{},t,hero:'ST',state:'running',hints:false};
   const normal=visibleFrame(f);assert.equal(normal.hazards.length,0);assert.equal(normal.props.filter(p=>p.wingGlow).length,1);
   const [boss]=normal.props.filter(p=>p.wingGlow);assert.deepEqual([boss.label,boss.model,boss.x,boss.y,boss.wingGlow],['米特隆','boss',0,0,wing]);
   assert.equal(visibleFrame({...f,hints:true}).hazards.length,0);
   assert.equal(visibleFrame({...f,hints:true,state:'paused'}).hazards[0],hazard);
   assert.equal(visibleFrame({...f,state:'paused'}).hazards.length,0);
  }
  for(const step of [phase.steps[4],phase.steps[6]]) assert.equal(visibleFrame({phase,step,pos:step.targets,mem:{},t:0,hero:'ST',state:'running',hints:false}).props.some(p=>p.wingGlow),false);
 }
});

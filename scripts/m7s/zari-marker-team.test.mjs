import assert from 'node:assert/strict';
import test from 'node:test';
import {getPhases} from '../../src/content/raids/m7s/realtime/phases.mjs';
import {zariPairs,zariFifthStackPacket,zariFifthCoachNote,zariClock} from '../../src/content/raids/m7s/realtime/zari-routes.mjs';
import {roles,resolve} from '../../src/content/raids/m7s/realtime/rules.mjs';
const sourceTeams=[roles.slice(0,4),roles.slice(4)];
test('MMW fifth markers randomize full TH or DPS team, never alter pair targets, and are hidden before their source cue',()=>{
 const cases=[['49','TH'],['6851','DPS']];
 for(const [seed,team] of cases){const p=getPhases(seed)[1],s=p.steps.find(s=>s.timeline?.[0]===zariClock.preview[4]);
   assert.equal(s.stackMarkerTeam,team);assert.deepEqual(s.marks,sourceTeams[team==='TH'?0:1]);assert.deepEqual(s.bloom,s.marks);
   assert.equal(s.sec,4.989);assert.deepEqual(s.timeline,[313.853,318.842]);
   assert.ok(!p.steps.find(s=>s.timeline?.[1]===313.853).marks);assert.ok(!p.steps.find(s=>s.timeline?.[1]===313.647).marks);
   for(const pair of zariPairs){assert.deepEqual(s.targets[pair[0]],s.targets[pair[1]]);const mark=pair.find(k=>s.marks.includes(k)),buddy=pair.find(k=>k!==mark);assert.equal(s.flowerBuddies[mark],buddy);assert.equal(s.checks.find(c=>c.roles.includes(mark)).target,mark);assert.match(zariFifthCoachNote(s,mark),/你是這輪分攤點名/);assert.match(zariFifthCoachNote(s,buddy),/你未被點名/);}
   const rounds=p.steps.filter(s=>s.timeline?.[1]===293.975||s.timeline?.[1]===299.013||s.timeline?.[1]===304.009||s.timeline?.[1]===308.997);assert.equal(rounds.length,4);
   for(const r of rounds){assert.equal(r.marks.length,2);assert.ok(sourceTeams[0].includes(r.marks[0]));assert.ok(sourceTeams[1].includes(r.marks[1]));assert.equal(zariFifthCoachNote(r,r.marks[0]),'');}
   assert.equal(new Set(rounds.flatMap(r=>r.marks)).size,8);
   assert.equal(zariFifthCoachNote(p.steps.find(s=>s.timeline?.[1]===313.853),'H1'),'');
 }
});
test('both actual marked teams own the real flower and circle centers, while unmarked buddy alone cannot satisfy damage',()=>{
 for(const th of [true,false]){
  const step=zariFifthStackPacket(th),positions=Object.fromEntries(zariPairs.flatMap((pair,i)=>pair.map(k=>[k,[i%2?9:-9,i>=2?9:-9]])));
  // Shift the actual marked member, leaving their buddy at the fixed strategy anchor;
  // the flower and stack must follow the marked role, not the predetermined DPS.
  for(const k of step.marks)positions[k]=positions[k].map((v,i)=>v+(i===0?.8:.4));
  const mem={};assert.deepEqual(resolve(step,positions,mem),[]);
  assert.deepEqual(mem.flowers,step.marks.map(k=>positions[k]));
  const stackCircles=mem.resolvedShapes.filter(s=>s.positive);assert.equal(stackCircles.length,4);assert.deepEqual(stackCircles.map(s=>[s.x,s.y]),step.marks.map(k=>positions[k]));
  const broken=Object.fromEntries(Object.entries(positions).map(([k,p])=>[k,[...p]]));const mark=step.marks[0],buddy=step.flowerBuddies[mark];broken[mark][0]-=7;
  assert.ok(resolve(step,broken,{}).some(f=>f.who===buddy));
 }
});

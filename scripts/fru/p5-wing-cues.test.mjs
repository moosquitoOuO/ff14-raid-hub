import assert from 'node:assert/strict';
import {test} from 'node:test';
import {getPhases} from '../../src/content/raids/fru/realtime/phases.mjs';
import {visibleFrame} from '../../public/workshop/fru-shared/arena.mjs';
import {lessonFor} from '../../public/workshop/fru-shared/coach.mjs';
test('Paradise Regained native cue sequence, both start colors and two loops',()=>{
 const variants=new Set();
 for(let seed=0;seed<12;seed++){
  const phase=getPhases(seed).find(p=>p.id==='p5');
  for(const cp of phase.checkpoints.filter(p=>p.name.includes('覆樂園'))){
   const [cast,firstTower,first,second,third]=phase.steps.slice(cp.index,cp.index+5);
   const pos=first.targets,mem={},f=(step,t,hints=false)=>visibleFrame({phase,step,t,pos,mem,hints,hero:'D1',state:'running'});
   assert.equal(f(cast,1).props.length,0);
   assert.equal(f(firstTower,1).props.length,1);
   const start=f(first,0),late=f(first,first.sec*2/3-.001),reveal=f(first,first.sec*2/3);
   assert.equal(start.props.length,2);assert.equal(late.props.length,2);assert.equal(reveal.props.length,3);
   assert.equal(f(first,0,true).props.length,2);
   assert.equal(start.boss.wingCue.light,!start.boss.wingCue.dark);
   assert.deepEqual(reveal.boss.wingCue,{light:true,dark:true});
   variants.add(start.boss.wingCue.light?'light':'dark');
   assert.deepEqual(f(second,0).boss.wingCue,{light:!start.boss.wingCue.light,dark:!start.boss.wingCue.dark});
   assert.equal(f(second,0).props.length,2);assert.equal(f(third,0).props.length,1);
   assert.equal(f(third,0).boss.wingCue,undefined);
   assert.equal(first.nameLive,'光與暗的孤翼');assert.equal(second.nameLive,first.nameLive);
   assert.equal(first.status,undefined);assert.equal(second.statusAt(mem,'D1'),undefined);
   assert.ok(first.teachStatus.D1);assert.ok(second.teachStatus.D1);assert.ok(third.cueTeachOnly);
   const a=lessonFor({phase,step:first,index:cp.index+2,t:0,pos,mem,hero:'D1'});
   const b=lessonFor({phase,step:first,index:cp.index+2,t:first.sec*2/3,pos,mem,hero:'D1'});
   assert.notEqual(a.key,b.key);assert.notEqual(a.why,b.why);
  }
 }
 assert.equal(variants.size,2);
});

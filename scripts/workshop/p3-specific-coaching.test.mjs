import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeGame,tick,skill,target,lcFacing} from '../../public/sims/tea/p3-inception/engine.mjs';
import {createCoach} from '../../public/workshop/tea-p3-3d/coach.mjs';
import {describeTarget} from '../../public/workshop/tea-p3-3d/coach-tc.mjs';
import {teaP3DecisionRecord,createLessonHistory} from '../../public/workshop/shared/lina-lesson-pages.mjs';
const rows=JSON.parse(readFileSync('public/workshop/shared/lesson-details/tea-uwu.json'));
const route={raid:'tea',phase:'p3'};
function walk(phase,role,number,pattern,seed){
 const g=makeGame({phase,role,number,pattern,seed,mode:'guided'}),coach=createCoach({locale:'tc'}),events=[];
 let count=0;
 while(!g.done&&count++<12000){
  const a=g.actors[g.role];
  if(a.armAt!=null&&g.t>=a.armAt&&a.armCd<=g.total)skill(g,'arm');
  if(a.sprintAt!=null&&g.t>=a.sprintAt&&a.sprintCd<=g.total)skill(g,'sprint');
  if(g.current==='finish'&&a.i<2&&g.t>=113.5&&g.lbAt===null)skill(g,'lb');
  tick(g,1/60,{point:target(a),face:lcFacing(g,a)});
  const match=coach.update(g);
  if(match){
   const context=match.voiceContext;
   assert.ok(context,'TC should have decision-specific content');
   assert.equal(match.reason,context.action);
   const record=teaP3DecisionRecord(rows,route,'tc',context);
   assert.ok(record,'exact catalog identity, not generic string matching');
   assert.equal(record.tc.why,context.why);
   if(match.id.includes(':route:')&&!(g.current==='inception'&&g.t>=36.1&&g.t<43.1)){
    assert.deepEqual(match.p,target(a));
    assert.ok(context.action.includes(describeTarget(match.p)),match.id);
   }
   events.push({id:match.id,t:g.t,cmd:a.cmd,wp:a.wp,status:a.status,context,p:match.p});
  }
  if(g.current==='inception'&&g.t>=36.1&&g.t<43.1)assert.equal(coach.marker(g),null,'unrevealed status never exposes a coaching destination');
 }
 assert.ok(g.done,'simulation finishes');
 return events;
}
test('Wormhole all eight numbers and mirrored pad/BJ variants: precise live decisions, no pre-reveal dice, correct stepping and all route waypoints',()=>{
 for(let n=1;n<=8;n++)for(let pattern=0;pattern<4;pattern++){
  const events=walk('wormhole',(n-1)%8,n,pattern,n*17+pattern);
  const prep=events.find(x=>x.id==='wormhole:prepare');
  assert.ok(prep&&prep.t<8.4);
  assert.doesNotMatch(prep.context.observe,/你是 [1-8] 號/);assert.doesNotMatch(prep.context.why,/你是 [1-8] 號/);
  const dice=events.find(x=>x.id==='wormhole:route:0');
  assert.ok(dice.t>=8.4&&dice.context.observe.includes('你是 '+n+' 號'));
  assert.deepEqual(dice.context.diagram,true);
  const firstMove=events.find(x=>x.id==='wormhole:route:1');
  assert.ok(firstMove.t>=16.1&&firstMove.context.action.includes(n%2?'西':'東'));
  const third=events.find(x=>x.id==='wormhole:route:2');
  if(n===3||n===4){const jumpNumber=pattern%2===0?4:3;assert.match(third.context.observe,pattern%2===0?/西北/:/東北/);assert.match(third.context.why,n===jumpNumber?new RegExp('你是負責引超級跳的 '+jumpNumber+' 號'):new RegExp(jumpNumber+' 號引超級跳，不是你'));assert.ok(third.t>=20.3&&third.context.action.includes(n===3?'西南':'東南'));assert.doesNotMatch(events.map(x=>x.context.action).join(' '),/踩同側/);assert.ok(events.some(x=>x.id==='wormhole:route:4:1'));}
  if(n===5||n===6){assert.match(third.context.observe,/第一個懺悔/);assert.match(third.context.action,/第一踩/);}
  if(n===7||n===8){assert.match(third.context.observe,/第一組/);assert.match(events.find(x=>x.id==='wormhole:route:3').context.observe,/第二踩/);}
  if(n===1||n===2){const rayNumber=pattern%2===0?1:2;assert.match(firstMove.context.observe,pattern%2===0?/西北/:/東北/);assert.match(firstMove.context.observe,n===rayNumber?new RegExp('你是 '+rayNumber+' 號，要在北側留位'):new RegExp('由 '+rayNumber+' 號引廣扇，不是你'));assert.match(third.context.why,n===rayNumber?new RegExp('你是負責引廣扇的 '+rayNumber+' 號'):new RegExp(rayNumber+' 號負責引廣扇'));assert.match(events.find(x=>x.id==='wormhole:route:5').context.observe,/第三次/);assert.equal(events.filter(x=>x.id==='wormhole:route:4').length,0);}
  assert.equal(new Set(events.map(x=>x.id)).size,events.length);
 }
});
test('All eight roles and mirrored P3 stasis/inception/finish: current status and actual route target, correct heart reveal',()=>{
 for(let role=0;role<8;role++)for(let pattern=0;pattern<4;pattern++){
  const seed=role*37+pattern;
  const stasis=walk('stasis',role,1,pattern,seed);
  assert.match(stasis[0].context.observe,role<4?/MT|ST|H[12]/:/D[1-4]/);
  assert.match(stasis.find(x=>x.id==='stasis:route:1').context.action,role===0?/A 北側/:/本體南側/);
  const inc=walk('inception',role,1,pattern,seed);
  const look=inc.find(x=>x.id==='inception:route:3:look'),marked=inc.find(x=>x.id==='inception:route:3:marked');
  assert.ok(look.t<43.1);assert.doesNotMatch(look.context.action,/去 /);
  assert.ok(marked.t>=43.1);assert.ok(marked.context.observe.includes(marked.status));assert.ok(marked.context.action.includes(describeTarget(marked.p)));
  assert.equal(inc.some(x=>x.id==='inception:route:4'),false);
  const finish=walk('finish',role,1,pattern,seed);
  assert.match(finish[0].context.observe,/A 北組|C 南組|圈外/);
 }
});
test('Dynamic same-catalog content does not get suppressed on a new actual decision; exact diagrams only on requested cue, fallback still teaches',()=>{
 const g=makeGame({phase:'wormhole',role:0,number:4,mode:'guided'}),c=createCoach({locale:'tc'}),h=createLessonHistory();
 tick(g,1/60);
 const prep=c.update(g).voiceContext,r=teaP3DecisionRecord(rows,route,'tc',prep);
 assert.ok(r);assert.equal(r.diagrams.length,0);assert.ok(teaP3DecisionRecord([],route,'tc',prep));
 h.complete(r,'tc','',prep);
 assert.equal(h.sequence(r,'tc','','',prep).length,1);
 const a=g.actors[0];
 while(g.t<8.4)tick(g,1/60,{point:target(a)});
 const revealed=c.update(g).voiceContext,r2=teaP3DecisionRecord(rows,route,'tc',revealed);
 assert.equal(r.id,r2.id);
 assert.ok(h.sequence(r2,'tc','','',revealed).some(x=>x.kind==='observe'));
 assert.ok(h.sequence(r2,'tc','','',revealed).some(x=>x.kind==='diagram'));
 assert.equal(teaP3DecisionRecord(rows,route,'en',revealed),null);
 h.reset();assert.ok(h.sequence(r,'tc','','',prep).length>1);
});

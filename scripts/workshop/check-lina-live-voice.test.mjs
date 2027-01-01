import assert from 'node:assert/strict';
import test from 'node:test';
import {teaP2OpeningMove,teaP2VoiceContext,teaP3VoiceContext,liveLessonLine} from '../../public/workshop/shared/lina-lesson-pages.mjs';
const p2={raid:'tea',phase:'p2'},p3={raid:'tea',phase:'p3'};
test('P2 coaching uses only own displayed weakness during second or third split',()=>{
 const state={stageIdx:6,playerRole:'H1',players:{H1:{waterVuln:true,lightVuln:false,_futureVaccine:1},H2:{lightVuln:true}}};
 const snapshot=teaP2VoiceContext(state);
 assert.deepEqual(snapshot,{kind:'tea-p2-vuln',stage:6,water:true,lightning:false});
 assert.match(liveLessonLine(p2,'tc',snapshot),/水弱標識欸，這次不能再吃水分攤/);
 state.players.H1.waterVuln=false;
 assert.match(liveLessonLine(p2,'tc',snapshot),/水弱/,'captured pause remains unchanged');
 assert.equal(teaP2VoiceContext(state),null,'other player status must not appear');
 state.playerRole='H2';state.stageIdx=9;assert.match(liveLessonLine(p2,'tc',teaP2VoiceContext(state)),/雷弱標識欸，這次不能再吃雷分攤/);
 for(const stageIdx of [0,1,2,3,4,5,7,8,10,11,12])assert.equal(teaP2VoiceContext({...state,stageIdx}),null);
 assert.equal(liveLessonLine(p2,'en',snapshot),'');assert.equal(liveLessonLine(p3,'tc',snapshot),'');
 assert.equal(liveLessonLine(p2,'tc',{...snapshot,stage:0}),'');
 assert.equal(liveLessonLine(p2,'tc',{...snapshot,water:'true'}),'');
});
test('P3 dice are not announced until visible in current wormhole',()=>{
 const g={current:'wormhole',t:8.399,role:3,actors:[{num:1},{num:3},{num:2},{num:4}]};
 assert.equal(teaP3VoiceContext(g),null);
 g.t=8.4;const snapshot=teaP3VoiceContext(g);
 assert.deepEqual(snapshot,{kind:'tea-p3-dice',number:4});assert.match(liveLessonLine(p3,'tc',snapshot),/你是 4 號/);
 assert.equal(liveLessonLine(p3,'en',snapshot),'');assert.equal(liveLessonLine(p2,'tc',snapshot),'');
 assert.equal(teaP3VoiceContext({...g,t:20}),null);assert.equal(teaP3VoiceContext({...g,current:'stasis'}),null);
 g.actors[3].num=9;assert.equal(teaP3VoiceContext(g),null);
 assert.equal(liveLessonLine(p3,'tc',{kind:'tea-p3-dice',number:'4'}),'');
});

test('P2 opening coaching names all eight fixed role directions on the central ring',()=>{
 const roles={MT:'北方',D1:'東北方',H2:'東方',D4:'東南方',ST:'南方',D2:'西南方',H1:'西方',D3:'西北方'};
 for(const [role,direction] of Object.entries(roles)){
  const line=teaP2OpeningMove(role);
  assert.ok(line.startsWith(role+'，'));
  assert.ok(line.includes('場中央小圓圈的'+direction+'定位點'));
  assert.ok(line.includes('不是場邊或較大的內圈'));
 }
 assert.ok(teaP2OpeningMove('__proto__').includes('八方點'));
});

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createTrial} from '../../src/content/raids/uwu/realtime/engine.js';
import ifrit from '../../src/content/raids/uwu/p2-ifrit/simulator/phase.js';
import titan from '../../src/content/raids/uwu/p3-titan/simulator/phase.js';
import ultima from '../../src/content/raids/uwu/p4-ultima-early/simulator/phase.js';
import late from '../../src/content/raids/uwu/p5-ultima-late/simulator/phase.js';
for(const [name,phase,chapter,role,seed,signal,tactic] of [
 ['Ifrit',ifrit,'all','D3',2356228678,'火神現身。','假安地'],
 ['Titan',titan,'all','D4',2487280509,'泰坦現身。','D4 等落地'],
 ['Ultima transition',ultima,'all','MT',2905351806,'泰坦倒下。','先回中央'],
 ['Boom',late,'boom','D3',3016078346,'乙太波動',null],
 ['Suppression',late,'sup','MT',1225,'亂擊之究極幻想','MT 偏南'],
 ['Annihilation',late,'ann','D3',1225,'爆擊之究極幻想',null],
])test(name+' challenge displays observed event and keeps teaching in a separate field',()=>{
 const trial=createTrial(phase,{chapter,role,seed});trial.start();const s=trial.snapshot();
 assert.equal(s.cue,signal);assert.ok(s.units.length>0);
 if(tactic){assert.ok(!s.cue.includes(tactic));assert.ok(s.teachingCue.includes(tactic));}
 else assert.equal(s.cue,s.teachingCue);
 if(name==='Annihilation')assert.ok(trial.data().buffs.has('低氣壓'));
});
test('Explicit unobserved advice stays teaching-only. Observed casts, hurt, and debuff stay native.',()=>{
 const phase={build({api}){api.at(0,w=>{w.cue('走西北','實際讀條');w.note('往 A','狀態已出現');w.note('下一步解法','');w.buff('熱風',5);w.hurt(5,'地火')});api.at(.5,w=>w.cue('現在按 2',''));api.at(1,w=>w.cue('神兵現身'));return {duration:2,spawn:[0,0]}}};
 const q=createTrial(phase,{role:'D3',chapter:'all',seed:0});q.start();const s=q.snapshot();
 assert.equal(s.cue,'實際讀條');assert.equal(s.teachingCue,'走西北');
 assert.equal(s.logs[0].text,'狀態已出現');assert.equal(s.logs[0].teachingText,'往 A');
 assert.equal(s.logs[1].text,'');assert.equal(s.logs[1].teachingText,'下一步解法');
 assert.equal(s.logs[2].type,'damage');assert.equal(s.logs[2].text,'地火 · 5 傷害');assert.ok(q.data().buffs.has('熱風'));
 q.advance(.5,{});assert.equal(q.snapshot().cue,'');assert.equal(q.snapshot().teachingCue,'現在按 2');
 q.advance(.5,{});assert.equal(q.snapshot().cue,'神兵現身');assert.equal(q.snapshot().teachingCue,'神兵現身');
});

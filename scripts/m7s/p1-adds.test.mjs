import {test} from 'node:test';
import assert from 'node:assert/strict';
import {p1Adds} from '../../src/content/raids/m7s/realtime/p1-adds.mjs';
import {roles,hit,dist,tickP1Adds,liveTargets,startP1Adds} from '../../src/content/raids/m7s/realtime/rules.mjs';
function simulate(s,mem,p=liveTargets(s,mem)){
 const failures=[];
 s.custom(p,mem,(msg,who)=>failures.push({msg,who}),h=>{
  for(const k of roles)if(hit(h,p[k]))failures.push({msg:h.message,who:k});
 });
 return failures;
}
const make=i=>p1Adds([[-16,-5],[-5,16],[16,5],[5,-16]],()=>i/6);
test('P1 all six two-donut patterns, eight roles and continuous-speed reachable MMW route',()=>{
 for(let i=0;i<6;i++)for(const actor of roles){
  const stages=make(i),mem={actor,actionTaken:true};
  let prev=stages[0].targets;
  mem.p1Live=startP1Adds(stages[0].p1Spawn).map(a=>({...a,active:true}));
  for(let j=0;j<720;j++)tickP1Adds(stages[0],mem,prev,1/120,actor,true);
  for(const s of stages){
   for(const k of roles)assert.ok(dist(s.targets[k],prev[k])<s.sec*6.4);
   assert.deepEqual(simulate(s,mem),[],actor+' pattern '+i+' '+s.name);
   prev=s.targets;
  }
 }
});
test('missed interrupt, actual cross contact and living flowers fail',()=>{
 const [pull,wind,kill,stone]=make(2),mem={actor:'MT',actionTaken:false};
 mem.p1Live=startP1Adds(pull.p1Spawn);
 assert.ok(simulate(pull,mem).some(f=>f.msg.includes('未建立仇恨')));
 mem.p1Live=startP1Adds(pull.p1Spawn).map(a=>({...a,active:true}));
 for(let j=0;j<720;j++)tickP1Adds(pull,mem,pull.targets,1/120,'MT',true);
 assert.deepEqual(simulate(pull,mem),[]);
 assert.ok(simulate(wind,mem).some(f=>f.msg.includes('打斷')));
 mem.actionTaken=true;
 const a=mem.p1Adds.find(a=>a.cast===1);
 assert.ok(simulate(wind,mem,{...liveTargets(wind,mem),D1:a.p}).some(f=>f.who==='D1'&&f.msg==='踩到交叉突風'));
 mem.actionTaken=false;
 assert.ok(simulate(kill,mem).length);
 assert.equal(simulate(stone,mem).length,8);
 mem.actionTaken=true;assert.deepEqual(simulate(kill,mem),[]);
 assert.ok(simulate(stone,mem,{...liveTargets(stone,mem),D1:[0,0]}).some(f=>f.who==='D1'));
});

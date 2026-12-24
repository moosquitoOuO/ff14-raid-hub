import assert from 'node:assert/strict';
import {getPhases as m5} from '../../public/sims/m5s/phases.mjs';
import {getPhases as m6} from '../../public/sims/m6s/phases.mjs';
import {getPhases as m7} from '../../public/sims/m7s/phases.mjs';
import {getPhases as m8} from '../../public/sims/m8s/phases.mjs';
import {lessonBody,pointOK,roleReason} from '../../public/sims/m5s/coach.mjs';
import {m6Guide,zooLesson} from '../../public/sims/m6s/coach.mjs';
const roles=['MT','ST','H1','H2','D1','D2','D3','D4'],pos=Object.fromEntries(roles.map(k=>[k,[0,0]]));
let tests=0,zoo=0,flight=0;
for(const seed of ['1','82117','93411']){
 for(const get of [m5,m6,m7,m8]){
  for(const phase of get(seed)){
   for(let i=0;i<phase.steps.length;i++){
    const s=phase.steps[i],next=phase.steps[i+1];
    for(const hero of roles){
     const target=s.targets?.[hero], before=JSON.stringify(s);
     const body=lessonBody({step:s,hero,at:pos[hero],target,status:s.status?.[hero]});
     assert.ok(body.includes(hero)&&body.includes(s.name));assert.equal(JSON.stringify(s),before);tests++;
     if(get===m6&&s.zoo){
      const wave=phase.steps.slice(0,i+1).filter(x=>x.zoo).length;
      const l=zooLesson(s,hero,{},0,pos,target,wave);
      assert.ok(l.extra.length&&l.key==='pre-wave');assert.equal(JSON.stringify(s),before);
      if(wave===2&&['D3','H2'].includes(hero))assert.match(l.extra[0],/首擊/);
      if(wave===4&&['D3','D4'].includes(hero))assert.match(l.extra[0],/首擊/);
      zoo++;
     }
     if(get===m6&&next?.flight){
      const l=m6Guide(s,next,hero,{},0,pos,0);
      assert.ok(pointOK(l.face));assert.deepEqual(l.face,next.flyDirs?.[hero]||next.flyDir);
      flight++;
     }
    }
   }
  }
 }
}
assert.match(roleReason({checks:[{kind:'cleave',role:'MT',allow:['MT','H1']}]},'H1'),/指定扇形分組/);
assert.match(roleReason({checks:[{kind:'links',links:[['MT','D3',true]]}]},'D3'),/MT 保持近線/);
assert.match(roleReason({checks:[{kind:'pair',roles:['D3'],target:'H1'}]},'H1'),/D3 合併/);
console.log({tests,zoo,flight});

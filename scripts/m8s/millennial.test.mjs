import assert from 'node:assert/strict';
import {test} from 'node:test';
import {p1Extra,p1Sections} from '../../src/content/raids/m8s/realtime/p1.mjs';
import {roles,rng,resolve,dist} from '../../src/content/raids/m8s/realtime/rules.mjs';
test('MMW IQ6000 modified: 5 actual beams, 2 spreads, 2 knockbacks, single towers and moving live tethers',()=>{
 const covered=new Set();
 for(let i=0;i<64;i++){
   const next=rng('p1-'+i);
   let roll=0;
   const [[, ...steps]]=p1Sections(()=>roll<5 ? ((i>>roll++)&1 ? .2 : .8) : next());
   let old;
   const beams=steps.filter(s=>s.hazards?.[0]?.kind==='rect');
   const spreads=steps.filter(s=>s.checks?.[0]?.kind==='spread');
   const stamps=[];
   assert.equal(beams.length,5); assert.deepEqual(spreads.map(s=>s.marks.length),[4,4]);
   assert.equal(steps.filter(s=>s.knockback).length,2);
   let elapsed=66;
   for (const s of steps){
     elapsed+=s.sec;
     if(s.knockback||s.hazards||s.checks||s.custom)stamps.push(Math.round(elapsed*10)/10);
     const pos=structuredClone(s.targets);
     for(const k of roles) {
       assert.ok(Math.hypot(...pos[k])<12);
       if(old) assert.ok(dist(pos[k],old[k])<s.sec*6.8+.005,[s.name,k,i]);
     }
     assert.deepEqual(resolve(s,pos,{}),[],[s.name,i]);
     if(s.knockback)for(const k of roles){
       const r=Math.hypot(...pos[k]);
       pos[k]=pos[k].map(v=>v*(1+8/r));
       assert.ok(Math.hypot(...pos[k])<12);
     }
     old=pos;
   }
   assert.deepEqual(stamps,[76.8,78.2,78.6,80.1,82.1,83.7,84.3,86.3,92.4,94.5,94.6]);
   const tower=steps.at(-2), cones=steps.at(-1);
   covered.add([beams[0].hazards[0].a,beams[1].hazards[0].a,spreads[0].marks[0],tower.tower[0][0]===0,cones.tethers[0][0].startsWith('D')].join('/'));
   const fail=(step,k,p)=>assert.ok(resolve(step,{...step.targets,[k]:p},{}).some(r=>r.who===k));
   fail(beams[0],'MT',[0,0]);
   fail(spreads[0],spreads[0].marks[0],spreads[0].targets[spreads[0].marks[1]]);
   fail(tower,cones.tethers[0][0],tower.tower[0]);
   fail(cones,cones.tethers[0][0],cones.tethers[0][1].map(v=>v*.99));
 }
 assert.equal(covered.size,32);
});
test('all 8 stone columns × diagonal cut × cross/X arrangements find a physically safe corner',()=>{
 for(let mask=0;mask<8;mask++){
   let i=0;
   const [[,...states]]=p1Extra(()=>((mask>>i++)&1)?0:1);
   const [rise,,finish]=states;
   assert.equal(rise.hazards.length,2);
   assert.equal(finish.hazards.length,6);
   assert.deepEqual(resolve(finish,finish.targets,{}),[]);
   assert.ok(resolve(rise,{...rise.targets,MT:[rise.hazards[0].x,rise.hazards[0].y]},{}).some(e=>e.who==='MT'));
   const [x,y]=finish.targets.MT;
   for(const q of [[x,-y],[-x,y],[-x,-y]]){
     assert.ok(resolve(finish,{...finish.targets,MT:q},{}).some(e=>e.who==='MT'),[mask,q]);
   }
 }
});

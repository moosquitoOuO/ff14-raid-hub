import assert from 'node:assert/strict';
import {test} from 'node:test';
import {p1Wolves} from '../../src/content/raids/m8s/realtime/p1.mjs';
import {roles,dist,resolve,hit} from '../../src/content/raids/m8s/realtime/rules.mjs';
test('MMW Wolves’ Reign: six headings, two AoE geometries and both Weal of Stone layouts',()=>{
 const headings=new Set();
 for(let i=0;i<24;i++){
   let j=0;const arr=[i%2?.1:.9,(Math.floor(i/2)%3+.5)/3,Math.floor(i/6)%2?.1:.9,i>=12?.1:.9];
   const states=p1Wolves(()=>arr[j++],true);
   const circles=states.slice(2,6), dash=states[6], reign=states[7], ground=states[8];
   assert.equal(states[0].props.length,3);
   for(const s of circles) assert.equal(s.hazards[0].r,6);
   assert.deepEqual([circles[0].hazards[0].x,circles[0].hazards[0].y],[0,0]);
   assert.deepEqual([circles[3].hazards[0].x,circles[3].hazards[0].y],dash.boss);
   headings.add(dash.boss.map(v=>v.toFixed(1)).join(','));
   assert.equal(dash.hazards[0].h,10);
   assert.ok(dist(dash.boss,reign.boss)>17);
   assert.equal(reign.knockback.shape,reign.hazards[0]);
   if(reign.hazards[0].kind==='circle') assert.equal(reign.hazards[0].r,14);
   else assert.equal(reign.hazards[0].arc,2*Math.PI/3);
   let old;
   for(const s of states){
     assert.deepEqual(resolve(s,s.targets,{}),[]);
     for(const k of roles){
       assert.ok(Math.hypot(...s.targets[k])<12);
       if(old) assert.ok(dist(old[k],s.targets[k])<s.sec*6.8+.005);
     }
     old=s.targets;
   }
   assert.ok(hit(reign.knockback.shape,[0,0]));
   assert.ok(resolve(reign,{...reign.targets,MT:[0,0]},{}).some(f=>f.who==='MT'));
   assert.ok(resolve(reign,{...reign.targets,D1:reign.targets.ST},{}).some(f=>f.who==='D1'));
   assert.equal(ground.hazards.length,2);
   assert.ok(ground.hazards.every(h=>h.h===6));
 }
 assert.equal(headings.size,6);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {p1EarthWind} from '../../src/content/raids/m8s/realtime/earth-wind.mjs';
import {dist,hit,resolve,roles} from '../../src/content/raids/m8s/realtime/rules.mjs';
test('Wind/Stone Fang: real 12y arena, 6y cross, four fixed pairs or eight fixed spread spots',()=>{
 const earthPositions=[];
 for(const earth of [true,false])for(const diagonal of [true,false])for(const support of [true,false]){
   const values=[earth?.2:.8,diagonal?.2:.8,support?.2:.8]; let i=0;
   const s=p1EarthWind(()=>values[i++]);
   assert.equal(s.arenaRadius,12);
   const [a,b,radial]=s.hazards;
   assert.ok([a,b].every(x=>x.kind==='rect'&&x.w===30&&x.h===6));
   assert.ok(hit(a,[0,0])&&hit(b,[0,0]));
   assert.equal(radial.kind,earth?'circle':'donut');
   assert.equal(earth?radial.r:radial.inner,earth?9:8);
   assert.deepEqual(resolve(s,s.targets,{}),[]);
   for(const k of roles){
     assert.ok(dist(s.targets[k],[0,0])<12);
     assert.ok(resolve(s,{...s.targets,[k]:[.5,.5]},{}).some(f=>f.who===k));
   }
   if(earth)earthPositions.push(s.targets);
   else assert.equal(s.marks.every(k=>support?!k.startsWith('D'):k.startsWith('D')),true);
   const A=earth?['MT']:['MT','D3'],B=earth?['ST']:['ST','D4'];
   const swapped={...s.targets};
   A.forEach((k,i)=>{swapped[k]=s.targets[B[i]];swapped[B[i]]=s.targets[k];});
   assert.ok(resolve(s,swapped,{}).some(f=>A.includes(f.who)));
 }
 for(const p of earthPositions)assert.deepEqual(p,earthPositions[0]);
});

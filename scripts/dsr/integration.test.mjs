import test from 'node:test';
import assert from 'node:assert/strict';
import {getPhases} from '../../src/content/raids/dsr/realtime/phases.mjs';
import {roles,resolve,hit} from '../../src/content/raids/dsr/realtime/rules.mjs';
function solve(seed,variant="elemental"){
 const phases=getPhases(seed,variant);
 for(const p of phases){
   assert(p.steps.length>0,p.id);
   assert(p.checkpoints.length>0,p.id);
   for(const c of p.checkpoints)assert(p.steps[c.index].initial,p.id+c.name);
   for(const s of p.steps){
     assert(s.sec>0 && Number.isFinite(s.sec),p.id+s.name);
     for(const k of roles){
       const xy=s.targets[k];assert(xy?.length===2&&xy.every(Number.isFinite),p.id+' '+s.name+' '+k);
       const d=s.arenaShape==='square'?Math.max(...xy.map(Math.abs)):Math.hypot(...xy);
       assert(d<=s.arenaRadius+0.00001,p.id+' '+s.name+' '+k+' outside arena');
     }
   }
 }
 return phases;
}
test('every seed has eight consistent phases, finite roles and checkpoint initial positions',()=>{
 for(const variant of ['elemental','tw-pf'])for(let i=1;i<=128;i++){const p=solve(i,variant);assert.deepEqual(p.map(x=>x.id),['p1','p2','p3','p4','p45','p5','p6','p7']);}
});
test('same seed preserves key mechanics and positions',()=>{
 const snapshot=(seed)=>JSON.stringify(getPhases(seed),(_,v)=>typeof v==='function'?undefined:v);
 assert.equal(snapshot('same'),snapshot('same'));
 assert.notEqual(snapshot('same'),snapshot('different'));
});
test('arena boundary and hazard checks act on actual positions, not answer buttons',()=>{
 const pos=Object.fromEntries(roles.map(k=>[k,[0,0]]));pos.D1=[21.5,21.5];
 assert(resolve({arenaRadius:21,arenaShape:'square',checks:[]},pos,{}).some(e=>e.who==='D1'));
 pos.D1=[10,0];assert(resolve({hazards:[{kind:'circle',x:10,y:0,r:1}]},pos,{}).some(e=>e.who==='D1'));
 pos.D1=[12,0];assert(!resolve({hazards:[{kind:'circle',x:10,y:0,r:1}]},pos,{}).some(e=>e.who==='D1'));
 assert.equal(hit({kind:'donut',x:0,y:0,r:20,inner:6},[0,0]),false);
 assert.equal(hit({kind:'donut',x:0,y:0,r:20,inner:6},[7,0]),true);
});
test('required action must occur during the allowed current-step window',()=>{
 const pos=Object.fromEntries(roles.map(k=>[k,[0,0]]));
 const step={sec:8,action:{roles:['MT'],label:'LB3',require:true,window:2}};
 assert(resolve(step,pos,{action:{MT:1}}).some(e=>e.who==='MT'));
 assert(!resolve(step,pos,{action:{MT:7}}).some(e=>e.who==='MT'));
 assert(resolve(step,pos,{action:{}}).some(e=>e.who==='MT'));
});

test('PF variant is separate and earlier phases are unchanged',()=>{
 const a=getPhases('fixed','elemental'),b=getPhases('fixed','tw-pf');
 const hash=x=>JSON.stringify(x,(_,v)=>typeof v==='function'?undefined:v);
 assert.equal(hash(a.slice(0,6)),hash(b.slice(0,6)));
 assert(a[6].steps.some(x=>x.name.includes('冰火線 2・5-1')));
 assert(b[6].steps.some(x=>x.name.includes('冰火線 2・固定')));
 assert(b[7].brief.includes('332 → 116 → 116'));
 assert(a[7].brief.includes('332'));
});

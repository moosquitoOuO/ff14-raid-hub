import assert from 'node:assert/strict';
import test from 'node:test';
import {early,floorParity} from '../../src/content/raids/m5s/realtime/early.mjs';
import {resolve,hit,roles,dist} from '../../src/content/raids/m5s/realtime/rules.mjs';

test('P1: physically reachable nominal MMW routes with all pattern seeds',()=>{
 const variants={side:new Set(),count:new Set(),floor:new Set(),th:new Set(),dance:new Set()};
 for(let seed=0;seed<256;seed++){
   const [{steps,checkpoints}]=early(seed);
   assert.deepEqual(early(seed)[0].steps,steps);
   for(const cp of checkpoints) assert.ok(steps[cp.index]);
   const pos=Object.fromEntries(roles.map((k,i)=>[k,[(i%4-1.5)*3,i<4?-4:5]]));
   const mem={};let frozen=[];
   for(const [i,s] of steps.entries()){
     for(const k of roles){
       const d=dist(pos[k],s.targets[k]); const max=Math.min(1,6.4*(s.sec-(frozen.includes(k)?1:0))/d);
       if(d) pos[k]=pos[k].map((x,j)=>x+(s.targets[k][j]-x)*max);
     }
     assert.deepEqual(resolve(s,pos,mem),[],[seed,i,s.name].join(' / '));
     frozen=s.freeze||[];
     if(s.name.includes('放入')){
       variants.side.add(s.cue);variants.count.add(s.name.match(/(\d)連/)[1]);
     }
     if(s.name.includes('舞姿')){
       variants.floor.add(s.floorInitial);
       variants.th.add(s.checks[0].roles[0]);
     }
     if(s.name.includes('青蛙 1／8'))variants.dance.add(s.props.map(x=>x.label).join(''));
   }
 }
 for(const [key,n] of [['side',2],['count',3],['floor',2],['th',2]])assert.equal(variants[key].size,n);
 assert.ok(variants.dance.size>64);
});

test('P1: unsafe half, double lamp, bait clipping, previous angle and missed bomb are real failures',()=>{
 const steps=early('negative')[0].steps;
 const half=steps.find(s=>s.name.includes('左右刀 1'));
 const wrong=structuredClone(half.targets);wrong.MT=[half.hazards[0].x,0];
 assert.ok(resolve(half,wrong).some(x=>x.who==='MT'));
 const dance=steps.find(s=>s.checks?.some(x=>x.kind==='light'));
 const [a,b]=dance.checks[0].roles;
 const duplicate=structuredClone(dance.targets);duplicate[b]=duplicate[a];
 assert.ok(resolve(dance,duplicate).some(x=>x.who===b));
 const tank=steps[0],clip=structuredClone(tank.targets);
 clip.D1=clip.MT;
 assert.ok(resolve(tank,clip).some(x=>x.who==='D1'));
 const d1=steps.findIndex(s=>s.checks?.some(c=>c.replay)),first=steps[d1],next=steps[d1+1],mem={};
 assert.equal(resolve(first,first.targets,mem).length,0);
 assert.ok(mem.cone);
 const repeat=structuredClone(next.targets),role=first.marks[0];repeat[role]=first.targets[role].map(x=>x/3);
 assert.equal(hit(mem.cone,repeat[role]),true);
 assert.ok(resolve(next,repeat,mem).some(x=>x.who===role));
 const bomb=steps.find(s=>s.checks?.some(c=>c.kind==='pair')),away=structuredClone(bomb.targets);away[bomb.checks[0].roles[0]][1]+=4;
 assert.ok(resolve(bomb,away).some(x=>x.who===bomb.checks[0].target));
});

test('P1: ten independent A753 impacts alternate, without duplicate tiles during any other attack',()=>{
 const expected=[5.3,9.3,13.3,17.4,21.4,25.5,29.5,33.5,37.5,41.5];
 const tileParity=({x,y})=>(Math.round((x+17.5)/5)+Math.round((y+17.5)/5))%2;
 for(const init of [0,1]){
   for(let i=0;i<expected.length;i++){
     assert.equal(floorParity(init,expected[i]-.001),init^(i%2));
     assert.equal(floorParity(init,expected[i]+.001),init^((i+1)%2));
   }
 }
 for(let seed=0;seed<64;seed++){
   const [{steps}]=early(seed);
   const frames=steps.filter(s=>s.mechanic);
   const pulse=frames.filter(s=>s.floorPulse);
   assert.deepEqual(pulse.map(s=>s.floorTime),expected);
   assert.deepEqual(frames.filter(s=>s.freeze?.length).map(s=>s.floorTime),[24,32]);
   assert.ok(frames.some(s=>s.floorTime===13.259&&s.hazards.some(h=>h.kind==='donut'||h.kind==='circle')));
   assert.ok(frames.some(s=>s.floorTime===15.7&&s.hazards.some(h=>h.kind==='donut'||h.kind==='circle')));
   assert.ok(frames.some(s=>s.mechanic==='cleave'&&s.floorTime<41.5));
   for(const s of steps){
     const damage=s.hazards.filter(h=>h.kind==='rect'&&h.w===5&&h.h===5);
     if(!s.floorPulse){assert.equal(damage.length,0,s.name);continue;}
     assert.equal(damage.length,32,s.name);
     assert.ok(damage.every(h=>tileParity(h)===floorParity(s.floorInitial,s.floorTime-.001)),s.name);
     const wrong=structuredClone(s.targets);wrong.MT=[damage[0].x,damage[0].y];
     assert.ok(resolve(s,wrong).some(f=>f.who==='MT'),s.name+' hot tile must hit');
   }
   for(const s of frames.filter(s=>s.mechanic==='spotlight')){
     assert.ok(s.checks[0].lights.every(([x,y])=>tileParity({x,y})!==floorParity(s.floorInitial,s.floorTime)));
   }
 }
});

test('Wavelength: a third player can be clipped by either member of the active pair',()=>{
 const step={checks:[{kind:'pair',target:'H2',roles:['D4'],r:2}]};
 const pos=Object.fromEntries(roles.map((k,i)=>[k,[-15+i*3,10]]));
 pos.H2=[.8,-10];pos.D4=[1.7,-10];pos.D1=[1.7,-8.1];
 const mem={};
 assert.ok(dist(pos.D1,pos.H2)>2&&dist(pos.D1,pos.D4)<2);
 assert.deepEqual(resolve(step,pos,mem).map(f=>f.who),['D1']);
 assert.deepEqual(mem.resolvedShapes.map(x=>[x.x,x.y]),[pos.H2,pos.D4]);
 pos.D1=[.8,-8.1];
 assert.deepEqual(resolve(step,pos).map(f=>f.who),['D1']);
 pos.D1=[1.7,-7.9];
 assert.deepEqual(resolve(step,pos),[]);
 pos.D4=[3.1,-10];
 assert.deepEqual(resolve(step,pos).map(f=>f.who),['H2','D4']);
});

test('P1: all spotlight expiries preserve MMW west/east and inner/outer assignments',()=>{
 const west=new Set(['MT','D1','H1','D3']), inner=new Set(['MT','ST','D1','D2']);
 const seen=new Set();
 for(let seed=0;seed<256;seed++){
   const [p]=early(seed), snaps=p.steps.filter(s=>s.freeze?.length);
   assert.equal(snaps.length,2);
   for(const s of snaps){
     const targets=s.freeze.map(role=>{
       const xy=s.targets[role];
       assert.equal(xy[0]<0,west.has(role),[seed,s.floorTime,role,'side'].join('/'));
       assert.equal(Math.abs(xy[0])<10,inner.has(role),[seed,s.floorTime,role,'radius'].join('/'));
       assert.ok(s.checks[0].lights.includes(xy));
       seen.add([s.floorTime,role,xy.join(',')].join(':'));
       return xy;
     });
     assert.equal(new Set(targets).size,4);
   }
 }
 assert.ok(seen.size>=32,'multiple side-preserving lamps exercised for every timer and role');
});

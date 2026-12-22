import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dist,rng,islandAt,roles,islands} from '../../src/content/raids/m8s/realtime/rules.mjs';
import {p5Sections} from '../../src/content/raids/m8s/realtime/p5.mjs';
const adjacent=i=>[(i+1)%5,(i+4)%5], mouth=(i,j)=>islands[i].map((v,k)=>v+6.7*(islands[j][k]-v)/dist(islands[i],islands[j]));
function nextHop(i,dest,removed){
 const seen=new Set([i]),queue=[[i,null]];
 while(queue.length){const [loc,first]=queue.shift();for(const link of adjacent(loc)){
  if(removed?.includes(link)||seen.has(link))continue;if(link===dest)return first??link;seen.add(link);queue.push([link,first??link]);
 }}
 return null;
}
test('P5 both tether mirrors and rotating patterns resolve at actual movement and gate speed',()=>{
 for(let z=0;z<100;z++)for(const [name,...ss] of p5Sections(rng(z))){
  let pos=structuredClone(ss[0].initial),elapsed=0;const mem={},gate={};
  for(const s of ss){
   for(let frame=0;frame<Math.round(s.sec*120);frame++){
    elapsed+=1/120;
    for(const k of roles){
     const p=pos[k],i=islandAt(p,islands),dest=islandAt(s.targets[k],islands);
     assert(i>=0&&dest>=0);
     const next=dest===i?null:nextHop(i,dest,s.removed), target=next===null?s.targets[k]:mouth(i,next);
     const d=dist(p,target);
     if(!d&&i===dest)continue;
     const q=p.map((v,j)=>v+(target[j]-v)*(d?Math.min(1,6.4/120/d):0));
     if(dist(q,islands[i])>7.94)continue;
     pos[k]=q;
     if((gate[k]??0)>elapsed)continue;
     for(const j of adjacent(i))if(!s.removed?.includes(j)&&dist(q,mouth(i,j))<.85){pos[k]=mouth(j,i);gate[k]=elapsed+(s.red?7:2);break;}
    }
    if(s.tickCheck)assert.deepEqual(s.tickCheck(pos,mem,(frame+1)/120),[],z+' '+s.name+' tick '+frame);
   }
   assert.deepEqual(s.custom(pos,mem),[],z+' '+name+' '+s.name);
  }
 }
});
test('wrong bait and plant fail; poison grows',()=>{
 const [[,...ss], [,...circuit]]=p5Sections(rng(0));
 const mem={}, setup=ss[0], a=ss[1], positions=structuredClone(a.targets);
 const wrongSetup={...setup.targets,D1:islands[2]};
 assert(setup.custom(wrongSetup,mem).some(x=>x.who==='D1'));
 positions.D4=positions.MT;
 assert(a.custom(positions,mem).some(x=>x.who==='D4'));
 assert(ss[2].visualAt(0,mem)[0].r===5);
 assert(ss[3].visualAt(4,mem)[0].r>5);
 const s=circuit[0];const p=structuredClone(s.targets);p.D4=[s.hazards[0].x,s.hazards[0].y]; 
 const i=0,a0=Math.atan2(23,0),h=s.hazards[i];p.D4=[h.x+5*Math.cos(a0),h.y+5*Math.sin(a0)];
 assert(s.custom(p,{}).some(x=>x.who==='D4'));
});

test('last poison remains active until the southern island returns',()=>{
 const [[,...ss]]=p5Sections(rng(0));
 const mem={};const leave=ss.at(-2);
 let planted;
 for(const step of ss.slice(0,-2)){
  assert.deepEqual(step.custom(step.targets,mem),[]);
  planted=step;
 }
 const stranded=structuredClone(leave.targets);
 stranded.ST=planted.targets.ST;
 assert.deepEqual(leave.tickCheck(stranded,mem,2),[]);
 assert(leave.tickCheck(stranded,mem,3.6).some(x=>x.who==='ST'));
 assert(leave.tickCheck(stranded,mem,5.8).some(x=>x.who==='ST'));
 assert(leave.visualAt(5.8,mem).length===4);
 assert(leave.custom(stranded,mem).some(x=>x.who==='ST'));
 assert(mem.p5poison.length===0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {getPhases} from '../../src/content/raids/fru/realtime/phases.mjs';
import {roles,resolve,hit} from '../../src/content/raids/fru/realtime/rules.mjs';
import {lessonFor} from '../../public/workshop/fru-shared/coach.mjs';
import {applyLiterals,hasHan} from '../i18n/tokens.mjs';
import {dictionary} from '../i18n/dictionaries.mjs';

const copy=structuredClone;
const baseMem=()=>({action:{},facing:Object.fromEntries(roles.map(k=>[k,0])),arenaFaults:new Set(),liveFaults:new Map()});
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const check=(phase,step,index,pos,mem,extra={})=>{
 for(const hero of roles){
  const priorPos=copy(pos),priorMem=copy(mem);
  const l=lessonFor({phase,step,index,pos,mem,hero,...extra});
  assert.deepEqual(pos,priorPos,'coach mutated live positions');
  assert.deepEqual(mem,priorMem,'coach mutated live memory');
  assert(l?.title.startsWith(hero+' · '),phase.id+':'+index+':'+hero);
  assert.equal(typeof l.body,'string');assert(l.body.length>1);
  assert(l.why?.length>1,phase.id+':'+index+':'+hero+' missing explanation');
  assert.equal(l.pause,true);
  assert(l.key.startsWith(phase.id+':'+index));
  if(l.target)assert(l.target.length===2&&l.target.every(Number.isFinite));
  if(l.action)assert(step.action.roles.includes(hero));
  if(l.facing!==null)assert(Number.isFinite(l.facing));
 }
};
test('all six phases, every step and role over randomized seeds expose readable nonmutating lessons',()=>{
 let lessons=0;
 // The CT planner is exercised on real continuous state in a separate test;
 // its actual planning cost is kept out of this broad structural sweep.
 for(let seed=1;seed<=16;seed++){
  for(const p of getPhases(seed)){
   for(const [index,s] of p.steps.entries()){
    if(Number.isFinite(s.ctWaveTime))continue;
    const initial=copy(s.initial||p.steps[index-1]?.targets||s.targets);
    check(p,s,index,initial,baseMem());
    lessons+=roles.length;
   }
  }
 }
 assert(lessons>28000);
 console.log('structural role lessons',lessons);
});
test('P1 delayed clone signal never pre-moves opposite player, no key change on static roles',()=>{
 let delayed=0,unchanged=0;
 for(let seed=1;seed<=16;seed++){
  const phase=getPhases(seed)[0],index=6,step=phase.steps[index],pos=copy(phase.steps[index-1].targets),mem=baseMem();
  for(const hero of roles){
   const a=lessonFor({phase,step,index,pos,mem,hero,t:0}),b=lessonFor({phase,step,index,pos,mem,hero,t:1.24}),c=lessonFor({phase,step,index,pos,mem,hero,t:1.26});
   assert.deepEqual(a.target,b.target);assert.equal(a.key,b.key);
   assert.deepEqual(c.target,step.targetAt(hero,1.26,pos,copy(mem)));
   if(dist(a.target,c.target)>1){assert.notEqual(a.key,c.key);assert.match(a.body,/不要在訊號前預跑/);assert.match(c.body,/向內/);delayed++;}
   else{assert.equal(a.key,c.key);unchanged++;}
  }
 }
 assert(delayed>0&&unchanged>0);
});
test('P2 delayed mark departure, no freeze misleading instruction, and slide uses actual state',()=>{
 for(let seed=1;seed<=16;seed++){
  const phase=getPhases(seed).find(p=>p.id==='p2'),index=26,step=phase.steps[index],pos=copy(phase.steps[index-1].targets),mem=baseMem(),marks=phase.steps[index-1].marks;
  for(const hero of roles){
   const a=lessonFor({phase,step,index,pos,mem,hero,t:1.29}),b=lessonFor({phase,step,index,pos,mem,hero,t:1.31});
   if(marks.includes(hero)){assert.notEqual(a.key,b.key);assert.match(a.body,/稍候再合流/);}
   else assert.equal(a.key,b.key);
  }
  const i=11; const ice=phase.steps[i],hero='MT',safe=copy(ice.targets);
  // On the recommended front, slideNeeded is false: do not show move marker.
  const wait=lessonFor({phase,step:ice,index:i,pos:safe,mem,hero});
  if(ice.slideNeeded(hero,safe[hero],ice)===false){assert.equal(wait.target,null);assert.match(wait.body,/放開移動鍵/);}
  const active=lessonFor({phase,step:ice,index:i,pos:safe,mem,hero,slide:{MT:{dir:[1,0],remaining:17.25}}});
  assert.equal(active.target,null);assert.match(active.body,/17.3y/);
 }
 const p=getPhases(4).find(p=>p.id==='p4'),step=p.steps[28];
 for(const hero of roles){let l=lessonFor({phase:p,step,index:28,pos:copy(step.targets),mem:baseMem(),hero});assert.equal(l.target,null);assert.equal(l.facing,null);assert.match(l.body,/不能調整位置/);}
});
test('P3 face away from actual saved gaze positions, not merely nominal slot; locked return has no waypoint',()=>{
 const phase=getPhases(7).find(x=>x.id==='p3'),index=23,step=phase.steps[index],pos=copy(step.targets),mem=baseMem();
 mem.p3Returns=copy(phase.steps[index+1].targets);
 const eyes=roles.filter(k=>step.status[k].includes('視線'));
 assert.equal(eyes.length,3);
 for(const hero of roles){
  const l=lessonFor({phase,step,index,pos,mem,hero});
  assert(l.facing!==null,hero);
  for(const k of eyes.filter(k=>k!==hero)){
   const here=mem.p3Returns[hero],there=mem.p3Returns[k],a=Math.atan2(there[1]-here[1],there[0]-here[0]);
   const angle=Math.abs(Math.atan2(Math.sin(a-l.facing),Math.cos(a-l.facing)));
   assert(angle>=Math.PI/4,hero+' looked toward '+k);
  }
  const held=lessonFor({phase,step:phase.steps[26],index:26,pos:copy(mem.p3Returns),mem,hero,elapsed:42,frozen:{[hero]:44}});
  assert.equal(held.target,null);assert.equal(held.facing,null);
 }
});
test('P4 CT actual full movement traces expose an independent verified coach route and preserve real white-bed state',()=>{
 let routeCount=0;
 for(const seed of [1,2]){
  const phase=getPhases(seed).find(p=>p.id==='p4');
  let pos=copy(phase.steps[0].initial||phase.steps[0].targets),mem=baseMem();
  for(const [index,s] of phase.steps.entries()){
   mem.action={};mem.arenaFaults=new Set();mem.liveFaults=new Map();
   if(Number.isFinite(s.ctWaveTime)){
    for(const hero of roles){
     const before=copy(mem),point=copy(pos);
     const l=lessonFor({phase,step:s,index,pos,mem,hero});
     assert.deepEqual(mem,before);assert.deepEqual(pos,point);
     // Actual start-of-wave plan should be reachable for the clean canonical
     // run, and avoids all of this pulse's active hazards.
     assert(l.target,seed+':'+index+':'+hero+' no route');
     assert(dist(pos[hero],l.target)<=6.35*s.sec+.12);
     assert(!(s.hazards||[]).some(h=>hit(h,l.target)),seed+':'+index+':'+hero+' bad target '+JSON.stringify(l.target));
     const same=lessonFor({phase,step:s,index,pos,mem,hero,t:.05});
     assert.deepEqual(same.target,l.target,'unchanged discrete state should use cached plan');
     routeCount++;
    }
   }
   const live=[];
   for(let j=1;j<=Math.ceil(s.sec*120);j++){
    const t=Math.min(s.sec,j/120);
    for(const k of roles){
     if(t>=(s.lockAt?.[k]??Infinity))continue;
     const dst=s.targetAt?.(k,t,pos,mem)||s.targets[k],v=dst.map((x,i)=>x-pos[k][i]),d=Math.hypot(...v);
     if(d>1e-7)pos[k]=pos[k].map((x,i)=>x+v[i]*Math.min(6.4/120,d)/d);
    }
    if(s.action)for(const k of s.action.roles)mem.action[k]=t;
    for(const e of s.tickCheck?.(pos,mem,t,s)||[])if(!live.some(x=>x.who===e.who&&x.msg===e.msg))live.push(e);
   }
   const errs=[...resolve(s,pos,mem),...live];assert.deepEqual(errs,[],seed+':'+index+' canonical route');
   s.effects?.(pos,mem,s);
  }
  assert.equal(mem.ctClean.length,8);
 }
 assert.equal(routeCount,128);
});
test('English literal pipeline keeps numerical guidance and discrete decision keys identical',async()=>{
 const temp=mkdtempSync(path.join(tmpdir(),'fru-coach-en-'));
 try{
  const coachPath='public/workshop/fru-shared/coach.mjs',a=applyLiterals(readFileSync(coachPath,'utf8'),coachPath,dictionary(coachPath),{strict:false});
  assert.deepEqual(a.missing,[]);
  writeFileSync(path.join(temp,'coach.mjs'),a.source);
  const enCoach=(await import(pathToFileURL(path.join(temp,'coach.mjs')).href)).lessonFor;
  const rel='src/content/raids/fru/realtime';
  for(const f of readdirSync(rel).filter(x=>x.endsWith('.mjs')&&x!=='ui.mjs')){
   const file=rel+'/'+f,translated=applyLiterals(readFileSync(file,'utf8'),file,dictionary(file),{strict:false});
   assert.deepEqual(translated.missing,[]);
   writeFileSync(path.join(temp,f),translated.source);
  }
  const enPhases=(await import(pathToFileURL(path.join(temp,'phases.mjs')).href)).getPhases;
  const tc=getPhases(4),en=enPhases(4);
  for(const [n,p] of tc.entries()){
   for(const [index,s] of p.steps.entries()){
    // CT actual clone planner has its own real-state trace above.
    if(Number.isFinite(s.ctWaveTime))continue;
    for(const hero of roles){
     const pos=copy(s.initial||p.steps[index-1]?.targets||s.targets),mem=baseMem();
     const a=lessonFor({phase:p,step:s,index,pos,mem,hero}),b=enCoach({phase:en[n],step:en[n].steps[index],index,pos,mem,hero});
     assert.deepEqual([a.target,a.facing,a.pause,a.key],[b.target,b.facing,b.pause,b.key],p.id+':'+index+':'+hero);
     assert(!hasHan(b.body)&&!hasHan(b.title)&&!hasHan(b.why),p.id+':'+index+':'+hero+' untranslated '+b.body+' '+b.why);
    }
   }
  }
 }finally{rmSync(temp,{force:true,recursive:true});}
});

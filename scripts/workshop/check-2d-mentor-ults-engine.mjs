// Coach observations must not mutate canonical state and must tolerate actual
// wrong positions/caches, forced movement, failed mechanics and transitions.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {realtimeLesson} from '../../public/workshop/shared/realtime-lesson-2d.mjs';
import {lessonFor} from '../../public/workshop/fru-shared/coach.mjs';
let runs=0,observations=0,failures=0;
for(const raid of ['dsr','fru','top']){
 const folder='../../src/content/raids/'+raid+'/realtime/';
 const rules=await import(folder+'rules.mjs'),{getPhases}=await import(folder+'phases.mjs');
 const source=fs.readFileSync(new URL(folder+'ui.mjs',import.meta.url),'utf8');
 const code=source.slice(source.indexOf('const $='),source.indexOf('function circle('));
 const reference=new Function('roles','dist','resolve','actorSlide','carrySlides','slideActive','getPhases','document','location','Option','localStorage','addEventListener',code+`
 const coach={enabled:false,paused:false,reset(){}};let lastCoachIndex=-1,lastCoachTime=-Infinity;function maybeCoach(){}
 setPhases(q.get('phase'));$('checkpoint').value='0';start();
 return {tick,keys,read:()=>({phase,index,t,elapsed,state,pos,hero,mem,fails,frozen,slide:typeof slide==='undefined'?{}:slide})};
 `);
 const original=({seed,phaseId,role,variant})=>{
  const nodes=new Map(),element=()=>({value:'',dataset:{},style:{},children:[],textContent:'',replaceChildren(...children){this.children=children;this.value=children[0]?.value??''},append(){},prepend(){},addEventListener(){},focus(){},getContext(){return {}}});
  const document={getElementById:id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)},documentElement:element(),createElement:element,querySelectorAll:()=>[],createTextNode:text=>({text}),addEventListener:()=>{}};
  const location={search:new URLSearchParams({seed,phase:phaseId,role,variant}).toString()};
  const Option=function(text,value){this.value=value;this.text=text;};
  return reference(rules.roles,rules.dist,rules.resolve,rules.actorSlide,rules.carrySlides,rules.slideActive,getPhases,document,location,Option,{getItem:()=>null},()=>{});
 };
 for(const seed of ['5'])for(const variant of raid==='dsr'?['elemental','tw-pf']:['standard'])for(const phase of getPhases(seed,variant))for(const role of ['MT','H1','D3']){
  const a=original({seed,phaseId:phase.id,role,variant});let count=0,lastIndex=-1;
  while(a.read().state==='running'){
   const d=a.read();
   if(lastIndex!==d.index||count%60===0){
    const before=structuredClone({mem:d.mem,pos:d.pos,slide:d.slide,frozen:d.frozen});
    const lesson=(raid==='fru'?lessonFor:realtimeLesson)({...d,raid,step:d.phase.steps[d.index]});
    assert(lesson&&typeof lesson.body==='string'&&lesson.body.length&&lesson.key);
    assert.deepEqual({mem:d.mem,pos:d.pos,slide:d.slide,frozen:d.frozen},before);
    if(lesson.target)assert(lesson.target.length===2&&lesson.target.every(Number.isFinite));
    observations++;lastIndex=d.index;
   }
   const keys=['KeyW','KeyA','KeyS','KeyD'];a.keys.clear();a.keys.add(keys[Math.floor(count/103)%keys.length]);a.tick();count++;assert(count<100000);
  }
  failures+=a.read().fails;runs++;
 }
}
assert(failures>0);console.log({runs,observations,failures});

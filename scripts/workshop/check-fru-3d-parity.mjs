// Independent parity against the actual unmodified 2D browser tick, evaluated
// with minimal inert DOM. The new adapter is not the reference. Both receive
// the same world-space keyboard inputs and manual actions at the same ticks.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createEngine,DT,getPhases,roles} from '../../public/workshop/fru-shared/engine.generated.mjs';
import * as rules from '../../src/content/raids/fru/realtime/rules.mjs';
import {getPhases as canonicalPhases} from '../../src/content/raids/fru/realtime/phases.mjs';
const source=fs.readFileSync(new URL('../../src/content/raids/fru/realtime/ui.mjs',import.meta.url),'utf8');
const code=source.slice(source.indexOf('const $='),source.indexOf('function circle('));
const reference=new Function('roles','dist','resolve','actorSlide','carrySlides','slideActive','getPhases','document','location','Option','localStorage','addEventListener',
 code+`
 const coach={enabled:false,paused:false,reset(){}};let lastCoachIndex=-1,lastCoachTime=-Infinity;function maybeCoach(){}
 setPhases(q.get('phase'));$('checkpoint').value=q.get('checkpoint');start();
 return {tick,keys,action,face,read:()=>({phase,index,t,elapsed,state,pos,fails,hero,mem,flash,mistakes,deviations,myDeviations,frozen,slide})};
 `);
function original({seed,phaseId,role,checkpoint}){
 const nodes=new Map();function element(){return {value:'',dataset:{},style:{},children:[],textContent:'',replaceChildren(...children){this.children=children;this.value=children[0]?.value??''},append(){},prepend(){},addEventListener(){},focus(){},getContext(){return {}}};}
 const document={getElementById:id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)},documentElement:element(),createElement:element,querySelectorAll:()=>[],createTextNode:text=>({text}),addEventListener:()=>{}};
 const location={search:new URLSearchParams({seed,phase:phaseId,role,checkpoint:String(checkpoint)}).toString()};
 const Option=function(text,value){this.value=value;this.text=text;};
 return reference(rules.roles,rules.dist,rules.resolve,rules.actorSlide,rules.carrySlides,rules.slideActive,canonicalPhases,document,location,Option,{getItem:()=>null},()=>{});
}
const vectors=[[[0,0],[]],[[0,-1],['KeyW']],[[1,0],['KeyD']],[[0,1],['KeyS']], [[-1,0],['KeyA']],[[1,-1],['KeyD','KeyW']],[[-1,1],['KeyA','KeyS']]];
const phases=['p1','p2','p25','p3','p4','p5'];
const seeds=(process.env.FRU_SEEDS||'5,17').split(',');
let runs=0,steps=0,samples=0,failures=0;
function read(d){return {phase:d.phase.id,index:d.index,t:d.t,elapsed:d.elapsed,state:d.state,pos:d.pos,fails:d.fails,hero:d.hero,mem:d.mem,flash:d.flash,mistakes:d.mistakes,deviations:d.deviations,myDeviations:d.myDeviations,frozen:d.frozen,slide:d.slide};}
for(const seed of seeds)for(const phaseId of phases)for(const role of roles){
 const config={seed,phaseId,role,checkpoint:0},a=original(config),b=createEngine(config);b.start();
 assert.deepEqual(read(a.read()),read(b.view()),JSON.stringify(config));
 let n=0,lastIndex=-1;
 while(a.read().state==='running'){
  const [v,keys]=vectors[Math.floor(n/31)%vectors.length];a.keys.clear();keys.forEach(k=>a.keys.add(k));
  if(n%47===0){const angle=n%4*Math.PI/2;a.face(angle);b.face(angle);}
  if(n%83===0){a.action();b.action();}
  a.tick();b.tick(v);
  const ad=a.read(),bd=b.view();if(ad.index!==lastIndex||n%120===0||ad.state==='done'){
   assert.deepEqual(read(ad),read(bd),JSON.stringify({...config,tick:n}));
   if(ad.index!==lastIndex){steps++;lastIndex=ad.index;}samples++;
  }
  n++;assert(n<100_000,'run timed out');
 }
 failures+=b.view().fails;runs++;
}
assert(failures>0,'incorrect movement must not silently clear');
console.log({runs,steps,samples,failures,dt:DT});

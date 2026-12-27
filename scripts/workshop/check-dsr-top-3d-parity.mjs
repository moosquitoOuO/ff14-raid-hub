// Compare generated native adapters to actual 2D UI functions, with inert DOM
// and identical world-space keyboard inputs. No bot-success assumptions.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {adapterFor} from '../../public/workshop/realtime-shared/dsr-top.mjs';
import {visibleFrame} from '../../public/workshop/realtime-shared/arena.mjs';
const seeds=(process.env.REALTIME_SEEDS||'5,17').split(',');
const rolesFilter=process.env.REALTIME_ROLES?.split(',');
let runs=0,steps=0,samples=0,failures=0;
const vectors=[[[0,0],[]],[[0,-1],['KeyW']],[[1,0],['KeyD']],[[0,1],['KeyS']],[[-1,0],['KeyA']],[[1,-1],['KeyD','KeyW']],[[-1,1],['KeyA','KeyS']]];
for(const raid of ['dsr','top']){
 const top=raid==='top', {createEngine,getPhases,roles,DT}=await import('../../public/workshop/realtime-shared/'+raid+'.engine.generated.mjs');
 const rules=await import('../../src/content/raids/'+raid+'/realtime/rules.mjs'), {getPhases:canonicalPhases}=await import('../../src/content/raids/'+raid+'/realtime/phases.mjs');
 const source=fs.readFileSync(new URL('../../src/content/raids/'+raid+'/realtime/ui.mjs',import.meta.url),'utf8');
 const code=source.slice(source.indexOf('const $='),source.indexOf('function circle('));
 const reference=new Function('roles','dist','resolve','actorSlide','carrySlides','slideActive','getPhases','document','location','Option','localStorage','addEventListener',code+`
  const coach={enabled:false,paused:false,reset(){}};let lastCoachIndex=-1,lastCoachTime=-Infinity;function maybeCoach(){}
  setPhases(q.get('phase'));$('checkpoint').value=q.get('checkpoint');start();
  return {tick,keys,action,face,read:()=>({phase,index,t,elapsed,state,pos,fails,hero,mem,flash,mistakes,frozen${top?',deviations,myDeviations,slide':''}})};
 `);
 function original({seed,phaseId,role,checkpoint,variant}){
  const nodes=new Map();function element(){return {value:'',dataset:{},style:{},children:[],textContent:'',replaceChildren(...children){this.children=children;this.value=children[0]?.value??''},append(){},prepend(){},addEventListener(){},focus(){},getContext(){return {}}};}
  const document={getElementById:id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)},documentElement:element(),createElement:element,querySelectorAll:()=>[],createTextNode:text=>({text}),addEventListener:()=>{}};
  const location={search:new URLSearchParams({seed,phase:phaseId,role,checkpoint:String(checkpoint),variant}).toString()};
  const Option=function(text,value){this.value=value;this.text=text;};
  return reference(rules.roles,rules.dist,rules.resolve,rules.actorSlide,rules.carrySlides,rules.slideActive,canonicalPhases,document,location,Option,{getItem:()=>null},()=>{});
 }
 function read(d){return {phase:d.phase.id,index:d.index,t:d.t,elapsed:d.elapsed,state:d.state,pos:d.pos,fails:d.fails,hero:d.hero,mem:d.mem,flash:d.flash,mistakes:d.mistakes,frozen:d.frozen,...(top?{deviations:d.deviations,myDeviations:d.myDeviations,slide:d.slide}:{})};}
 for(const seed of seeds)for(const variant of top?['moogle']:['tw-pf','elemental'])for(const phase of getPhases(seed,variant))for(const role of roles.filter(r=>!rolesFilter||rolesFilter.includes(r))){
  const config={seed,phaseId:phase.id,role,checkpoint:0,variant},a=original(config),b=createEngine(config);b.start();
  assert.deepEqual(read(a.read()),read(b.view()),JSON.stringify(config));
  let n=0,lastIndex=-1;
  while(a.read().state==='running'){
   const [v,keys]=vectors[Math.floor(n/31)%vectors.length];a.keys.clear();keys.forEach(k=>a.keys.add(k));
   if(n%47===0){const angle=n%4*Math.PI/2;a.face(angle);b.face(angle);}
   if(n%83===0){a.action();b.action();}
   a.tick();b.tick(v);
   const ad=a.read(),bd=b.view();
   if(ad.index!==lastIndex||n%120===0||ad.state==='done'){
    assert.deepEqual(read(ad),read(bd),JSON.stringify({raid,...config,tick:n}));
    if(ad.index!==lastIndex){steps++;lastIndex=ad.index;}samples++;
   }
   n++;assert(n<150_000,'run timed out');
  }
  failures+=b.view().fails;runs++;
 }
 const adapt=adapterFor(raid);
 for(const phase of getPhases('42',top?'moogle':'tw-pf')){
  const e=createEngine({seed:'42',phaseId:phase.id});
  const f=adapt({...e.view(),hints:false}),v=visibleFrame(f);
  assert.equal(v.radius,e.view().step.arenaRadius);
  assert.equal(f.phase.waymarks.length,8);
  assert.equal(v.hint,null);
  for(const h of v.hazards)assert.ok(f.step.showHazards||h.show||h._repeat&&f.step.showReplay,'future hazard shown to Challenge');
 }
}
assert(failures>0,'wrong movement must not silently clear');
console.log({runs,steps,samples,failures,dt:1/120});

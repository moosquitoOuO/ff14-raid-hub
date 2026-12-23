import {getPhases} from '../../src/content/raids/top/realtime/phases.mjs';
import {roles,resolve,actorSlide,carrySlides,slideActive} from '../../src/content/raids/top/realtime/rules.mjs';
// Exercise the same 120 Hz continuous NPC movement and actual snapshot checks as UI.
// Each checkpoint is tested separately. Kinematic model reports defects, no teleports.
const errors=new Map();
const phaseFilter=process.env.TOP_PHASE;
const limit=Number(process.env.TOP_SEEDS||16);
let tracedSteps=0;
function run(seed,phase){
 for(const cp of phase.checkpoints){
  const init=phase.steps[cp.index].initial;
  const pos=Object.fromEntries(roles.map(k=>[k,[...init[k]]]));
  const mem={facing:Object.fromEntries(roles.map(k=>[k,0])),action:{}};let elapsed=0,slides={};const frozen={};
  const last=phase.steps.length;
  for(let i=cp.index;i<last;i++){
   const s=phase.steps[i],dt=1/120,live=[];tracedSteps++;
   mem.action={};mem.actionPosition={};mem.arenaFaults=new Set();
   for(let t=dt;t<=s.sec+dt;t+=dt){
    elapsed+=dt;
    for(const k of roles){
       if(!slideActive(slides[k])&&((frozen[k]??0)>elapsed||t>=(s.lockAt?.[k]??Infinity)))continue;
       const d=s.targetAt?.(k,t,pos,mem)||s.targets[k];
       let v=d.map((x,j)=>x-pos[k][j]),n=Math.hypot(...v);
       const input=s.slideNeeded?.(k,pos[k],s)===false||n<.01?[0,0]:v;
       const next=actorSlide(slides[k],input,s,k,dt);
       if(next){slides[k]=next.state;v=next.movement;n=Math.hypot(...v);}
       else delete slides[k];
       if(n>1e-8){
         const scale=next?1:Math.min(n,6.8*dt)/n;
         pos[k]=pos[k].map((x,j)=>x+v[j]*scale);
         const radius=s.arenaRadius??20,mag=s.arenaShape==="square"?Math.max(...pos[k].map(Math.abs)):Math.hypot(...pos[k]);
         if(mag>radius){mem.arenaFaults.add(k);pos[k]=s.arenaShape==="square"?pos[k].map(x=>Math.max(-radius+.01,Math.min(radius-.01,x))):pos[k].map(x=>x*(radius-.01)/mag);}
         mem.facing[k]=Math.atan2(v[1],v[0]);
       }
       if(Number.isFinite(s.facing?.[k]))mem.facing[k]=s.facing[k];
    }
    if(s.action?.roles&&t>=s.sec-Math.min(.25,s.sec/2))for(const k of s.action.roles)if(!Number.isFinite(mem.action[k])){mem.action[k]=t;mem.actionPosition[k]=[...pos[k]];}
    if(s.tickCheck)for(const f of s.tickCheck(pos,mem,t,s)||[])if(!live.some(g=>f.msg===g.msg&&f.who===g.who))live.push(f);
    if(t+1e-6>=s.sec)break;
   }
   const solution=[...resolve(s,pos,mem),...live,...(s.advice?.(pos,mem,s)||[]).map(e=>({...e,msg:"莫古力站位提醒: "+e.msg}))];
   for(const e of solution){
    const key=phase.id+' | '+s.name+' | '+e.msg;
    const old=errors.get(key)||{n:0,example:{seed,cp:cp.name,k:e.who,actual:pos[e.who],want:s.targets[e.who]}};
    old.n++;errors.set(key,old);
   }
   if(s.effects)s.effects(pos,mem,s);
   for(const k of roles){const r=s.arenaRadius??20,q=pos[k],d=s.arenaShape==='square'?Math.max(...q.map(Math.abs)):Math.hypot(...q);
    if(d>r+1e-5){const key=phase.id+' | '+s.name+' | 機制位移落在場外';const old=errors.get(key)||{n:0,example:{seed,cp:cp.name,k,actual:q,want:s.targets[k]}};old.n++;errors.set(key,old);
     pos[k]=s.arenaShape==='square'?q.map(v=>Math.max(-r+.01,Math.min(r-.01,v))):q.map(v=>v*(r-.01)/d);}
   }
   for(const k of s.freeze||[])frozen[k]=elapsed+(s.freezeSeconds??1); slides=carrySlides(slides);
  }
 }
}
for(let seed=1;seed<=limit;seed++)for(const p of getPhases(seed))if(!phaseFilter||p.id===phaseFilter)run(seed,p);
for(const [k,v] of errors)console.log(k,v.n,JSON.stringify(v.example));
console.log('distinct failures:',errors.size,'snapshots:',tracedSteps);
if(errors.size)process.exitCode=1;

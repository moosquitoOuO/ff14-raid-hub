import {getPhases} from '../../src/content/raids/dsr/realtime/phases.mjs';
import {roles,resolve} from '../../src/content/raids/dsr/realtime/rules.mjs';
// Exercise the same 120 Hz continuous NPC movement and actual snapshot checks as UI.
// Each checkpoint is tested separately. Kinematic model reports defects, no teleports.
const errors=new Map();
function run(seed,phase){
 for(const cp of phase.checkpoints){
  const init=phase.steps[cp.index].initial;
  const pos=Object.fromEntries(roles.map(k=>[k,[...init[k]]]));
  const mem={facing:Object.fromEntries(roles.map(k=>[k,0])),action:{}};let elapsed=0;const frozen={};
  const last=phase.steps.length;
  for(let i=cp.index;i<last;i++){
   const s=phase.steps[i],dt=1/120,live=[];
   mem.action={};mem.arenaFaults=new Set();
   for(let t=dt;t<=s.sec+dt;t+=dt){
    elapsed+=dt;
    for(const k of roles){
       if((frozen[k]??0)>elapsed||t>=(s.lockAt?.[k]??Infinity))continue;
       const d=s.targetAt?.(k,t,pos,mem)||s.targets[k];
       const v=d.map((x,j)=>x-pos[k][j]),n=Math.hypot(...v);
       if(n>1e-8){
         const scale=Math.min(n,6.8*dt)/n;
         pos[k]=pos[k].map((x,j)=>x+v[j]*scale);
         mem.facing[k]=Math.atan2(v[1],v[0]);
       }
       if(Number.isFinite(s.facing?.[k]))mem.facing[k]=s.facing[k];
    }
    if(s.action?.roles&&t>=s.sec-Math.min(.25,s.sec/2))for(const k of s.action.roles)if(!Number.isFinite(mem.action[k]))mem.action[k]=t;
    if(s.tickCheck)for(const f of s.tickCheck(pos,mem,t,s)||[])if(!live.some(g=>f.msg===g.msg&&f.who===g.who))live.push(f);
    if(t+1e-6>=s.sec)break;
   }
   const solution=[...resolve(s,pos,mem),...live];
   for(const e of solution){
    const key=phase.id+' | '+s.name+' | '+e.msg;
    const old=errors.get(key)||{n:0,example:{seed,cp:cp.name,k:e.who,actual:pos[e.who],want:s.targets[e.who]}};
    old.n++;errors.set(key,old);
   }
   if(s.effects)s.effects(pos,mem,s);
   for(const k of s.freeze||[])frozen[k]=elapsed+(s.freezeSeconds??1);
  }
 }
}
for(const variant of ["elemental","tw-pf"])for(let seed=1;seed<=16;seed++)for(const p of getPhases(seed,variant))run(seed,p);
for(const [k,v] of errors)console.log(k,v.n,JSON.stringify(v.example));
console.log('distinct failures:',errors.size);
if(errors.size)process.exitCode=1;

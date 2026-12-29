// Generated from canonical dsr 2D ui.mjs SHA256 2aa7b0b355802f50200be66620f7592ff1ebb9ab2f51a2eaeb7a15c958edf918
// Run node scripts/workshop/generate-dsr-top-3d-engines.mjs [--check].
import {roles,dist,resolve} from '../../sims/dsr/rules.mjs';
import {getPhases} from '../../sims/dsr/phases.mjs';
export {roles,getPhases};
export const DT=1/120;
const home=(k)=>{const i=roles.indexOf(k);return [(i%4-1.5)*3,i<4?-4:5];};

export function createEngine({seed,phaseId,role='MT',checkpoint=0,variant='tw-pf'}){
 const phase=getPhases(String(seed),variant).find(p=>p.id===phaseId);
 if(!phase)throw Error('Unknown phase: '+phaseId);
 if(!roles.includes(role))throw Error('Unknown role: '+role);
 if(!phase.checkpoints.some(c=>c.index===checkpoint))throw Error('Unknown checkpoint: '+checkpoint);
 const hero=role;
 let index,t,elapsed,state,pos,fails,mem,flash,mistakes,deviations,myDeviations,frozen,slide,last,lockedFace;
 function status(assistance=false){const step=phase.steps[index];
 const values=roles.map(k=>Number.isFinite(step.lockAt?.[k])&&t>=step.lockAt[k]?'凍結・無法移動':(!assistance?step.challengeStatus?.[k]:undefined)??step.statusAt?.(mem,k,step,t)??step.status?.[k]??(step.marks?.includes(k)?'點名':'—'));
 return values; }

 function reset(){
 index=checkpoint;t=elapsed=fails=0;mem={facing:Object.fromEntries(roles.map(k=>[k,0])),action:{}};flash=[];frozen={};mistakes=0;state='ready';
 const init=phase.steps[index].initial||phase.steps[index].spawn;
 pos=Object.fromEntries(roles.map(k=>[k,[...(init?.[k]||home(k))]]));
 last=null; lockedFace=null; slide={};deviations=myDeviations=0;
}

 function motion(k,v,len,s){
 const p=pos[k], n=Math.hypot(...v);
 if(n<1e-8||!len)return;
 if(n>len)v=v.map(x=>x*len/n);
 const q=[p[0]+v[0],p[1]+v[1]],r=s.arenaRadius??20,d=s.arenaShape==="square"?Math.max(...q.map(Math.abs)):Math.hypot(...q);
 if(d>r){ if(k===hero){mem.arenaFaults??=new Set();mem.arenaFaults.add(k);}if(s.arenaShape==="square"){q[0]=Math.max(-r+.01,Math.min(r-.01,q[0]));q[1]=Math.max(-r+.01,Math.min(r-.01,q[1]));}else{q[0]*=(r-.01)/d;q[1]*=(r-.01)/d;} }
 mem.facing[k]=k===hero&&Number.isFinite(lockedFace)?lockedFace:Math.atan2(v[1],v[0]);p[0]=q[0];p[1]=q[1];
}

 function tick(input=[0,0],facing=null){
 if(state!=='running')return null;
 lockedFace=Number.isFinite(facing)?facing:null;
 if(lockedFace!==null)mem.facing[hero]=lockedFace;
 const s=phase.steps[index];elapsed+=DT;t+=DT;
 let v=input.map(x=>(Number.isFinite(x)?x:0)*6.4*DT);
 if((frozen[hero]??0)<=elapsed&&t<(s.lockAt?.[hero]??Infinity))motion(hero,v,6.4*DT,s);
 for(const k of roles)if(k!==hero&&(frozen[k]??0)<=elapsed&&t<(s.lockAt?.[k]??Infinity)&&s.targets?.[k]){
   const dst=s.targetAt?.(k,t,pos,mem)||s.targets[k];
   motion(k,[dst[0]-pos[k][0],dst[1]-pos[k][1]],6.8*DT,s);
   if(Number.isFinite(s.facing?.[k]))mem.facing[k]=s.facing[k];
 }
 if(s.action?.roles&&t>=s.sec-Math.min(.25,s.sec/2))for(const k of s.action.roles)if(k!==hero&&!Number.isFinite(mem.action[k]))mem.action[k]=t;
 if(s.tickCheck){const errors=s.tickCheck(pos,mem,t,s)||[];for(const err of errors){mem.liveFaults??=new Map();mem.liveFaults.set(err.who+':'+err.msg,err);}}
 if(t+1e-6<s.sec)return;
 flash=[...(s.hazards||[]),...(s.repeat&&mem.cone?[mem.cone]:[])];
 const result=resolve(s,pos,mem);
 for(const err of mem.liveFaults?.values()||[])if(!result.some(x=>x.msg===err.msg&&x.who===err.who))result.push(err);
 flash.push(...mem.resolvedShapes);
 if(s.effects)s.effects(pos,mem,s);
 for(const k of s.freeze||[]) frozen[k]=elapsed+(s.freezeSeconds??1);
 const involved=result.filter(f=>f.who===hero);
 if(result.length){if(involved.length)mistakes++;fails++;}
 const guidance=[];
 last={index,name:s.name,result,guidance,involved};
 if(index===phase.steps.length-1){state='done';return last;}
 index++;t=0;mem.action={};mem.arenaFaults=new Set();mem.liveFaults=new Map();return last;
}

 function start(){reset();state='running';}
 function pause(){if(state==='running')state='paused';}
 function resume(){if(state==='paused')state='running';}
 function face(a){if(state==='running'&&Number.isFinite(a))mem.facing[hero]=a;}
 function action(){
   const a=phase.steps[index].action;
   if(state!=='running'||!a?.roles?.includes(hero)||Number.isFinite(mem.action[hero]))return false;
   mem.action[hero]=t;return true;
 }
 function view(){return {phase,step:phase.steps[index],index,t,elapsed,state,pos,fails,hero,mem,flash,mistakes,deviations,myDeviations,frozen,slide,last};}
 reset();
 return Object.freeze({start,pause,resume,reset,tick,face,action,view,status});
}

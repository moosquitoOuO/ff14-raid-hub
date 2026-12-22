import early from './early.mjs';
import mid from './mid.mjs';
import late from './late.mjs';
import {rng,roles} from './rules.mjs';
export function getPhases(seed,variant="elemental"){
  const phases=[...early(rng(String(seed)+':early')),...mid(rng(String(seed)+':mid')),...late(rng(String(seed)+':late'),variant)];
  return phases.map(p=>{
    const arenaShape=['p1','p3','p4','p6','p7'].includes(p.id)?'square':'circle';
    const arenaRadius=p.id==='p1'?22:21;
    let n=0;
    const steps=[],checkpoints=[];
    for(const [name,...ss] of p.sections){
      if(!ss.length) throw Error(p.id+' empty section '+name);
      const start=steps.length;
      checkpoints.push({name,index:start,id:p.id+'-'+n++,brief:p.brief});
      for(let i=0;i<ss.length;i++){
        const step=ss[i];
        if(!Number.isFinite(step.sec)||step.sec<=0)throw Error(p.id+' invalid time '+step.name);
        if(!step.targets||roles.some(k=>!step.targets[k]?.every(Number.isFinite)))throw Error(p.id+' missing role '+step.name);
        steps.push({arenaShape,arenaRadius,...step,initial:i===0?(step.initial||steps.at(-1)?.targets||step.targets):step.initial});
      }
    }
    return {...p,steps,checkpoints};
  });
}

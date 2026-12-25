import p1 from './p1.mjs';
import p2 from './p2.mjs';
import p3 from './p3.mjs';
import p4 from './p4.mjs';
import p5 from './p5.mjs';
import {rng,roles} from './rules.mjs';
// 日野 inner-ring preset: game center (100,100), +x east, +y south.
// Source: https://tuufless.github.io/xivjp/ultimates/fru/ (JP Lily Doll/Nukemaru).
// Taiwan Hino reference permits outer-ring variants, but uses the inner ring by default.
export const HINO_WAYMARKS=Object.freeze([
 ['A',0,-10],['B',10,0],['C',0,10],['D',-10,0],
 ['1',7.071,-7.071],['2',7.071,7.071],['3',-7.071,7.071],['4',-7.071,-7.071]
].map(Object.freeze));
export function getPhases(seed){
 const phases=[...p1(rng(String(seed)+':p1')),...p2(rng(String(seed)+':p2')),...p3(rng(String(seed)+':p3')),...p4(rng(String(seed)+':p4')),...p5(rng(String(seed)+':p5'))];
 return phases.map(p=>{
  const arenaShape=p.arenaShape||'circle',arenaRadius=p.arenaRadius||20;
  let n=0;const steps=[],checkpoints=[];
  for(const [name,...ss] of p.sections){
   if(!ss.length)throw Error(p.id+' empty section '+name);
   checkpoints.push({name,index:steps.length,id:p.id+'-'+n++,brief:p.brief});
   for(let i=0;i<ss.length;i++){
    const step=ss[i];
    if(!Number.isFinite(step.sec)||step.sec<=0)throw Error(p.id+' invalid time '+step.name);
    if(!step.targets||roles.some(k=>step.targets[k]?.length!==2||!step.targets[k].every(Number.isFinite)))throw Error(p.id+' missing role '+step.name);
    steps.push({arenaShape,arenaRadius,...step,initial:i===0?(step.initial||steps.at(-1)?.targets||step.targets):step.initial});
   }
  }
  return {...p,waymarks:HINO_WAYMARKS,steps,checkpoints};
 });
}

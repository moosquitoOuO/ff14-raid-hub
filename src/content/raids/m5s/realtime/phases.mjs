import {early} from './early.mjs';
import {late} from './late.mjs';
function stitch(id,title,sections) {
 if(!sections.length) throw new Error('Missing sections for '+id);
 let index=0;
 const checkpoints=sections.map(p=>{
   const v={name:p.title,id:p.id,index,brief:p.brief};index+=p.steps.length;return v;
 });
 return {id,title,brief:sections[0].brief,checkpoints,steps:sections.flatMap(p=>p.steps)};
}
export function getPhases(seed){
 const later=late(seed);
 return [...early(seed),
   stitch('p2','P2 · 返場夜狂熱',later.filter(({id})=>['waves','frog-lanes','disco-frogs','encore'].includes(id))),
   stitch('p3','P3 · 高能夜狂熱',later.filter(({id})=>['frog-finale','final-floor'].includes(id)))];
}

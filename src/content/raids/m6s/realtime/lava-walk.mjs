import {dist,roles} from './rules.mjs';

export const drySegment=(a,b,isLava)=>{
 const n=Math.max(1,Math.ceil(dist(a,b)*4));
 for(let i=0;i<=n;i++)if(isLava(a.map((x,j)=>x+(b[j]-x)*i/n)))return false;
 return true;
};
const cells=new WeakMap();
function dryCells(isLava){
 if(cells.has(isLava))return cells.get(isLava);
 const map=new Map();
 for(let y=-19;y<=19;y++)for(let x=-19;x<=19;x++)if(!isLava([x,y]))map.set(x+','+y,[x,y]);
 cells.set(isLava,map);return map;
}
export function dryRoute(start,goal,isLava){
 if(drySegment(start,goal,isLava))return [goal];
 if(isLava(start)||isLava(goal))return [];
 const graph=dryCells(isLava),open=[],best=new Map(),prev=new Map();
 for(let y=Math.floor(start[1])-1;y<=Math.ceil(start[1])+1;y++)
  for(let x=Math.floor(start[0])-1;x<=Math.ceil(start[0])+1;x++){
   const p=graph.get(x+','+y);
   if(p&&drySegment(start,p,isLava)){const q=p.join(',');best.set(q,dist(start,p));open.push(p);}
  }
 while(open.length){
  open.sort((a,b)=>(best.get(b.join(','))+dist(b,goal))-(best.get(a.join(','))+dist(a,goal)));
  const p=open.pop(),q=p.join(','),g=best.get(q);
  if(drySegment(p,goal,isLava)){
   const back=[goal,p];let at=q;
   while(prev.has(at)){at=prev.get(at);back.push(graph.get(at));}
   return back.reverse();
  }
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   if(dx===0&&dy===0)continue;
   const node=(p[0]+dx)+','+(p[1]+dy),a=graph.get(node),cost=g+Math.hypot(dx,dy);
   if(a&&(!best.has(node)||best.get(node)>cost)&&drySegment(p,a,isLava)){
    best.set(node,cost);prev.set(node,q);open.push(a);
   }
  }
 }
 return [];
}
export function safeNpcTarget(step,key,at,goal,mem){
 if(!step.lavaCheck||!goal)return goal;
 if(mem.navStep!==step){mem.navStep=step;mem.nav={};}
 const waypoints=mem.nav[key]??=dryRoute(at,goal,step.lavaCheck);
 while(waypoints.length>1&&dist(at,waypoints[0])<1e-7)waypoints.shift();
 return waypoints[0]||at;
}
export function markLavaExposure(step,pos,mem){
 if(step.flight||!step.lavaCheck)return;
 for(const k of roles)if(step.lavaCheck(pos[k]))(mem.lavaTouched??=new Set()).add(k);
}
export function lavaExposureEvents(mem){
 const events=[...(mem.lavaTouched||[])].map(who=>({who,msg:'踩進熔岩'}));
 mem.lavaTouched=null;return events;
}

// MMW Zari diagrams: https://xivstrat.cn/07/m7s/p2
// https://cos.xivstrat.cn/07/m7s/strange_seeds/zari_safe_zone_only.webp
// https://cos.xivstrat.cn/07/m7s/strange_seeds/zari_stack.webp
// Source horizontal map (1500×747 pixels): playfield ~19..1482 ×18..729.
// Internal coordinates are (picture vertical, picture horizontal), 25×50y.
// The UI mirrors internal X to put true north up. Do not mutate fixed flower sites.
import {dist,hit,roles} from './rules.mjs';
export const octile=(a,b)=>{const [x,y]=a.map((n,i)=>Math.abs(n-b[i]));return Math.max(x,y)+(Math.SQRT2-1)*Math.min(x,y);};
const pix=([u,v])=>[(v-373.5)/28.44,(u-750.5)/29.26];
const left=[[285,188],[380,93],[480,188],[453,216],[313,216]].map(pix);
const right=[[913,93],[938,73],[1095,73],[1110,87],[1110,214],[1040,214]].map(pix);
function inside(p,poly){
 let sign=0;
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],cross=(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),s=Math.sign(cross);
  if(Math.abs(cross)/dist(a,b)<.35||sign&&s!==sign)return false;sign=s;
 }
 return true;
}
const grid=[];for(let x=-12;x<=12;x+=.5)for(let y=-24;y<=24;y+=.5)grid.push([x,y]);
const green=[left,right].map(poly=>grid.filter(p=>inside(p,poly)));
const noLines=(points,p,width=4.25)=>points.every(([x,y])=>[0,1,2,3].every(i=>!hit({kind:'rect',x,y,w:116,h:width,a:i*Math.PI/4},p)));
const circleClear=(points,p,margin=6.35)=>points.every(q=>dist(p,q)>margin);
const sides=['MT','ST','H1','H2'];
// Small bounded memoization: unique geometry/mark-role routes repeat across
// seeds. Cache only deterministic source-plan points, never runtime state.
const routeMemo=new Map(),finishMemo=new Map();
function remember(m,key,value){if(m.size>4096)m.clear();m.set(key,value);return value;}
// XivStrat P2 timeline: actual preview, damage, star-line completion, and wall release.
// Preserve all source-clock gaps, especially the fifth marker's separate 4.989s window.
export const zariClock={flare:280.745,preview:[288.986,294.021,299.013,304.009,313.853],damage:[293.975,299.013,304.009,308.997,318.842],lines:[298.624,303.664,308.658,313.647,323.532],release:320.310};
export const zariPairs=[['MT','D1'],['ST','D2'],['H1','D3'],['H2','D4']];
// MMW P2: fifth Killer Seeds marks either all four T/H or all four DPS.
// The marked member owns the damage and actual flower center; the pair's
// fixed position and its two members do not change with the marker team.
export function zariFifthStackPacket(markTH){
 const side=markTH?0:1,marks=zariPairs.map(p=>p[side]);
 return {stackMarkerTeam:markTH?'TH':'DPS',marks,bloom:[...marks],
   checks:zariPairs.map(p=>({kind:'stack',target:p[side],r:6,roles:[...p]})),
   flowerBuddies:Object.fromEntries(zariPairs.map(p=>[p[side],p[1-side]]))};
}
export function zariFifthCoachNote(step,hero){
 if(!step.stackMarkerTeam)return '';
 return step.marks.includes(hero)?'你是這輪分攤點名，與固定搭檔分攤；冰花將留在你實際站的位置。':'你未被點名，仍要與被點名的固定搭檔一起分攤。';
}

export function zariRoleRoutes({sign,shortNear,out,thOrder,dOrder}){
 const f=p=>p.map(v=>v*sign), inv=f;
 const odd={th:[-11.5,0],melee:[-11.4,-23.5],D3:[shortNear?11.2:-11.2,shortNear?-23.5:23.5],D4:[11,0]};
 const even={th:[-3.4,-3.4],melee:[-3.5,-21],D3:[-3.5,shortNear?-21:21],D4:[7.4,14.1]};
 const pairs=zariPairs,sites=[odd.melee,odd.th,odd.D3,odd.D4];
 const preFlower={},bridgeMap={};
 const pairMap=Object.fromEntries(pairs.flatMap((pair,i)=>pair.map(k=>[k,sites[i]])));
 const rounds=thOrder.map((th,i)=>{const d=dOrder[i],spots=i%2?even:odd;return {bloom:[th,d],centers:[spots.th,spots[d]||spots.melee],wait:{}};});
 // For each role, choose only original green regions when unmarked, or the
 // precise marked/tether-assigned source spot. Optimize actual 8-way input cost.
 for(const k of roles){
  const initial=inv(out[k]);const prep=k==='D3'?odd.D3:k==='D4'?odd.D4:green[0].reduce((a,b)=>octile(initial,a)<octile(initial,b)?a:b);
  if(octile(initial,prep)>(zariClock.preview[0]-zariClock.flare)*6.4-.35)return {ok:false,role:k,round:0};preFlower[k]=f(prep);
  const key=JSON.stringify([shortNear,k,prep,sides.includes(k)?thOrder.indexOf(k):dOrder.indexOf(k),dOrder.map(d=>d==='D1'||d==='D2'?'M':d)]);
  let path=routeMemo.get(key);
  if(!path){
  let prev=[{p:prep,score:0,path:[]}];
  for(let i=0;i<6;i++){
   let choices,curr=rounds[i];const previous=i&&i<=4?rounds[i-1].centers:[];
   const spots=i%2?even:odd;
   if(i===5)choices=[pairMap[k]];
   else if(i===4){
    // Fourth star line resolves before the fifth stack cue. Avoid that line
    // in a source green region (TH/melee) or the appropriate odd endpoint
    // (ranged); only move to the pair after its actual marker appears.
    choices=k==='D3'?[odd.D3]:k==='D4'?[odd.D4]:sides.includes(k)?green.flat():green[0];
   }else if(curr.bloom.includes(k))choices=[sides.includes(k)?spots.th:spots[k]||spots.melee];
   else if(k==='D3')choices=[i%2&&shortNear&&['D1','D2'].includes(curr.bloom[1])?[3.5,-21]:spots.D3];
   else if(k==='D4')choices=[spots.D4];
   else choices=sides.includes(k)?green.flat():green[0];
   const other=i===5?sites.filter(p=>p!==pairMap[k]):i===4?[]:curr.centers.filter((_,j)=>curr.bloom[j]!==k);
   choices=choices.filter(p=>noLines(previous,p,i===4?4.75:4.25)&&circleClear(other,p));
   const nodes=[];
   for(const q of choices){let best=null;for(const a of prev){
     const distance=octile(a.p,q),budget=(i===0?zariClock.damage[0]-zariClock.preview[0]:i<=3?zariClock.lines[i-1]-zariClock.preview[i]:i===4?zariClock.lines[3]-zariClock.damage[3]:zariClock.damage[4]-zariClock.preview[4])*6.4;
     if(distance>budget-.35)continue;
     const score=a.score+distance;
     if(!best||score<best.score)best={p:q,score,path:[...a.path,q]};
   }if(best)nodes.push(best);}
   if(!nodes.length)return {ok:false,role:k,round:i+1,sign,shortNear,thOrder,dOrder,from:prev.map(a=>a.p),choices};
   prev=nodes;
  }
  const best=prev.reduce((a,b)=>a.score<b.score?a:b);
  path=remember(routeMemo,key,best.path);
  }
  for(let i=0;i<4;i++)rounds[i].wait[k]=f(path[i]);
  bridgeMap[k]=f(path[4]);pairMap[k]=f(path[5]);
 }
 const finish={};const actual= pairs.map(([,k])=>pairMap[k]);
 for(const k of roles){
  const key=JSON.stringify([shortNear,sign,pairMap[k]]);let v=finishMemo.get(key);
  if(!v)v=remember(finishMemo,key,grid.map(f).filter(p=>noLines(actual,p,5.5)).sort((a,b)=>octile(pairMap[k],a)-octile(pairMap[k],b))[0]);
  if(!v||octile(pairMap[k],v)>(zariClock.lines[4]-zariClock.damage[4])*6.4-.35)return {ok:false,role:k,round:6};finish[k]=[...v];
 }
 return {ok:true,preFlower,rounds:rounds.map(({bloom,wait})=>({bloom,wait})),bridgeMap,pairMap,finish};
}

import {getPhases,roles} from './phases.mjs';
export {getPhases,roles};
export const DT=1/120;
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
export function hits(h,p){
 const dx=p[0]-h.x,dy=p[1]-h.y,d=Math.hypot(dx,dy),a=h.a??0;
 if(h.kind==='circle')return d<=h.r;
 if(h.kind==='donut')return d>=h.inner&&d<=h.r;
 if(h.kind==='cone')return d<=h.r&&Math.abs(Math.atan2(Math.sin(Math.atan2(dy,dx)-a),Math.cos(Math.atan2(dy,dx)-a)))<=h.arc/2;
 if(h.kind==='rect'){const c=Math.cos(a),s=Math.sin(a);return Math.abs(dx*c+dy*s)<=h.w/2&&Math.abs(-dx*s+dy*c)<=h.h/2;}
 return false;
}
const circle=(p,r,positive=false)=>({kind:'circle',x:p[0],y:p[1],r,positive});
const sector=(p,a,arc,r=60,positive=false)=>({kind:'cone',x:p[0],y:p[1],a,arc,r,positive});
const line=(p,a,width,r=60,positive=false)=>({kind:'rect',x:p[0]+r/2*Math.cos(a),y:p[1]+r/2*Math.sin(a),a,w:r,h:width,positive});
export function evaluate(s,pos,mem){
 const result=[],flash=[],guidance=[];
 const fail=(who,msg)=>{if(!result.some(f=>f.who===who&&f.msg===msg))result.push({who,msg});};
 const only=(rs)=>rs||roles;
 const aoe=(h,rs=roles)=>{flash.push(h);for(const k of rs)if(hits(h,pos[k]))fail(k,'被範圍攻擊命中');};
 for(const h of s.hazards||[])aoe(h,only(h.roles));
 for(const c of s.checks||[]){
  const rs=only(c.roles);const origin=c.origin||[0,0];
  if(c.kind==='spread'){
   for(const k of rs){const h=circle(pos[k],c.r);flash.push(h);for(const q of roles)if(q!==k&&hits(h,pos[q])){fail(k,'分散重疊');fail(q,'被別人的分散命中');}}
  }else if(c.kind==='stack'){
   const center=c.target?pos[c.target]:c.center;const h=circle(center,c.r,true);flash.push(h);
   const occ=roles.filter(k=>hits(h,pos[k]));if(rs.some(k=>!occ.includes(k))||occ.some(k=>!rs.includes(k))){for(const k of [...new Set([...rs,...occ])])fail(k,'分攤人員錯誤');}
  }else if(c.kind==='tower'){
   const h=circle(c.center,c.r,true);flash.push(h);const occ=roles.filter(k=>hits(h,pos[k]));
   if(occ.length!==rs.length||occ.some(k=>!rs.includes(k))){for(const k of [...new Set([...rs,...occ])])fail(k,'踩塔人數或分工錯誤');}
   if(c.poison){for(const k of occ){if(mem.poison?.includes(k))fail(k,'尚有易傷，不能連續踩塔');if(!mem.poison?.includes(k))mem.poison.push(k)}}
  }else if(c.kind==='coneSpread'){
   for(const k of rs){const h=sector(origin,angle(origin,pos[k]),c.arc,c.r??60);flash.push(h);for(const q of roles)if(q!==k&&hits(h,pos[q])){fail(k,'扇形引導重疊');fail(q,'被其他扇形命中');}}
  }else if(c.kind==='coneGroup'){
   const h=sector(origin,angle(origin,pos[c.target]),c.arc,c.r??60,true);flash.push(h);
   const occ=roles.filter(k=>hits(h,pos[k]));if(rs.some(k=>!occ.includes(k))||occ.some(k=>!rs.includes(k))){for(const k of [...new Set([...rs,...occ])])fail(k,'扇形引導或分攤錯誤');}
  }else if(c.kind==='lineGroup'){
   const h=line(origin,angle(origin,pos[c.target]),c.width,c.r??60,true);flash.push(h);
   const occ=roles.filter(k=>hits(h,pos[k]));if(rs.some(k=>!occ.includes(k))||occ.some(k=>!rs.includes(k))){for(const k of [...new Set([...rs,...occ])])fail(k,'直線分攤人員錯誤');}
  }else if(c.kind==='nearest'||c.kind==='farthest'){
   const candidates=(c.candidates||roles).filter(k=>!c.exclude?.includes(k)).sort((a,b)=>(dist(pos[a],origin)-dist(pos[b],origin))*(c.kind==='nearest'?1:-1));
   const chosen=candidates.slice(0,rs.length);if(chosen.some(k=>!rs.includes(k))){for(const k of [...new Set([...rs,...chosen])])fail(k,'引導目標錯誤');}
   if(c.r){for(const k of chosen){const h=circle(pos[k],c.r);flash.push(h);for(const q of roles)if(q!==k&&hits(h,pos[q]))fail(q,'被引導範圍波及');}}
  }else if(c.kind==='distance'){
   if(dist(pos[c.a],pos[c.b])<c.min){fail(c.a,'距離衰減連線太短');fail(c.b,'距離衰減連線太短');}
  }else if(c.kind==='orbWave'){
   // Sort on the actual target-circle distance, reserve each hit actor once
   // per half. Purple only checks tank role, while assignments are strategy.
   const chosen=[];
   for(const side of [-1,1]){
    const os=c.orbs.filter(o=>o.side===side);
    const candidates=roles.filter(k=>pos[k][0]*side>0).sort((a,b)=>dist(pos[a],origin)-dist(pos[b],origin));
    for(let i=0;i<os.length;i++){
     const k=candidates[i];if(!k){for(const expected of os[i].expected?[os[i].expected]:roles)fail(expected,'沒有玩家引導球');continue;}
     chosen.push(k);
     if(os[i].expected&&k!==os[i].expected)guidance.push({who:k,msg:'MMW 順位建議：此球應由 '+os[i].expected+' 引導（攻略提醒，不計機制失誤）'});
     if(os[i].purple&&!k.startsWith('T')&&!['MT','ST'].includes(k))fail(k,'紫球死刑需要坦克引導');
     const h=circle(pos[k],6);flash.push(h);
     // Action 46230/46232 is a 6y player-targeted circle; status 3935 has
     // GreenOrb/RedOrb as source. Model every struck recipient, including
     // splash bystanders, with the packet-long sampled vulnerability.
     for(const q of roles.filter(q=>hits(h,pos[q]))){
      if(mem.poison.includes(q))fail(q,'毒易傷期間不可再次引導球');
      else mem.poison.push(q);
      if(q!==k)fail(q,'被其他球爆炸波及');
     }
    }
   }
  }else if(c.kind==='custom'){
   c.resolve(pos,mem,fail,flash,guidance);
  }
 }
 return {result,flash,guidance};
}
const clone=p=>Object.fromEntries(roles.map(k=>[k,[...p[k]]]));
export function createEngine({seed,phaseId,role='MT',checkpoint=0}){
 const phase=getPhases(seed).find(p=>p.id===phaseId);if(!phase||!roles.includes(role))throw Error('Invalid practice selection');
 const hero=role; let index,t,elapsed,state,pos,mem,flash,failCount,mistakes,guideCount,myDeviations,events,slide,frozen;
 const define=()=>phase.steps[index];
 function reset(){
  index=phase.checkpoints.some(x=>x.index===checkpoint)?checkpoint:0;t=elapsed=failCount=mistakes=guideCount=myDeviations=0;state='ready';
  pos=clone(define().initial||phase.start);mem={tickFailures:[],tickFlash:[],facing:Object.fromEntries(roles.map(k=>[k,-Math.PI/2])),poison:[],dropped:[],action:{},data:{}};flash=[];events=[];frozen={};slide={};
  define().enter?.(pos,mem);
 }
 function view(){const base=define(),step=base.statusAt?{...base,status:base.statusAt(mem,pos)}:base;return {phase,step,hero,index,t,elapsed,state,pos,mem,flash,mistakes,fails:failCount,deviations:guideCount,myDeviations,events,slide,frozen};}
 function move(k,direction){
  const s=define(),p=pos[k],w=s.arenaHalfWidth??20,h=s.arenaHalfHeight??20;
  let x=p[0]+direction[0],y=p[1]+direction[1];const center=s.arenaCenter||[0,0];
  if(s.arenaShape==='circle'){const r=s.arenaRadius??20,n=Math.hypot(x,y);if(n>r-.2){x*= (r-.2)/n;y*= (r-.2)/n;}}
  else {x=Math.max(center[0]-w+.2,Math.min(center[0]+w-.2,x));y=Math.max(center[1]-h+.2,Math.min(center[1]+h-.2,y));}
  if(s.arenaRects&&!s.arenaRects.some(([a,b,w,h])=>x>=a&&x<=a+w&&y>=b&&y<=b+h)){
   if(!mem.tickFailures.some(q=>q.who===k&&q.msg==='走出小島地板'))mem.tickFailures.push({who:k,msg:'走出小島地板'});return;
  }
  if(s.blocked?.([x,y],t,k,mem)){if(!mem.tickFailures.some(q=>q.who===k&&q.msg==='碰到蛇身'))mem.tickFailures.push({who:k,msg:'碰到蛇身'});return;}
  if(Math.hypot(...direction)>.0001)mem.facing[k]=Math.atan2(direction[1],direction[0]);pos[k]=[x,y];
 }
 function tick(vector=[0,0],locked=null){
  if(state!=='running')return null;
  const s=define();t+=DT;elapsed+=DT;
  let m=Math.hypot(...vector);if(m>0){let speed=6.4*DT/Math.max(1,m);if(!s.frozenRoles?.includes(hero))move(hero,vector.map(v=>v*speed));}
  if(Number.isFinite(locked))mem.facing[hero]=locked;
  for(const k of roles)if(k!==hero&&!s.frozenRoles?.includes(k)){
   const dest=s.targetAt?.(k,t,pos,mem)||s.targets?.[k]; if(!dest)continue;
   const v=[dest[0]-pos[k][0],dest[1]-pos[k][1]],n=Math.hypot(...v);if(n>0)move(k,v.map(z=>z*Math.min(1,6.8*DT/n)));if(s.facingTargets&&Number.isFinite(s.facingTargets[k]))mem.facing[k]=s.facingTargets[k];
  }
  s.update?.(pos,mem,t,DT);
  if(t+1e-6<s.sec)return null;
  const rr=evaluate(s,pos,mem);flash=[...rr.flash,...mem.tickFlash];
  const result=[...rr.result,...mem.tickFailures];mem.tickFailures=[];mem.tickFlash=[];const involved=result.filter(f=>f.who===hero), guidance=[...rr.guidance];
  if(result.length){failCount++;if(involved.length)mistakes++;}
  if(s.targets&&s.advisory)for(const k of roles){if(dist(pos[k],s.targets[k])>s.advisory)guidance.push({who:k,msg:'與攻略建議站位不同'});}
  if(guidance.length){guideCount++;if(guidance.some(f=>f.who===hero))myDeviations++;}
  s.after?.(pos,mem);mem.action={};
  // All scenarios end explicitly at their last implemented packet; not a raid clear.
  const event={name:s.name,result,involved,guidance};events.push(event);
  if(index>=phase.steps.length-1){state='done';return event;}
  index++;t=0;define().enter?.(pos,mem);return event;
 }
 reset();
 return {view,tick,reset,start(){if(state==='ready')state='running';},pause(){if(state==='running')state='paused';},resume(){if(state==='paused')state='running';},face(a){if(Number.isFinite(a))mem.facing[hero]=a;},action(){const a=define().action;if(state!=='running'||!a||mem.action[hero])return false;mem.action[hero]=true;return true;},status(){return roles.map(k=>view().step.status?.[k]||'—');}};
}

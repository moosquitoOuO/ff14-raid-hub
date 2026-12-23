export const roles = ['MT','ST','H1','H2','D1','D2','D3','D4'];
export const dist = (p,q) => Math.hypot(p[0]-q[0],p[1]-q[1]);
export const angle = (p,x=0,y=0) => Math.atan2(p[1]-y,p[0]-x);
export const delta = (a,b) => Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function rng(seed){
 let x=2166136261; for(const ch of String(seed)) x=Math.imul(x^ch.charCodeAt(0),16777619);
 return ()=>(x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296;
}
export function hit(h,p){
 const dx=p[0]-h.x,dy=p[1]-h.y,d=Math.hypot(dx,dy);
 if(h.kind==='circle') return d<=h.r;
 if(h.kind==='donut') return d>=h.inner&&d<=h.r;
 if(h.kind==='cone') return d<=h.r&&Math.abs(delta(Math.atan2(dy,dx),h.a))<h.arc/2;
 if(h.kind==='rect'){
   const c=Math.cos(h.a||0),s=Math.sin(h.a||0);
   return Math.abs(dx*c+dy*s)<=h.w/2&&Math.abs(-dx*s+dy*c)<=h.h/2;
 }
 return false;
}
// A slide is a locked-direction displacement, not a speed modifier or a move-to-target.
// One state per actor, retained through cleave snapshots if still moving: no input = no slide; after initiating, all later
// movement input is ignored until the exact distance is exhausted (even if released).
export function roleSlideDistance(step,role){
 const d=typeof step.slideDistance==='number'?step.slideDistance:step.slideDistance?.[role];
 return Number.isFinite(d)&&d>0&&(!step.slideRoles||step.slideRoles.includes(role))?d:0;
}
export function advanceSlide(state,input,distance,dt,speed=12){
 const n=Math.hypot(...input);
 if(state==null&&n>1e-8)state={dir:input.map(v=>v/n),remaining:distance,speed};
 if(state==null||state.remaining<=1e-8)return {state,movement:[0,0]};
 const d=Math.min(state.remaining,(state.speed??speed)*dt);
 return {state:{...state,remaining:Math.max(0,state.remaining-d)},movement:state.dir.map(v=>v*d)};
}
// Carry unfinished forced movement through an attack's snapshot into the next
// step. Completed slides reset between cleaves; when a carried slide finally
// ends, another slide may begin if the new step still requires a slide.
export function slideActive(state){return !!state&&state.remaining>1e-8;}
export function carrySlides(states){
 return Object.fromEntries(Object.entries(states).filter(([,state])=>slideActive(state)).map(([k,state])=>[k,{...state,carried:true}]));
}
export function actorSlide(state,input,step,role,dt){
 if(state?.carried&&!slideActive(state))state=null;
 const distance=roleSlideDistance(step,role);
 if(!distance&&!slideActive(state))return null;
 return advanceSlide(state,input,distance,dt,step.slideSpeed??12);
}
export const aimed = (kind,p,o={})=>({kind,x:o.x??0,y:o.y??0,a:angle(p,o.x??0,o.y??0),r:o.r??40,arc:o.arc??Math.PI/4});
export function resolve(step,pos,mem={}){
 const bad=[];
 mem.resolvedShapes=[];
 const fail=(msg,who)=>bad.push({msg,who});
 const radius=step.arenaRadius??20;
 for(const k of roles)if((step.arenaShape==="square"?Math.max(...pos[k].map(Math.abs)):Math.hypot(...pos[k]))>radius+1e-5||mem.arenaFaults?.has(k))fail('走出場地外緣',k);
 for(const h of [...(step.hazards||[]),...(step.hazardsAt?.(pos,mem,step,step.sec)||[]),...(step.repeat&&mem.cone?[mem.cone]:[])]) {
   for(const k of h.roles||roles) if(hit(h,pos[k])) fail(h.message||'未避開攻擊範圍',k);
 }
 for(const c of step.checks||[]){
   const rs=c.roles||roles;
   const close=(p,k)=>dist(p,pos[k])<=c.r;
   const msg=c.message||'站位判定失敗';
   if(c.kind==='near') for(const k of rs){if(!close([c.x,c.y],k)) fail(msg,k);}
   if(c.kind==='spread') for(const k of rs){mem.resolvedShapes.push({kind:'circle',x:pos[k][0],y:pos[k][1],r:c.r});for(const t of roles) if(t!==k&&close(pos[k],t)) fail(msg,t);}
   if(c.kind==='stack'){
     const p=c.target?pos[c.target]:[c.x??0,c.y??0];
     mem.resolvedShapes.push({kind:'circle',x:p[0],y:p[1],r:c.r,positive:true});
     const occupants=roles.filter(k=>close(p,k));
     const count=occupants.filter(k=>rs.includes(k)).length;
     if(count<(c.min??rs.length)||count>(c.max??rs.length)||(!c.allowOthers&&count!==occupants.length)) {
       for(const k of new Set([...rs,...occupants])) fail(msg,k);
     }
   }
   if(c.kind==='pair'){
     const active=[c.target,...rs];
     const merged=rs.every(k=>close(pos[c.target],k));
     if(!merged) for(const k of active) fail(msg,k);
     else {
       // Both expiring actors emit the quiet burst; non-active roles never take part in the merge.
       // Both groups are checked against actual positions.
       for(const k of active) mem.resolvedShapes.push({kind:'circle',x:pos[k][0],y:pos[k][1],r:c.r,positive:true});
       for(const k of roles) if(!active.includes(k)&&active.some(src=>close(pos[src],k))) {
         fail('被別組的音頻炸彈波及',k);
       }
     }
   }
   if(c.kind==='light'){
     const counts=new Map();
     for(const k of rs){
       const i=c.lights.findIndex(p=>close(p,k));
       if(i<0) fail(msg,k);
       else if(counts.has(i)){fail(msg,k);fail(msg,counts.get(i));}
       else counts.set(i,k);
     }
   }
   if(c.kind==='bait'||c.kind==='cleave'){
     const x=c.x??0,y=c.y??0;
     const t=c.kind==='cleave'||c.fixed?c.role:roles.reduce((a,b)=>dist(pos[a],[x,y])<=dist(pos[b],[x,y])?a:b);
     if(t!==c.role) fail(msg,t);
     const h=aimed('cone',pos[t],{...c,x,y});
     mem.resolvedShapes.push(h);
     for(const k of roles) if(k!==t&&!c.allow?.includes(k)&&hit(h,pos[k])) fail(msg,k);
     if(c.replay) mem.cone=h;
   }
   if(c.kind==='line'||c.kind==='lineStack'){
     const x=c.x??0,y=c.y??0,a=angle(pos[c.target],x,y);
     const h={kind:'rect',x:x+20*Math.cos(a),y:y+20*Math.sin(a),w:40,h:c.width??2*(c.r??4),a};
     mem.resolvedShapes.push({...h,positive:true});
     const occ=roles.filter(k=>hit(h,pos[k]));
     if(occ.length<(c.min??4)||occ.length>(c.max??rs.length)||occ.some(k=>!rs.includes(k))) for(const k of new Set([...rs,...occ])) fail(msg,k);
   }
 }
 if(step.action?.require) for(const k of step.action.roles||[]){
    const seconds=mem.action?.[k];
    if(!Number.isFinite(seconds)||seconds<0||seconds>step.sec+1e-5||
       (step.action.window!==undefined&&seconds<step.sec-step.action.window-1e-5))fail('未於正確時間使用 '+step.action.label,k);
 }
 if(step.custom)for(const err of step.custom(pos,mem,step)||[])fail(err.msg,err.who);
 return bad;
}

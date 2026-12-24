export const roles=['MT','ST','H1','H2','D1','D2','D3','D4'];
// Strategy destinations are a teaching aid rather than a status effect or cast tell.
export const visibleRoleStatus=(step,role,hints=false)=>step.strategyStatus&&!hints?'':step.status?.[role]||'';
export const obj=f=>Object.fromEntries(roles.map((k,i)=>[k,f(k,i)]));
export const tank=['MT','ST'],dps=roles.slice(4),heals=['H1','H2'],th=roles.slice(0,4);
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const circle=(x,y,r,desc)=>({kind:'circle',x,y,r,desc});
export const rect=(x,y,w,h,desc,a=0)=>({kind:'rect',x,y,w,h,desc,a});
export const hits=(a,h)=>{
 const dx=a[0]-h.x,dy=a[1]-h.y,d=Math.hypot(dx,dy),phi=Math.atan2(dy,dx)-(h.a||0);
 if(h.kind==='cone')return d<=h.r&&Math.abs(Math.atan2(Math.sin(phi),Math.cos(phi)))<=h.arc/2;
 if(h.kind==='rect')return Math.abs(d*Math.cos(phi))<=h.w/2&&Math.abs(d*Math.sin(phi))<=h.h/2;
 return d<=h.r;
};
export const cards=[[0,-1],[1,0],[0,1],[-1,0]],corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
export const mul=(p,n)=>p.map(x=>x*n),add=(p,q)=>p.map((x,i)=>x+q[i]),rotate=([x,y],n)=>n===0?[x,y]:n===1?[-y,x]:n===2?[-x,-y]:[y,-x];
export const marks='ABCD',pairs=[['H1','D3'],['MT','D1'],['ST','D2'],['H2','D4']],groups=[['MT','H1','D1','D3'],['ST','H2','D2','D4']];
export const point=([x,y],r,label,extra={})=>({x,y,r,label,...extra});
export function rng(seed){let z=2166136261;for(const c of seed)z=Math.imul(z^c.charCodeAt(0),16777619);return n=>{z^=z<<13;z^=z>>>17;z^=z<<5;return (z>>>0)%n;};}
export function resolve(s,pos,mem,facing,lost){
 let result=[];const fail=(k,msg)=>result.push({who:k,msg});
 for(const k of roles){
   if(pos[k].some(x=>Math.abs(x)>20))fail(k,'飛出場外');
   if(lost[k]>=3-1e-7)fail(k,'陷入流沙');
   for(const h of s.hazards||[])if(hits(pos[k],h))fail(k,h.desc||s.name);
 }
 const effect=(k,r,count,desc,allowed)=>{
   const [x,y]=pos[k];mem.resolvedShapes.push({...circle(x,y,r),positive:count>1});
   const inRange=roles.filter(a=>dist(pos[a],pos[k])<=r);
   if(inRange.length!==count||allowed&&inRange.some(a=>!allowed.includes(a)))for(const a of [...new Set([...inRange,...(allowed||[])])])fail(a,desc);
   return inRange;
 };
 if(s.apply)s.apply({pos,mem,facing,fail,effect});
 return result;
}
export function phase(id,title,parts,initialTint={}){
 let steps=[],checkpoints=[],tint={...initialTint};
 for(const [name,arr] of parts){
   checkpoints.push({index:steps.length,name,initialTint:{...tint},brief:'判定按走位、面向與隊伍配置；預設不顯示解答。'});
   steps.push(...arr);
   for(const s of arr)if(s.expectedTint)tint={...s.expectedTint};
 }
 return {id,title,steps,checkpoints};
}

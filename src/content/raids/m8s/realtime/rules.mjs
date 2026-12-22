export const islands=Array.from({length:5},(_,i)=>[-17.5*Math.sin(i*2*Math.PI/5),17.5*Math.cos(i*2*Math.PI/5)]);
export const islandAt=(p,islands)=>islands.findIndex(q=>dist(p,q)<=8.00001);
// Practice thresholds: source logs do not document the exact Lament break distances.
export function watchLamentLinks(mem,pos,links){
 const breaks=mem.lamentFaults??=new Set();
 for(const [a,b,near] of links){
   const d=dist(pos[a],pos[b]);if(near?d>16:d<18){breaks.add(a);breaks.add(b);}
 }
 return breaks;
}
export function lockCollapse(step,pos,mem){
 const selected=step.breakTarget;
 const actual=selected?islandAt(pos[selected],islands):step.breaking;
 return mem.collapse={actual,planned:step.breaking,selected};
}
export function lockSigilThreat(step,pos,mem,hero){
 const automated=hero!=='ST'&&step.lockSigil.tankRole==='ST';
 const locked=automated||mem.sigilProvoke?'ST':'MT';

 return mem.sigil={role:locked,island:islandAt(pos[locked],islands)};
}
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
export const aimed = (kind,p,o={})=>({kind,x:o.x??0,y:o.y??0,a:angle(p,o.x??0,o.y??0),r:o.r??40,arc:o.arc??Math.PI/4});
export function resolve(step,pos,mem={}){
 const bad=[];
 const radius=step.arenaRadius;
 const leaving=new Set(mem.arenaFaults);
 if(radius)for(const k of roles)if(Math.hypot(...pos[k])>radius+1e-6)leaving.add(k);
 for(const k of leaving)bad.push({who:k,msg:'走出場地外緣'});
 if(step.custom){ mem.resolvedShapes=[];return [...bad,...step.custom(pos,mem)]; }

 mem.resolvedShapes=[];
 const fail=(msg,who)=>bad.push({msg,who});
 for(const h of [...(step.hazards||[]),...(step.repeat&&mem.cone?[mem.cone]:[])]) {
   for(const k of h.roles||roles) if(hit(h,pos[k])) fail(h.message||'未避開攻擊範圍',k);
 }
 for(const c of step.checks||[]){
   const rs=c.roles||roles;
   const close=(p,k)=>dist(p,pos[k])<=c.r;
   const msg=c.message||'站位判定失敗';
   if(c.kind==='roleCones'){
      for(const [g,arc] of c.groups){
         const src=g.at(-1),h=aimed('cone',pos[src],{x:c.p[0],y:c.p[1],r:40,arc});
         mem.resolvedShapes.push(h);
         for(const k of roles)if(hit(h,pos[k])!==g.includes(k))fail('1–3–3–1：扇形掃錯角色',k);
      }
   }
   if(c.kind==='fixedAngles'){
     for(const [i,g] of c.groups.entries())for(const k of g)
       if(Math.abs(delta(angle(pos[k]),c.headings[i]-Math.PI/2))>Math.PI/8)fail(msg,k);
   }
   if(c.kind==='islandStack'){
     const i=c.target?islandAt(pos[c.target],islands):c.island;
     const p=islands[i];
     if(!p){for(const k of rs)fail(msg,k);continue;}
     mem.resolvedShapes.push({kind:'circle',x:p[0],y:p[1],r:8,positive:true});
     for(const k of roles)if((islandAt(pos[k],islands)===i)!==rs.includes(k))fail(msg,k);
   }
   if(c.kind==='angular'){
     for(const g of c.groups) for(const src of g) for(const k of roles){
       const overlaps=Math.abs(delta(angle(pos[src]),angle(pos[k])))<25*Math.PI/360;
       if(overlaps!==g.includes(k))fail('扇形分散／兩人分攤站錯',k);
     }
   }
   if(c.kind==='markedIslands') for(const k of rs){
     const i=islandAt(pos[k],islands);if(i<0||rs.filter(x=>islandAt(pos[x],islands)===i).length!==1)fail('每個島只容一個藍標',k);
   }
   if(c.kind==='islandRays')for(const k of roles){
      const ray=c.rays[islandAt(pos[k],islands)];
      if(!ray||hit(ray,pos[k]))fail(ray?.message||msg,k);
   }
   if(c.kind==='islandHalf') for(const k of roles){
     const i=islandAt(pos[k],islands);if(i<0||(typeof c.safe[i]==='boolean'&&((pos[k][0]-islands[i][0]>0)!==c.safe[i])))fail('踩進半島刀',k);
   }
   if(c.kind==='onlyWind'){
      const p=pos[c.target];
      mem.resolvedShapes.push({kind:'circle',x:p[0],y:p[1],r:c.r});
      for(const k of roles)if(k!==c.target&&close(p,k))fail(msg,k);
   }
   if(c.kind==='sigilCone'){
      const locked=mem.sigil?.role??c.tankRole;
      const i=mem.sigil?.island??islandAt(pos[locked],islands);
      const h=aimed('cone',islands[i]||pos[locked],{arc:210*Math.PI/180,r:70});
      mem.resolvedShapes.push(h);
      if(locked!==c.tankRole)fail('風印與貪狼之劍的雙重死刑疊在同一坦克',locked);
      for(const k of roles)if(k!==c.tankRole&&hit(h,pos[k]))fail(msg,k);
   }
   if(c.kind==='notIsland'){
     const i=mem.collapse?.actual??c.island;
     for(const k of roles)if(islandAt(pos[k],islands)===i)fail('未離開實際被鎖定的平台',k);
     if(mem.collapse&&mem.collapse.actual!==mem.collapse.planned){
       fail('剛刃一閃鎖定了非預定島；後續傳送路線已改變',mem.collapse.selected||roles[0]);
     }
   }
   if(c.kind==='links') for(const [a,b,near] of c.links){
     const d=dist(pos[a],pos[b]);
     if(near?d>16:d<18){fail('近線過遠或遠線未拉開',a);fail('近線過遠或遠線未拉開',b);}
   }
   if(c.kind==='contact'&&!mem.contacts?.[c.id])fail(msg,c.role);
   if(c.kind==='addlines'){
     for(const [k,backup,i,friendly] of c.aims){
       const p=mem.wolfPos?.[i]||backup,a=angle(pos[k],p[0],p[1]);
       const h={kind:'rect',x:p[0]+20*Math.cos(a),y:p[1]+20*Math.sin(a),w:40,h:6,a};
       mem.resolvedShapes.push(h);
       for(const r of roles)if(r!==k&&!(friendly||[]).includes(r)&&hit(h,pos[r]))fail('狼首六米直線須避開雙坦、另一名點名者和另一側小隊',r);
     }
     for(const [k,backup,i] of c.tanks){
       const p=mem.wolfPos?.[i]||backup;
       const h=aimed('cone',pos[k],{x:p[0],y:p[1],arc:Math.PI/6,r:40});
       mem.resolvedShapes.push(h);
       for(const r of roles)if(r!==k&&hit(h,pos[r]))fail('被狼首坦克死刑波及',r);
     }
   }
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
   if(c.kind==='line'||c.kind==='lineStack'){
     const x=c.x??0,y=c.y??0,a=angle(pos[c.target],x,y);
     const h={kind:'rect',x:x+20*Math.cos(a),y:y+20*Math.sin(a),w:40,h:c.width??2*(c.r??4),a};
     mem.resolvedShapes.push({...h,positive:true});
     const occ=roles.filter(k=>hit(h,pos[k]));
     if(occ.length<(c.min??4)||occ.length>(c.max??rs.length)||occ.some(k=>!rs.includes(k))) for(const k of new Set([...rs,...occ])) fail(msg,k);
   }
 }
 return bad;
}

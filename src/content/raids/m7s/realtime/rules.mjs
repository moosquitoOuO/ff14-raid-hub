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
 mem.resolvedShapes=[];
 const fail=(msg,who)=>bad.push({msg,who});
 encounter(step,pos,mem,fail);
 for(const h of [...(step.hazards||[]),...(step.repeat&&mem.cone?[mem.cone]:[])]) {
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
       // XivStrat P1 (音頻炸彈) and game-observer Wavelength.cs show the two separate 2y zones.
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
 return bad;
}

export function startP3Adds(landing){
 const counts={MT:0,ST:0};
 return startP1Adds(landing).map(add=>({...add,offset:counts[add.tank]++===0?[-.7,.7]:[.7,-.7]}));
}
export function tickP3Adds(step,mem,pos,dt,actor,actionTaken){
 if(!step.p3Spawn&&!step.p3Track)return;
 if(step.p3Spawn&&!mem.p3Live)mem.p3Live=startP3Adds(step.p3Spawn);
 if(step.p3Aggro)for(const add of mem.p3Live||[]){
   if((actor!==add.tank||actionTaken)&&dist(add.p,pos[add.tank])<=25)add.active=true;
 }
 if(step.p3Track)for(const add of mem.p3Live||[]){
   if(!add.active)continue;
   const tank=pos[add.tank], goal=tank.map((v,i)=>Math.max(-19.6,Math.min(19.6,v+add.offset[i]))), d=dist(goal,add.p);
   if(d<=.75)continue;
   const f=Math.min((d-.75)/d,dt*4.7/d);
   add.p=add.p.map((v,i)=>v+(goal[i]-v)*f);
 }
}
export function startP1Adds(landing){
 const order=['W','S','E','N']; const offsets=[[-1.6,-1.2],[-1.6,1.2],[1.6,-1.2],[1.6,1.2]];
 return order.map((id,i)=>{const [axis,sign]=id==='W'?[0,1]:id==='E'?[0,-1]:id==='N'?[1,1]:[1,-1];const p=[...landing].sort((a,b)=>sign*(a[axis]-b[axis]))[0];return {id,p:[...p],tank:id==='W'||id==='N'?'MT':'ST',offset:offsets[i],active:false};});
}
export function tickP1Adds(step,mem,pos,dt,actor,actionTaken){
 if(step.p1Spawn&&!mem.p1Live)mem.p1Live=startP1Adds(step.p1Spawn);
 if(step.p1Aggro)for(const a of mem.p1Live||[])if((actor!==a.tank||actionTaken)&&dist(a.p,pos[a.tank])<=25)a.active=true;
 if(step.p1Track)moveP1Adds(mem,pos,dt);
}
export function moveP1Adds(mem,pos,dt){
 for(const a of mem.p1Live||[]){
   if(!a.active)continue;
   const goal=pos[a.tank].map((v,i)=>Math.max(-19,Math.min(19,v+a.offset[i]))),d=dist(goal,a.p);if(d<=.05)continue;
   const f=Math.min(1,(d-.05)/d,dt*4.7/d);
   a.p=a.p.map((v,i)=>v+(goal[i]-v)*f);
 }
}
export function tetherDistance(at,pos){
 const [x,y]=at;return Math.abs(x/12.5)>=Math.abs(y/25)&&x!==0?Math.abs(x-pos[0]):Math.abs(y-pos[1]);
}
export function tetherTick(mem,pos){
 if(mem.tethersPreview)return [];
 return (mem.tethers||[]).filter(w=>tetherDistance(w.at,pos[w.role])>22).map(w=>w.role);
}
export function updatePreviewTethers(mem,pos){
 if(!mem.tethersPreview)return;
 for(const line of mem.tethers||[]){
   const {at,role,fixed}=line;if(fixed)continue;
   const goal=pos[role], dx=goal[0]-at[0],dy=goal[1]-at[1], dd=dx*dx+dy*dy;
   if(dd<.01)continue;
   let closest=1;
   for(const k of roles){
     if(k===role||mem.tethers.some(w=>w.role===k))continue;
     const p=pos[k], t=((p[0]-at[0])*dx+(p[1]-at[1])*dy)/dd;
     if(t>0&&t<closest&&dist(p,[at[0]+dx*t,at[1]+dy*t])<=.68){
       closest=t;line.next=k;
     }
   }
   if(line.next){line.role=line.next;delete line.next;}
 }
}

const pulpOffsets={D1:1,D2:-1,MT:3,ST:-3,H1:5,H2:-5,D3:7,D4:-7};
export function pulpPositions(center,from=[0,0]){
 const heading=dist(center,from)>.01?angle(center,...from):Math.PI/2;
 return Object.fromEntries(roles.map(k=>{
   const a=heading+pulpOffsets[k]*Math.PI/8, dx=Math.cos(a),dy=Math.sin(a);
   const limits=[dx,dy].map((v,i)=>Math.abs(v)<1e-8?Infinity:((v>0?19.65:-19.65)-center[i])/v);
   const length=Math.max(0,Math.min(8.4,...limits));
   return [k,[center[0]+length*dx,center[1]+length*dy]];
 }));
}
export function stepMotion(p,v,len,bounds){
 if(!len)return;
 const n=Math.hypot(...v),f=n>len?len/n:1;
 for(let i=0;i<2;i++)p[i]=Math.max(-bounds[i]+.2,Math.min(bounds[i]-.2,p[i]+v[i]*f));
}
export function liveTargets(step,mem){
 if(step.dynamicTargets)return step.dynamicTargets(mem);
 return step.pulpFollow&&mem.pulp?pulpPositions(mem.pulp.center,mem.pulp.from):step.targets;
}
export function encounter(step,pos,mem,fail){
  if(step.clear){mem.seeds=[];mem.flowers=[];mem.fields=[];mem.bloomFields=[];mem.aides=[];if(!step.preserveTethers)mem.p3Live=null;if(!step.preserveTethers){mem.tethers=[];mem.tethersPreview=false;}mem.seedFlower=null;mem.pulp=null;}
  if(step.initialTethers&&!(mem.tethers?.length))mem.tethers=step.initialTethers.map(w=>({...w,at:[...w.at]}));
  const hazard=(h,except=[])=>{
    mem.resolvedShapes.push(h);
    for(const role of roles)if(!except.includes(role)&&hit(h,pos[role]))fail(h.message||'未避開實際傷害範圍',role);
  };
  const circle=(p,r,message)=>({kind:'circle',x:p[0],y:p[1],r,message});
  const ranked=(p)=>[...roles].sort((a,b)=>dist(pos[a],p)-dist(pos[b],p));
  if(step.p1Spawn&&!mem.p1Live)mem.p1Live=startP1Adds(step.p1Spawn);
  if(step.p1Aggro)for(const add of mem.p1Live||[]){
    if(!add.active&&(mem.actor!==add.tank||mem.actionTaken)&&dist(add.p,pos[add.tank])<=25)add.active=true;
    if(!add.active)fail('未在種彈期間建立自己兩隻花芽的仇恨',add.tank);
  }
  if(step.knockback)for(const k of roles){
    const {boss,distance,landing}=step.knockback,d=dist(boss,pos[k])||1;
    const p=pos[k].map((x,i)=>x+distance*(x-boss[i])/d);
    if(Math.abs(p[0])>landing.x||p[1]<landing.minY||p[1]>landing.maxY)fail('被擊飛至平台外',k);
  }
  if(step.flare){
    const center=pos[step.flare], support=Object.entries(step.flareSupport||{});
    hazard(circle(center,23,'離核爆點名位置太近'),[step.flare,...support.map(([k])=>k)]);
    for(const [k,min] of support)if(dist(center,pos[k])<min)fail('即使有坦克支援減傷，仍離核爆太近',k);
  }
  if(step.stored){
    for(const p of mem.seeds||[])hazard(circle(p,12,'踏進先前黃圈擴大的範圍'));
    mem.fields=[];
  }
  if(step.buster){
    const {boss,far,tank}=step.buster, list=ranked(boss), target=far?list.at(-1):list[0];
    if(target!==tank){fail('死刑沒有引導給指定坦',target);fail('未成功引導近／遠死刑',tank);}
    hazard(circle(pos[target],6,'被死刑波及'),target===tank?[target]:[]);
  }
  if(step.seedSelect){
    const {far,expected}=step.seedSelect,list=ranked(step.boss||[0,0]);
    mem.seedFlower=far?list.slice(-4):list.slice(0,4);
    for(const k of roles)if(mem.seedFlower.includes(k)!==expected.includes(k))fail('距離預站錯誤，種彈點名組別被改變',k);
  }
  if(step.seedRoles){
    const victims=step.seedUse&&mem.seedFlower?roles.filter(k=>!mem.seedFlower.includes(k)):step.seedRoles;
    const drops=victims.map(k=>[...pos[k]]);
    mem.seeds=[...(mem.seeds||[]),...drops];
    mem.pending=drops;
    mem.fields=drops.map(p=>circle(p,7,'沒有走出黃圈'));
  }
  if(step.seedBlast)for(const p of mem.pending||[])hazard(circle(p,7,'沒有走出黃圈'));
  if(step.seedBlast)mem.fields=[];
  if(step.bloom){
    const victims=step.seedUse&&mem.seedFlower?mem.seedFlower:step.bloom;
    mem.flowers=victims.map(k=>[...pos[k]]);
    for(const k of victims)hazard(circle(pos[k],6,'冰花點名重疊'),[k,step.flowerBuddies?.[k]]);
    mem.bloomFields=mem.flowers.flatMap(([x,y])=>[0,1,2,3].map(i=>({kind:'rect',x,y,a:i*Math.PI/4,w:116,h:4})));
  }
  if(step.tetherRelease){mem.tethers=[];mem.tethersPreview=false;}
  if(step.bloomBlast){
    for(const h of mem.bloomFields||[])hazard({...h,message:'撞上冰花米字線'});
    mem.bloomFields=[];
  }
  if(step.tether){
    const edgeDist=([x,y],[u,v])=>Math.abs(u?u-x:v-y);
    const used=new Set();
    mem.tethersPreview=Boolean(step.tetherPreview);
    mem.tethers=step.tether.map(w=>{
      const list=roles.filter(k=>!used.has(k)).sort((a,b)=>edgeDist(pos[a],w.at)-edgeDist(pos[b],w.at));
      const role=w.fixed?w.role:list[0];used.add(role);
      if(!step.tetherPreview&&role!==w.role){fail('牆線被其他角色接走',role);fail('未接到自己的牆線',w.role);}
      return {...w,role,expected:w.role};
    });
  }
  if(step.tetherFix){
    updatePreviewTethers(mem,pos);mem.tethersPreview=false;
    for(const w of mem.tethers||[]){
      if(w.role!==w.expected){fail('虛線變實線時接線分工錯誤',w.role);fail('沒有拿回指定牆線',w.expected);}
    }
  }
  if(step.tetherLimit)for(const w of mem.tethers||[]){
    if(tetherDistance(w.at,pos[w.role])>step.tetherLimit)fail('離所連牆面太遠',w.role);
  }
  if(step.p3Spawn&&!mem.p3Live?.length)mem.p3Live=startP3Adds(step.p3Spawn);
  if(step.p3Pull){
    const live=mem.p3Live||[];
    for(const [i,tank] of ['MT','ST'].entries()){
      const there=live.filter(a=>a.tank===tank&&a.active&&dist(a.p,step.p3Pull[i])<=4.25);
      if(there.length!==2)fail('未將自己兩隻活花芽拉到指定的 1／3 標點',tank);
    }
  }
  if(step.cover||step.p3Cover){
    const boss=step.boss||[0,0];
    for(const k of roles){
      const p=pos[k], len=dist(p,boss);
      const cover=step.p3Cover?(mem.p3Live||[]).map(a=>a.p):step.cover;
      if(!cover.some(q=>{
        const u=((p[0]-boss[0])*(q[0]-boss[0])+(p[1]-boss[1])*(q[1]-boss[1]))/(len*len||1);
        return u>0&&u<1&&dist(q,[boss[0]+u*(p[0]-boss[0]),boss[1]+u*(p[1]-boss[1])])<2.1;
      }))fail('花芽沒有擋在王與你之間',k);
    }
  }
  if(step.pulpLock)mem.pulp={center:[...pos[step.pulpLock]],from:[...(step.boss||[0,0])]};
  if(step.custom)step.custom(pos,mem,fail,hazard);
  if(step.pulpFollow||step.cones){
    const origin=(step.pulpFollow&&mem.pulp?.center)||step.boss||[0,0];
    if(step.pulpFollow)hazard(circle(origin,6,'留在王跳到分攤點後的 6 米鋼鐵範圍'));
    for(const k of roles){const h=aimed('cone',pos[k],{x:origin[0],y:origin[1],r:60,arc:25*Math.PI/180});hazard({...h,message:'八方扇形重疊'},[k]);}
  }
}

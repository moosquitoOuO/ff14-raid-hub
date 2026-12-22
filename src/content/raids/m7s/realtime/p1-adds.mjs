import {roles,hit,dist} from './rules.mjs';
const order=['W','S','E','N'], isTank={W:'MT',N:'MT',E:'ST',S:'ST'};
const assign=p=>Object.fromEntries(roles.map(k=>[k,p]));
const step=(name,sec,targets,more={})=>({name,sec,targets,...more});
const plots=(adds,label)=>adds.map((a,i)=>({x:a.p[0],y:a.p[1],r:1.2,label:label?label:a.cast===0?'環'+(i+1):'十'+(i+1)}));
const targets={...assign([-13,0]),MT:[-13,-4],ST:[-13,4]};
const offset=[[-1.6,-1.2],[-1.6,1.2],[1.6,-1.2],[1.6,1.2]];
const limit=(n,a,b)=>Math.max(a,Math.min(b,n));
const cross=(a)=>[0,Math.PI/2].map(d=>({kind:'rect',x:a.p[0],y:a.p[1],w:100,h:10,a:a.dir+d,message:'踩到交叉突風'}));
const donut=(a)=>({kind:'donut',x:a.p[0],y:a.p[1],inner:5,r:60,message:'環形突風未打斷'});
function places(pos,cast){
 return order.map((id,i)=>{
  const t=pos[isTank[id]], p=t.map((v,j)=>limit(v+offset[i][j],-19,19));
  return {p,id,cast:cast.includes(i)?0:1,dir:Math.atan2(t[1]-p[1],t[0]-p[0])};
 });
}
function safeCross(adds){
 const hazards=adds.filter(a=>a.cast).flatMap(cross);
 let best=null;
 for(let x=-19;x<=19;x+=.5)for(let y=-19;y<=19;y+=.5){
   if(hazards.some(h=>hit({...h,h:11},[x,y])))continue;
   if(!best||dist([x,y],[-15,0])<dist(best,[-15,0]))best=[x,y];
 }
 return best||[-17,0];
}
export function p1Adds(landing,r=Math.random){
 const cast=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]][Math.min(5,Math.floor(r()*6))];
 const nominal=places(targets,cast), safe=safeCross(nominal), corpse=nominal[0].p;
 const boss=[-7,corpse[1]], shelter=[corpse[0]-3,corpse[1]];
 const snapshot=(mem)=>mem.p1Adds||[];
 const bossAt=(mem)=>{const q=snapshot(mem)[0]?.p||corpse;return [Math.min(19,q[0]+7.6),q[1]];};
 const shelterAt=(mem)=>{const q=snapshot(mem)[0]?.p||corpse;return [Math.max(-19,q[0]-3),q[1]];};
 return [
  step('四四分攤後：兩坦拉四花芽去西側',6,targets,{
   p1Spawn:landing,p1Aggro:true,p1Track:true,action:'建立仇恨（若尚未取得）',actionRoles:['MT','ST'],
   custom(pos,mem,fail){
     const live=mem.p1Live||[];
     mem.p1Adds=live.filter(a=>a.active).map((a,i)=>({...a,p:[...a.p],cast:cast.includes(order.indexOf(a.id))?0:1,dir:Math.atan2(pos[a.tank][1]-a.p[1],pos[a.tank][0]-a.p[0])}));mem.p1AddsKilled=false;mem.p1Safe=safeCross(mem.p1Adds);
     for(const a of live)if(!a.active||a.p[0]>-6||dist(a.p,pos[a.tank])>4)fail('未建立仇恨並實際拉花芽到西側',a.tank);
     if(live.length!==4)fail('沒有四隻真實花芽','MT');
     for(const k of roles)if(pos[k][0]>-5)fail('四四分攤後沒有進西側安全區',k);
   }
  }),
  step('環形／交叉突風：MT 由上、ST 由下打斷環形',7.7,assign(safe),{
   dynamicTargets:mem=>assign(mem.p1Safe||safe),liveProps:mem=>plots(snapshot(mem)), liveHazards:mem=>snapshot(mem).filter(a=>a.cast).flatMap(cross),
   action:'打斷環形突風（兩坦；MT 上、ST 下）',actionRoles:['MT','ST'],
   custom(pos,mem,fail,hazard){
     const adds=snapshot(mem), d=adds.filter(a=>a.cast===0);
     const actor=mem.actor;
     if(actor==='MT'||actor==='ST'){
       const a=actor==='MT'?d[0]:d[1];
       if(!a||!mem.actionTaken||dist(pos[actor],a.p)>25){fail('沒有在射程內打斷環形突風',actor);if(a)hazard(donut(a));}
     }
     for(const a of adds.filter(a=>a.cast))for(const h of cross(a))hazard(h);
   }
  }),
  step('颶風狂暴前：全隊集火擊殺四花芽',11.8,assign([-14,0]),{
   liveProps:mem=>plots(snapshot(mem),'芽'),action:'集火花芽（練習用）',
   custom(pos,mem,fail){
     const adds=snapshot(mem), k=mem.actor;
     mem.p1AddsKilled=adds.length===4&&(!k||mem.actionTaken)&&roles.every(role=>adds.some(a=>dist(pos[role],a.p)<=12));
     if(!mem.p1AddsKilled)fail('花芽未在颶風狂暴前擊殺',k||'MT');
   }
  }),
  step('石化波動：躲在花芽屍體後方，不是背對王',3.2,assign(shelter),{
   boss,bossFrom:[0,0],dynamicTargets:mem=>assign(shelterAt(mem)),dynamicBoss:bossAt,liveProps:mem=>plots(snapshot(mem),mem.p1AddsKilled?'屍':'芽'),
   custom(pos,mem,fail){
     const corpses=mem.p1AddsKilled?snapshot(mem):[],boss=bossAt(mem);
     for(const k of roles){
       const p=pos[k],v=p.map((n,i)=>n-boss[i]),den=v[0]**2+v[1]**2||1;
       if(!corpses.some(({p:q})=>{
         const t=((q[0]-boss[0])*v[0]+(q[1]-boss[1])*v[1])/den;
         return t>0&&t<1&&dist(q,boss.map((n,i)=>n+v[i]*t))<=2.1;
       }))fail('王和你之間沒有花芽屍體遮住直線',k);
     }
   }
  })
 ];
}

import {roles,rng,hit,dist,pulpPositions} from './rules.mjs';
import {p1Adds} from './p1-adds.mjs';
import {spores,movingPlants,sporeCloud,transition,wallSwing,space,slideAOE} from './extra.mjs';
const pi=Math.PI, melee=['MT','ST','D1','D2'], ranged=['H1','H2','D3','D4'];
const map=(points,order=roles)=>Object.fromEntries(order.map((k,i)=>[k,points[i%points.length]]));
const c=([x,y],r)=>({kind:'circle',x,y,r});
const radial=([x,y],steel)=>steel?c([x,y],12):{kind:'donut',x,y,inner:9,r:60};
const rect=(x,y,w,h,a=0)=>({kind:'rect',x,y,w,h,a});
const step=(name,sec,targets,more={})=>({name,sec,targets,showHazards:true,...more});
const nearby=(start,want,safe,max=10.6,b=[19,19])=>{
 const opts=[];
 for(let x=-b[0];x<=b[0];x+=.5)for(let y=-b[1];y<=b[1];y+=.5)if(dist(start,[x,y])<=max&&safe([x,y]))opts.push([x,y]);
 return opts.sort((a,b)=>dist(a,want)-dist(b,want))[0]||start;
};
const init=(steps)=>{steps[0].initial=steps[0].targets;return steps;};
const ring=(r)=>roles.map((_,i)=>[r*Math.cos(i*pi/4),r*Math.sin(i*pi/4)]);
const coverSpots=[[-10,-10],[10,10]];
function makeWeapon(r,tank,boss=[0,0]){
 const steel=r()<.5,far=r()<.5,rad=steel?14:7;
 const group=map(roles.map((_,i)=>[boss[0]+(i-3.5)*.6,boss[1]-rad]));
 const t=[boss[0],boss[1]+rad];group[tank]=t;
 const snap={...group,[tank]:[boss[0],boss[1]+rad+(far?3.5:-3.5)]};
 return init([step('石製武器：先躲鋼鐵／月環',5,group,{clear:true,boss,cue:steel?'棍棒':'長刀',status:Object.fromEntries(roles.map(k=>[k,(far?'遠側揮打':'近側揮打')+'；'+tank+' 引導'])) ,hazards:[radial(boss,steel)]}),
 step('近／遠側揮打：坦克拉開判定距離',1.1,snap,{boss,cue:far?'遠側':'近側',buster:{boss,far,tank}})]);
}
function pulpSteps(target,gather,clear=false){
 const center=gather[target], boss=[0,0];
 return [
  step('荊棘揮打：全員八人分攤，王跳向實際點名位置',5,gather,{clear,boss,pulpLock:target,marks:[target],checks:[{kind:'stack',target,r:6}]}),
  step('荊棘翻騰：離開落點鋼鐵並沿王面向八方散開',2,pulpPositions(center,boss),{boss:center,bossFrom:boss,pulpFollow:true})
 ];
}
function thorns(r){
 return init(pulpSteps(r()<.5?'H1':'H2',map([[0,3]]),true));
}
const p3Tethers=[
 {at:[0,-20],role:'D3'},{at:[-20,0],role:'H1'},{at:[0,20],role:'D4'},{at:[20,0],role:'H2'}
];
// XivStrat MMW P3 seed diagrams 1–5 calibrated to the 40m arena boundary.
// Keep these names attached to the real tether roles, not a row index or party-group sort.
export const p3SeedLayout={
  prepare:{...map([[8.5,-6.2]],melee),D3:[-8.4,-16.4],H1:[-16.4,-8.2],D4:[6.6,17.2],H2:[16.9,10.5]},
  flowers:{melee:{MT:[-10,-10],ST:[10,-10],D1:[-10,10],D2:[10,10]},
           ranged:{D3:[0,-18.4],H1:[-18.4,0],D4:[0,18.4],H2:[18.4,0]}},
  lanes:{D3:[[-5.6,-18.3],[0,-18.3],[5,-18.3],[10,-18.3]],
         H1:[[-18.3,-6.1],[-18.3,-.7],[-18.3,4.8],[-18.3,10]],
         D4:[[5.4,18.4],[0,18.4],[-5.2,18.4],[-10.3,18.4]],
         H2:[[18.3,6.1],[18.3,.7],[18.3,-4.8],[18.3,-10]]},
  together:[[14.7,-7.3],[9.7,-17.2],[2.9,-6.5],[.2,-16.1]],
  centerDodge:{MT:[0,-6],D3:[0,-6],H1:[-6,0],D2:[-6,0],ST:[6,0],H2:[6,0],D1:[0,6],D4:[0,6]},
  stackCenter:{melee:[6.4,-.7],ranged:[-6.7,6.4]}
};
function seedRun(r,late,variant,preposition,landing){
 const meleeFlower=r()<.5, flower=meleeFlower?melee:ranged, seed=meleeFlower?ranged:melee, flip=late?1:variant??(r()<.5?-1:1);
 const tr=([x,y])=>[flip*x,y], flowerSpots=[[-9,-9],[9,-9],[-9,9],[9,9]];
 const rangedOrder=['D3','D4','H1','H2'];
 const fs=late?(meleeFlower?p3SeedLayout.flowers.melee:p3SeedLayout.flowers.ranged):map(flowerSpots.map(tr),meleeFlower?melee:rangedOrder);
 const perimeter=[[18,-18],[18,-18],[-18,18],[-18,18]];
 const paths=late?(meleeFlower?
   [0,1,2,3].map(i=>rangedOrder.map(k=>p3SeedLayout.lanes[k][i])):
   p3SeedLayout.together.map(p=>melee.map(()=>p))):meleeFlower?[
   perimeter,[[10,-18],[10,-18],[-10,18],[-10,18]],[[2,-18],[2,-18],[-2,18],[-2,18]],[[2,-9],[2,-9],[-2,9],[-2,9]]
 ]:[
   [[2,-13],[2,-13],[-2,13],[-2,13]],[[-6,-14],[-6,-14],[6,14],[6,14]],[[1,-8],[1,-8],[-1,8],[-1,8]],[[1,0],[1,0],[-1,0],[-1,0]]
 ];
 const read=(i)=>({...fs,...map(paths[i].map(tr),meleeFlower?rangedOrder:melee)});
 let flowers=flower.map(k=>fs[k]);
 const lines=(p)=>flowers.some(([x,y])=>[0,1,2,3].some(i=>hit(rect(x,y,116,4,i*pi/4),p)));
 const last=paths.at(-1).map(tr);
 const pick=(sx,sy,origin)=>{
   const opts=[];for(let x=sx<0?-18:0;x<=(sx<0?0:18);x++)for(let y=sy<0?-18:0;y<=(sy<0?0:18);y++){
     if(!lines([x,y])&&last.every(p=>dist(p,[x,y])>7.25))opts.push([x,y]);
   }
   return opts.sort((a,b)=>dist(a,origin)-dist(b,origin))[0]||origin;
 };
 const w=pick(-1,1,late&&!meleeFlower?[-10,12]:[-5,4]),e=pick(1,-1,[5,-4]);
 const west=['MT','H1','D1','D3'], east=['ST','H2','D2','D4'];
 const gather=late?map([meleeFlower?p3SeedLayout.stackCenter.melee:p3SeedLayout.stackCenter.ranged]):{...map([w],west),...map([e],east)};
 const targetA=late?roles[Math.floor(r()*8)]:'H1', targetB='H2';
 const prepare=preposition||p3SeedLayout.prepare;
 const steps=[
   step('種彈：近戰靠內，遠程到外圍',7,prepare,{clear:true,seedSelect:{far:!meleeFlower,expected:flower},cue:meleeFlower?'近側冰花':'遠側冰花',...(late?{preserveTethers:true,initialTethers:p3Tethers,tetherThreat:true}:{p1Spawn:landing,action:'取得西北／東南花芽仇恨',actionRoles:['MT','ST'],p1Aggro:true,p1Track:true})}),
   step('種彈點名：照冰花或追蹤圈分流',6.5,read(0),{marks:flower,seedUse:true,cue:meleeFlower?'近側冰花':'遠側冰花',p1Track:!late,tetherThreat:late})
 ];
 const dropMemory=[];
 for(let i=0;i<4;i++){
   const current=read(i), next=read(i+1<4?i+1:i);
   const drops=seed.map(k=>current[k]);dropMemory.push(...drops);
   steps.push(step('第 '+(i+1)+' 圈：鎖定實際腳下',i===0?1.8:.65,current,{marks:flower,seedRoles:seed,seedUse:true,p1Track:!late,tetherThreat:late&&i<=2}));
   for(const k of roles)next[k]=nearby(current[k],next[k],p=>drops.every(q=>dist(p,q)>7.35)&&(i!==2||(!flower.includes(k)?flower.every(f=>dist(p,fs[f])>6.25):dist(p,fs[k])<1.1)),10.9);
   if(i===2)flowers=flower.map(k=>next[k]);
   steps.push(step(i===2?'第 3 圈與冰花放置：同時判定':'第 '+(i+1)+' 圈：離開鎖定點',1.85,next,{
     seedBlast:true,marks:flower,seedUse:true,p1Track:!late,tetherThreat:late&&i<=2,...(i===2?{bloom:flower,tetherRelease:late}:{})
   }));
 }
 const room=(p)=>dropMemory.every(q=>dist(p,q)>12.35)&&(late?!lines(p):p[0]<0);
 const storedSafe=Object.fromEntries(roles.map(k=>{
   const prefer=late&&meleeFlower?p3SeedLayout.centerDodge[k]:gather[k];
   return [k,nearby(prefer,prefer,room,36)];
 }));
 if(late){
   steps.push(step('避開冰花米字線與擴大的黃圈',7,storedSafe,{bloomBlast:true,stored:true}));
   steps.push(...pulpSteps(targetA,gather));
 } else {
   // H1 / H2 group impacts and Tendrils of Terror share the same packet.
   // Choose both group waypoints after resolving the four nominal flower positions;
   // all live checks use actual recorded flower positions and the two actual healer positions.
   const sw=nearby(w,w,p=>p[0]<0&&!lines(p),35);
   const se=nearby(e,e,p=>p[0]>0&&!lines(p)&&dist(p,sw)>6.35,35);
   const combined={...map([sw],west),...map([se],east)};
   steps.push(step('種彈：東西四四分攤，同時躲冰花米字線',6,combined,{
     bloomBlast:true,p1Track:true, marks:[targetA,targetB],checks:[{kind:'stack',target:targetA,r:6,roles:west},{kind:'stack',target:targetB,r:6,roles:east}]
   }));
   steps.push(step('荊棘蔓延：離開擴大的落點',5,storedSafe,{stored:true,p1Track:true}));
 }
 return init(steps);
}
function wallWeapons(r){
 const quarter=Math.floor(r()*4), a=quarter*pi/2, left=r()<.5?-1:1, steel=r()<.5;
 const p=(x,y)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)].map(n=>Math.round(n*1e8)/1e8);
 const b=p(0,-20), cross=p(0,20), b2=p(left*20,0);
 const base=map([p(0,steel?10:-10)]), mid=map([p(-left*15,0)]);
 const second=map([p(left*(steel?11:-11),1)]);
 const spread=map([p(-16,-12),p(-16,12),p(-6,-12),p(-6,12),p(4,-12),p(4,12),p(15,-12),p(15,12)]);
 const tower={...map([[11,-12],[-11,-12],[-12,11],[12,11],[0,-13],[0,13]],['D1','D2','D3','D4','H1','H2']),MT:[0,-.9],ST:[0,.9]};
 const gaze=rect(0,0,40,14,a);
 const steps=[
   step('雙持石製武器：第一把發光，先讀連線',7,base,{clear:true,boss:b,bossFrom:[0,0],wallTell:b,cue:steel?'棍棒':'長刀',hazards:[slideAOE(b,steel)]}),
   step('藤蔓金臂鉤：與發光側相反',6,mid,{boss:cross,bossFrom:b,hazards:[rect(...p(left*6.5,0),27,40,a)]}),
   step('雙持石製武器：第二把發光',7,second,{boss:b2,bossFrom:cross,wallTell:b2,cue:steel?'長刀':'棍棒',hazards:[slideAOE(b2,!steel)]}),
   step('雷擊：八人各有半徑 6 米點名',5,spread,{boss:b2,marks:roles,checks:[{kind:'spread',roles,r:6}],floorDisplay:[gaze]}),
   step('野蠻怒視：雷擊後另判定 14 米直線',.17,spread,{boss:b2,hazards:[gaze]}),
   step('野蠻衝：雙坦分攤中央塔',5,tower,{boss:[0,0],checks:[{kind:'stack',x:0,y:0,r:8,roles:['MT','ST']}],props:[{x:0,y:0,r:8,label:'塔',kind:'spotlight'}]})
 ];
 return init(steps);
}
function withFlowers(r){
 const [one,arm,two,,,tower]=wallWeapons(r);
 const supports=['MT','ST','H1','H2'], damage=['D3','D4','D1','D2'], firstSupport=r()<.5;
 const corners=[[-13,-13],[13,-13],[-13,13],[13,13]];
 const assign=Object.fromEntries([...supports,...damage].map((k,i)=>[k,corners[i%4]]));
 const sequence=(weapon,active,prior,second)=>{
   const flowers=active.map(k=>assign[k]);
   const notMarked=roles.filter(k=>!active.includes(k));
   const placement=Object.fromEntries([
    ...active.map(k=>[k,assign[k]]),...notMarked.map(k=>[k,nearby(prior[k],assign[k],p=>flowers.every(q=>dist(q,p)>6.45),55)])
   ]);
   const safe=p=>weapon.hazards.every(h=>!hit(h,p))&&flowers.every(([x,y])=>[0,1,2,3].every(i=>!hit(rect(x,y,116,4.3,i*pi/4),p)));
   const positions=Object.fromEntries(roles.map(k=>[k,nearby(placement[k],placement[k],safe,56)]));
   const tag=second?'第二輪':'第一輪';
   return [
     step(tag+'種彈炸裂：被點的四人分開放冰花',7,placement,{boss:weapon.bossFrom,marks:active,bloom:active}),
     {...weapon,name:tag+'冰花米字線＋野蠻橫掃',clear:false,sec:7,targets:positions,bloomBlast:true}
   ];
 };
 return init([...sequence(one,firstSupport?supports:damage,one.targets,false),arm,...sequence(two,firstSupport?damage:supports,arm.targets,true),{...tower,sec:7}]);
}
function wallLines(r,late){
 const t=p3Tethers;
 const at=map([[0,-18],[-18,0],[0,18],[18,0]],t.map(w=>w.role));
 const pairs=[['MT','D3'],['H1','D1'],['ST','D4'],['H2','D2']];
 const pairPos=Object.fromEntries(pairs.flatMap((p,i)=>p.map(k=>[k,t[i].at.map(n=>n*.92)])));
 const hidden=Object.fromEntries(roles.map((k,i)=>[k,coverSpots[i<4?0:1].map(n=>n*1.29)]));
 const boss=[0,0];
 const steps=[
  step('荊棘生死戰：四面牆先對最近角色放出虛線',4,{...map(ring(7)),...at},{clear:true,tether:t,tetherPreview:true}),
  step('孢囊詠唱：虛線可攔截；讀完按位置與距離鎖定',5,{...map(ring(7)),...at},{tetherFix:true,tetherLimit:5.5}),
  step('花粉之後：四邊中點兩人分攤放冰花',7,pairPos,{tetherLimit:4,tetherThreat:true,checks:pairs.map(roles=>({kind:'stack',target:roles[1],r:6,roles})) ,bloom:pairs.map(p=>p[1]),flowerBuddies:Object.fromEntries(pairs.map(([a,b])=>[b,a]))}),
  step('四朵冰花結算：從牆中點各自離開米字線',4,Object.fromEntries(roles.map(k=>[k,nearby(pairPos[k],pairPos[k],p=>t.every(w=>[0,1,2,3].every(i=>!hit(rect(...w.at.map(v=>v*.92),116,4.2,i*pi/4),p))),23)])),{bloomBlast:true,tetherThreat:true}),
  step('石化波動：到花芽的背後',7,hidden,{boss,cover:coverSpots,props:coverSpots.map(([x,y])=>({x,y,r:2,label:'花'}))})
 ];
 return init(steps);
}
function flareAtWall(r,wall,weaponCue){
 const flare=r()<.5?'MT':'ST', sign=wall[0]<0?-1:1;
 const pinned={...map([[3*sign,-sign]]),MT:[11*sign,12*sign]};
 const out=map([[-8*sign,-9*sign]]); out[flare]=[11*sign,23.2*sign];
 return init([
  step('荊棘生死戰：由 MT 接王所在牆',5,pinned,{clear:true,boss:wall,tether:[{at:wall,role:'MT',fixed:true}]}),
  step('石製武器：先記住武器，孢子雲後才會揮',4,pinned,{boss:wall,cue:weaponCue,tetherThreat:true}),
  step('野蠻電火花：點名坦帶往外角，其餘人散開核爆距離',6.5,out,{boss:wall,marks:[flare],flare,tetherThreat:true})
 ]);
}
function building(r,currentWall){
 // Original XivStrat Zari role diagrams use a 50×25 horizontal view. Transform
 // their horizontal axis into this simulator’s north/south long axis.
 const boss=currentWall, sign=boss[0]<0?1:-1,shortNear=boss[1]<0,f=([x,y])=>[x*sign,y*sign];
 const t=[{at:boss,role:'MT',fixed:true},{at:[0,-25],role:'D3'},{at:f([12.5,12.5]),role:'D4'}];
 const initial={...map(ring(5)),MT:f([-10.5,-12]),D3:f([0,shortNear?-23:23]),D4:f([11,0])};
 const mt=r()<.5?'MT':'ST', target=f([-11.4,-23.5]);
 // Digitized all four MMW DDAB_solution diagrams. D3 never leaves the physical
 // short wall [0,-25]; in the near-wall variant the prescribed tank support
 // permits the measured long-enough flare position while the wall link stays short.
 const out=map([f([-10.4,shortNear?2:3])]);out[mt]=target;
 out.D3=f(shortNear?[10.8,-23.2]:[-1.2,22.8]);out.D4=f([10.5,shortNear?3:8.7]);
 const oddSpots={th:f([-11.5,0]),melee:f([-11.4,-23.5]),D3:f([shortNear?11.2:-11.2,shortNear?-23.5:23.5]),D4:f([11,0])};
 const evenSpots={th:f([-3.4,-3.4]),melee:f([-3.5,-21]),D3:f([-3.5,shortNear?-21:21]),D4:f([7.4,14.1])};
 const th=['MT','ST','H1','H2'], d=['D1','D2','D3','D4'];
 const thOrder=[...th], dOrder=[...d];
 for(const order of [thOrder,dOrder])for(let i=3;i>0;i--){const j=Math.floor(r()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
 function bloomTargets(active,spots){
   const points=active.map((k,i)=>spots[i===0?'th':k==='D3'||k==='D4'?k:'melee']);
   const center=f([-7.9,10.2]);
   const targets=map([nearby(center,center,p=>points.every(q=>dist(p,q)>6.4),17,[12,24])]);
   active.forEach((k,i)=>{targets[k]=points[i];});
   return targets;
 }
 function dodge(points,old,wants=old){
   return Object.fromEntries(roles.map(k=>[k,nearby(old[k],wants[k],p=>points.every(([x,y])=>[0,1,2,3].every(i=>!hit(rect(x,y,116,4.18,i*pi/4),p))),26,[12,24])]));
 }
 const steps=[
 step('樓體：主坦仇恨，D3 短邊、D4 長邊',5,initial,{clear:true,boss,tether:t,tetherPreview:true}),
 step('虛線維持約五秒；變實線前接回並靠近自己的牆',5,initial,{boss,tetherFix:true,tetherLimit:5.5,tetherThreat:true}),
 step('野蠻電火花：核爆坦去遠角，其他人遠離',6,out,{boss,marks:[mt],flare:mt,flareSupport:shortNear?{D3:20}:undefined,tetherThreat:true})];
 const rounds=[];
 for(let i=0;i<4;i++){
   const bloom=[thOrder[i],dOrder[i]], wait=bloomTargets(bloom,i%2?evenSpots:oddSpots);
   if(!bloom.includes('D3'))wait.D3=i%2?(shortNear&&['D1','D2'].includes(bloom[1])?f([3.5,-21]):evenSpots.D3):oddSpots.D3;
   if(!bloom.includes('D4'))wait.D4=i%2?evenSpots.D4:oddSpots.D4;
   rounds.push({bloom,wait});
 }
 const pairs=[['MT','D1'],['ST','D2'],['H1','D3'],['H2','D4']];
 const ps=[oddSpots.melee,oddSpots.th,oddSpots.D3,oddSpots.D4];
 const pairMap=Object.fromEntries(pairs.flatMap((pair,i)=>pair.map(k=>[k,ps[i]])));
 const buddies=Object.fromEntries(pairs.map(([a,b])=>[b,a])), stackMarkers=pairs.map(p=>p[1]);
 function noLines(points,p){
   return points.every(([x,y])=>[0,1,2,3].every(i=>!hit(rect(x,y,116,4.15,i*pi/4),p)));
 }
 for(let i=0;i<4;i++){
   const {bloom,wait}=rounds[i], following=rounds[i+1], old=bloom.map(k=>wait[k]);
   steps.push(step('種彈炸裂：第 '+(i+1)+' 輪'+(i%2?'偶數':'奇數')+'放花',i===0?7.5:.3,wait,{boss,marks:bloom,bloom,tetherThreat:true}));
   let ready={};
   if(following){
     const placed=[];
     for(const k of following.bloom){
       ready[k]=nearby(wait[k],following.wait[k],p=>noLines(old,p)&&placed.every(q=>dist(p,q)>6.6),29.6,[12,24]);
       placed.push(ready[k]);
     }
     for(const k of roles.filter(k=>!following.bloom.includes(k))){
       ready[k]=nearby(wait[k],following.wait[k],p=>noLines(old,p)&&placed.every(q=>dist(p,q)>6.6),29.6,[12,24]);
     }
     following.wait=ready;
   } else {
     const centers=[];
     for(const [a,b] of pairs){
       const aim=pairMap[a];
       const v=nearby(wait[a],aim,p=>noLines(old,p)&&dist(wait[b],p)<29.6&&centers.every(q=>dist(q,p)>6.5),29.6,[12,24]);
       centers.push(v);ready[a]=v;ready[b]=v;
     }
     for(const k of roles)pairMap[k]=ready[k];
   }
   steps.push(step('閃過第 '+(i+1)+' 輪花線，同時準備下一點名',4.7,ready,{boss,bloomBlast:true,marks:following?.bloom||stackMarkers,tetherThreat:true}));
 }
 steps.push(step('種彈重擊：第五輪兩人分攤',.3,pairMap,{boss,checks:pairs.map((roles)=>({kind:'stack',target:roles[1],r:6,roles})),bloom:stackMarkers,flowerBuddies:buddies,tetherThreat:true,tetherRelease:true}));
 steps.push(step('離開最後一組花線',4.6,dodge(stackMarkers.map(k=>pairMap[k]),pairMap),{boss,bloomBlast:true}));
 return init(steps);
}
function meteors(r,weapon){
 // XivStrat explosion/1 + /2: first stone is the lone tip, other two at the
 // base; the opposite triangle uses the same rotation of the path and order.
 const sign=r()<.5?-1:1, v=([x,y])=>[x*sign,y*sign];
 const stones=[[0,-16.2],[-14,8.1],[14,8.1]].map(v), prep=v([0,9]), near=v([14,8.6]), midway=v([12.1,-6.2]), finish=v([0,-16]);
 const marks=(spawned,done=0)=>stones.slice(0,spawned).map(([x,y],i)=>({x,y,r:i<done?1:1.65,label:['①','②','③'][i],kind:i<done?'meteor-done':'meteor'}));
 const timed=(name,start,end,point,spawned,done,impact,more={})=>step(name,Math.round((end-start)*1000)/1000,map([point]),{
   timeline:[start,end],props:marks(spawned,done),meteorImpact:impact,
   hazards:impact==null?[]:[{...c(stones[impact-1],22),message:'離第 '+impact+' 顆隕石太近'}],...more
 });
 return init([
   timed('石化解除：準備辨認第一顆隕石',93.4,96.4,[0,0],0,0,null,{clear:true}),
   timed('第一顆亮起：往其對面跑',96.4,99.0,prep,1,0),
   timed('第二顆亮起：辨認第三顆會落在哪裡',99.0,101.6,near,2,0),
   timed('三顆都已出現：靠近第三顆等第一顆先爆',101.6,105.4,near,3,0,1),
   timed('第一顆已爆：從第三顆旁撤離，避開第二顆',105.4,108.0,midway,3,1,2),
   timed('第二顆已爆：繼續遠離第三顆',108.0,108.6,midway,3,2),
   timed('王掏出武器；第三顆仍未結算',108.6,110.6,finish,3,2,3,{cue:weapon.cue})
 ]);
}
const timedParty=(name,start,end,extra={})=>step(name,Math.round((end-start)*1000)/1000,map([[0,-3]]),{timeline:[start,end],...extra});
function raidwidePackets(first,total){
 // Cactbot reports first hit and its train duration, not every repeated instance.
 // Uniform display cadence is interpolated across the observed 6.2s / 7.2s span.
 const duration=total===7?6.2:7.2, hitTimes=Array.from({length:total},(_,i)=>first+duration*i/(total-1));
 return [
   timedParty('野蠻碎擊開始詠唱',first-5.2,first-5),
   ...hitTimes.map((time,i)=>timedParty('野蠻碎擊：第 '+(i+1)+'／'+total+' 下全場傷害',i?hitTimes[i-1]:first-5,time,{raidwide:i+1,raidwideTotal:total,raidwideFirst:first,cue:'團傷'}))
 ];
}
export function endingPackets(){
 return init([
 timedParty('最後一次野蠻碎擊前，準備團補與減傷',628.4,632.2),
 ...raidwidePackets(637.4,8),
 timedParty('八下團傷結束，王準備回場中',644.6,653.3),
 timedParty('王回到場中，狂暴詠唱前',653.3,659.5),
 timedParty('究極超豪華野蠻大亂擊：狂暴詠唱',659.5,665.6,{enrage:true,enrageCarry:3.9,cue:'狂暴'}),
 timedParty('王上空不可選取，狂暴即將結算',665.6,669.5,{enrage:true,cue:'狂暴',enrageEnd:true})
 ]);
}
function stitch(id,title,sections){
 let index=0;return {id,title,checkpoints:sections.map(([key,name,brief,steps])=>{const row={id:key,name,brief,index};index+=steps.length;return row;}),steps:sections.flatMap(x=>x[3]).map(s=>id==='p2'?{...s,targets:Object.fromEntries(Object.entries(s.targets).map(([k,p])=>[k,p.map((v,i)=>Math.max(-space(id)[i]+.25,Math.min(space(id)[i]-.25,v)))]))}:s)};
}
export function getPhases(seed){
 const r=rng(seed);
 const pattern=r()<.5?-1:1, p1Spore=spores(pattern,r()<.5), p3Spore=spores(r()<.5?-1:1,r()<.5,true);
 const make=(id,name,brief,steps)=>[id,name,brief,steps];
 const p1WeaponTwo=makeWeapon(r,'ST',[0,1]);
 const firstWallP2=wallSwing(r), afterCloud=wallSwing(r,'after-cloud',firstWallP2.at(-1).boss), buildingWall=afterCloud.at(-1).boss;
 const p3Wall=wallLines(r,true);
 return [
 stitch('p1','P1 · 爆裂開場',[
  make('weapons-1','石製武器①','先看武器，再看近遠詠唱。第一輪由 MT 單吃。',makeWeapon(r,'MT',[0,1])),
  make('seeds-1','種彈播撒①','分清四個冰花和四個追蹤黃圈。黃圈落點取決於你實際站的位置。',[...p1Spore.steps,...seedRun(r,false,pattern,p1Spore.initial,p1Spore.landing)]),
  make('plants-1','花芽與石化','兩坦把四花芽拉往西側打斷，閃開交叉突風、擊殺後躲在屍體後面。',p1Adds(p1Spore.landing,r).map((s,i)=>i===0?{...s,initial:{...s.targets,MT:[-4,-4],ST:[4,4]}}:s)),
  make('meteors','三顆隕石','練習離開當前落點，不模擬距離衰降低造成的傷害值。',meteors(r,p1WeaponTwo[0])),
  make('weapons-2','石製武器②','由 ST 引導第二輪。',p1WeaponTwo.map((s,i)=>i===0?{...s,sec:7.9}:s)),
  make('thorn-1','分攤與荊棘','集合後再按王面向分開。',thorns(r)),
  make('transition-1','P1 到 P2','站夠靠北，擊飛後才會落到平台上。',transition('p1'))
 ]),
 stitch('p2','P2 · 野蠻交鋒',[
  make('swing-2','掛壁：鋼鐵／月環與雷擊','辨認王掛在哪面牆，再讀武器。',firstWallP2),
  make('flare-2a','掛牆連線與第一次電火花','MT 維持仇恨接線，點名坦帶走以腳下為中心的核爆。',flareAtWall(r,firstWallP2.at(-1).boss,afterCloud[1].cue)),
  make('cloud-2','孢子雲＋第二組武器','辨認三批落點；王在後兩批連往對側長邊，躲完才判定鋼月、雷擊與怒視。',[...sporeCloud(r,afterCloud[1]),...afterCloud.slice(2)]),
  make('building','樓體接線與放花','D3 短邊、D4 長邊、MT 接王牆。四次奇偶放花，再做第五次兩兩分攤。',building(r,buildingWall)),
  make('swing-2b','牆上第二輪武器','讀王的當前牆面，不沿用上次方向。',wallSwing(r,'later',buildingWall)),
  make('transition-2','P2 到 P3','練轉場定位。',transition('p2')),

 ]),
 stitch('p3','P3 · 終極狂潮',[
  make('impact-381','落地後七下團傷','P3 落地後第一輪野蠻碎擊連續七下。只提示節奏，不計血量。',init(raidwidePackets(381.5,7))),
  make('double-3a','雙持①與中央塔','躲完組合技後雙坦分攤中央塔。',wallWeapons(r)),
  make('impact-441','第一輪八下團傷','第一輪雙持與中央塔後是八下野蠻碎擊。',init(raidwidePackets(441.5,8))),
  make('weapon-3a','石製武器①','由 MT 引導並單吃。',makeWeapon(r,'MT')),
  make('wall-3','牆面連線與石化','接線、兩兩分攤、躲花芽身後。',[...p3Wall.slice(0,2),...p3Spore.steps.map((s,i)=>({...s,clear:false,tetherThreat:true,...(i===p3Spore.steps.length-1?{p3Spawn:p3Spore.landing}:{})})),...p3Wall.slice(2,-1).map(s=>({...s,p3Track:true})),...movingPlants(p3Spore.landing).map(s=>({...s,tetherThreat:true}))]),
  make('seeds-3','種彈播撒②','近戰冰花與遠程冰花決定排圈方式，以及最後集合的位置。',seedRun(r,true)),
  make('impact-550','第二輪八下團傷','第二輪種彈和扇形之後、最後雙持之前是八下野蠻碎擊。',init(raidwidePackets(550.0,8))),
  make('double-3b','雙持②與中央塔','第二次雙持兩套冰花＋鋼月，中間有半場刀；第二套放花後直接踩塔。',withFlowers(r)),
  make('weapon-3b','石製武器②','由 ST 引導並單吃。',makeWeapon(r,'ST')),
  make('enrage','最後八下團傷與狂暴','顯示團傷節奏與狂暴時間；只練走位，不模擬治療、減傷或輸出檢定。',endingPackets())
 ])
 ];
}

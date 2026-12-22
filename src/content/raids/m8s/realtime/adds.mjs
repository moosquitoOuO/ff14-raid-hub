import {roles,dist,aimed,hit} from './rules.mjs';
const pi=Math.PI;
function polar(a,r=14){return [r*Math.cos(a),r*Math.sin(a)];}
function rgba(k){return k===0?'#75ffe1':'#f5b57c';}
// Movement and burst order are evaluated every simulation tick, not from
// the selected role or whether a stage currently displays its practice hint.
export function tickOrbContacts(mem, positions, orbs, owners, elapsed, expected){
 mem.contacts??={};mem.inOrb??=new Map();mem.orbFaults??=[];
 const entrants=[];
 for(const o of orbs)for(const role of roles){
   const key=o.type+':'+role, inside=dist(positions[role],o.p)<=o.r;
   if(inside&&!mem.inOrb.get(key))entrants.push([o,role]);
   mem.inOrb.set(key,inside);
 }
 for(const [o,role] of entrants){
   const owner=owners.find(x=>x.k===role&&x.type===o.type&&!mem.contacts[x.id]);
   if(!owner){
     mem.orbFaults.push({who:role,msg:'無相應詛咒時觸碰以太：團滅',wipe:true});continue;
   }
   if(elapsed-(mem.lastOrbAt??-Infinity)<4-1e-6){
     mem.orbFaults.push({who:role,msg:'上一次以太爆炸後四秒易傷未消：團滅',wipe:true});continue;
   }
   mem.contacts[owner.id]=true;mem.lastOrbAt=elapsed;
   mem.orbAt??={};mem.orbAt[owner.id]=elapsed;
   if(Number.isFinite(o.phaseAt)){mem.orbStops??={};(mem.orbStops[o.type]??=[]).push(o.phaseAt);}
   if(owner.id!==expected)mem.orbFaults.push({who:role,msg:'觸碰成功，但沒有按 MMW 的秒數與先風後土順序'});
 }
}
export function tickWolves(mem,positions,tracking,t,dt,activeOrbs=[]){
 const p=tracking(t);mem.wolfPos??=p.map(o=>[...o.p]);
 for(const [i,o] of p.entries()){
   const q=mem.wolfPos[i], aim=Math.atan2(positions[o.tank][1],positions[o.tank][0])-o.sign*.46;
   const goal=polar(aim,Math.min(11.6,Math.max(8.4,Math.hypot(...positions[o.tank])-1.05)));
   const d=dist(q,goal), mix=d?Math.min(1,4.8*dt/d):1;
   mem.wolfPos[i]=q.map((v,j)=>v+(goal[j]-v)*mix);
   const orb=activeOrbs.find(b=>b.type===i);
   if(orb&&dist(mem.wolfPos[i],orb.p)<orb.r+1&&!mem.wolfCatch?.[i]){
     mem.wolfCatch??={};mem.wolfCatch[i]=true;mem.orbFaults??=[];
     mem.orbFaults.push({who:o.tank,msg:'狼首追上同屬性以太：團滅',wipe:true});
   }
 }
}
export function addsSections(random){
 const choose=(arr)=>arr[Math.floor(random()*arr.length)];
 const group0=[choose(roles.slice(0,2)),choose(roles.slice(2,4))];
 const dd=roles.slice(4);group0.push(...dd.splice(Math.floor(random()*4),1));group0.push(...dd.splice(Math.floor(random()*3),1));
 const group=[group0,roles.filter(k=>!group0.includes(k))];
 // XivStrat assigns the first wind wolf west and stone wolf east.
 // Only the two orb poles are randomized, reversing later rotation.
 const rotation=pi, sign=choose([-1,1]);
 const theta=(i,t)=>rotation+i*pi+sign*t*.07;
 const wolf=(i,t)=>polar(theta(i,t),10.35);
 const orb=(i,t,mem={})=>{const paused=(mem.orbStops?.[i]||[]).reduce((time,start)=>time+Math.max(0,Math.min(3,t-start)),0);return polar(theta(i,t-paused)-sign*pi/2,11.15);};
 const safe=(i,t,j)=>polar(theta(i,t)+sign*(-.24-.14*j),Math.min(11.7,8.7+j*1.22));
 const tank=(i,t)=>polar(theta(i,t)+sign*.46,11.4);
 const players=roles.slice(2);
 const before=role=>1-group.findIndex(g=>g.includes(role));
 // Both healers ALWAYS share one duration, but its index is not fixed.
 // Each element's two DPS receive the two remaining durations independently.
 const healerRound=choose([0,1,2]);
 const durationRoles=group.map(g=>{
   const dps=g.slice(2);
   if(random()<.5)dps.reverse();
   return [0,1,2].map(round=>round===healerRound?g[1]:dps.shift());
 });
 const timing=[];
 for(let round=0;round<3;round++)for(let type=0;type<2;type++)timing.push({k:durationRoles[1-type][round],type,round,id:(type?'土':'風')+round});
 const baseStatus=Object.fromEntries(timing.map(({k,type,round})=>[k,(type?'土':'風')+'詛咒 '+[21,37,54][round]+' 秒']));
 const el=i=>i===0?'風':'土';
 const tracked=(t)=>[0,1].map(i=>({tank:group[1-i][0],sign,p:wolf(i,t)}));
 const orbs=(t,mem)=>{
   const out=[];
   for(let type=0;type<2;type++){
     const consumed=timing.filter(e=>e.type===type&&mem.contacts?.[e.id]).length;
     if(consumed<3)out.push({type,p:orb(type,t,mem),phaseAt:t,r:2,appearance:1.5-consumed*.25});
   }
   return out;
 };
 const props=(t,mem={})=>{
   const wolves=[0,1].map(i=>{const [x,y]=mem.wolfPos?.[i]||wolf(i,t);return {x,y,label:el(i)+'狼',r:1.1,color:rgba(i)};});
   return [...wolves,...orbs(t,mem).map(({type,p:[x,y],appearance,r})=>({x,y,label:el(type)+'以太',r:appearance,contactRadius:r,color:rgba(type)}))];
 };
 const assign=Object.fromEntries(roles.map(k=>[k,before(k)]));
 const pfor=(k,t)=>k.endsWith('T')?tank(assign[k],t):safe(assign[k],t,players.filter(m=>assign[m]===assign[k]).indexOf(k));
 const radial={kind:'circle',x:0,y:0,r:8,show:true,message:'踩進中央即死區'};
 const seek=(p,g)=>({kind:'near',x:p[0],y:p[1],r:11,roles:g,message:'去與自身連線相反屬性的狼首'});
 let start=0;
 const steps=[{name:'光狼招來・確認線後換邊',sec:7,arenaRadius:12,centralAt:5.6,bench:'狼首',props:props(0).slice(0,2),hazards:[radial],initial:Object.fromEntries(roles.map((k,i)=>[k,polar(i*pi/4,10)])),targets:Object.fromEntries(roles.map(k=>[k,pfor(k,0)])),checks:group.map((g,i)=>seek(wolf(1-i,0),g)),tethers:roles.map(k=>[k,wolf(1-before(k),0)]),status:baseStatus}];
 function make(name,sec,round,extra){
   const t0=start;start+=sec;
   const fixed={...assign};
   const targetAt=Object.fromEntries(roles.map(k=>[k,(t)=>k.endsWith("T")?tank(fixed[k],t0+t):safe(fixed[k],t0+t,players.filter(m=>fixed[m]===fixed[k]).indexOf(k))]));
   const targets=Object.fromEntries(roles.map(k=>[k,targetAt[k](sec)]));
   const status=Object.fromEntries(roles.map(k=>[k,el(assign[k])+'狼組'+(baseStatus[k]?'／'+baseStatus[k]:'')]));
   return {name,sec,arenaRadius:12,arenaInner:8,bench:'狼首',hazards:[radial],propsAt:(t,mem)=>props(t+t0,mem),orbsAt:(t,mem)=>orbs(t+t0,mem),orbOwners:timing,wolfTrack:t=>tracked(t+t0),targets,targetAt,status,...extra(t0)};
 }
 for(let round=0;round<3;round++){
   const as={...assign};
   const mark=[0,1].map(i=>choose(players.filter(k=>as[k]===i)));
   steps.push(make('光狼陣・死刑／直線 '+(round+1),round?5:7,round,t0=>({
    marks:mark,checks:[{kind:'addlines',aims:mark.map((k,i)=>[k,wolf(i,start),i,players.filter(r=>as[r]===i&&!mark.includes(r))]),tanks:roles.slice(0,2).map(k=>[k,wolf(as[k],start),as[k]])}],
   })));
   for(let i=0;i<2;i++){
      const {k,type}=timing[2*round+i], old=assign[k], next=1-old;
      const id=el(type)+round,windId='風'+round;
      steps.push(make(el(type)+'以太・第 '+(round+1)+' 輪',i?7:4.5,round,t0=>({
        marks:[k],
        contacts:{ id, role:k, orb:t=>orb(type,t+t0), wrong:t=>orb(1-type,t+t0), radius:2 },
        follow:{role:k, target:(t,mem,elapsed)=>mem.contacts?.[id]?safe(next,t+t0,1):type&&(!mem.orbAt?.[windId]||elapsed<mem.orbAt[windId]+4)?safe(old,t+t0,1):orb(type,t+t0,mem)},
        checks:[{kind:'contact',id,role:k,message:'未在這輪接觸對應屬性的以太'}],
      })));
      assign[k]=next;delete baseStatus[k];
   }
 }
 return [['光狼招來／光狼陣／以太',...steps]];
}

import { roles, dist, angle, delta, hit,islands } from './rules.mjs';

const pairs={1:['MT','H1'],2:['D1','D3'],3:['D2','D4'],4:['ST','H2']};
const scale=(p,s)=>p.map(x=>x*s);
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const unit=p=>scale(p,1/Math.hypot(...p));
const toward=(p,q,r)=>add(p,scale(unit(q.map((x,i)=>x-p[i])),r));
const polar=(a,r)=>[r*Math.cos(a),r*Math.sin(a)];
const on=p=>islands.findIndex(i=>dist(i,p)<8.01);
const radial=(n,x,t=0)=>{
 const a=angle(islands[n]);return add(islands[n],add(polar(a,x),polar(a+Math.PI/2,t)));
};
const withShape=(kind,p,opts)=>({kind,x:p[0],y:p[1],...opts});
const bbox=(p,a,l,w,opts={})=>withShape('rect',add(p,polar(a,l/2)),{a,w:l,h:w,...opts});
const nearSide=(i,j)=>toward(islands[i],islands[j],5);
const fixed=(f)=>Object.fromEntries(roles.map(k=>[k,f(k)]));
const islandOf=k=>+Object.keys(pairs).find(i=>pairs[i].includes(k));
const bad=(who,msg)=>who.map(k=>({who:k,msg}));
const circle=(p,r,opts={})=>withShape('circle',p,{r,...opts});
const poison=mem=>(mem.p5poison??=[]);
const mark=(r,s='連線')=>({[r]:s});
const atPoison=(mem,now)=>poison(mem).map(({p,t})=>circle(p,now-t<=3?5:Math.min(10,5+(now-t-3)*2.5),{show:true}));
// Pool creation precedes its lethal activation: allow the initial pair to leave.
const livePoison=(mem,now)=>atPoison(mem,now).filter((_,i)=>now-poison(mem)[i].t>=3.4);
const poisonHits=(pos,mem,now)=>bad(roles.filter(k=>livePoison(mem,now).some(h=>hit(h,pos[k]))),'踩入持續擴大的即死毒圈');
const poolWindow=(start)=>({
 visualAt:(t,mem)=>atPoison(mem,start+t),
 tickCheck:(pos,mem,t)=>poisonHits(pos,mem,start+t),
});
export function tempestSections(random) {
 const left=random()<.5, order=left?[1,2,3,4]:[4,3,2,1];
 const initial=fixed(k=>radial(islandOf(k),0,pairs[islandOf(k)][0]===k?-1:1));
 const staging={MT:[1,-3.2,1],H1:[1,1.8,-1],D1:[1,1.8,2],D3:[1,1.8,0],ST:[4,-3.2,-1],H2:[4,1.8,1],D2:[4,1.8,-2],D4:[4,1.8,0]};
 const setup=fixed(k=>radial(...staging[k]));
 const steps=[{name:'雙牙暴風擊・首線預備',cue:'雙坦靠內，補師與 DPS 靠外',sec:4.5,red:true,removed:[0],initial,targets:setup,custom(pos,mem){
  const failures=[];
  for(const k of roles){
   const [i,r]=staging[k];
   const correct=on(pos[k])===i&&(r<0?dist(pos[k],[0,0])<16:dist(pos[k],[0,0])>17.5);
   if(!correct)failures.push(...bad([k],'首線預備：D1、D2 先下島；雙坦內側，其餘外側'));
  }
  // Simulate the baited random tank on a correct setup, even when reporting a failed setup.
  mem.p5holder=pairs[order[0]][0];return failures;
 }}];
 for(let i=0;i<4;i++){
  const ti=order[i], li=order[(i+2)%4], ni=order[i+1], pi=order[i-1], now=7.1*(i+1);
  const tether=pairs[ti][0], line=pairs[li][0], prev=pi?pairs[pi][0]:null;
  const targets=fixed(k=>{
   const j=islandOf(k), m=pairs[j][0]===k;
   if(j===ti) return radial(j,6.25,m?-.8:.8);
   if(j===li) return radial(j,m?-6.4:-5.1,m?.3:1);
   if(j===ni&&m) return nearSide(j,ti);
   return radial(j,order.indexOf(j)<i?-5.5:1,m?-1:1);
  });
  if(prev){
   // The previous holder crosses, comes near the next melee, and passes before returning.
   const exit=toward(islands[ti],islands[pi],5.6);
   const receiving={...targets,[prev]:exit,[tether]:nearSide(ti,pi)};
   steps.push({name:'雙牙暴風擊・交線',sec:2,red:true,removed:[0],targets:receiving,marks:[prev],status:{...mark(prev,'把線交給隔壁近戰'),...mark(tether,'接線')},tethers:[[prev,[0,0]]],...poolWindow(now-7.1),custom(pos,mem){
    const failures=poisonHits(pos,mem,now-5.1);
    mem.p5holder=prev;
    if(on(pos[prev])!==ti||on(pos[tether])!==ti||dist(pos[prev],pos[tether])>2.5)
      return [...failures,...bad([prev,tether],'未在相鄰平台的門內成功交線')];
    mem.p5holder=tether;return failures;
   }});
  }
  steps.push({name:'雙牙暴風擊・第 '+(i+1)+' 輪',sec:i?5.1:7.1,red:true,removed:[0],targets,marks:[tether],status:{...mark(tether),...mark(line,'靠王引導直線')},tethers:[[tether,[0,0]]],...poolWindow(now-(i?5.1:7.1)),custom(pos,mem){
   const holder=mem.p5holder??tether;
   const nearest=roles.reduce((a,k)=>dist(pos[k],[0,0])<dist(pos[a],[0,0])?k:a);
   const n=on(pos[nearest]);
   const ch=circle(pos[holder],6,{positive:true}), sh=bbox([0,0],angle(islands[n]??pos[nearest]),36,16,{positive:true});
   const occupied=h=>roles.filter(k=>hit(h,pos[k]));
   const validation=(h,expected)=>occupied(h).length===2&&expected.every(k=>occupied(h).includes(k));
   const failures=poisonHits(pos,mem,now);
   if(holder!==tether||!validation(ch,pairs[ti]))failures.push(...bad([...new Set([...pairs[ti],...occupied(ch)])],'連線分攤錯人或不足兩人'));
   if(n!==li||!validation(sh,pairs[li]))failures.push(...bad([...new Set([...pairs[li],...occupied(sh)])],'最近直線需要指定平台兩人分攤'));
   for(const k of new Set([...occupied(ch),...occupied(sh)])){
    if((mem.p5vuln??={})[k]>now)failures.push(...bad([k],'魔法易傷未消失'));
    mem.p5vuln[k]=now+9;
   }
   poison(mem).push({p:[...pos[holder]],t:now});
   mem.resolvedShapes=[ch,sh];return failures;
  }});
 }
 const finalPair=pairs[order[3]];
 steps.push({name:'最後一輪分攤後・先離毒圈',sec:5.9,red:true,removed:[0],targets:fixed(k=>radial(islandOf(k),-5.5,pairs[islandOf(k)][0]===k?-1:1)),...poolWindow(28.4),custom(pos,mem){
  const failures=poisonHits(pos,mem,34.3);
  if(finalPair.some(k=>failures.some(f=>f.who===k)))mem.p5LastPoolFailed=true;
  poison(mem).length=0;
  return failures;
 }});
 steps.push({name:'南島修復・全員返回',sec:11,red:true,targets:fixed((k)=>radial(0,0,(roles.indexOf(k)-3.5)*.35)),custom(pos,mem){poison(mem).length=0;return bad(roles.filter(k=>on(pos[k])!==0),'先返回修復的南島');}});
 return ['雙牙暴風擊',...steps];
}
const sector=(a,lo,hi)=>withShape('sector',[0,0],{a,arc:Math.PI/3,inner:lo,r:hi,show:true});
const isin=(h,p)=>h.kind==='sector'?(Math.hypot(...p)>=h.inner&&Math.hypot(...p)<=h.r&&Math.abs(delta(angle(p),h.a))<h.arc/2):hit(h,p);
export function circuitSections(random){
 const from=Math.floor(random()*5), dir=random()<.5?-1:1;
 const start=fixed((k)=>radial(0,0,(roles.indexOf(k)-3.5)*.35));
 const rounds=Array.from({length:5},(_,i)=>{
  const center=(from+5+dir*i)%5, a=angle(islands[center]);
  const boss=[sector(a,0,22),bbox([0,0],a-4*Math.PI/5,30,12,{show:true}),sector(a+2*Math.PI/5,15.85,28),sector(a-2*Math.PI/5,15.85,28),withShape('donut',polar(a+4*Math.PI/5,17.5),{inner:4,r:13,show:true})];
  const side=islands.map(()=>random()<.5?1:-1);
  const fang=islands.map((p,n)=>{
   const b=angle(p), q=add(add(p,polar(b,10)),polar(b+Math.PI/2,side[n]*4));
   return {...bbox(q,b+Math.PI,31,8,{show:true}),island:n};
  });
  const points=islands.map((p,n)=>Array.from({length:217},(_,j)=>add(p,polar(j%31*2*Math.PI/31, Math.floor(j/31)*1.1))).filter(q=>!boss.some(h=>isin(h,q))&&!hit(fang[n],q)&&[(n+1)%5,(n+4)%5].every(j=>dist(q,toward(p,islands[j],6.7))>1.25)));
  return {boss,fang,points};
 });
 function plan(i,prev,lastJump){
  if(i===5)return [];
  const n=on(prev);
  for(const j of [n,(n+1)%5,(n+4)%5]){
   const jump=n!==j;
   if(jump&&i-lastJump<2)continue;
   const mouth=(p,q)=>toward(islands[p],islands[q],6.7);
   const cost=q=>jump?dist(prev,mouth(n,j))+dist(mouth(j,n),q):dist(prev,q);
   const viable=rounds[i].points[j].filter(q=>cost(q)<(i?21:38)).sort((p,q)=>cost(p)-cost(q));
   for(const q of viable.slice(0,5)){
    const tail=plan(i+1,q,jump?i:lastJump);
    if(tail)return [q,...tail];
   }
  }
  return null;
 }
 const selected=plan(0,start.MT,-10);
 if(!selected)throw Error('無法生成可行的回天動地路線');
 const steps=[];
 for(let i=0;i<5;i++){
  const {boss,fang}=rounds[i];
  const common={red:true,targets:fixed(()=>selected[i])};
  steps.push({...common,name:'光牙・第 '+(i+1)+' 輪半島刀',sec:i?3.7:7.3,initial:i?undefined:start,cue:dir>0?'順時針':'逆時針',hazards:fang,showHazards:true,visualAt:()=>boss,custom(pos,mem){mem.resolvedShapes=fang;return bad(roles.filter(k=>fang[on(pos[k])]&&hit(fang[on(pos[k])],pos[k])),'未避開身後亮起的光牙');}});
  steps.push({...common,name:'回天動地・第 '+(i+1)+' 輪王攻擊',sec:i?.7:.6,hazards:boss,showHazards:true,custom(pos,mem){mem.resolvedShapes=boss;return bad(roles.filter(k=>boss.some(h=>isin(h,pos[k]))),'未避開回天動地');}});
 }
 return ['光牙招來／回天動地',...steps];
}
export function p5Sections(random){return [tempestSections(random),circuitSections(random)];}

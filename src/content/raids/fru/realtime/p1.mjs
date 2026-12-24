// Hino (Lily Doll current PF macro) positioning, independently cross-checked with
// Tuufless Mana, Nishi TC and BossMod FRU logged mechanic definitions.
// See guide/p1.md. Timings use measured intervals where possible, extended
// a little in the observation/repositioning windows for explicit practice.
import {hit,angle,delta} from './rules.mjs';
import {roles,TH,DPS,groups,polar,shuffle,byRole,circle,rect,cone,spread,prop,dist} from './helpers.mjs';
export const PRIO=['H1','H2','MT','ST','D1','D2','D3','D4'];
export const CLOCK={MT:0,D4:45,H2:90,D2:135,ST:180,D1:225,H1:270,D3:315};
export const FOG_CLOCK={...CLOCK,ST:45,D4:180};
const pick=(a,r)=>a[Math.floor(r()*a.length)];
const mod=(x,n)=>((x%n)+n)%n;
const rad=d=>(d-90)*Math.PI/180;
const degrees=p=>mod(Math.atan2(p[0],-p[1])*180/Math.PI,360);
const mag=p=>Math.hypot(...p);
const plus=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const order=(rs)=>PRIO.filter(k=>rs.includes(k));
const other=rs=>roles.filter(k=>!rs.includes(k));
const color=e=>e==='火'?'#ff8a56':'#76c6ff';
const issue=(who,msg)=>({who,msg});
const step=(name,sec,targets,extra={})=>({name,sec,targets,...extra});
const base=byRole(k=>polar(CLOCK[k],7));
const axis=d=>mod(d,180);
const spreadChecks=(r)=>[spread(roles,r,'個人雷圈重疊')];
const line=(d,width)=>rect([0,0],rad(d),80,width,{message:'燃燒擊／爆破領域直線命中'});
const stackAt=(rs,p)=>Object.fromEntries(rs.map((k,i)=>[k,plus(p,[(i%2-.5)*.55,(Math.floor(i/2)-.5)*.55])]));
const nearest=(pos,k)=>other([k]).sort((a,b)=>dist(pos[k],pos[a])-dist(pos[k],pos[b]));
const element=r=>r()<.5?'火':'雷';
const tag=(p,txt,cl,r=.9,extra={})=>({...prop(p,txt,cl,r),...extra});
const roleStatus=(rs,txt)=>byRole(k=>rs.includes(k)?txt:'');
const noDmg=(name,sec,t,extra={})=>step(name,sec,t,{...extra,cue:extra.cue||'全體傷害：實戰請依本團減傷軸處理（本模擬不計 HP）'});
// Tether priorities: each tether side must have one prey and four members.
// When two supports tether: higher stays north, lower swaps with D1;
// when two DPS tether: higher goes north and swaps with MT, lower stays south.
export function haloGroups(prey){
 const [first,second]=order(prey);
 let north=[...TH],south=[...DPS];
 if(prey.every(k=>TH.includes(k))){
  north=north.filter(k=>k!==second).concat('D1');south=south.filter(k=>k!=='D1').concat(second);
 }else if(prey.every(k=>DPS.includes(k))){
  south=south.filter(k=>k!==first).concat('MT');north=north.filter(k=>k!=='MT').concat(first);
 }
 return [order(north),order(south)];
}
export function towerRoles(pips){
 const pools=[['H1'],['H2'],['D4']],pending=['D1','D2','D3'];
 for(let i=0;i<3;i++)while(pools[i].length<pips[i])pools[i].push(pending.shift());
 return pools;
}
export function fallGroups(tethers){
 const rest=order(other(tethers));
 return [[tethers[0],tethers[2],rest[0],rest[1]],[tethers[1],tethers[3],rest[2],rest[3]]];
}
export function p1Patterns(random){
 const safeAxis=pick([0,45,90,135],random);
 const raised=[0,45,90,135].filter(d=>d!==safeAxis).map(d=>d+(random()<.5?0:180));
 const redWest=random()<.5,redNorth=random()<.5;
 const pips=shuffle(pick([[1,1,4],[1,2,3],[2,2,2]],random),random);
 return {first:element(random),firstCategory:pick([TH,DPS],random),fog:element(random),safeAxis,raised,
  second:element(random),secondCategory:pick([TH,DPS],random),halo:element(random),redWest,redNorth,
  prey:shuffle(roles,random).slice(0,2),tethers:shuffle(roles,random).slice(0,4),
  tetherElements:Array.from({length:4},()=>element(random)),pips,towerSide:random()<.5?-1:1,towerElement:element(random),fogCategory:pick([['H1','H2'],['MT','ST']],random)};
}
// Mechanically validate true target-centred stacks, independent of the PF strategy.
function stackHits(pos,mem,targets,count,r,label){
 const bad=[],hits=Object.fromEntries(roles.map(k=>[k,0]));
 for(const k of targets){
  const h=circle(pos[k],r,{positive:true});mem.resolvedShapes?.push(h);
  const inside=roles.filter(v=>hit(h,pos[v]));
  for(const v of inside)hits[v]++;
  if(inside.length!==count)for(const v of inside)bad.push(issue(v,label+'實際分攤須 '+count+' 人'));
 }
 for(const k of roles)if(hits[k]!==1)bad.push(issue(k,label+(hits[k]>1?'分攤重疊':'未承受分攤')));
 return bad;
}
function stackAdvice(pos,targets,expected,r,label){
 return targets.flatMap((k,i)=>expected[i].filter(v=>dist(pos[k],pos[v])>r).map(v=>issue(v,label)));
}
function bomb(owner,expected){
 return (pos,mem)=>{
   const target=nearest(pos,owner)[0],bad=[];
   if(target!==expected)bad.push(issue(owner,'最近隊友不是另一名坦克'),issue(target,'連鎖爆印誤點'));
   for(const k of [owner,target]){
     const h=circle(pos[k],10);
     mem.resolvedShapes?.push(h);
     for(const v of other([k]))if(hit(h,pos[v]))bad.push(issue(v,'踏入爆印 10 碼圓形死刑'));
   }
   return bad;
 };
}
// The first *cast* directions are latched. The rest replay that cast, then
// rotate the existing eight cones 22.5° each (BossMod 40145/40146 event
// rotation checks; NAUR and two independent Lodestone clear notes).
// Do not re-bait from subsequent player positions, especially four fire pairs.
function clockwiseCones(mem,id,shift){
 const snap=mem[id]||base;
 return roles.map(k=>cone([0,0],angle(snap[k])+shift*Math.PI/180,60,23*Math.PI/180,{message:'暴風破留下的扇形命中'}));
}
function cyclonic(id,elt,category,pre={},sec=7.1){
 const first=base;
 const regroup=byRole(k=>polar(CLOCK[k]+22.5,7));
 const isFire=elt==='火';
 const second=byRole(k=>polar(CLOCK[k]+(isFire&&TH.includes(k)?-22.5:22.5),
   isFire?7:['MT','D1','D2'].includes(k)?7:19));
 const partners=category.map(k=>[k,roles.find(j=>j!==k&&Math.abs(delta(angle(second[j]),angle(second[k])))<.0001)]);

 const shown=Object.fromEntries(roles.map(k=>[k,isFire?(category.includes(k)?'火分攤':'火'):'雷散開']));
 return [
 step('暴風破・第一輪扇形',sec,first,{...pre,cue:'王的屬性：'+elt,props:pre.props||[tag([0,-3],elt,color(elt),1.05)],custom:(pos,mem)=>{
   const bad=[];
   for(const k of roles){
     const h=cone([0,0],angle(pos[k]),60,23*Math.PI/180);
     mem.resolvedShapes?.push(h);
     for(const v of other([k]))if(hit(h,pos[v]))bad.push(issue(v,'第一輪扇形與隊友重疊'));
   }
   mem[id]=byRole(k=>[...pos[k]]);
   return bad;
 },advice:pos=>roles.filter(k=>mag(pos[k])<3||Math.abs(delta(angle(pos[k]),rad(CLOCK[k])))>Math.PI/16).map(k=>issue(k,'日野八方扇形引導未在基本方向'))}),
 step('暴風破・重複扇形＋'+(isFire?'罪炎兩人分攤':'罪雷個人散開'),2.1,second,{status:shown,
   cue:'先前屬性：'+elt,hazardsAt:(pos,mem)=>clockwiseCones(mem,id,0),checks:isFire?[]:spreadChecks(6),
   ...(isFire?{custom:(pos,mem)=>stackHits(pos,mem,category,2,6,'暴風破火'),advice:pos=>stackAdvice(pos,category,partners,6,'日野暴風破請與指定搭檔會合')}:{} )}),
 step('暴風破・第三輪扇形',2.1,first,{hazardsAt:(pos,mem)=>clockwiseCones(mem,id,22.5)}),
 step('暴風破・第四輪扇形',2.1,regroup,{hazardsAt:(pos,mem)=>clockwiseCones(mem,id,45)})
 ];
}
function utopian(p){
 const fogDir=FOG_CLOCK;
 // Tank pair deliberately >10 apart but ST closest to MT; D3 stay away from MT.
 const fog=byRole(k=>polar(fogDir[k]+(k==='MT'?5:k==='D3'?-3:0),18.7));
 const fogProps=Array.from({length:8},(_,i)=>{
   const d=i*45, active=p.raised.includes(d);return tag(polar(d,20),active?'舉刀':'低刀',active?'#e57275':'#9a9bb2',1,{visibilityRadius:6.8});
 });
 const dangerRoles=roles.filter(k=>p.raised.some(d=>axis(d)===axis(fogDir[k])));
 const directRoles=roles.filter(k=>p.raised.includes(fogDir[k]));
 const signal=byRole(k=>dangerRoles.includes(k)?polar(fogDir[k],8.3):fog[k]);
 const safeNorth=[0,225,270,315].includes(p.safeAxis)?p.safeAxis:p.safeAxis+180;
 const safeByGroup=[safeNorth,mod(safeNorth+180,360)];
 const targets={};
 groups.forEach((grp,i)=>{
  const d=safeByGroup[i];
  const [tank,heal,dps1,dps2]=grp;
  if(p.fog==='火')Object.assign(targets,stackAt(grp,polar(d,17.5)));
  else{
   targets[tank]=polar(d,18.7);targets[heal]=polar(d,12.5);
   const tangent=polar(d+90,6);
   targets[dps1]=plus(polar(d,17.8),tangent);
   targets[dps2]=plus(polar(d,17.8),tangent.map(v=>-v));
  }
 });
 const beams=p.raised.map(d=>({...line(d,16),message:'分身的 16 碼爆破領域'}));
 const b=bomb('MT','ST');
 return [
 step('樂園絕技・八方確認分身',10.6,fog,{initial:base,hideBoss:true,status:roleStatus(['MT'],'連鎖爆印'),cue:'王離場前的屬性：'+p.fog,props:fogProps.map(x=>({...x,label:'分身',color:'#9a9bb2'})),custom:(pos,mem)=>{
  return b(pos,mem);
 },advice:pos=>roles.filter(k=>dist(pos[k],polar(fogDir[k],20))>5).map(k=>issue(k,'日野樂園請靠近自己負責的分身'))}),
 step('樂園絕技・分身舉刀訊號',3.0,signal,{hideBoss:true,props:fogProps,cue:'只有近處可見分身。看自己的分身是否舉刀，或對面隊員有沒有移動。',
  targetAt:(k,t)=>dangerRoles.includes(k)&&(directRoles.includes(k)||t>=1.25)?signal[k]:fog[k],
  advice:pos=>roles.flatMap(k=>dangerRoles.includes(k)?(mag(pos[k])>13?[issue(k,'舉刀方或對面應往內傳遞危險訊號')]:[]):(mag(pos[k])<15?[issue(k,'安全方請保留外側訊號，不要假報')]:[]))}),
 step('樂園絕技・爆破領域＋'+(p.fog==='火'?'罪大火焰':'罪大雷電'),6.5,targets,{hideBoss:true,props:fogProps,
  hazards:beams,cue:'記住王離場前的屬性：'+p.fog,
  checks:p.fog==='雷'?spreadChecks(5):[],
  ...(p.fog==='火'?{custom:(pos,mem)=>stackHits(pos,mem,p.fogCategory,4,6,'樂園絕技')}:{}),
  advice:pos=>groups.flatMap((g,i)=>g.flatMap(k=>Math.cos(delta(angle(pos[k]),rad(safeByGroup[i])))<=0?[issue(k,'日野兩小隊分配到相反的安全區')]:[]))})
 ];
}
function halo(p){
 const [n,s]=haloGroups(p.prey);
 const safeIsRed=p.halo==='雷';
 const westSafe=p.redWest===safeIsRed,side=westSafe?-1:1;
 const discs=Array.from({length:8},(_,i)=>{
  const d=i*45, red=d===0?p.redNorth:d===180?!p.redNorth:d>180?p.redWest:!p.redWest;
  const e=red?'火':'雷',q=polar(d,15);
  return {q,e,r:e===p.halo?10:5};
 });
 const haloProps=discs.map(({q,e})=>tag(q,e,color(e),5));
 const hAz=discs.map(({q,e,r})=>circle(q,r,{message:e+'光輪爆炸命中'}));
 const cloneNorth=[0,-19.4],cloneWest=[-19.4,0];
 const preyLink=p.prey.map((k,i)=>[polar(i?135:225,19),k,'#ffc77c']);
 const steps=[];
 const formations=(x,y)=>({...stackAt(n,[side*x,-y]),...stackAt(s,[side*x,y])});
 // Narrow then widened EW line; save room to move close to NS line after.
 const first=formations(4.6,6.0),wide=formations(6.7,11.1),third=formations(6.7,5.4),pre=formations(3.15,5.4);
 const moveKB=pos=>byRole(k=>[pos[k][0]+(pos[k][0]<0?-15:15),pos[k][1]]);
 // Knockback puts both parties near the rim. Move inward along the safe
 // gap while circles are still pending (the whole route clears the small
 // AoEs), then finish the inward regroup once Brightfire resolves.
 // The observed circles-to-Sinsmoke interval is 4s; prey can move for only
 // the first ~1s before Floating Fetters. Keep the route reachable at 6.4y/s.
 const gap=formations(12.8,5.4),inner=formations(7.2,5.4);
 const status=roleStatus(p.prey,'死爆印／獵物');
 const props=[...haloProps,tag(cloneWest,'雷',color('雷'),1.25),tag(cloneNorth,'火',color('火'),1.25)];
 const meta={hideBoss:true,props,links:preyLink,status,cue:'光輪召喚屬性：'+p.halo};
 steps.push(step('光輪召喚・燃燒擊東西直線',2.6,first,{...meta,hazards:[line(90,10)]}));
 steps.push(step('光輪召喚・雷燃爆加寬',1.7,wide,{...meta,hazards:[line(90,20)]}));
 steps.push(step('罪壤刺・南北燃燒擊',4.3,third,{...meta,hazards:[line(0,10)],props:[...haloProps,tag(cloneNorth,'火',color('火'),1.25)]}));
 steps.push(step('火燃爆・東西擊退 15 碼',2.0,pre,{...meta,props:haloProps,custom:(pos,mem)=>{
  const land=moveKB(pos),bad=[];
  for(const k of roles)if(mag(land[k])>20||Math.abs(pos[k][0])>25)bad.push(issue(k,'火燃爆強制擊退將撞出場地'));
  mem.p1HaloLand=land;
  return bad;
 },effects:pos=>{const q=moveKB(pos);for(const k of roles)pos[k]=q[k];}}));
 steps.push(step('光炎・八光輪大小圓',2.1,gap,{...meta,props:haloProps,hazards:hAz,cue:'擊退後沿小光輪間隙往內調整，等大小光輪判定。'}));
 steps.push(step('罪炎・兩組四人分攤',4,inner,{...meta,props:[],links:preyLink,cue:'光輪已炸完，回場中偏安全側：北組與南組各自集中，點名者拘束前到位。',
  lockAt:Object.fromEntries(p.prey.map(k=>[k,1.1])),custom:(pos,mem)=>stackHits(pos,mem,p.prey,4,6,'光輪召喚'),
  advice:pos=>[...stackAdvice(pos,[n,s].map(g=>p.prey.find(k=>g.includes(k))),[n,s],6,'日野光輪請依指定交換分組'), ...n.filter(k=>pos[k][1]>0).map(k=>issue(k,'日野北組請在北半')), ...s.filter(k=>pos[k][1]<0).map(k=>issue(k,'日野南組請在南半')), ...roles.filter(k=>mag(pos[k])>11).map(k=>issue(k,'日野光輪炸完後請回場中分攤'))]}));
 return steps;
}
function fall(p){
 const ts=p.tethers, es=p.tetherElements, gs=fallGroups(ts), conga=byRole(k=>[(PRIO.indexOf(k)-3.5)*2,6.7]);
 const source=[[0,0],polar(315,19.3),polar(0,19.3),polar(45,19.3)];
 const revealed=[];
 const provision=(i)=>{const t={...conga};for(let j=0;j<=i;j++)t[ts[j]]=[j%2===0?-(j<2?5.5:8):j<2?5.5:8,0];return t;};
 function arrangement(sideGroup,currentIndex){
   const side=sideGroup===0?-1:1,g=gs[sideGroup],tgt=ts[currentIndex],partner=g.find(k=>ts.includes(k)&&k!==tgt);
   const noLine=order(g.filter(k=>!ts.includes(k)));
   const out={[tgt]:[5.5*side,0],[partner]:[8.3*side,0]};
   if(es[currentIndex]==='火'){
    out[noLine[0]]=[8.5*side,-.5];out[noLine[1]]=[8.5*side,.5];
   }else{
    out[noLine[0]]=[5.5*side,-2.7];out[noLine[1]]=[5.5*side,2.7];
   }
   return out;
 }
 // After the first cast resolves, that side swaps tethers while the other side resolves.
 const actualPos=i=>i===1?{...arrangement(0,2),...arrangement(1,1)}:
  i===2?{...arrangement(0,2),...arrangement(1,3)}:
  i===3?{...arrangement(0,2),...arrangement(1,3)}:{...arrangement(0,0),...arrangement(1,1)};
 // Display only tethers already spawned and their colors.
 const visibleProps=i=>source.slice(1,i+1).map((q,j)=>tag(q,'分身',color(es[j+1]),1.05));
 const statusAt=(i)=>byRole(k=>ts.slice(0,i+1).includes(k)?es[ts.indexOf(k)]+'連線':'');
 for(let i=0;i<4;i++){
   revealed.push(step('罪壤斷・第'+(i+1)+'條連線', i===0?5:2.6,i===3?actualPos(0):provision(i),{
    ...(i===0?{initial:conga}:{}),cue:'依照連線出現順序分左右；只判已出現資訊。',
    props:[tag([0,-3],es[0],color(es[0]),.8),...visibleProps(i)],
    links:ts.slice(0,i+1).map((k,j)=>[source[j],k,color(es[j])]),status:statusAt(i)}));
 }
 const hits=(i,pos,mem)=>{
   const tgt=ts[i],n=nearest(pos,tgt),bad=[],hitCnt=Object.fromEntries(roles.map(k=>[k,0]));
   const isFire=es[i]==='火';hitCnt[tgt]=1;
   for(const k of n.slice(0,isFire?1:3)){
    const h=cone(pos[tgt],angle(pos[k],...pos[tgt]),60,isFire?Math.PI/2:2*Math.PI/3,{positive:isFire});
    mem.resolvedShapes?.push(h);
    for(const v of other([tgt]))if(hit(h,pos[v]))hitCnt[v]++;
   }
   for(const k of roles){
    if(hitCnt[k]>1)bad.push(issue(k,isFire?'罪冰焰火扇重疊':'罪雷三向扇形重疊'));
    if(hitCnt[k]>0&&mem.p1FallPrev?.includes(k))bad.push(issue(k,'魔法易傷：連續兩次罪壤斷命中'));
   }
   mem.p1FallPrev=roles.filter(k=>hitCnt[k]>0);
   if(mem.p1FallPrev.length!==4)for(const k of mem.p1FallPrev)bad.push(issue(k,isFire?'罪冰焰火扇需要四人分攤':'罪雷需命中目標及三名引導者'));
   return bad;
 };
 for(let i=0;i<4;i++)revealed.push(step('罪壤斷・第'+(i+1)+'擊', [4.1,3.1,2.5,2.5][i],actualPos(i),{
   cue:'連線消失後仍須記住屬性；本次由第'+(i+1)+'條連線判定。',
   props:source.slice(i+1).map((q,j)=>tag(q,'分身','#aaa1b9',.9)),links:ts.slice(i+1).map((k,j)=>[source[i+j+1],k,color(es[i+j+1])]),
   status:byRole(k=>k===ts[i]?'浮遊拘束':ts.slice(i+1).includes(k)?'獵物':''),
   lockAt:{[ts[i]]:Math.max(.6,[4.1,3.1,2.5,2.5][i]-1.1)},freeze:[ts[i]],freezeSeconds:.2,
   custom:(pos,mem)=>hits(i,pos,mem),
   advice:pos=>gs.flatMap((g,j)=>g.filter(k=>j===0?pos[k][0]>=0:pos[k][0]<=0).map(k=>issue(k,'日野奇數連線西、偶數連線東；無線按優先序加入同側')))}));
 return revealed;
}
function towers(p){
 const side=p.towerSide,fire=p.towerElement==='火',pools=towerRoles(p.pips);
 const centers=[[13*side,-9.5],[16*side,0],[13*side,9.5]],towerProps=centers.map((q,i)=>tag(q,'塔 '+p.pips[i],'#e9bc62',4));
 const slots={};pools.forEach((g,i)=>g.forEach((k,j)=>slots[k]=[i,j,g.length]));
 const nearLine=byRole(k=>TH.slice(0,2).includes(k)?[-side*6.7,k==='MT'?-7:7]:[side*6.7,centers[slots[k][0]][1]+(slots[k][1]-(slots[k][2]-1)/2)*.65]);
 const beforeKB=byRole(k=>[Math.sign(nearLine[k][0])*1.35,nearLine[k][1]]);
 const kb=pos=>byRole(k=>[pos[k][0]+(pos[k][0]<0?-15:15),pos[k][1]]);
 const finalFire=kb(beforeKB);
 const final=fire?finalFire:byRole(k=>TH.slice(0,2).includes(k)?[-side*15.7,nearLine[k][1]]:plus(centers[slots[k][0]],[0,(slots[k][1]-(slots[k][2]-1)/2)*.65]));
 const b=bomb('ST','MT');
 const status=roleStatus(['ST'],'連鎖爆印');
 const meta={props:[...towerProps,tag([0,-3],p.towerElement,color(p.towerElement),.9)],status,cue:'燃燒擊屬性：'+p.towerElement};
 const checkTowers=(pos,mem)=>{
  const bad=[];
  centers.forEach((q,i)=>{
   const h=circle(q,4,{positive:true}),inTower=roles.filter(k=>hit(h,pos[k]));mem.resolvedShapes?.push(h);
   if(inTower.length!==p.pips[i])for(const k of new Set([...pools[i],...inTower]))bad.push(issue(k,'北中南 '+(i+1)+' 號塔：所需 '+p.pips[i]+' 人'));
  });
  return bad;
 };
 return [
 noDmg('連鎖爆印銘刻・第二次死刑',8.6,base,{initial:base,status,cue:'第二個爆印點在 ST（模擬固定此點；實戰通常依坦職業選擇無敵）'}),
 step('燃燒擊・南北窄直線',6.5,nearLine,{...meta,hazards:[line(0,10)]}),
 fire?step('火燃爆・進線後擊退 15 碼',2,beforeKB,{...meta,custom:pos=>roles.flatMap(k=>mag(kb(pos)[k])>20?[issue(k,'火燃爆擊退出場')]:[]),effects:pos=>{const q=kb(pos);for(const k of roles)pos[k]=q[k];}}):
  step('雷燃爆・加寬直線',1.7,final,{...meta,hazards:[line(0,20)]}),
 step('爆炸・三座塔',2,final,{props:towerProps,status,custom:checkTowers,advice:pos=>pools.flatMap((g,i)=>g.filter(k=>dist(pos[k],centers[i])>4).map(k=>issue(k,'日野塔位：按 H1/H2/D4 固定、D123 順序補位')))}),
 step('爆印・坦克死刑',.5,final,{status,custom:b}),
 noDmg('光焰圓光・狂暴（實戰火力檢查）',4.6,final,{cue:'走位驗收結束。實戰須在狂暴讀條完成前擊殺王；模擬器不驗證 DPS。'})
 ];
}
export default function p1(random){
 const p=p1Patterns(random);
 const first=cyclonic('p1Cyclone1',p.first,p.firstCategory,{initial:base},14.3);
 first.push(noDmg('連鎖爆印銘刻・換坦',3.7,base,{status:roleStatus(['MT'],'死刑／連鎖爆印'),cue:'MT承受死刑並獲物理易傷，ST於讀條末換坦',action:{roles:['ST'],label:'挑釁換坦',key:'Q',require:true,window:3.7}}));
 const sky=utopian(p);
 const second=cyclonic('p1Cyclone2',p.second,p.secondCategory,{hideBoss:false,initial:base},6.3);
 second[1]={...second[1],props:[tag([0,-7],p.halo,color(p.halo),1.05)],cue:'王本次屬性：'+p.second+'；北方分身正在引導 '+p.halo+' 屬性'};
 second[2]={...second[2],props:second[1].props};
 second[3]={...second[3],props:second[1].props,targets:byRole(k=>polar(CLOCK[k]+22.5,4))};
 const heaven=halo(p);
 heaven.push(noDmg('光焰圓光・全體傷害＋持續傷害',6.4,base));
 const foes=fall(p);
 foes.push(noDmg('光焰圓光・全體傷害＋持續傷害',7.7,base));
 return [{id:'p1',title:'P1 · 絕命戰士',brief:'日野（Lily Doll）：HTD 優先、樂園 ST/D4 交換、塔 H1/H2/D4 固定。練習時間軸略放寬部分移動窗口，判定含動態扇形、擊退、實際分攤與塔人數。未模擬坦克職業減傷、HP、實戰 DPS。',
   sections:[['暴風破・開場爆印',...first],['樂園絕技・分身',...sky],['第二次暴風破・光輪召喚',...second,...heaven],['罪壤斷・四連線',...foes],['燃燒擊・三塔',...towers(p)]]}];
}

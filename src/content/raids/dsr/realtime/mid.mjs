import {roles,TH,DPS,polar,rotate,shuffle,byRole,place,circle,donut,rect,cone,near,spread,stack,prop,dist} from './helpers.mjs';
import {hit} from './rules.mjs';
const error=(who,msg)=>({who,msg});
const allNear=(targets,r=2,msg='站位不符')=>roles.map(k=>near(targets[k],r,[k],msg));
const sum=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const local=(p,a)=>rotate(p,a);
const step=(name,sec,targets,extra={})=>({name,sec,targets,...extra});
const statusRed=(red)=>Object.fromEntries(roles.map(k=>[k,red.includes(k)?'紅線':'藍線']));
const positions=(arr)=>byRole(k=>arr[roles.indexOf(k)]);
// All eight colors participate, not only the intended pairing. Contact radius is a
// practice approximation; the documented 3-second Bound and Determined lock is retained.
function pairCheck(pairs,range,before,after,free=false){return {eyeContactConfig:{pairs,range,before,after,free}};}
function contactStage(step,before,after=before){
 const config=step.eyeContactConfig||{pairs:[],range:1.25,before,after,free:false};
 const {pairs,range}=config,active=new Set(pairs.flat()),oldCustom=step.custom,oldEffects=step.effects,oldTick=step.tickCheck;
 const permitted=(a,b)=>config.free?active.has(a)&&active.has(b):pairs.some(([x,y])=>(x===a&&y===b)||(x===b&&y===a));
 const key=step.name;
 function process(pos,mem,t){
  if(!mem.eyeRed)mem.eyeRed=[...before];
  mem.eyeCooldown??={};mem.eyeTime??=0;
  if(mem.eyeContactStage!==key){mem.eyeContactStage=key;mem.eyeContactLast=-1;mem.eyeContacts=[];mem.eyeErrors=[];}
  if(t<=mem.eyeContactLast+1e-7)return [];
  mem.eyeContactLast=t;const now=mem.eyeTime+t,red=new Set(mem.eyeRed),errors=[];
  const edges=roles.flatMap((a,i)=>roles.slice(i+1).map(b=>[a,b])).filter(([a,b])=>red.has(a)!==red.has(b)&&dist(pos[a],pos[b])<=range&&(mem.eyeCooldown[a]??-1)<=now&&(mem.eyeCooldown[b]??-1)<=now).sort((a,b)=>dist(pos[a[0]],pos[a[1]])-dist(pos[b[0]],pos[b[1]]));
  // Every eligible contact is considered. An incorrect or ambiguous partner is reported
  // even if a closer legal partner happens to win a simultaneous physical collision.
  const unwanted=new Set();for(const [a,b] of edges)if(!permitted(a,b)){unwanted.add(a);unwanted.add(b)}
  for(const k of unwanted)errors.push(error(k,'與不應換線的異色玩家接觸'));
  const used=new Set();
  for(const [a,b] of edges){if(used.has(a)||used.has(b))continue;used.add(a);used.add(b);for(const k of [a,b]){red.has(k)?red.delete(k):red.add(k);mem.eyeCooldown[k]=now+3;mem.eyeContacts.push(k)}}
  mem.eyeRed=[...red];mem.eyeErrors.push(...errors);return errors;
 }
 return {...step,tickCheck(pos,mem,t,s){return [...process(pos,mem,t),...(oldTick?.(pos,mem,t,s)||[])]},custom(pos,mem,s){process(pos,mem,step.sec);const actual=new Set(mem.eyeRed||before);return [...(oldCustom?.(pos,mem,s)||[]),...mem.eyeErrors, ...roles.filter(k=>actual.has(k)!==after.includes(k)).map(k=>error(k,'沒有與正確異色搭檔換線'))]},effects(pos,mem,s){process(pos,mem,step.sec);oldEffects?.(pos,mem,s);mem.eyeTime=(mem.eyeTime??0)+step.sec;mem.eyeContactStage=null;mem.eyeContactLast=-1;},linksAt:eyeLinks(before),statusAt(mem,k){const isRed=(mem.eyeRed||before).includes(k),extra=step.status?.[k]?.includes('幻象衝')?'・幻象衝':'';const now=(mem.eyeTime??0)+(mem.eyeContactLast??0);return (isRed?'紅線':'藍線')+extra+((mem.eyeCooldown?.[k]??-1)>now?'・交換冷卻':'')+(step.orbReadyAt!==undefined?((mem.eyeContactLast??-1)<step.orbReadyAt?'・球未成熟':'・球已成熟'):'');}};
}
const checkColor=(expected,needed)=>({custom(pos,mem){const actual=mem.eyeRed||expected;return needed.filter(k=>!actual.includes(k)).map(k=>error(k,'必須持紅線承受機制'));}});

// Mature orb damage is centered on the stationary orb (observed 6y), not the
// first player's moving position. Contact threshold and 0.9s ready window are
// deliberately approximated for movement-only practice; damage range is separate.
function orbMechanic(specs,future,sec,targets,baseProps,kind){
 const readyAt=sec-.9, contactRadius=1.5, staged={};
 for(const {p,members} of specs)for(const [i,k] of members.entries())staged[k]=kind==='yellow'?[p[0]-Math.sign(p[0])*3,p[1]+(i-.5)*.8]:[p[0],p[1]-Math.sign(p[1])*3];
 const color=kind==='yellow'?'#fcd66d':'#7dbbea',label=kind==='yellow'?'黃球':'藍球';
 const identify=(p,c=kind)=>c+':'+p.join(',');
 function early(pos,mem,t){
  mem.eyeEarlyPops??={};const errors=[];
  const notReady=[...(t<readyAt-1e-6?specs.map(s=>({p:s.p,kind})):[]),...future.map(p=>({p,kind:'blue'}))];
  for(const orb of notReady){const touching=roles.filter(k=>dist(pos[k],orb.p)<=contactRadius);if(!touching.length)continue;const id=identify(orb.p,orb.kind);mem.eyeEarlyPops[id]??=touching;for(const k of touching)errors.push(error(k,'球尚未第二次膨脹便提前碰撞'));}
  return errors;
 }
 function snapshot(pos,mem,t){
  const errs=early(pos,mem,t);mem.eyeOrbPops??={};
  if(t>=readyAt-1e-6)for(const {p} of specs){const id=identify(p);if(!mem.eyeOrbPops[id]&&roles.some(k=>dist(pos[k],p)<=contactRadius))mem.eyeOrbPops[id]={occupants:roles.filter(k=>dist(pos[k],p)<=6),red:[...(mem.eyeRed||(kind==='yellow'?TH:DPS))]};}
  return errs;
 }
 return {orbReadyAt:readyAt,targetAt(k,t){return staged[k]&&t<readyAt?staged[k]:targets[k]},propsAt(mem){const mature=(mem.eyeContactLast??-1)>=readyAt;return [...baseProps,...specs.filter(({p})=>!mem.eyeOrbPops?.[identify(p)]).map(({p})=>prop(p,label+(mature?'・成熟':'・未成熟'),color,mature?2:1.1)),...future.map(p=>prop(p,'藍球・未成熟','#7dbbea',1.1))]},tickCheck(pos,mem,t){return snapshot(pos,mem,t)},custom(pos,mem){
   snapshot(pos,mem,sec);const errors=[];
   for(const {p,members} of specs){const pop=mem.eyeOrbPops?.[identify(p)],occupants=pop?.occupants||roles.filter(k=>dist(pos[k],p)<=6),actualRed=new Set(pop?.red||mem.eyeRed||(kind==='yellow'?TH:DPS)),extras=occupants.filter(k=>!members.includes(k)),missing=members.filter(k=>!occupants.includes(k));
      mem.resolvedShapes.push(circle(p,6,{positive:true}));
      if(!pop)for(const k of members)errors.push(error(k,'成熟'+label+'未被觸發'));
      if(occupants.length!==members.length||extras.length||missing.length)for(const k of new Set([...extras,...missing,...members]))errors.push(error(k,label+'以固定球心6米判定：分攤人數或角色不符'));
      for(const k of occupants.filter(k=>!actualRed.has(k)))errors.push(error(k,'藍線玩家不可承受'+label));
      for(const k of mem.eyeEarlyPops?.[identify(p)]||[])errors.push(error(k,label+'已被提前碰撞'));
   }
   return errors;
 }};
}
const midEye=[-11,0], redEye=[11,0], eyes=[prop(midEye,'藍眼','#55a8ef',2.5),prop(redEye,'紅眼','#f06472',2.5)];
// The tethers are visible encounter cues, even with practice hints off.
// Render actual current colours after contacts, not the expected assignment.
const eyeLinks=(fallback)=>mem=>roles.map(k=>{const red=(mem.eyeRed||fallback).includes(k);return [red?redEye:midEye,k,red?'#f06472':'#55a8ef'];});
const eyeInitial=positions([[-5,-3],[5,-3],[-5,3],[5,3],[-9,-6],[-9,6],[9,6],[9,-6]]);
const eyePair=[['MT','D1'],['H1','D2'],['H2','D3'],['ST','D4']];
function eyesPhase(random){
 const red=shuffle(roles,random).slice(0,4), wrongTH=TH.filter(k=>!red.includes(k)),wrongD=DPS.filter(k=>red.includes(k));
 const wrong=wrongTH.map((k,i)=>[k,wrongD[i]]), initSwap={...eyeInitial};
 wrong.forEach(([a,b],i)=>{initSwap[a]=[(i-(wrong.length-1)/2)*1.8,-.35];initSwap[b]=[(i-(wrong.length-1)/2)*1.8,.35]});
 const yellow=[[-13,0],[13,0]], blue=[[-12,-8],[-12,8],[12,8],[12,-8]];
 const yellowTargets={...eyeInitial,MT:[-13,-.4],H1:[-13,.4],ST:[13,-.4],H2:[13,.4]};
 const orbSwap={...yellowTargets};eyePair.forEach(([a,b],i)=>{const p=[i<2?-10:10,i===0||i===3?-3:3];orbSwap[a]=sum(p,[-.3,0]);orbSwap[b]=sum(p,[.3,0])});
 const blueTargets=byRole(k=>TH.includes(k)?(k==='MT'?[-6,-2]:k==='ST'?[6,-2]:k==='H1'?[-6,2]:[6,2]):blue[DPS.indexOf(k)]);
 const orbprops=[...eyes,...yellow.map(p=>prop(p,'黃球','#fcd66d',2)),...blue.map(p=>prop(p,'藍球','#7dbbea',2))];
 const start=place([[roles,[0,6]]]);
 const orbSteps=[step('盟友的思念・巫女的思念',3,start,{initial:start,boss:[0,6],props:eyes,cue:'奧爾什方與伊塞爾的靈魂出現。',checks:[near([0,6],3,roles,'沒有取得兩種靈魂加護')]}),step('苦悶怒嚎・散開',7.2,eyeInitial,{props:eyes,cue:'團傷即將結算。',checks:allNear(eyeInitial,2.5)}),step('邪龍爪牙・紅藍線',8.4,eyeInitial,{props:eyes,status:statusRed(red),linksAt:eyeLinks(red),cue:'四紅四藍；看自己的線色。',checks:allNear(eyeInitial,2.5),effects(pos,mem){mem.eyeRed=[...red]}}),step('中央交換',3.4,initSwap,{props:[...eyes,prop([0,0],'艾斯蒂尼安','#ddd',1)],status:statusRed(red),cue:'紅線坦補／藍線 DPS；錯色往中央。',...pairCheck(wrong,1.25,red,TH,true),checks:wrong.flatMap(pair=>[near([0,0],4,pair)])}),step('黃球變大・兩人撞球',4.4,yellowTargets,{props:orbprops,status:statusRed(TH),cue:'等待黃球第二次膨脹，再由兩名紅線一起撞球。',...orbMechanic([{p:yellow[0],members:['MT','H1']},{p:yellow[1],members:['ST','H2']}],blue,4.4,yellowTargets,eyes,'yellow')}),step('傳線給 DPS',2.8,orbSwap,{props:[...eyes,...blue.map(p=>prop(p,'藍球','#7dbbea',1.1))],status:statusRed(TH),cue:'黃球消失。DPS 與坦補搭檔接觸。',...pairCheck(eyePair,1.25,TH,DPS),checks:allNear(orbSwap,1.7),tickCheck(pos,mem){const errors=[];mem.eyeEarlyPops??={};for(const p of blue){const touching=roles.filter(k=>dist(pos[k],p)<=1.5);if(touching.length){mem.eyeEarlyPops['blue:'+p.join(',')]??=touching;errors.push(...touching.map(k=>error(k,'藍球未成熟便提前碰撞')))}}return errors;}}),step('藍球變大・一人撞球',3.2,blueTargets,{props:[...eyes,...blue.map(p=>prop(p,'藍球','#7dbbea',2))],status:statusRed(DPS),cue:'等四顆藍球第二次膨脹，各紅線 DPS 單人撞自己的球。',...orbMechanic(DPS.map((k,i)=>({p:blue[i],members:[k]})),[],3.2,blueTargets,eyes,'blue')})];
 const offsets=[[-5,-5],[-5,5],[5,5],[5,-5]], outer=offsets.map(p=>sum(midEye,p));
 let at={...Object.fromEntries(DPS.map((k,i)=>[k,outer[i]])),...place([[TH,midEye]])}, reds=[...DPS], first=[];
 const diveSteps=[];
 function selectOrder(pair){return [...pair].sort((a,b)=>{const order=k=>{const p=at[k];const ix=outer.findIndex(q=>dist(p,q)<.1);return [0,1,2,3].indexOf(ix)};return order(a)-order(b)})}
 // TUUF's left (CCW from north) and right (CW) positions are represented in D1,D2,D3,D4 order.
 for(let i=0;i<4;i++){
  const chosen=selectOrder(shuffle(reds,random).slice(0,2));if(i===0)first=[...chosen];
  const status=statusRed(reds);for(const k of chosen)status[k]+='・幻象衝';
  diveSteps.push(step('幻象衝 '+(i+1),i===0?13.1:2.5,byRole(k=>at[k]),{...(i===0?{initial:blueTargets}:{}),props:eyes,status,cue:'兩名紅線玩家被幻象衝點名。',checks:[...allNear(at,1.9),spread(chosen,4,'幻象衝波及其他玩家')],...checkColor(reds,chosen)}));
  if(i===3)break;
  const next=i===0?['H1','H2']:i===1?['MT','ST']:DPS.filter(k=>first.includes(k));
  const swap={...at}; for(let j=0;j<2;j++){const a=chosen[j],b=next[j];const midpoint=lerp(at[a],at[b],.5);swap[a]=sum(midpoint,[0,-.25]);swap[b]=sum(midpoint,[0,.25]);}
  diveSteps.push(step('幻象衝後交換 '+(i+1),2.6,swap,{props:eyes,status:statusRed(reds),cue:i===0?'H1、H2 接替被撞的紅線。':i===1?'MT、ST 接替被撞的紅線。':'第一輪被撞的兩位 DPS 接替。',...pairCheck(chosen.map((a,j)=>[a,next[j]]),1.25,reds,reds.filter(k=>!chosen.includes(k)).concat(next)),checks:allNear(swap,2.2)}));
  const n={...at};chosen.forEach((a,j)=>{n[a]=at[next[j]];n[next[j]]=at[a]});at=n;reds=reds.filter(k=>!chosen.includes(k)).concat(next);
 }
 const finish=place([[roles,[-7,0]]]);diveSteps.push(step('憤怒波動・雙眼擊破',9.8,finish,{props:eyes,linksAt:eyeLinks(reds),cue:'至少先擊破一眼，雙眼都要在龍眼量表滿前倒下。',checks:[near([-7,0],3,roles)]}));
 const colorOrb=orbSteps.map((s,i)=>i<3?s:contactStage(s,i===3?red:i<=5?TH:DPS,i<=4?TH:DPS));let current=[...DPS];const colorDives=diveSteps.map(s=>{const cfg=s.eyeContactConfig;const before=[...current],after=cfg?.after||current;if(cfg)current=[...after];return s.name.startsWith('憤怒波動')?s:contactStage(s,before,after);});return {id:'p4',title:'P4 · 龍眼',brief:'坦補先紅、DPS 先藍；錯色中央交換，黃球坦補、藍球 DPS。幻象衝換補、坦、第一輪被撞 DPS。',sections:[['紅藍線與兩色球',...colorOrb],['四次幻象衝',...colorDives]]};
}
function rewindPhase(){
 // DSW2Enums identifies PlanarPrisonAOE at (89,100), arena origin (100,100).
 // TUUF P1 diagrams 01–06 (same mechanism explicitly specified for rewind)
 // show a roughly 9y ring offset true west; exact radius is not available.
 const prisonCenter=[-11,0],prisonRadius=9.3,party=prisonCenter,caster=[-11,6.3],brightSide=[[-13.1,7.8],[-8.9,7.8]],npc=[0,0],spearPos=[1,0],base=place([[roles,party]]),pairs=[['H1','H2'],['D1','D2'],['D3','D4'],['MT','ST']];
 const props=[prop(npc,'奧爾什方（示意）','#e2c8a2',1.4),prop(spearPos,'戰女神之槍（示意）','#f6c469',1.5),prop(caster,'騎士','#a4c0fc',1.8)];
 const ring=donut(prisonCenter,70,prisonRadius,{show:true,message:'越出空間牢獄西側圓環'});
 const ringCheck=pos=>roles.filter(k=>dist(pos[k],prisonCenter)>=prisonRadius).map(k=>error(k,'越出空間牢獄西側圓環'));
 const keepInRing=raw=>({...raw,hazards:[...(raw.hazards||[]),ring],tickCheck(pos,mem,t,s){return [...(raw.tickCheck?.(pos,mem,t,s)||[]),...ringCheck(pos)]}});
 // TUUF macro top = true south, hence macro left H/R is true east, right M/T true west.
 // P1 images 02/03 show H/R on map-screen right (true east), M/T left (true west).
 const dropSpots=i=>i%2?[[-17.3,2.5],[-18.3,1.2]]:[[-4.7,2.5],[-3.7,1.2]],byPair=(pair,ps)=>Object.fromEntries(pair.map((k,i)=>[k,ps[i]]));
 const nearest=pos=>[...roles].sort((a,b)=>dist(pos[a],caster)-dist(pos[b],caster)).slice(0,2);
 const sideName=i=>i%2?'真西側':'真東側';
 const actualBaiters=(mem,round)=>mem.rewindBright?.[round]||pairs[round];
 const actualDrops=(mem,round)=>mem.rewindPuddles?.[round]||dropSpots(round);
 function brightCheck(pos,mem,round){
   const expected=pairs[round],selected=nearest(pos),errors=[];
   for(const k of selected){if(!expected.includes(k))errors.push(error(k,'光翼閃應由本輪最近兩人引導'));const h=cone(caster,Math.atan2(pos[k][1]-caster[1],pos[k][0]-caster[0]),18,Math.PI/6);mem.resolvedShapes.push(h);for(const r of roles)if(r!==k&&hit(h,pos[r]))errors.push(error(r,'被最近玩家實際引導的光翼閃扇形打中'));}
   for(const k of expected)if(!selected.includes(k))errors.push(error(k,'沒有成為本輪最近兩名引導者'));
   for(const k of selected)if(Object.values(mem.rewindBright||{}).some(rs=>rs.includes(k)))errors.push(error(k,'已引導過光翼閃的玩家再次成為目標'));
   return errors;
 }
 function dropSnapshot(round,active,sec){const expected=pairs[round],spots=dropSpots(round),t={...base,...(active?byPair(active,brightSide):{}),...byPair(expected,spots)};
  return step('蒼天刻印 '+(round+1)+'・放置',sec,t,{props,boss:caster,status:Object.fromEntries(expected.map(k=>[k,'蒼天刻印'])),cue:`上一輪兩人一起到${sideName(round)}的圓環邊緣，放置後立即離開。`,custom(pos,mem){const rs=actualBaiters(mem,round),sgn=round%2?-1:1;return [...rs.filter(k=>sgn*(pos[k][0]-prisonCenter[0])<4).map(k=>error(k,'蒼天刻印兩人須同往'+sideName(round))),...expected.filter((k,i)=>dist(pos[k],spots[i])>3).map(k=>error(k,'未在'+sideName(round)+'自己的刻印位置'))]},effects(pos,mem){mem.rewindPuddles??={};mem.rewindPuddles[round]=actualBaiters(mem,round).map(k=>[...pos[k]])}});
 }
 function dropBlast(round,active,sec){const t={...base,...(active?byPair(active,brightSide):{})};return step('蒼天刻印 '+(round+1)+'・爆炸',sec,t,{propsAt:mem=>[...props,...actualDrops(mem,round).map(p=>prop(p,'刻印','#caa8fb',3))],boss:caster,cue:'刻印已固定在引導者先前實際站位；兩人離開，所有人避開地板。',custom(pos,mem){const zones=actualDrops(mem,round).map(p=>circle(p,3));mem.resolvedShapes.push(...zones);return roles.filter(k=>zones.some(h=>hit(h,pos[k]))).map(k=>error(k,'踩中先前實際放置的蒼天刻印'))}});}
 const beforePull=place([[roles,[0,0]]]);
 const steps=[step('空間牢獄・拉入西側圓環',.1,beforePull,{initial:beforePull,props:[prop(prisonCenter,'西側牢獄','#80caad40',prisonRadius)],cue:'空間牢獄把八人拉進真西側小圓環。',effects(pos,mem){for(const k of roles)pos[k]=[...base[k]];mem.prisonReleased=false;},freeze:roles,freezeSeconds:1}),step('奧爾什方即將進場',6.5,base,{props:[prop(caster,'騎士','#a4c0fc',1.8)],boss:caster,cue:'全隊留在牢獄內，等待奧爾什方跑出（約6.6秒）。',checks:[near(party,3,roles)]}),step('戰女神之槍・擋槍',3.4,base,{props,boss:caster,cue:'奧爾什方已進場；長槍將落下，MT 按 Q 使用 LB3。',action:{roles:['MT'],label:'坦克 LB3',key:'Q',require:true,window:3.4},checks:[near(party,3,roles)]})];
 for(let i=0;i<4;i++){
  const active=pairs[i],prior=pairs[i-1]||[],t={...base,...byPair(active,brightSide),...(i?byPair(prior,dropSpots(i-1)):{})};
  steps.push(step('光翼閃 '+(i+1),i===0?5.9:i===1?5.1:2.1,t,{props,boss:caster,cue:`第 ${i+1} 次光翼閃：最近兩人引導扇形，前一組${i?'向'+sideName(i-1)+'放刻印':'等待換位'}。`,status:Object.fromEntries([...active.map(k=>[k,'引導扇形']),...prior.map(k=>[k,'蒼天刻印'])]),checks:[...active.map((k,j)=>near(brightSide[j],1.9,[k]))],custom(pos,mem){return brightCheck(pos,mem,i)},effects(pos,mem){mem.rewindBright??={};mem.rewindBright[i]=nearest(pos)}}));
  if(i>=1)steps.push(dropSnapshot(i-1,active,i===2?.7:.8),dropBlast(i-1,active,2.2));
 }
 const last={...base,...byPair(pairs[3],dropSpots(3))};
 steps.push(step('純潔心靈・治療奧爾什方',2.2,last,{props,boss:caster,cue:'團傷結算，H1 按 Q 模擬治療 NPC；奧爾什方需約 65% 血量。',action:{roles:['H1'],label:'治療 NPC（模擬）',key:'Q',require:true},checks:[near(party,3,roles.filter(k=>!pairs[3].includes(k)))],effects(pos,mem){mem.prisonReleased=true;}}),dropSnapshot(3,null,.8),dropBlast(3,null,2.2));
 const spear=place([[roles,spearPos]]);steps.push(step('戰女神之槍・擊破',12.7,spear,{props,boss:spearPos,cue:'牢獄已解除，跟著奧爾什方及可選取長槍的實際位置；D1 按 Q 模擬集火，Pierce 前擊破。',action:{roles:['D1'],label:'集火長槍（模擬）',key:'Q',require:true},checks:[near(spearPos,3.5,roles)]}));
 const pure=steps.findIndex(s=>s.name.startsWith('純潔心靈'));const prisonSteps=steps.map((s,i)=>i>0&&i<=pure?keepInRing(s):s);
 return {id:'p45',title:'P4.5 · 回溯救援',brief:'坦 LB3，補、近、遠、坦順序引導光翼閃；補遠真東、近坦真西，同側放蒼天刻印。補 NPC 並擊破長槍。',sections:[['救援奧爾什方',...prisonSteps]]};
}
// Continuous position drills: geometry uses training-scaled hitboxes unless sourced (Heavensflame 10 yalms).
const compass=(k)=>roles.indexOf(k);
// Role movement remains continuous: a straight safe segment is preferred; if it
// grazes a still-live ground hazard, route via the shortest clear sampled waypoint.
// The grid is only used for bot routing; the user can choose any collision-free path.
const groundGrid=[];for(let x=-20;x<=20;x++)for(let y=-20;y<=20;y++)if(Math.hypot(x,y)<20.8)groundGrid.push([x,y]);
const pointSegmentDistance=(a,b,p)=>{const v=[b[0]-a[0],b[1]-a[1]],d=v[0]*v[0]+v[1]*v[1],t=d?Math.max(0,Math.min(1,((p[0]-a[0])*v[0]+(p[1]-a[1])*v[1])/d)):0;return dist(lerp(a,b,t),p)};
const segmentClear=(a,b,zones,margin=.1)=>zones.every(h=>pointSegmentDistance(a,b,h.p||[h.x,h.y])>h.r+margin);
function pathTarget(key,k,pos,mem,goal,zones){
 if(!zones.length)return goal;
 mem.p5Routes??={};mem.p5Routes[key]??={};let route=mem.p5Routes[key][k];
 if(!route){const start=pos[k];route=[goal];if(!segmentClear(start,goal,zones)){
    const waypoints=groundGrid.filter(p=>segmentClear(start,p,zones)&&segmentClear(p,goal,zones)).sort((a,b)=>dist(start,a)+dist(a,goal)-dist(start,b)-dist(b,goal));
    if(waypoints.length)route=[waypoints[0],goal];
  }mem.p5Routes[key][k]=route;}
 while(route.length>1&&dist(pos[k],route[0])<.08)route.shift();
 return route[0];
}
// P5 Heavenly Heel is followed by three individually aimed Ascalon's Might cones.
// BossMod DSW2.cs reads the current boss target, 50y range, half-angle 30 degrees.
// This role-only practice designates MT as the current tank unless context specifies ST.
const p5Uptime=()=>place([[roles.filter(k=>k!=='MT'),[0,-5]],[['MT'],[0,5]]]);
function p5Busters(position,heel,first,suffix=''){
 const suffixText=suffix?'・'+suffix:'';
 const check=(pos,mem)=>{
   const tank=mem.p5ActiveTank==='ST'?'ST':'MT',q=pos[tank];
   if(Math.hypot(...q)<.01)return [error(tank,'主仇坦克須離開王中心引導順劈')];
   const zone=cone([0,0],Math.atan2(q[1],q[0]),50,Math.PI/3);mem.resolvedShapes.push(zone);
   return roles.filter(k=>k!==tank&&hit(zone,pos[k])).map(k=>error(k,'被當前主仇坦克實際方向的阿斯卡隆之威命中'));
 };
 return [step('天踵'+suffixText,heel,position,{boss:[0,0],cue:'當前主仇坦接死刑；其他人留在王後。減傷與血量不在本走位練習計算。'}),...[first,1.6,1.6].map((sec,i)=>step('阿斯卡隆之威・第'+(i+1)+'擊'+suffixText,sec,position,{boss:[0,0],cue:'每一擊以當前主仇坦克實際位置引導長扇形；非坦別站同方向。',custom:check}))];
}
function wrath(random){
 const a=90*Math.floor(random()*4),rot=p=>local(p,a),choose=shuffle(roles,random),blue=choose[0],tethers=choose.slice(1,3),east=choose.slice(3),green=east[Math.floor(random()*5)],remaining=east.filter(k=>k!==green),thunder=shuffle(roles,random).slice(0,2),special=[blue,...tethers,green],warNorth=random()<.5,war=rot([0,warNorth?-11:11]),blm=rot([0,warNorth?11:-11]);
 const pyro=shuffle(special.filter(k=>!thunder.includes(k)),random)[0],liquid=shuffle(remaining.filter(k=>!thunder.includes(k)),random)[0];
 const eastern=east.map((_,i)=>[17,(i-2)*4]),init=byRole(k=>rot(k===blue?[-16,-10]:k===tethers[0]?[-9,16]:k===tethers[1]?[9,16]:eastern[east.indexOf(k)]));
 // cactbot timeline: Wrath 3024.9, Chain Lightning (6B8F) 3034.4,
 // dives 3036.8. TUUF diagram 02 introduces the two knights and thunder together.
 // This is already the guide's stated relative 9.5s cue, not a new guessed time.
 const thunderReveal=9.5;
 const openingStatus=Object.fromEntries(roles.map(k=>[k,[k===blue?'藍點':'',tethers.includes(k)?'連線':''].filter(Boolean).join('・')]));
 const status=Object.fromEntries(roles.map(k=>[k,[openingStatus[k],thunder.includes(k)?'雷點':''].filter(Boolean).join('・')]));
 const props=[prop(rot([0,-19]),'白龍','#f7f4ea',1.5),prop(rot([-7,-18]),'騎士','#aebade',1.3),prop(rot([7,-18]),'騎士','#aebade',1.3),prop(war,'斧騎','#f7bc79',1.2),prop(blm,'黑魔騎士','#b191f4',1.2)];
 const clockwiseRoles=[blue,...tethers];
 const origin=(k,mem)=>mem.wrathTwisters?.[roles.indexOf(k)]||init[k];
 // Screen-world x east/y south, so positive rotation is true clockwise.
 // Rotating 10° preserves radial distance and gives approximately 3y clearance.
 const twistTarget=(k,mem)=>{const p=origin(k,mem);return clockwiseRoles.includes(k)?rotate(p,10):sum(p,rot([-2.5,0]));};
 const twister=byRole(k=>twistTarget(k,{}));
 const twistZones=mem=>(mem.wrathTwisters||Object.values(init)).map(p=>circle(p,2));
 const twistHits=(pos,mem)=>{const zones=twistZones(mem);return roles.filter(k=>zones.some(h=>hit(h,pos[k]))).map(k=>error(k,'踩中旋風'));};
 const cwCheck=(pos,mem)=>clockwiseRoles.filter(k=>{const p=origin(k,mem),q=pos[k],r=Math.hypot(...p);return !r||(p[0]*q[1]-p[1]*q[0])/r<1;}).map(k=>error(k,'藍點與兩連線須沿相對順時針閃旋風'));
 // TUUF diagram 04: blue travels NW toward north; SW tether moves up the west side;
 // SE tether crosses the southern arc toward SW. Approximate positions from the figure.
 const specialSpread=[[-9,-15],[-17,2],[-11,13],[0,warNorth?19:-19]];
 const spreadT=byRole(k=>rot(special.includes(k)?specialSpread[special.indexOf(k)]:[14,[-12,-4,4,12][remaining.indexOf(k)]]));
 // green dive is behind BLM, four remaining east; check the actual distance between players, not only marked slots.
 const final=byRole(k=>{const wi=thunder.indexOf(k);return wi>=0?sum(war,rot([wi===0?-4.6:4.6,warNorth?-2.3:2.3])):sum(war,rot([(roles.filter(x=>!thunder.includes(x)).indexOf(k)-2.5)*.5,warNorth?3.8:-3.8]))});
 const initProps=props.slice(0,3);
 // TUUF diagram 07 shows two 20y-wide dive lanes from opposite side edges converging
 // south of the WAR. Their source coordinates are approximate from the diagram; exact
 // 48y length and 20y width come from observed BossMod action data. The actual green
 // actor position at the reveal snapshot determines direction, rather than fixed lanes.
 const dragonSources=[rot([-20,warNorth?5:-5]),rot([20,warNorth?5:-5])];
 function diveLanes(target){return dragonSources.map(source=>{const a=Math.atan2(target[1]-source[1],target[0]-source[0]);return rect(sum(source,[24*Math.cos(a),24*Math.sin(a)]),a,48,20,{message:'被雙龍俯衝命中'});});}
 const spreadStatus={...status,[green]:[status[green],'綠點'].filter(Boolean).join('・')};
 const fireStatus={...spreadStatus,[pyro]:'四連火圈',[liquid]:'五連地火'};
 const tetherHazards=pos=>tethers.map((k,i)=>{const source=rot([i===0?7:-7,-18]);const dest=pos[k],v=[dest[0]-source[0],dest[1]-source[1]],len=Math.hypot(...v);return rect(lerp(source,dest,.5),Math.atan2(v[1],v[0]),len+2,16,{roles:roles.filter(x=>x!==k),message:'被螺旋槍波及'})});
 const steps=[step('風槍・白龍相對北',11.9,init,{initial:place([[roles,[0,0]]]),props:initProps,propsAt:(_mem,_step,t)=>t>=thunderReveal?props:initProps,status,statusAt:(_mem,k,_step,t)=>t>=thunderReveal?status[k]:openingStatus[k],cueTeachOnly:true,cue:'白龍出現；藍點、兩條連線與其餘五人就位。',checks:allNear(init,2.7),custom(pos,mem){const zones=[circle(pos[blue],24,{roles:roles.filter(k=>k!==blue),message:'被穿天波及'}),rect([0,0],Math.PI/2+a*Math.PI/180,60,10,{roles,message:'被白龍旋風衝直線命中'}),...tetherHazards(pos)];mem.resolvedShapes.push(...zones);return zones.flatMap(h=>h.roles.filter(k=>hit(h,pos[k])).map(k=>error(k,h.message)))},effects(pos,mem){mem.wrathTwisters=roles.map(k=>[...pos[k]])}}),step('俯衝與旋風',1.2,twister,{props,status,cueTeachOnly:true,cue:'連線消失；藍點及兩拉線沿圓周順時針離開實際腳下旋風，其餘玩家離開旋風準備分散。',targetAt:(k,t,pos,mem)=>twistTarget(k,mem),custom(pos,mem){mem.resolvedShapes.push(...twistZones(mem));return [...twistHits(pos,mem),...cwCheck(pos,mem)]}}),step('阿斯卡隆之仁・揭示',4.9,spreadT,{props,status:spreadStatus,cueTeachOnly:true,cue:'綠點去黑魔騎士背後。其他人分散，留出斧騎士安全區。',checks:[...allNear(spreadT,2.4),spread(roles,3.4,'八人扇形重疊')],propsAt:mem=>[...props,...twistZones(mem).map(h=>prop([h.x,h.y],'旋風','#75cab5',2))],tickCheck(pos,mem){return twistHits(pos,mem)},custom(pos,mem){return [...twistHits(pos,mem),...roles.flatMap(k=>roles.filter(j=>j!==k&&Math.abs(Math.atan2(Math.sin(Math.atan2(pos[k][1],pos[k][0])-Math.atan2(pos[j][1],pos[j][0])),Math.cos(Math.atan2(pos[k][1],pos[k][0])-Math.atan2(pos[j][1],pos[j][0]))))<Math.PI/12).map(j=>error(j,'被另一人的揭示扇形命中'))) ]}})];
 // The observed liquid and flare radii are 6 and 8 yalms. For movement-only practice,
 // group the nine observed casts into five timed rounds (3 s each, deliberately slower).
 // A deterministic route planner keeps the bot path clear of all earlier liquid puddles and
 // the current flare explosion; actual snapshots still use each player's real previous location.
 const grid=[];for(let x=-20;x<=20;x+=2)for(let y=-20;y<=20;y+=2)if(Math.hypot(x,y)<=19.95)grid.push(rot([x,y]));
 const uptime=p5Uptime(),finalPoints=Object.values(final),speedLimit=18.8;
 const safe=(p,hazards)=>hazards.every(h=>dist(p,h.p)>h.r+.25);
 const segmentDist=(a,b,p)=>{const v=[b[0]-a[0],b[1]-a[1]],d=v[0]*v[0]+v[1]*v[1],t=d?Math.max(0,Math.min(1,((p[0]-a[0])*v[0]+(p[1]-a[1])*v[1])/d)):0;return dist(lerp(a,b,t),p)};
 const pathSafe=(a,b,hazards)=>hazards.every(h=>segmentDist(a,b,h.p)>h.r+.15);
 const awayFinal=(p,r)=>finalPoints.every(q=>dist(p,q)>r+.3);
 // Liquid voidzones remain active through Ancient Quaga. Plan placements so every
 // role's actual straight walk from donut to uptime is outside all stored 6y circles.
 const liquidPlacementSafe=p=>awayFinal(p,6)&&roles.every(k=>segmentDist(final[k],uptime[k],p)>6.35);
 const persistent=(mem)=>mem.wrathFire?.persistent||[];
 const persistentHits=(pos,mem)=>roles.filter(k=>persistent(mem).some(h=>dist(pos[k],h.p)<=h.r)).map(k=>error(k,'踩到持續蒼天火液'));
 const persistentProps=mem=>persistent(mem).map(h=>prop(h.p,'火液','#f48b56',h.r));
 const lateFlareProps=mem=>mem.wrathFire?.pendingFlare&&!mem.wrathFire.flareResolved?[prop(mem.wrathFire.pendingFlare.p,'最後聖壇火光','#ef9276',8)]:[];
 // Last flare cast finishes about 0.3s into Ancient Quaga, approximately 1.4s
 // into our 7s combined boss-return/Quaga practice window. Snapshot once only.
 const resolveLateFlare=(pos,mem,t)=>{const fire=mem.wrathFire;if(!fire?.pendingFlare||fire.flareResolved||t<1.4)return [];fire.flareResolved=true;const errors=roles.filter(k=>dist(pos[k],fire.pendingFlare.p)<=fire.pendingFlare.r).map(k=>error(k,'最後聖壇火光仍在古代地震開頭結算'));fire.lateFlareErrors=errors;return errors;};
 const laneCost=(p,k)=>{const [x,y]=rotate(p,-a);return k===liquid?Math.max(0,1-x)*.7:Math.max(0,x+1)*.7};
 let route=null;
 let localSeed=1+Math.floor(Math.abs(spreadT[liquid][0]*97+spreadT[pyro][1]*103+war[0]*19+war[1]*23));
 const nextRandom=()=>((localSeed=(Math.imul(localSeed,1664525)+1013904223)>>>0)/4294967296);
 for(let attempt=0;attempt<180&&!route;attempt++){
   let prev=spreadT,persistent=[],candidateRoute=[],failed=false;
   for(let round=1;round<=5&&!failed;round++){
      const newLiquid={p:prev[liquid],r:6};persistent=[...persistent,newLiquid];const newFlare=round>=2?{p:prev[pyro],r:8}:null;
      const hazards=newFlare?[...persistent,newFlare]:persistent;
      if(!liquidPlacementSafe(newLiquid.p)||(newFlare&&!awayFinal(newFlare.p,8))){failed=true;break;}
      const target={};
      for(const k of [liquid,pyro]){
         const r=k===liquid?6:8;
         let choices=(round===5?[final[k]]:grid).filter(p=>dist(p,prev[k])<=speedLimit&&safe(p,hazards)&&pathSafe(prev[k],p,persistent.slice(0,-1))&&(round===5||(k===liquid?liquidPlacementSafe(p):awayFinal(p,r)))&&dist(p,final[k])<=speedLimit*(5-round));
         if(round<5&&k===pyro&&target[liquid])choices=choices.filter(p=>dist(p,target[liquid])>2.1);
         if(!choices.length){failed=true;break;}
         choices.sort((p,q)=>laneCost(p,k)+dist(p,final[k])*.10-laneCost(q,k)-dist(q,final[k])*.10);
         target[k]=choices[Math.floor(nextRandom()*Math.min(choices.length,40))];
      }
      if(failed)break;
      for(const k of roles.filter(k=>k!==liquid&&k!==pyro)){
        const choices=[final[k],...grid].filter(p=>dist(prev[k],p)<=speedLimit&&safe(p,hazards)&&pathSafe(prev[k],p,persistent.slice(0,-1))&&dist(p,final[k])<=speedLimit*(5-round+1));
        choices.sort((p,q)=>dist(p,final[k])-dist(q,final[k]));
        if(!choices.length||(round===5&&dist(choices[0],final[k])>.01)){failed=true;break;}target[k]=choices[0];
      }
      candidateRoute.push({target,hazards});prev=target;
   }
   if(!failed)route=candidateRoute;
 }
 // Route search has deterministic finite bounds. A supplied fallback is conservative practice geometry,
 // flagged explicitly, and does not imply exact collision dimensions.
 let previous=spreadT;
 const oldEffect=steps.at(-1).effects;steps.at(-1).effects=(pos,mem,s)=>{oldEffect?.(pos,mem,s);mem.wrathFire={last:structuredClone(pos),persistent:[]};mem.wrathGreen=[...pos[green]]};
 if(route){
   for(let i=0;i<5;i++){
      const target=route[i].target,round=i+1;
      steps.push(step('蒼天火液 '+round+(i?'・聖壇火光 '+i:''),3,target,{propsAt:mem=>[...props,...(mem.wrathFire?.persistent||[]).map(h=>prop(h.p,'火液','#f48b56',h.r))],status:fireStatus,cueTeachOnly:true,cue:'火圈引導者移動；其他人避開火液與火光，到斧騎士集合。',tickCheck(pos,mem){return persistentHits(pos,mem)},custom(pos,mem){
        const state=mem.wrathFire||{last:spreadT,persistent:[]};const liquidH={p:state.last[liquid],r:6};const zones=[...state.persistent,liquidH];if(round>=2&&round<5)zones.push({p:state.last[pyro],r:8});
        for(const z of zones)mem.resolvedShapes.push(circle(z.p,z.r));
        return roles.flatMap(k=>zones.some(z=>dist(pos[k],z.p)<=z.r)?[error(k,'被蒼天火液或聖壇火光命中')]:[]);
      },effects(pos,mem){const state=mem.wrathFire||{last:spreadT,persistent:[]};mem.wrathFire={last:structuredClone(pos),persistent:[...state.persistent,{p:state.last[liquid],r:6}],...(round===5?{pendingFlare:{p:state.last[pyro],r:8},flareResolved:false}:{})};}}));
      previous=target;
   }
 } else {
   // This route is only a movement warm-up for a rare pattern that cannot fit the sampled grid.
   for(let i=0;i<5;i++){
      const target=byRole(k=>lerp(spreadT[k],final[k],(i+1)/5));
      steps.push(step('連續火圈練習 '+(i+1),3,target,{props,status:fireStatus,cue:'此隨機組合採走位近似，練持續移動與不堵月環。',checks:allNear(target,3)}));previous=target;
   }
 }
 steps.push(step('月環、雷光鏈與雙龍衝',2.0,final,{props,status:fireStatus,cueTeachOnly:true,cue:'斧騎士月環；兩位雷點站安全區兩側，其餘人靠場中。',hazards:[donut(war,70,6,{message:'未進月環安全區'})],checks:[...thunder.map(k=>near(final[k],1.4,[k],'雷點須在安全區外側')),spread(thunder,5,'雷光鏈炸到隊友'),near(sum(war,rot([0,warNorth?3.8:-3.8])),3.3,roles.filter(k=>!thunder.includes(k)))],tickCheck(pos,mem){return persistentHits(pos,mem)},custom(pos,mem){const zones=diveLanes(mem.wrathGreen||spreadT[green]);mem.resolvedShapes.push(...zones);return [...persistentHits(pos,mem),...roles.filter(k=>zones.some(h=>hit(h,pos[k]))).map(k=>error(k,'被雙龍俯衝命中'))]},propsAt(mem){return [...props,...dragonSources.map(p=>prop(p,'龍','#f7e7ac',1.1)),...persistentProps(mem),...lateFlareProps(mem)]}}));
 steps.push(step('古代地震・團傷',7.0,uptime,{boss:[0,0],cueTeachOnly:true,cue:'王回場；最後火光仍將結算，蒼天火液須直到地震讀條結束才消散。避開現存火液，集合減傷。',checks:[near([0,-5],3,roles.filter(k=>k!=='MT'))],propsAt:mem=>[...persistentProps(mem),...lateFlareProps(mem)],targetAt(k,t,pos,mem){return t<=1.45?final[k]:pathTarget('quaga',k,pos,mem,uptime[k],persistent(mem))},tickCheck(pos,mem,t){return [...persistentHits(pos,mem),...resolveLateFlare(pos,mem,t)]},custom(pos,mem,s){resolveLateFlare(pos,mem,s?.sec??7);return [...persistentHits(pos,mem),...(mem.wrathFire?.lateFlareErrors||[])]},effects(pos,mem){mem.wrathFire={last:structuredClone(pos),persistent:[],pendingFlare:null,flareResolved:true,expired:true}}}),...p5Busters(uptime,10.4,3.2));
 return ['風槍',...steps];
}
function death(random){
 const a=90*Math.floor(random()*4),rot=p=>local(p,a),doom=shuffle(roles,random).slice(0,4),ds=roles.filter(k=>doom.includes(k)),ns=roles.filter(k=>!doom.includes(k));
 const warrior=rot([0,-7.1]),gazeA=Math.floor(random()*8)*45,gazeB=gazeA+(random()<.5?135:180),gazes=[polar(gazeA,21),polar(gazeB,21)];
 const props=[prop(warrior,'斧騎','#f7bc79',1.3),prop(gazes[0],'騎神視線','#ea9580',1.2),prop(gazes[1],'龍眼視線','#ed989a',1.2)];
 const lineup=byRole(k=>rot([(compass(k)-3.5)*2,0]));
 const split=byRole(k=>rot([(compass(k)-3.5)*2,doom.includes(k)?-2:2]));
 // Relative slot coordinates measured approximately from TUUF diagrams 03/04: inner diagonal slots near the boundary, side Doom slots on middle ring.
 const spreadD=[[-13,0],[-12.1,-15.2],[12.1,-15.2],[13,0]],spreadN=[[-19.4,0],[-12.1,15.4],[12.1,15.4],[19.4,0]];
 const spawn=byRole(k=>rot(doom.includes(k)?spreadD[ds.indexOf(k)]:spreadN[ns.indexOf(k)]));
 // TUUF Death diagram 04 shows a wide central N/S strip and two narrow crossed diagonal strips.
 // Their relative axes are estimated from the diagram (approx +/-30 degrees from E/W), not exact actor coordinates.
 // BossMod DSW2.cs/Enums supplies the measured 48x20, 60x10, 50x10 rectangles.
 // The narrow-lane identity is not distinguishable from the diagram; both lengths cover the arena diameter.
 const radians=a*Math.PI/180,deathChargeAxes=[Math.PI/2+radians,Math.PI/6+radians,-Math.PI/6+radians];
 const deathChargeZones=[rect([0,0],deathChargeAxes[0],48,20,{message:'被死刻寬龍衝命中'}),rect([0,0],deathChargeAxes[1],60,10,{message:'被死刻窄衝命中'}),rect([0,0],deathChargeAxes[2],50,10,{message:'被死刻窄衝命中'})];
 // Edge markers identify the axis, not an asserted exact spawn/heading.
 const chargeProps=[...props,...deathChargeAxes.map((dir,i)=>prop([20*Math.cos(dir),20*Math.sin(dir)],i===0?'龍衝寬軸':'窄衝軸 '+i,i===0?'#efb47c':'#aed4e8',1.25))];
 const initialStatus=Object.fromEntries(roles.map(k=>[k,doom.includes(k)?'死之宣告':'無死宣']));
 const deathTwisterZones=mem=>mem.deathTwistersExpired?[]:(mem.deathTwisters||Object.values(spawn)).map(p=>circle(p,2));
 const deathTwisterHits=(pos,mem)=>roles.filter(k=>deathTwisterZones(mem).some(h=>hit(h,pos[k]))).map(k=>error(k,'踩中未消失的死刻旋風'));
 const deathTwisterProps=mem=>[...props,...deathTwisterZones(mem).map(h=>prop([h.x,h.y],'旋風','#75cab5',h.r))];
 const towardRing=(p,r)=>{const d=dist(p,warrior);return lerp(warrior,p,r/d)};const afterTwister=byRole(k=>towardRing(spawn[k],doom.includes(k)?9.2:18.4));const thirdRing=byRole(k=>towardRing(spawn[k],doom.includes(k)?8:15.0));
 const firstMarks=byRole(k=>rot(doom.includes(k)?[[-9,0],[-3,3],[3,3],[9,0]][ds.indexOf(k)]:[(ns.indexOf(k)-1.5)*2,-2]));
 const innerSymbols=shuffle(['△','□'],random),nonSymbols=shuffle(['×','×',...innerSymbols],random);
 const marks=Object.fromEntries([...ds.map((k,i)=>[k,i===0||i===3?'○':innerSymbols[i-1]]),...ns.map((k,i)=>[k,nonSymbols[i]])]);
 const orderX=ns.filter(k=>marks[k]==='×');
 const degFor=k=>{if(doom.includes(k))return [270,225,135,90][ds.indexOf(k)];if(marks[k]==='×')return k===orderX[0]?0:180;return (degFor(ds.find(d=>marks[d]===marks[k]))+180)%360};
 const kb=byRole(k=>polar(degFor(k)+a,2.5)),puddles=ns.map(k=>spawn[k]),out=byRole(k=>polar(degFor(k)+a,18.5));
 const angleAway=k=>{const p=kb[k],vec=gazes.map(q=>{const v=[q[0]-p[0],q[1]-p[1]],d=Math.hypot(...v);return v.map(x=>x/d)}),v=sum(vec[0],vec[1]);return Math.hypot(...v)<.0001?Math.atan2(vec[0][1],vec[0][0])+Math.PI/2:Math.atan2(-v[1],-v[0])};
 const facing=byRole(angleAway),status=Object.fromEntries(roles.map(k=>[k,`${initialStatus[k]}・${marks[k]}`]));
 const gazeCheck={custom(pos,mem){return roles.flatMap(k=>{if(!Number.isFinite(mem.facing?.[k]))return [error(k,'需要面向背離雙視線')];const f=mem.facing[k],p=pos[k];if(Math.hypot(...p)+16>21)return [error(k,'擊退撞牆')];return gazes.some(q=>{const v=[q[0]-p[0],q[1]-p[1]],d=Math.hypot(...v);return (v[0]*Math.cos(f)+v[1]*Math.sin(f))/d>.08})?[error(k,'被騎神或龍眼視線命中')]:[]})}};
 const knock=pos=>{for(const k of roles){const p=pos[k],r=Math.hypot(...p);if(r>0)pos[k]=[p[0]*(r+16)/r,p[1]*(r+16)/r]}};
 const steps=[step('死刻・斧騎士相對北',7,lineup,{initial:place([[roles,[0,0]]]),props,cue:'辨識斧騎士，相對東西排隊。',checks:allNear(lineup,1.7)}),step('死宣分組',3,split,{props,status:initialStatus,cue:'四人獲得死宣；北排列死宣，南排列無死宣。',checks:allNear(split,1.5)}),step('二二分散・重踏第一環',5.2,spawn,{props:chargeProps,status:initialStatus,cue:'兩側與四斜點依序站定；龍衝寬軸和窄衝軸為示意方向。',checks:allNear(spawn,2),hazards:[circle(warrior,6)]}),step('重踏第二環・雷暴及龍衝',1.9,spawn,{props:chargeProps,status:initialStatus,cue:'第二輪重踏、雷暴、漆黑俯衝與兩道窄衝交疊結算；站在三線間的八個安全槽。',checks:[...allNear(spawn,2),spread(roles,5)],hazards:[donut(warrior,12,6),...deathChargeZones],effects(pos,mem){mem.cleansePuddles=ns.map(k=>[...pos[k]]);mem.deathTwisters=roles.map(k=>[...pos[k]]);mem.deathTwistersExpired=false}}),step('躲旋風・死宣入第二環',1.8,afterTwister,{propsAt:deathTwisterProps,status:initialStatus,cue:'俯衝後約1.1秒旋風出現，死宣先入第二環；無死宣等第三環結束。',hazards:[donut(warrior,18,12)],checks:allNear(afterTwister,2.4),tickCheck(pos,mem,t){return t>=1.1?deathTwisterHits(pos,mem):[]},custom(pos,mem){mem.resolvedShapes.push(...deathTwisterZones(mem));return deathTwisterHits(pos,mem)}}),step('無死宣入第三環',1.9,thirdRing,{propsAt:deathTwisterProps,status:initialStatus,cue:'第三輪重踏已結束，無死宣進入內側，仍不可經過旋風。',hazards:[donut(warrior,24,18)],checks:allNear(thirdRing,2.5),targetAt:(k,t,pos,mem)=>pathTarget('deathRing4',k,pos,mem,thirdRing[k],deathTwisterZones(mem)),tickCheck:deathTwisterHits,custom:deathTwisterHits}),step('重踏第五環',1.9,firstMarks,{propsAt:deathTwisterProps,status:initialStatus,cue:'第五輪重踏在外圈，內側安全，旋風仍未消失。',hazards:[donut(warrior,30,24)],targetAt:(k,t,pos,mem)=>pathTarget('deathRing5',k,pos,mem,firstMarks[k],deathTwisterZones(mem)),tickCheck:deathTwisterHits,custom:deathTwisterHits}),step('誘導圈與相對站位',1.2,firstMarks,{propsAt:deathTwisterProps,status:initialStatus,cue:'兩名外側死宣拉開誘導圈，內側死宣往自己南側，無死宣在中心偏北排隊；第五環結束約0.6秒後旋風才消失。',checks:allNear(firstMarks,1.5),targetAt:(k,t,pos,mem)=>pathTarget('deathRing5',k,pos,mem,firstMarks[k],deathTwisterZones(mem)),tickCheck(pos,mem,t){if(t<=.6)return deathTwisterHits(pos,mem);mem.deathTwistersExpired=true;return []},effects(pos,mem){mem.deathTwistersExpired=true;mem.deathTwisters=[]},custom(pos){const chosen=[ds[0],ds[3]],expected=dist(pos[chosen[0]],pos[chosen[1]]);const furthest=Math.max(...ds.flatMap((k,i)=>ds.slice(i+1).map(j=>dist(pos[k],pos[j]))));return furthest>expected+.01?chosen.map(k=>error(k,'最外側兩名死宣必須拉最遠以誘導圈')):[]}}),step('PS 標記・死宣固定',6.4,kb,{props,status,cue:'圈東西、叉南北；死宣三角方形不換，無死宣找對面。背對雙眼。',facing,checks:allNear(kb,1.0),...gazeCheck,effects:knock}),step('擊退、天火與白圈解死宣',1.9,out,{propsAt:mem=>[...props,...(mem.cleansePuddles||puddles).map(p=>prop(p,'白圈','#eef4ec',2.0))],status,cue:'被擊退後向外走斷線；死宣踏白圈，個人天火半徑 10m。',checks:[spread(roles,10,'擊退後天火範圍重疊')],custom(pos,mem){const circles=mem.cleansePuddles||puddles;return [...ds.filter(k=>!circles.some(p=>dist(pos[k],p)<=3)).map(k=>error(k,'未踩白圈解除死宣')), ...roles.filter(k=>{const pair=roles.find(j=>j!==k&&marks[j]===marks[k]);return dist(pos[k],pos[pair])<32}).map(k=>error(k,'未拉斷鎖鏈'))]}})];
 const meteors=Array.from({length:8},(_,i)=>polar(i*45,17));
 const meteorTargets={...out,D4:polar(0,17)};steps.push(step('八顆隕石',16.9,meteorTargets,{props:meteors.map(p=>prop(p,'隕石','#e6a56c',1.7)),cue:'D4 法系 LB2 打真北三顆；各自擊破其餘隕石（以 Q 表示輸出）。',action:{roles:['D4'],label:'法系 LB2（模擬）',key:'Q',require:true},checks:allNear(meteorTargets,3.5)}),step('古代地震・死刻後',8.1,p5Uptime(),{boss:[0,0],cue:'隕石擊破後王回場，集合減傷。',checks:[near([0,-5],3,roles.filter(k=>k!=='MT'))]}),...p5Busters(p5Uptime(),10.2,3.1,'死刻後'),step('騎神求饒',10.9,p5Uptime(),{boss:[0,0],cue:'王血量低於 3% 會求饒；停手，不可擊殺。',checks:[near([0,-5],4,roles.filter(k=>k!=='MT'))]}));
 return ['死刻',...steps];
}
export default function(random){return [eyesPhase(random),rewindPhase(),{id:'p5',title:'P5 · 偽典騎神',brief:'風槍白龍相對北；死刻斧騎相對北、死宣固定。不殺求饒的騎神。',sections:[wrath(random),death(random)]}]}

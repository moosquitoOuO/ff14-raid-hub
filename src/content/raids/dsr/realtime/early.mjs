import {hit} from './rules.mjs';
import {roles,TH,DPS,groups,polar,rotate,shuffle,byRole,place,circle,donut,rect,cone,near,spread,stack,prop,dist} from './helpers.mjs';

const other=(set)=>roles.filter(k=>!set.includes(k));
const deg=p=>Math.atan2(p[0],-p[1])*180/Math.PI;
const rad=d=>(d-90)*Math.PI/180;
const pick=(a,r)=>a[Math.floor(r()*a.length)];
const all=(p)=>place([[roles,p]]);
const individual=(targets,tolerance=2.2)=>roles.map(k=>near(targets[k],tolerance,[k]));
const step=(name,sec,targets,extra={})=>({name,sec,targets,...extra});
const tower=(p,label='塔')=>prop(p,label,'#79e8df',2);
const status=(f)=>byRole(f);
const angular=(n,r)=>Array.from({length:n},(_,i)=>polar(i*360/n,r));
const card=[0,90,180,270], inter=[45,135,225,315];
const line=(from,to,width=3,extra={})=>rect([(from[0]+to[0])/2,(from[1]+to[1])/2],Math.atan2(to[1]-from[1],to[0]-from[0]),dist(from,to),width,extra);
const toward=(from,to,d)=>{const l=dist(from,to);return l?[from[0]+(to[0]-from[0])*d/l,from[1]+(to[1]-from[1])*d/l]:from};
const kb=(distance,except=[]) => (pos)=>{for(const k of roles){if(except.includes(k))continue;const p=pos[k],l=Math.hypot(...p);if(l)pos[k]=[p[0]*(l+distance)/l,p[1]*(l+distance)/l]}};
const action=(rs,label)=>({roles:rs,label,key:'Q',require:true,window:2});
const stable=(p,t=2.4)=>individual(p,t);
const range=(rs,positions)=>rs.map(k=>near(positions[k],2,[k]));
const hazardForCones=(from,players,arc=.5)=>roles.map(k=>cone(from,Math.atan2(players[k][1]-from[1],players[k][0]-from[0]),30,arc));
const travel=(from,to,t)=>byRole(k=>[from[k][0]+(to[k][0]-from[k][0])*t,from[k][1]+(to[k][1]-from[k][1])*t]);
const labelRoles=(rs,prefix='')=>status(k=>rs.includes(k)?prefix:'');
export const floorParity=(initial,time)=>(initial+Math.floor(time))%2; // compatibility during shared UI migration

export function earlyPatterns(random){
  const marked=shuffle(roles,random).slice(0,4), cardinal=pick(card,random), turn=pick([-1,1],random);
  const tanks=shuffle(['MT','ST'],random), healers=shuffle(['H1','H2'],random), damage=shuffle(DPS,random);
  const ps={ [tanks[0]]:'×',[healers[0]]:'×',[tanks[1]]:'□',[damage[0]]:'□',[healers[1]]:'▽',[damage[1]]:'▽',[damage[2]]:'〇',[damage[3]]:'〇'};
  const psDir=byRole(k=>ps[k]==='×'?(k[0]==='H'?180:0):ps[k]==='□'?(k[0]==='D'?225:45):ps[k]==='▽'?(k[0]==='D'?315:135):k===DPS.filter(d=>ps[d]==='〇')[0]?270:90);
  const safe=pick([0,45,270,315],random), axe=pick([...card,...inter],random);
  const newNorth=pick([...card,...inter],random), blues=shuffle(roles.filter(k=>k[0]!=='M'&&k!=='ST'),random).slice(0,3);
  const drk=pick(inter,random), cw=pick([-1,1],random), swords=shuffle(roles,random).slice(0,2);
 const gazeDir=pick([...card,...inter],random),gazeOther=gazeDir+pick([90,135,180,225,270],random);
  const meteorCategory=pick([TH,DPS],random), meteorPlayers=shuffle(meteorCategory,random).slice(0,2);
  const outsideCount=pick([5,6],random), extra=new Set(shuffle([0,1,2,3],random).slice(0,outsideCount-4));
  const outerSlots=card.map((d,i)=>shuffle([-1,0,1],random).slice(0,extra.has(i)?2:1));
 const innerSlots=shuffle([0,1,2,3],random).slice(0,8-outsideCount);
  const numbers=shuffle(roles,random), numberGroups=[numbers.slice(0,3),numbers.slice(3,5),numbers.slice(5)];
  const arrowGroups=shuffle([0,1,2],random).slice(0,pick([1,2],random));
  const arrows={};for(const g of arrowGroups){const [a,b]=shuffle(numberGroups[g],random);arrows[a]='↑';arrows[b]='↓'}
  const pips=[1,1,1,1];for(let i=0;i<4;i++){const n=pick([0,1,2,3].filter(i=>pips[i]<4),random);pips[n]++}
  return {marked,cardinal,turn,ps,psDir,safe,axe,newNorth,blues,drk,cw,swords,gazeDir,gazeOther,meteorCategory,meteorPlayers,outerSlots,innerSlots,numberGroups,arrowGroups,arrows,pips,fullDimension:random()<.5,cloneIndex:pick([0,1,2,3],random),tetherVictims:shuffle(other(['MT','ST']),random).slice(0,2),openingVictim:pick(roles,random),lanceVictim:pick(roles,random),inFirst:[random()<.5,random()<.5],swing:[random()<.5,random()<.5]};
}
function p1(p){
 const {marked,cardinal,turn,ps,psDir}=p, unmarked=other(marked);
 const sword=[0,-3],victim=p.openingVictim;
 const opening={...all([0,5]),MT:[0,-4],ST:[0,5]};
 const intercept={...opening,MT:victim==='MT'?opening.MT:toward(sword,opening[victim],dist(sword,opening[victim])*.5)};
 const chargePos={...opening,MT:[0,-5]};
 const grab=(pos,mem)=>{
  const to=pos[victim],v=to.map((x,i)=>x-sword[i]),d=pos.MT.map((x,i)=>x-sword[i]),den=v[0]**2+v[1]**2;
  const t=den?(d[0]*v[0]+d[1]*v[1])/den:0,foot=sword.map((x,i)=>x+t*v[i]);
  const caught=victim==='MT'||(t>.02&&t<.98&&dist(pos.MT,foot)<=1.5);
  mem.openingTetherOwner=caught?'MT':victim;
  return caught?[]:[{who:'MT',msg:'未攔截實際原始玩家的劍盾連線'}];
 };
 const openingCharge=(pos,mem)=>{
   const owner=mem.openingTetherOwner||victim,q=pos[owner],distFrom=dist(sword,q),bad=[];
   if(owner!=='MT')bad.push({who:'MT',msg:'聖盾猛擊前連線仍未由 MT 承接'},{who:owner,msg:'聖盾猛擊打中原點名玩家'});
   if(distFrom<.1){bad.push({who:owner,msg:'連線方向不明，勿貼劍盾中心'});return bad;}
   const angle=Math.atan2(q[1]-sword[1],q[0]-sword[0]),h=line(sword,[sword[0]+80*Math.cos(angle),sword[1]+80*Math.sin(angle)],8);
   mem.resolvedShapes?.push(h);
   for(const k of other([owner]))if(hit(h,pos[k]))bad.push({who:k,msg:'被聖盾猛擊實際8y衝鋒直線波及'});
   mem.openingBlade={pos:[...q],angle,owner};
   // Tuuf: Charibert chooses the player farthest from true north; the
   // observed cast forbids the Holy Shield Bash target from sharing.
   // Snapshot identity here, immediately before the following cast starts.
   // Distance to the north wall midpoint is the modeled north reference.
   const north=[0,-22];
   const target=[...roles].sort((a,b)=>dist(pos[b],north)-dist(pos[a],north))[0];
   mem.heavensblaze={target,forbidden:owner};
   if(target===owner)bad.push({who:owner,msg:'接線坦克成為離北最遠的蒼天熾焰點名；接線者與七人分攤不可相同'});
   return bad;
 };
 const blade=(pos,mem)=>{
   const b=mem.openingBlade;if(!b)return [{who:'MT',msg:'未先成功承受聖盾猛擊'}];
   const h=cone(b.pos,b.angle,16,Math.PI/2),bad=[];mem.resolvedShapes?.push(h);
   for(const k of other([b.owner]))if(dist(pos[k],pos[b.owner])<.01||dist(pos[k],b.pos)<.01||hit(h,pos[k]))bad.push({who:k,msg:'被六連聖光劍舞扇形波及'});
   if(dist(pos[b.owner],b.pos)>.4)bad.push({who:b.owner,msg:'劍舞期間接線坦克應停留在被擊暈位置'});
   return bad;
 };
 const openingStack=(pos,mem)=>{
  const saved=mem.heavensblaze;if(!saved)return [{who:'MT',msg:'未記錄蒼天熾焰實際點名'}];
  const {target,forbidden}=saved,h=circle(pos[target],4,{positive:true}),bad=[];mem.resolvedShapes?.push(h);
  if(target===forbidden)bad.push({who:target,msg:'聖盾猛擊目標不可成為蒼天熾焰分攤中心'});
  for(const k of roles){const inside=hit(h,pos[k]);if(k===forbidden&&inside)bad.push({who:k,msg:'接線坦克不可進入實際蒼天熾焰分攤'});else if(k!==forbidden&&!inside)bad.push({who:k,msg:'未進入實際蒼天熾焰4y七人分攤'});}
  return bad;
 };
 const blazeStatus=(mem,k)=>k===mem.heavensblaze?.target?'蒼天熾焰實際分攤點名':k===mem.openingBlade?.owner?'接線坦克／勿分攤':'七人分攤';
 const sec1=[
 step('開場・全體傷害',10,opening,{initial:opening,cue:'雙騎士',props:[prop(sword,'劍盾'),prop([0,0],'斧')]}),
 step('聖盾猛擊・截取連線',8.2,intercept,{cue:'辨認劍盾原本隨機連線目標',props:[prop(sword,'劍盾')],links:[[sword,victim]],marks:[victim],status:status(k=>k===victim?'原始連線點名':k==='MT'?'截取連線':''),custom:grab}),
 step('無維空間、聖盾猛擊',5,chargePos,{boss:[0,0],props:[prop(sword,'劍盾')],linksAt:mem=>[[sword,mem.openingTetherOwner||victim]],hazards:[donut([0,0],70,6,{show:true})],custom:openingCharge,action:action(['MT'],'無敵接線'),status:status(k=>k==='MT'?'接線坦克朝外':'月環安全圈另一側'),freeze:['MT'],freezeSeconds:4.6}),
 ...Array.from({length:6},(_,i)=>step('聖光劍舞・第'+(i+1)+'擊',i===0?2.1:.5,chargePos,{custom:blade,statusAt:blazeStatus})),
 step('團隊分攤',.5,chargePos,{custom:openingStack,statusAt:blazeStatus,cue:'跟隨已鎖定的實際分攤玩家；接線坦克除外'}),
 ];
 const slash=(rs,side)=>({...place([[other(rs),[0,-side*6]]]),...Object.fromEntries(rs.map((k,i)=>[k,[[ -8.5,-5,5,8.5][i],side*[5,8.5,8.5,5][i]]]))});
 const t1=slash(marked,1),t2=slash(unmarked,-1);
 const corner=polar(cardinal+turn*135,16.2),safe=corner,dashA=polar(cardinal,22),dashB=polar(cardinal+turn*90,22);
 const collect=all(safe);
 const exec={...collect,ST:toward(safe,[0,0],8)};
 const dashC=dashB.map(x=>-x),dashD=dashA.map(x=>-x),mid=(a,b)=>a.map((x,i)=>(x+b[i])/2),short=(a,b)=>[mid(a,b),b],long=(a,b)=>[a.map(x=>x*7.5/22),b.map(x=>x*7.5/22),b];
 const flarePath=[dashA,...short(dashA,dashB),...long(dashB,dashC),...short(dashC,dashD),...long(dashD,dashA)];
 // Observed projected tears are along the actual marked trajectory from
 // arena center to the 22y square edge. Radius 9 is BossMod's estimate
 // (source TODO: verify), not a game-published distance.
 const TEAR_RADIUS=9;
 const wallProject=(pos)=>{const m=Math.max(Math.abs(pos[0]),Math.abs(pos[1]));return m>1e-6?pos.map(v=>v*22/m):null};
 const newTears=(rs,pos)=>rs.map(k=>({role:k,pos:wallProject(pos[k])})).filter(t=>t.pos);
 const tearProps=(mem,pos,rs=[])=>[...(mem.tears||[]),...(pos?newTears(rs,pos):[])].map(t=>prop(t.pos,'裂隙','#b183e744',TEAR_RADIUS));
 const danger=(pos,mem)=>roles.filter(k=>(mem.tears||[]).some(t=>dist(t.pos,pos[k])<=TEAR_RADIUS)).map(who=>({who,msg:'靠近仍在場上的次元裂隙'}));
 const slashCheck=(rs)=>(pos,mem)=>{
   const fresh=newTears(rs,pos),previous=mem.tears||[],allTears=[...previous,...fresh],bad=[...danger(pos,mem)];
   for(const k of rs)if(!wallProject(pos[k]))bad.push({who:k,msg:'站在中心無法正確引導多維空間斬'});
   for(const t of fresh){
     const h=line([0,0],polar(deg(pos[t.role]),70),8,{roles:other([t.role])});
     mem.resolvedShapes?.push(h);
     for(const k of other([t.role]))if(hit(h,pos[k]))bad.push({who:k,msg:'被其他點名的實際直線打中'});
     if(dist(t.pos,pos[t.role])<=TEAR_RADIUS)bad.push({who:t.role,msg:'與自己生成的裂隙過近'});
     for(const u of allTears)if(t!==u&&dist(t.pos,u.pos)<=TEAR_RADIUS)bad.push({who:t.role,msg:'新舊次元裂隙過近（觀察估計9y）'});
   }
   // The observed model estimates cone target as the nearest non-marked
   // player. Exact underlying selection is unconfirmed; use live direction.
   const aim=other(rs).sort((a,b)=>Math.hypot(...pos[a])-Math.hypot(...pos[b]))[0];
   const h=cone([0,0],rad(deg(pos[aim])),40,2*Math.PI/3);
   mem.resolvedShapes?.push({...h,positive:true});
   for(const k of roles){const inside=hit(h,pos[k]);if(inside===rs.includes(k))bad.push({who:k,msg:inside?'點名玩家被實際分攤扇形打中':'未進入實際分攤扇形'});}
   return bad;
 };
 const saveTears=(rs)=>(pos,mem)=>{mem.tears=[...(mem.tears||[]),...newTears(rs,pos)]};
 const withTears=(props=[])=>mem=>[...tearProps(mem),...props];
 const stepDanger=(pos,mem)=>danger(pos,mem);
 const sec2=[
 step('第一次多維空間斬',7,t1,{initial:opening,cue:'四名點名',marks:marked,status:labelRoles(marked,'黑洞點名'),custom:slashCheck(marked),effects:saveTears(marked)}),
 step('第二次多維空間斬',7.1,t2,{cue:'點名換組',marks:unmarked,status:labelRoles(unmarked,'黑洞點名'),propsAt:withTears(),tickCheck:stepDanger,custom:slashCheck(unmarked),effects:saveTears(unmarked)}),
 step('堅定信仰・擊退',7.9,all([0,0]),{cue:'擊退、劍盾出現',propsAt:withTears([prop(dashA,'劍盾')]),action:action(roles,'防擊退'),checks:[near([0,0],4,roles)],custom:stepDanger,tickCheck:stepDanger}),
 step('劍盾衝刺與白球',5.8,collect,{cue:'看劍盾初次移動方向、往背離其初始位的安全缺口',propsAt:withTears([{...prop(dashA,'劍盾'),to:dashB},...flarePath.map(v=>prop(v,'白球','#e7e7fa',1.3))]),hazards:flarePath.map(v=>circle(v,9)),custom:stepDanger,tickCheck:stepDanger}),
 step('處刑・副坦克承受',3.5,exec,{propsAt:withTears(),checks:[near(exec.ST,2,['ST']),stack(other(['ST']),3,'H1')],custom:(pos,mem)=>{const h=circle(pos.ST,5);mem.resolvedShapes?.push(h);return [...stepDanger(pos,mem),...other(['ST']).filter(k=>hit(h,pos[k])).map(who=>({who,msg:'被副坦克實際處刑 5y 範圍波及'}))]},tickCheck:stepDanger,action:action(['ST'],'無敵承受'),effects:(pos,mem)=>{mem.tears=[]}}),
 step('至聖祥光 1',2,collect,{action:action(['ST'],'打斷')})
 ];
 const psStart=byRole(k=>polar(psDir[k],2.7)),psEnd=byRole(k=>polar(psDir[k],19));
 const psStatus=status(k=>'連線 '+ps[k]);
 const pairCheck=(pos)=>Object.entries(ps).flatMap(([k,s])=>{const mate=roles.find(t=>t!==k&&ps[t]===s);return dist(pos[k],pos[mate])<32?[{who:k,msg:'連線未拉斷'}]:[]});
 const sec3=[
 step('PS 聖鎖・靠中心預站',8,psStart,{initial:all([0,0]),cue:'PS 符號出現',status:psStatus,checks:stable(psStart,1.6)}),
 step('堅定信仰・保留擊退',6,psStart,{status:psStatus,checks:stable(psStart,1.8),effects:kb(16),cue:'不要防擊退'}),
 step('天火・拉斷聖鎖',2.5,psEnd,{status:psStatus,custom:pairCheck,checks:[spread(roles,10)]}),
 step('至聖祥光 2',5,all([0,0]),{action:action(['D3'],'打斷')}),
 step(p.fullDimension?'全維空間':'無維空間',5,all(p.fullDimension?[0,-10]:[0,0]),{cue:p.fullDimension?'鋼鐵':'月環',hazards:[p.fullDimension?circle([0,0],6,{show:true}):donut([0,0],70,6,{show:true})]}),
 step('至聖祥光 3',9,all([0,0]),{action:action(['ST'],'打斷')})
 ];
 // Planar Prison is a small west-side ring, observed centered at
 // (89,100) => [-11,0]. Radius ~9.3 is scaled from original Tuuf imagery;
 // the original action enum labels the exact inner radius unknown.
 const hmrt=[['H1','H2'],['D1','D2'],['D3','D4'],['MT','ST']],ringCenter=[-11,0],ringRadius=9.3,boss=[-11,6.3];
 const baitSpots=[[-13.1,7.8],[-8.9,7.8]],party=all(ringCenter);
 const side=(i)=>i%2===0?1:-1; // Tuuf diagram actual true East for H/R; true West for M/T.
 const dropSpots=i=>[[ringCenter[0]+side(i)*6.3,2.5],[ringCenter[0]+side(i)*7.3,1.2]];
 const ringProp=()=>prop(ringCenter,'空間牢獄','#40ccae28',ringRadius);
 const ringCheck=pos=>roles.filter(k=>dist(pos[k],ringCenter)>ringRadius).map(who=>({who,msg:'離開西側空間牢獄安全圓環'}));
 const actualPuddleProps=mem=>[ringProp(),...(mem.skyblind||[]).map(v=>({...circle(v,3),color:'#df85df55',label:'刻印'}))];
 const baiters=(mem,i)=>mem.brightBaits?.[i]||hmrt[i]||[];
 const nearest=pos=>[...roles].sort((a,b)=>dist(pos[a],boss)-dist(pos[b],boss)).slice(0,2);
 const savePuddles=(i)=>(pos,mem)=>{mem.skyblind=baiters(mem,i).map(k=>[...pos[k]])};
 const puddleHit=(pos,mem)=>{const bad=[];for(const v of mem.skyblind||[]){const h=circle(v,3);mem.resolvedShapes?.push(h);for(const k of roles)if(hit(h,pos[k]))bad.push({who:k,msg:'被前一組實際蒼天刻印波及'});}return bad};
 const dropCheck=(pos,mem,i)=>{
  const rs=baiters(mem,i),bad=[];
  for(const k of rs){const h=circle(pos[k],3);mem.resolvedShapes?.push(h);for(const r of other(rs))if(hit(h,pos[r]))bad.push({who:r,msg:'蒼天刻印光圈波及隊友'});}
  return bad;
 };
 const brightwing=(i)=>(pos,mem)=>{
  const active=hmrt[i],closest=nearest(pos),bad=[...ringCheck(pos),...puddleHit(pos,mem),...dropCheck(pos,mem,i-1)];
  for(const k of closest){
   if(!active.includes(k))bad.push({who:k,msg:'光翼閃應由本輪最近兩人引導'});
   if(Object.values(mem.brightBaits||{}).some(rs=>rs.includes(k)))bad.push({who:k,msg:'已引導過光翼閃的玩家再次成為目標'});
   const a=Math.atan2(pos[k][1]-boss[1],pos[k][0]-boss[0]),h=cone(boss,a,18,Math.PI/6);mem.resolvedShapes?.push(h);
   for(const r of other([k]))if(hit(h,pos[r]))bad.push({who:r,msg:'被最近玩家引導的扇形打中'});
  }
  return bad;
 };
 const sec4=[step('空間牢獄・拉入西側圓環',4,all([0,0]),{initial:all([0,0]),props:[ringProp()],cue:'強制拉入西側圓環；圓外為危險區',effects:pos=>{for(const k of roles)pos[k]=[...party[k]]}})];
 for(let i=0;i<4;i++){
  const active=hmrt[i],prev=hmrt[i-1]||[],spots=dropSpots(i-1);
  const targets={...party,...Object.fromEntries(active.map((k,n)=>[k,baitSpots[n]])),...Object.fromEntries(prev.map((k,n)=>[k,spots[n]]))};
  sec4.push(step('光翼閃 '+(i+1),i===0?15.9:5,targets,{boss,propsAt:actualPuddleProps,tickCheck:ringCheck,
    statusAt:(mem,k)=>active.includes(k)?'引導扇形':baiters(mem,i-1).includes(k)?'放光圈':'集合',
    custom:brightwing(i),effects:(pos,mem)=>{savePuddles(i-1)(pos,mem);mem.brightBaits??={};mem.brightBaits[i]=nearest(pos)},
    checks:[...range(active,targets),...range(prev,targets)]}));
 }
 const finish={...party,...Object.fromEntries(hmrt[3].map((k,i)=>[k,dropSpots(3)[i]]))};
 const finalPuddleCheck=(pos,mem)=>[...ringCheck(pos),...puddleHit(pos,mem),...dropCheck(pos,mem,3).map(e=>({...e,msg:'站入最後坦克實際蒼天刻印光圈'}))];
 sec4.push(step('最後光圈',5,finish,{boss,propsAt:actualPuddleProps,tickCheck:ringCheck,checks:range(hmrt[3],finish),custom:finalPuddleCheck,effects:savePuddles(3)}),
 step('純潔心靈・集合',3,party,{boss,propsAt:actualPuddleProps,tickCheck:ringCheck,checks:[stack(roles,3)],custom:(pos,mem)=>[...ringCheck(pos),...roles.filter(k=>(mem.skyblind||[]).some(v=>dist(v,pos[k])<=3)).map(who=>({who,msg:'最後光圈未躲'}))],cue:'王血量檢定另計'}));
 return {id:'p1',title:'P1 · 門神',brief:'TUUF：南側先放黑洞；PS 優先序；HMRT 依次引導。傷害範圍為練習近似，非像素級。',sections:[['雙騎士開場',...sec1],['多維空間斬',...sec2],['PS 連線',...sec3],['HMRT 光翼',...sec4]]};
}
// Outer index offsets are 30° apart, inner intercardinal sites are
// independent from occupied outer quadrants (observed radius ≈18/6).
// Tuuf: center > CCW > CW, except N/S choose a matched offset if available
// to avoid 120° forced-cursed distance. Nonmeteor inner CW first, then flex.
export function assignMeteorTowers(outerSlots,innerSlots,meteorSlots,nonSlots){
 const positions={},needsInner=[],allowed={},priority=[0,-1,1];
 const pairs=outerSlots[0].flatMap(a=>outerSlots[2].map(b=>[a,b]));
 const rank=x=>priority.indexOf(x);
 pairs.sort((a,b)=>Math.abs(a[0]-a[1])-Math.abs(b[0]-b[1])||rank(a[0])+rank(a[1])-rank(b[0])-rank(b[1])||rank(a[0])-rank(b[0]));
 const best=pairs[0],remaining=new Set(innerSlots);
 const waiting=[];
 for(let i=0;i<4;i++){
  const options=priority.filter(x=>outerSlots[i].includes(x));
  const offset=i===0?best[0]:i===2?best[1]:options[0],otherOffset=options.find(x=>x!==offset);
  positions[meteorSlots[i]]=polar(card[i]+offset*30,18);
  allowed[meteorSlots[i]]=[meteorSlots[i]];
  if(otherOffset!==undefined){positions[nonSlots[i]]=polar(card[i]+otherOffset*30,18);allowed[nonSlots[i]]=[nonSlots[i]]}
  else{needsInner.push(nonSlots[i]);waiting.push(i)}
 }
 // All unambiguous CW sites are reserved before anyone flexes; then assign
 // remaining intercardinal sites in deterministic clockwise-distance order.
 const flex=[];
 for(const i of waiting){
  if(remaining.has(i)){remaining.delete(i);positions[nonSlots[i]]=polar(card[i]+45,6);allowed[nonSlots[i]]=[nonSlots[i]]}
  else flex.push(i);
 }
 const availableFlexRoles=flex.map(i=>nonSlots[i]);
 for(const i of flex){
  const j=[1,2,3].map(delta=>(i+delta)%4).find(q=>remaining.has(q));
  if(j===undefined)throw Error('No inner meteor tower remaining');
  remaining.delete(j);positions[nonSlots[i]]=polar(card[j]+45,6);allowed[nonSlots[i]]=availableFlexRoles;
 }
 const angles=[card[0]+best[0]*30,card[2]+best[1]*30],gaps=[(angles[1]-angles[0]+360)%360,(angles[0]-angles[1]+360)%360];
 // Seven drops need six gaps plus an empty gap to the other stream. Use
 // <=24.5° per 1.4s at r20.3, ~17.14° for the forced 120° side (>5y separation).
 const strides=Object.fromEntries([meteorSlots[0],meteorSlots[2]].map((k,i)=>[k,Math.min(24.5,gaps[i]/7)]));
 return {positions,needsInner,best,gaps,strides,allowed};
}
function p2(p){
 const {safe,axe,newNorth,blues,drk,cw,swords,meteorCategory,meteorPlayers,outerSlots,innerSlots}=p;
 const base={...all([0,5]),MT:[0,-5]};
 const dodge={...all([5,0]),MT:[5,-5]};
 const saveMercy=(pos,mem)=>{mem.mercy=roles.map(k=>cone([0,0],Math.atan2(pos[k][1],pos[k][0]),50,Math.PI/6))};
 const mercyDodge=(pos,mem)=>{
  const bad=[];for(const h of mem.mercy||[]){mem.resolvedShapes?.push(h);for(const k of roles)if(hit(h,pos[k]))bad.push({who:k,msg:'被實際玩家引導的阿斯卡隆之仁扇形打中'})}return bad;
 };
 const mercyProps=mem=>(mem.mercy||[]).map(h=>({...h,color:'#e8605533'}));
 const might=(fallback)=>(pos,mem)=>{
   const tank=mem.p2ActiveTank||fallback,q=pos[tank],h=cone([0,0],Math.atan2(q[1],q[0]),50,Math.PI/3);
   mem.resolvedShapes?.push(h);
   return other([tank]).filter(k=>dist(q,pos[k])<.01||hit(h,pos[k])).map(who=>({who,msg:'被當前主仇坦克方向的阿斯卡隆之威順劈打中'}));
 };
 const cleaves=(prefix,rs,tank,times)=>times.map((sec,i)=>step(prefix+'・第'+(i+1)+'擊',sec,rs,{custom:might(tank),status:status(k=>k===tank?'主仇順劈':'遠離坦克方向')}));
 const sec0=[step('阿斯卡隆之仁・引導',8,base,{initial:base,checks:[near([0,5],3,other(['MT']))],effects:saveMercy}),
 step('阿斯卡隆之仁・扇形閃避',1.6,dodge,{propsAt:mercyProps,custom:mercyDodge}),
 ...cleaves('三連順劈',base,'MT',[3.2,1.6,1.6])
 ];
 const spreadOut={};groups.forEach((g,i)=>{const d=safe+i*180; const [T,H,Dx,Dy]=g;spreadOut[H]=polar(d,14);spreadOut[T]=polar(d,19.4);spreadOut[Dx]=polar(d-17,19.4);spreadOut[Dy]=polar(d+17,19.4)});
 const knightDirs=[45,90,135].map(d=>d+safe);
 const knightHaz=knightDirs.map(d=>line(polar(d,21),polar(d+180,21),16));
 const axePos=polar(axe,7);
 const ring=(i)=>i===1?circle(axePos,6):donut(axePos,i*6,(i-1)*6);
 const safeNear=(from,goal,h,sec)=>{const candidates=[goal];for(let x=-20;x<=20;x+=.5)for(let y=-20;y<=20;y+=.5){const q=[x,y];if(Math.hypot(x,y)<20&&dist(from,q)<sec*6.3&&!hit(h,q))candidates.push(q)}return candidates.filter(q=>!hit(h,q)&&dist(q,from)<=sec*6.4).sort((a,b)=>dist(a,goal)-dist(b,goal))[0]||from};
 const mid=place([[groups[0],polar(safe,3)],[groups[1],polar(safe+180,3)]]);
 const midDodge=place([[groups[0],polar(safe+90,4)],[groups[1],polar(safe+270,4)]]);
 const ring2=byRole(k=>safeNear(spreadOut[k],mid[k],ring(2),1.9));
 const ring3=byRole(k=>safeNear(ring2[k],mid[k],ring(3),1.9));
 const noT=roles.filter(k=>!['MT','ST'].includes(k)), plain=noT.filter(k=>!blues.includes(k));
 const blueP=Object.fromEntries(blues.map((k,i)=>[k,polar(newNorth+[262,98,180][i],20)]));
 const northParty=['MT','ST',...plain];
 const north=polar(newNorth,19.8),leap={...blueP,...Object.fromEntries(plain.map(k=>[k,north])),MT:rotate([5,-19],newNorth),ST:rotate([-5,-19],newNorth)};
 const sources=[rotate([-8.5,5.5],newNorth),rotate([8.5,5.5],newNorth)],victims=plain.slice(0,2);
 // Relative locations estimated against the original Elemental diagram grid: four red voids on intercardinal quadrants, six towers on inner waymarks.
 const voids=[[-12,-12],[12,-12],[12,12],[-12,12]].map(v=>rotate(v,newNorth));
 const voidProps=r=>voids.map(v=>prop(v,'空間破碎','#ba5269',r));
 const intercept={...leap,MT:toward(sources[0],leap[victims[0]],dist(sources[0],leap[victims[0]])*.45),ST:toward(sources[1],leap[victims[1]],dist(sources[1],leap[victims[1]])*.45)};
 const interceptCheck=(pos,mem)=>{
   mem.p2tethers={};const bad=[];
   ['MT','ST'].forEach((k,i)=>{const from=sources[i],to=pos[victims[i]],v=to.map((x,j)=>x-from[j]),delta=pos[k].map((x,j)=>x-from[j]),den=v[0]**2+v[1]**2,t=den?(v[0]*delta[0]+v[1]*delta[1])/den:0,foot=from.map((x,j)=>x+t*v[j]);if(t<=0||t>=1||dist(pos[k],foot)>2)bad.push({who:k,msg:'未截取對應騎士連線'});else mem.p2tethers[k]=true});
   return bad;
 };

 const towers={...Object.fromEntries(blues.map((k,i)=>[k,polar(newNorth+[270,90,180][i],13)])),...Object.fromEntries(plain.map((k,i)=>[k,polar(newNorth+[-45,0,45][i],13)])),MT:leap.MT,ST:leap.ST};
 const towerPoints=noT.map(k=>towers[k]);
 const chargeCheck=(pos,mem)=>{
  const bad=[];mem.p2Blade=[];for(const [i,k] of ['MT','ST'].entries()){
   if(!mem.p2tethers?.[k])bad.push({who:k,msg:'沒有先接到騎士線'});
   const h=line(sources[i],pos[k],8,{roles:other(['MT','ST'])});mem.resolvedShapes?.push(h);mem.p2Blade.push({owner:k,pos:[...pos[k]],angle:Math.atan2(pos[k][1]-sources[i][1],pos[k][0]-sources[i][0])});
   for(const r of noT)if(hit(h,pos[r]))bad.push({who:r,msg:'被坦克實際接線衝鋒直線打中'});
  }
  const axis=rotate([1,0],newNorth);
  if(pos.MT[0]*axis[0]+pos.MT[1]*axis[1]<=0)bad.push({who:'MT',msg:'西線應交叉至東'});
  if(pos.ST[0]*axis[0]+pos.ST[1]*axis[1]>=0)bad.push({who:'ST',msg:'東線應交叉至西'});
  for(const k of blues){const h=circle(pos[k],24);mem.resolvedShapes?.push(h);for(const r of other([k]))if(hit(h,pos[r]))bad.push({who:r,msg:'被實際藍點名穿天波及'})}
  return bad;
 };
 const p2BladeCheck=(pos,mem)=>{
  const bad=[];for(const b of mem.p2Blade||[]){
   const h=cone(b.pos,b.angle,16,Math.PI/2);mem.resolvedShapes?.push(h);
   if(dist(pos[b.owner],b.pos)>.4)bad.push({who:b.owner,msg:'聖光劍舞擊暈期間坦克不可移動'});
   for(const k of noT)if(dist(pos[k],b.pos)<.01||hit(h,pos[k]))bad.push({who:k,msg:'被坦克實際方向的聖光劍舞波及'});
  }return bad;
 };
 const p2BladeTick=(pos,mem,t)=>{
   const stopped=(mem.p2Blade||[]).filter(b=>dist(pos[b.owner],b.pos)>.4).map(b=>({who:b.owner,msg:'聖光劍舞擊暈期間坦克不可移動'}));
   // The observed six successive hits are practice-spaced within the tower
   // window. Check them separately, not only at tower resolution.
   return [.4,.9,1.4,1.9,2.4,2.9].some(x=>Math.abs(t-x)<.009)?[...stopped,...p2BladeCheck(pos,mem)]:stopped;
 };
 const towerCheck=pos=>towerPoints.flatMap((v,i)=>{
  const occ=roles.filter(r=>dist(pos[r],v)<=3);return occ.length===1&&noT.includes(occ[0])?[]:[...new Set([noT[i],...occ])].map(who=>({who,msg:'信仰塔每塔需一名非坦克；坦克禁止踩塔'}));
 });

 const sec1=[
 step('雷槍・找對稱安全區',10,spreadOut,{initial:base,cue:'三騎士＋戰士',props:[...knightDirs.map(d=>prop(polar(d,19),'騎士')),prop(axePos,'戰士')],hazards:[...knightHaz,ring(1)],checks:[spread(roles,5),...stable(spreadOut,3)]}),
 step('沉重衝擊第二圈・回中',1.9,ring2,{cue:'觀察兩名騎士',props:[prop(axePos,'戰士'),prop(polar(newNorth+135,8),'騎士'),prop(polar(newNorth+225,8),'騎士')],hazards:[ring(2)]}),
 step('沉重衝擊第三圈・集合引導',1.9,ring3,{hazards:[ring(3)],props:[prop(axePos,'戰士')],effects:saveMercy}),
 step('阿斯卡隆之仁・移開',1.9,midDodge,{hazards:[ring(4)],propsAt:mercyProps,custom:mercyDodge}),
 step('沉重衝擊第五圈',1.9,midDodge,{hazards:[ring(5)]}),
 step('藍點名・截取騎士連線',8,intercept,{cue:'王為相對北；看兩條騎士線',boss:polar(newNorth,20),props:[...sources.map((v,i)=>prop(v,i?'東騎士':'西騎士')),...voidProps(3)],links:[[sources[0],victims[0]],[sources[1],victims[1]]],marks:blues,status:status(k=>blues.includes(k)?'藍點名':victims.includes(k)?'騎士連線':''),custom:interceptCheck}),
 step('坦克交叉線、邪龍魔炎分攤',4,leap,{cue:'西線去東，東線去西',boss:polar(newNorth,20),marks:blues,status:labelRoles(blues,'藍點名'),checks:[stack(northParty,8,plain[2])],props:[...voidProps(6),...towerPoints.map(v=>tower(v)),...sources.map((v,i)=>prop(v,i?'東騎士':'西騎士'))],links:[[sources[0],'MT'],[sources[1],'ST']],hazards:voids.map(v=>circle(v,9)),custom:chargeCheck,freeze:['MT','ST'],freezeSeconds:4}),
 step('六塔・坦克交叉接線後',4,towers,{cue:'六名非坦克踩塔',props:towerPoints.map(v=>({...tower(v),r:3})),custom:(pos,mem)=>[...towerCheck(pos),...p2BladeCheck(pos,mem)],tickCheck:p2BladeTick}),
 step('古代大地槌',6.1,base,{checks:[near([0,-5],2,['MT'])]}),
 step('天踵・換坦',10.2,{...base,ST:[0,-5]},{action:action(['ST'],'挑釁換坦'),effects:(pos,mem,s)=>{mem.p2ActiveTank=Number.isFinite(mem.action?.ST)&&mem.action.ST>=s.sec-(s.action.window||2)?'ST':'MT'}}),
 ...cleaves('天踵後三連順劈',{...base,MT:[0,5],ST:[0,-5]},'ST',[3.2,1.6,1.7])
 ];
 const parties=groups.map(g=>[...g]);swords.forEach((k,i)=>{const g=parties.findIndex(a=>a.includes(k));if(g!==i){const partner=groups[i][groups[g].indexOf(k)],ai=parties[i].indexOf(partner),bi=parties[g].indexOf(k);if(ai!==-1){parties[i][ai]=k;parties[g][bi]=partner}}});
 // If both marked counterparts have swapped, no second swap required.
 const swordDir=[drk+180+cw*17,drk+cw*17];
 const swordAt=(offset)=>place(parties.map((g,i)=>[g,polar(swordDir[i]+offset*cw,16)]));
 const swordProps=[prop(polar(drk,20),'黑騎'),prop(polar(90,6),cw===1?'↻':'↺'),prop(polar(270,6),cw===1?'↻':'↺')];
 const gazePoints=[polar(p.gazeDir,21),polar(p.gazeOther,21)];
 const gazeFacing=byRole(k=>{
  const at=swordAt(0)[k],score=a=>Math.max(...gazePoints.map(v=>(v[0]-at[0])*Math.cos(a)+(v[1]-at[1])*Math.sin(a)));
  const options=Array.from({length:72},(_,i)=>i*Math.PI/36).sort((a,b)=>score(a)-score(b));
  return options[0];
 });
 const gazeCheck=(pos,mem)=>roles.filter(k=>{const a=mem.facing?.[k];return a!==undefined&&gazePoints.some(q=>(q[0]-pos[k][0])*Math.cos(a)+(q[1]-pos[k][1])*Math.sin(a)>0.05)}).map(who=>({who,msg:'面向龍眼或騎神，需同時背對'}));
 const sec2=[step('聖杖・劍標分組',10,swordAt(0),{initial:base,cue:'黑騎基準；看騎士轉向',marks:swords,status:status(k=>k===swords[0]?'劍 1':k===swords[1]?'劍 2':''),props:[...swordProps,...gazePoints.map((v,i)=>prop(v,i?'龍眼':'王'))],facing:gazeFacing,custom:gazeCheck,checks:[...parties.map(g=>stack(g,3)),...parties.map((g,i)=>near(polar(swordDir[i],16),3,g))]})];
 // Observed ball locations: two mirrored knights begin at ±5 and dash
 // across three arena-edge points separated by 112.5°. Ball activation grouping
 // is practice-scaled, not asserted to match the exact animation timestamps.
 const charge=(east)=>{
   const source=[east?5:-5,0],d=(east===(cw===1))?180:0;
   const v=[source,...[0,1,2].map(i=>polar(d+i*cw*112.5,21))];
   const interpolate=(a,b,f)=>a.map((x,i)=>x+(b[i]-x)*f);
   return {balls:[source,interpolate(v[0],v[1],.5),v[1],interpolate(v[1],v[2],1/3),interpolate(v[1],v[2],2/3),v[2],interpolate(v[2],v[3],1/3),interpolate(v[2],v[3],2/3),v[3]],lines:[0,1,2].map(i=>line(v[i],v[i+1],6))};
 };
 const charges=[charge(true),charge(false)];
 const activation=Array.from({length:9},(_,i)=>charges.flatMap(z=>[circle(z.balls[i],9),...(i%3===0?[z.lines[i/3]]:[])]));
 const routeAt=(offset,r)=>place(parties.map((g,i)=>[g,polar(swordDir[i]+offset*cw,r)]));
 const planned=[];
 function findRoute(i,prev,offset){
  if(i===activation.length)return true;
  const dt=i===0?3.4:2.2;
  const candidates=[];
  for(let add=0;add<=50;add+=5)for(const r of [19,17.5,15.5]){
   const newOffset=offset+add,t=routeAt(newOffset,r);
   if(roles.every(k=>dist(prev[k],t[k])<=dt*6.3&&!activation[i].some(h=>hit(h,t[k]))))candidates.push({t,newOffset,score:Math.abs(add-10)+Math.abs(19-r)});
  }
  candidates.sort((a,b)=>a.score-b.score);
  for(const c of candidates){planned[i]=c.t;if(findRoute(i+1,c.t,c.newOffset))return true}
  return false;
 }
 if(!findRoute(0,swordAt(0),0))throw Error('Unable to plan ward orbs for seed');
 for(let i=0;i<activation.length;i++){
  const jump=[0,2,4,6].indexOf(i);
  sec2.push(step(jump>=0?'神聖裂斬 '+(jump+1):'白球爆炸 '+(i+1),i===0?3.4:2.2,planned[i],{props:[...swordProps,...charges.flatMap(z=>z.balls.slice(i).map(v=>prop(v,'白球','#e6e6f0',1.2)))],hazards:activation[i],checks:jump>=0?[stack(parties[jump%2],6,swords[jump%2])]:[],cue:'看白球爆炸與騎士方向；練習間隔'}));
 }
 // Meteor-role members swap to ensure marked N/S; pair anchors use base class position.
 const slots=[['MT','D3'],['H2','D2'],['ST','D4'],['H1','D1']];
 const catIndex=meteorCategory===TH?0:1, meteorSlots=slots.map(a=>a[catIndex]), nM=meteorPlayers.filter(k=>meteorSlots.includes(k));
 const iM=meteorSlots.indexOf(nM[0]),jM=meteorSlots.indexOf(nM[1]);
 if(![0,2].includes(iM)&&![0,2].includes(jM)){[meteorSlots[0],meteorSlots[3]]=[meteorSlots[3],meteorSlots[0]];[meteorSlots[2],meteorSlots[1]]=[meteorSlots[1],meteorSlots[2]]}
 else if(![0,2].includes(iM)||![0,2].includes(jM)){const from=[iM,jM].find(i=>i%2),to=[iM,jM].includes(0)?2:0;[meteorSlots[to],meteorSlots[from]]=[meteorSlots[from],meteorSlots[to]]}
 const nonSlots=slots.map(a=>a[1-catIndex]);
 const ice={};for(let i=0;i<4;i++){ice[meteorSlots[i]]=polar(card[i]-3,10);ice[nonSlots[i]]=polar(card[i]+3,10)}
 const {positions:mtower,needsInner:needInner,best,strides,allowed:towerAllowed}=assignMeteorTowers(outerSlots,innerSlots,meteorSlots,nonSlots);
 const markStatus=labelRoles(meteorPlayers,'隕石點名');
 const icePairs=card.map((d,i)=>[meteorSlots[i],nonSlots[i]]);
 const freezeIce=(pos,mem)=>{mem.ice=icePairs.map(([a,b])=>[(pos[a][0]+pos[b][0])/2,(pos[a][1]+pos[b][1])/2])};
 const iceCheck=(pos,mem)=>roles.filter(k=>(mem.ice||[]).some(v=>dist(pos[k],v)<=7)).map(who=>({who,msg:'進入實際冰圈範圍'}));
 const exactTowers=(mapping,permitted={})=>(pos,mem)=>Object.entries(mapping).flatMap(([k,v])=>{
   const occ=roles.filter(r=>dist(pos[r],v)<=3);
   return occ.length===1&&(permitted[k]||[k]).includes(occ[0])?[]:[...new Set([k,...occ])].map(who=>({who,msg:'塔內需恰好一名正確玩家'}));
 });

 // Heaven's Stake: source-observed circle radius 7 and donut 15–30.
 // Circle centers are scaled from Tuuf's diagram (~12y intercardinal);
 // fire and actual ice persist after storm resolution until the knockback.
 const rim=20.3,firePoints=inter.map(d=>polar(d,12)),fireProps=()=>firePoints.map(v=>prop(v,'火圈','#e45f6270',7));
 const fireCheck=pos=>roles.filter(k=>firePoints.some(v=>dist(pos[k],v)<=7)).map(who=>({who,msg:'進入蒼天火刑持續火圈'}));
 const zones=(pos,mem)=>[...fireCheck(pos),...iceCheck(pos,mem)];
 const zoneProps=mem=>[...fireProps(),...(mem.ice||[]).map(v=>prop(v,'冰圈','#9cd5ff66',7))];
 const ownIce=k=>icePairs.findIndex(g=>g.includes(k));
 const firstTransit=(pos,mem,t)=>{
   const bad=fireCheck(pos);mem.iceExited??={};
   for(const k of roles)for(const [i,v] of (mem.ice||[]).entries()){
    if(i===ownIce(k)&&dist(pos[k],v)>7)mem.iceExited[k]=true;
    if(dist(pos[k],v)<=7&&(i!==ownIce(k)||mem.iceExited[k]||t>1.4))bad.push({who:k,msg:'未離開或再進實際冰圈範圍'});
   }return bad;
 };
 // NPCs follow edge arcs, not straight chords through fire. Each route
 // length is scaled to the event window, preserving ordinary movement.
 const deltaAngle=(a,b)=>((b-a+540)%360)-180;
 const pathPoint=(segments,f)=>{
   const total=segments.reduce((n,s)=>n+s.len,0);let d=Math.max(0,Math.min(1,f))*total;
   for(const seg of segments){if(d<=seg.len||seg===segments.at(-1))return seg.at(seg.len?Math.min(1,d/seg.len):1);d-=seg.len;}
 };
 const linear=(a,b)=>({len:dist(a,b),at:f=>a.map((v,i)=>v+(b[i]-v)*f)});
 const arc=(from,to,clockwise=false)=>{const a=deg(from),delta=clockwise?(deg(to)-a+360)%360:deltaAngle(a,deg(to));return {len:Math.abs(delta)*Math.PI/180*rim,at:f=>polar(a+delta*f,rim)}};
 const meteorRouteAt=(routes,sec)=>(k,t)=>pathPoint(routes[k],t/sec);
 const firstTargets=byRole(k=>polar(deg(mtower[k]),needInner.includes(k)?4.5:rim));
 const firstRoutes=byRole(k=>needInner.includes(k)?[linear(ice[k],[0,0]),linear([0,0],firstTargets[k])]:[linear(ice[k],polar(deg(ice[k]),rim)),arc(polar(deg(ice[k]),rim),firstTargets[k])]);
 const firstTowerProps=roles.map(k=>({...tower(mtower[k]),r:3}));
 const sec3=[
 step('隕石・火圈月環與冰圈分組',11.9,ice,{initial:base,marks:meteorPlayers,status:markStatus,checks:icePairs.flatMap((g,i)=>[near(polar(card[i],10),2,g),stack(g,2)]),hazards:[donut([0,0],30,15,{show:true}),...firePoints.map(v=>circle(v,7,{show:true}))],effects:freezeIce}),
 step('第一輪塔',4.2,firstTargets,{props:firstTowerProps,propsAt:mem=>[...zoneProps(mem),...firstTowerProps],status:markStatus,targetAt:(k,t)=>pathPoint(firstRoutes[k],t*6.2/Math.max(.1,firstRoutes[k].reduce((n,s)=>n+s.len,0))),tickCheck:firstTransit,custom:(pos,mem)=>[...exactTowers(mtower,towerAllowed)(pos,mem),...zones(pos,mem)]})
 ];
 const final={};for(let i=0;i<4;i++){final[meteorSlots[i]]=polar(card[i],18);final[nonSlots[i]]=polar(card[i]+45,18)}
 const northMeteor=meteorSlots[0],southMeteor=meteorSlots[2];[final[northMeteor],final[southMeteor]]=[final[southMeteor],final[northMeteor]];
 const innerWait=Object.fromEntries(needInner.map(k=>[k,polar(deg(final[k]),1.5)]));
 const waitingOuter=other([...needInner,...meteorPlayers]);
 const meteorTimes=[3.7,1.4,1.4,1.4,1.4,1.4,1.4];
 const elapsedAt=i=>meteorTimes.slice(0,i+1).reduce((a,b)=>a+b,0);
 const meteorPath=i=>byRole(k=>{
   if(needInner.includes(k))return innerWait[k];
   if(meteorPlayers.includes(k))return polar(deg(mtower[k])+strides[k]*i,rim);
   const a=deg(firstTargets[k]),delta=deltaAngle(a,deg(final[k])),f=Math.min(1,elapsedAt(i)/6.5);
   return polar(a+delta*f,rim);
 });
 const past=[];
 for(let i=0;i<7;i++){
   const targets=meteorPath(i),previous=i?meteorPath(i-1):firstTargets;
   const routes=byRole(k=>needInner.includes(k)?[linear(previous[k],targets[k])]:[arc(previous[k],targets[k],meteorPlayers.includes(k)&&i>0)]);
   const drops=meteorPlayers.map(k=>targets[k]);
   sec3.push(step('隕石 '+(i+1),meteorTimes[i],targets,{status:markStatus,marks:meteorPlayers,targetAt:meteorRouteAt(routes,meteorTimes[i]),tickCheck:zones,props:[...past.map(p=>prop(p,'隕石','#ff8c65',1.5)),...roles.map(k=>tower(final[k]))],
     propsAt:mem=>[...zoneProps(mem),...(mem.meteors||[]).map(m=>prop(m.pos,'隕石','#ff8c65',2.5)),...roles.map(k=>({...tower(final[k]),r:3}))],
     ...(i===4?{action:action(other(needInner),'外圈防擊退')}:{}),
     custom:(pos,mem)=>{
       const results=zones(pos,mem);
       for(const k of meteorPlayers){
         const last=(mem.meteors||[]).filter(m=>m.role===k).at(-1);
         if(Math.hypot(...pos[k])<12)results.push({who:k,msg:'隕石需在外圈放置'});
         if(last){const change=(deg(pos[k])-deg(last.pos)+360)%360;if(change<1||change>90)results.push({who:k,msg:'隕石應沿外圈順時針移動'})}
         if((mem.meteors||[]).some(m=>dist(m.pos,pos[k])<5)||meteorPlayers.some(t=>t!==k&&dist(pos[t],pos[k])<5))results.push({who:k,msg:'隕石間距少於 5y'});
       }return results;
     },
     effects:(pos,mem)=>{mem.meteors??=[];mem.meteors.push(...meteorPlayers.map(k=>({role:k,pos:[...pos[k]]})))}}));
   past.push(...drops);
 }
 const lastDrop=meteorPath(6),kbTargets=byRole(k=>{
  if(needInner.includes(k))return innerWait[k];
  // Even with a cursed site there is time after KB to enter the final
  // tower. Do not cross the active fire circles to get there prematurely.
  const a=deg(lastDrop[k]),delta=deltaAngle(a,deg(final[k])),max=6.2*2.6/rim*180/Math.PI;
  return polar(a+Math.sign(delta)*Math.min(Math.abs(delta),max),rim);
 });
 const kbRoutes=byRole(k=>needInner.includes(k)?[linear(lastDrop[k],kbTargets[k])]:[arc(lastDrop[k],kbTargets[k])]);
 sec3.push(step('第二輪塔・擊退',2.6,kbTargets,{targetAt:meteorRouteAt(kbRoutes,2.6),propsAt:mem=>[...zoneProps(mem),...roles.map(k=>({...tower(final[k]),r:3}))],tickCheck:zones,checks:range(needInner,kbTargets),custom:zones,effects:(pos,mem)=>{kb(16,other(needInner))(pos);mem.ice=[];mem.fireActive=false}}),step('第二輪塔・判定',2.6,final,{props:roles.map(k=>({...tower(final[k]),r:3})),custom:exactTowers(final)}));
 // Boss appears at north, facing the center (south). The observed cast
 // resolves three 120-degree waves at cast-finish +0.8/1.8/2.8 seconds.
 const broadBoss=[0,-17],behind=byRole(()=>[0,-19]),sec4=[step('萬物終結・集合',9,behind,{initial:behind,boss:broadBoss,checks:[stack(roles,3)]})];
 for(const [i,firstRight] of p.swing.entries()){
   const first=Math.PI/2+(firstRight?-Math.PI/3:Math.PI/3),second=Math.PI/2-(firstRight?-Math.PI/3:Math.PI/3),third=-Math.PI/2;
   const safe=byRole(()=>[broadBoss[0]+Math.cos(first)*2.8,broadBoss[1]+Math.sin(first)*2.8]);
   sec4.push(step('奮力一揮 '+(i+1)+'・讀條',5,behind,{boss:broadBoss,cue:firstRight?'先右後左':'先左後右'}));
   [first,second,third].forEach((angle,j)=>sec4.push(step('奮力一揮 '+(i+1)+'・第'+(j+1)+'擊',j===0?.8:1,j===0?behind:safe,{boss:broadBoss,props:[prop(broadBoss,'托爾丹')],hazards:[cone(broadBoss,angle,40,2*Math.PI/3)],cue:j===0?'等第一刀結束':j===1?'移入第一刀已斬區':'保持在已斬區'})));
   if(i===0)sec4.push(step('下一輪預站',3,behind,{boss:broadBoss}));
 }
 return {id:'p2',title:'P2 · 騎神托爾丹',brief:'TUUF：雷槍對稱安全區；聖杖黑騎相對、同職能交換；隕石組固定南北、順時針放置。練習時間及碰撞近似。',sections:[['開場',...sec0],['蒼天之陣・雷槍',...sec1],['蒼天之陣・聖杖',...sec2],['隕石塔',...sec3],['終結與大揮劍',...sec4]]};
}

// TUUF Elemental 4x towers in NW, NE, SE, SW clockwise order.
// H/R remain in their fixed bait tower; tank/melee leave only a one-pip tower,
// taking the first still-available extra slot CW > CCW > across. For every legal
// 1–4 pip distribution summing to 8 there are at most two movers; resolving the
// movers in either order produces the same destination mapping.
const fourFixed=['D3','D4','H2','H1'],fourFlex=['MT','ST','D2','D1'];
export function assignFourTowers(pips){
 if(!Array.isArray(pips)||pips.length!==4||pips.some(n=>!Number.isInteger(n)||n<1||n>4)||pips.reduce((a,b)=>a+b,0)!==8)throw new Error('Illegal P3 tower pips');
 const assigned=Object.fromEntries(fourFixed.map((k,i)=>[k,i])),remaining=pips.map(n=>Math.max(0,n-2));
 for(let i=0;i<4;i++)if(pips[i]>=2)assigned[fourFlex[i]]=i;
 for(let i=0;i<4;i++)if(pips[i]===1){const j=[(i+1)%4,(i+3)%4,(i+2)%4].find(j=>remaining[j]>0);if(j===undefined)throw new Error('No legal P3 flex slot');assigned[fourFlex[i]]=j;remaining[j]--;}
 return assigned;
}
function p3(p){
 const {numberGroups:g,arrows,pips,inFirst}=p, [ones,twos,threes]=g;
 const assign=(arr,dirs)=>{const output={};let free=[...dirs];for(const k of arr){if(arrows[k]){const d=arrows[k]==='↑'?dirs[0]:dirs[dirs.length-1];output[k]=d;free=free.filter(x=>x!==d)}}for(const k of arr)if(!(k in output))output[k]=free.shift();return output};
 const d1=assign(ones,[270,180,90]),d2=assign(twos,[315,45]),d3=assign(threes,[270,180,90]);
 const dirs={...d1,...d2,...d3}, stat=status(k=>String(g.findIndex(a=>a.includes(k))+1)+' '+(arrows[k]||'○'));
 const placeTower=(k,d)=>{const dest=polar(d,12.5);if(!arrows[k])return dest;return [dest[0]-(arrows[k]==='↑'?15:-15),dest[1]]};
 // The offsets in the source are 15y, but the diagram's east/west target is on
 // the opposite side from the arrow holder's original claim. Place from claim,
 // then infer true tower location from the arrow and snapshot facing.
 const source=(k,d)=>polar(d,d===315||d===45?10:7.5);
 const dest=(k,d)=>{const s=source(k,d);return [s[0]+(arrows[k]==='↑'?15:arrows[k]==='↓'?-15:0),s[1]]};
 const positions=(rs,dmap)=>Object.fromEntries(rs.map(k=>[k,source(k,dmap[k])]));
 const stackN=rs=>place([[rs,[0,-4]]]);
 const towersFor=(rs,dmap)=>rs.map(k=>({k,pos:dest(k,dmap[k])}));
 const tower1=towersFor(ones,d1),tower2=towersFor(twos,d2),tower3=towersFor(threes,d3);
 const pairByClaim=(rs,dmap,ts)=>Object.fromEntries(rs.map(k=>[k,ts.find(t=>dirs[t.k]===dmap[k])?.pos||[0,0]]));
 // Third dives use E/W tower lanes from actual tower spawn coordinates.
 const sorted=(a)=>[...a].sort((x,y)=>x.pos[0]-y.pos[0]);
 const soak1=Object.fromEntries([...threes].sort((x,y)=>source(x,d3[x])[0]-source(y,d3[y])[0]).map((k,i)=>[k,sorted(tower1)[i].pos]));
 const sideOnes=ones.filter(k=>d1[k]!==180);
 const soak2=Object.fromEntries([...sideOnes].sort((x,y)=>source(x,d1[x])[0]-source(y,d1[y])[0]).map((k,i)=>[k,sorted(tower2)[i].pos]));
 const southOne=ones.find(k=>d1[k]===180), southTower=tower3.find(t=>d3[t.k]===180).pos;
 const sideTower3=sorted(tower3.filter(t=>d3[t.k]!==180));
 const soak3={...Object.fromEntries([...twos].sort((a,b)=>d2[b]-d2[a]).map((k,i)=>[k,sideTower3[i].pos])),[southOne]:southTower};
 const outward=(map,r=4)=>Object.fromEntries(Object.entries(map).map(([k,v])=>[k,toward(v,[0,0],-r)]));
 const inner=(map,r=5)=>Object.fromEntries(Object.entries(map).map(([k,v])=>[k,toward(v,[0,0],Math.max(0,dist(v,[0,0])-r))]));
 const outside=(map)=>Object.fromEntries(Object.entries(map).map(([k,v])=>[k,toward(v,[0,0],Math.min(0,dist(v,[0,0])-11))]));
 const facing=(rs)=>Object.fromEntries(rs.filter(k=>arrows[k]).map(k=>[k,0]));
 const facCheck=(rs)=> (pos,mem)=>rs.filter(k=>arrows[k]&&mem.facing?.[k]!==undefined&&Math.abs(Math.atan2(Math.sin(mem.facing[k]),Math.cos(mem.facing[k])))>.4).map(who=>({who,msg:'箭頭跳躍判定時需面向東'}));
 // All three Dark Jump variants hit a 5y circle centered on the actual
 // jumping player before creating the corresponding tower. The jumper alone
 // is exempt from their own circle; simultaneous jumpers can clip each other.
 const jumpCheck=rs=>(pos,mem)=>{
   const bad=[];for(const jumper of rs){const h=circle(pos[jumper],5);mem.resolvedShapes?.push(h);
    for(const k of other([jumper]))if(hit(h,pos[k]))bad.push({who:k,msg:'被 '+jumper+' 的實際黑暗跳躍 5y 圓形範圍波及'});
   }return bad;
 };

 // Store the actual jump snapshot. An errant facing changes the subsequent tower
 // location and can cause a miss even if the player corrects their facing afterwards.
 const snapshot=(round,rs)=>(pos,mem)=>{
   mem.towers??={};mem.towers[round]=rs.map(k=>{const a=mem.facing?.[k]??0,m=arrows[k]==='↑'?15:arrows[k]==='↓'?-15:0;return {k,pos:[pos[k][0]+Math.cos(a)*m,pos[k][1]+Math.sin(a)*m]}});
 };
 const matching=(mapping,original)=>Object.fromEntries(Object.entries(mapping).map(([k,v])=>[k,original.find(t=>dist(t.pos,v)<.01)?.k]));
 const actualTower=(mem,round,k,mapping,original)=>{const src=matching(mapping,original)[k];return mem.towers?.[round]?.find(t=>t.k===src)?.pos||mapping[k]};
 const dynamicProps=(round,original)=>(mem)=> (mem.towers?.[round]||original).map(t=>({...tower(t.pos),r:5}));
 const dynamicTargets=(round,mapping,original)=>(k,t,pos,mem)=>k in mapping?actualTower(mem,round,k,mapping,original):undefined;
 const towerActualCheck=(round,mapping,original)=>(pos,mem)=>{
   const bad=[];for(const k in mapping){const v=actualTower(mem,round,k,mapping,original);const occ=roles.filter(r=>dist(pos[r],v)<=5);
      if(Math.max(...v.map(Math.abs))>21||occ.length!==1||!Object.keys(mapping).includes(occ[0]))for(const who of new Set([k,...occ]))bad.push({who,msg:'實際落塔位置錯誤或踩塔人數不符'});
   }return bad;
 };
 const saveSoakers=(round,mapping,original)=>(pos,mem)=>{
   mem.soakers??={};mem.soakers[round]=[];
   for(const k in mapping){
    const v=actualTower(mem,round,k,mapping,original),occ=roles.filter(r=>dist(pos[r],v)<=5);
    if(occ.length===1)mem.soakers[round].push({who:occ[0],pos:[...v]});
   }
 };
 const towersChecked=(mapping)=>Object.entries(mapping).map(([k,v])=>near(v,2,[k],'未踩中自己的塔'));
 const lanes=(mapping)=>Object.entries(mapping).map(([k,v])=>{const from=v;return line(from,toward(from,[0,0],-20),8,{roles:other([k]),message:'龍槍打中其他人'})});
 const nearestLane=(round,mapping,original)=>(pos,mem)=>{
   const result=[],hs=[];
   const assigned=mem.soakers?.[round]?.length===Object.keys(mapping).length?mem.soakers[round]:Object.keys(mapping).map(k=>({who:k,pos:actualTower(mem,round,k,mapping,original)}));
   for(const {who:expected,pos:v} of assigned){
    const actual=[...roles].sort((a,b)=>dist(pos[a],v)-dist(pos[b],v))[0];
    if(actual!==expected)result.push({who:actual,msg:'龍槍最近者引導錯誤'});
    const dest=toward(v,pos[actual],62);if(dist(v,dest)<1e-6){result.push({who:actual,msg:'站在分身中心，無法正確引導'});continue}
    hs.push(line(v,dest,8));
   }
   mem.lastLanes=hs;return result;
 };
 const dodgeStored=(pos,mem)=>{
   const result=[];for(const h of mem.lastLanes||[]){mem.resolvedShapes?.push(h);for(const k of roles)if(hit(h,pos[k]))result.push({who:k,msg:'被實際快照方向的武神槍擊中'})}return result;
 };
 const laneProps=mem=>(mem.lastLanes||[]).map(h=>({...h,color:'#e8605550'}));

 const op=all([0,-4]);
 const start={...positions(ones,d1),...positions(twos,d2),...positions(threes,d3)};
 const first={...stackN([...twos,...threes]),...positions(ones,d1)};
 const b1={...stackN([...ones,...twos]),...outward(soak1)};
 const second={...stackN([...ones,...threes]),...positions(twos,d2),...outward(soak1)};
 const b2={...stackN(other(sideOnes)),...outward(soak2)};
 const third={...stackN([...ones,...twos]),...positions(threes,d3)};
 const b3={...stackN(other([...twos,southOne])),...outward(soak3)};
 const combo=(i,map,stacked,towers)=>{
   const round=i===0?1:3;
   const firstMap=inFirst[i]?inner(map):outside(map),secondMap=inFirst[i]?outside(map):inner(map);
   const northIn=stackN(stacked),northOut=place([[stacked,[0,-11]]]);
   const order=inFirst[i]?'銳牙／邪尾：月環 → 鋼鐵':'銳牙／邪尾：鋼鐵 → 月環';
   return [
    step(order+'（第一擊）',3,{...(inFirst[i]?northIn:northOut),...firstMap},{cue:order,status:stat,props:towers.map(t=>({...tower(t.pos),r:5})),propsAt:dynamicProps(round,towers),hazards:[inFirst[i]?donut([0,0],40,8,{}):circle([0,0],8,{})]}),
    step(order+'（第二擊）',2,{...(inFirst[i]?northOut:northIn),...secondMap},{status:stat,props:towers.map(t=>({...tower(t.pos),r:5})),propsAt:dynamicProps(round,towers),hazards:[inFirst[i]?circle([0,0],8,{}):donut([0,0],40,8,{})]}),
    step('踩塔 '+(i===0?1:3),2,{...stackN(stacked),...map},{status:stat,props:towers.map(t=>({...tower(t.pos),r:5})),propsAt:dynamicProps(round,towers),targetAt:dynamicTargets(round,map,towers),custom:towerActualCheck(round,map,towers),effects:saveSoakers(round,map,towers)})
   ];
 };
 const sec0=[
 step('滅絕之詩',7,op,{initial:op,checks:[stack(roles,3)]}),
 step('墮天龍炎衝・麻將站位',10,start,{status:stat,checks:[],cue:'1、2、3；↑/↓出現後覆蓋站位'}),
 step('第一跳與龍眼分攤',10,first,{status:stat,checks:[...range(ones,first),stack([...twos,...threes],3)],facing:facing(ones),custom:(pos,mem)=>[...facCheck(ones)(pos,mem),...jumpCheck(ones)(pos,mem)],effects:snapshot(1,ones),cue:'箭頭面向東'}),
 ...combo(0,soak1,[...ones,...twos],tower1),
 step('第二次跳・放塔',3.4,second,{status:stat,props:tower1.map(t=>({...tower(t.pos),r:5})),propsAt:dynamicProps(1,tower1),checks:range(twos,second),facing:facing(twos),custom:(pos,mem)=>[...facCheck(twos)(pos,mem),...jumpCheck(twos)(pos,mem)],effects:snapshot(2,twos)}),
 step('第一組龍槍引導',3.7,second,{status:stat,custom:nearestLane(1,soak1,tower1)}),
 step('第二組踩塔',2.9,{...stackN(other(sideOnes)),...soak2},{status:stat,props:tower2.map(t=>({...tower(t.pos),r:5})),propsAt:mem=>[...dynamicProps(2,tower2)(mem),...laneProps(mem)],targetAt:dynamicTargets(2,soak2,tower2),custom:(pos,mem)=>[...towerActualCheck(2,soak2,tower2)(pos,mem),...dodgeStored(pos,mem)],effects:saveSoakers(2,soak2,tower2)}),
 step('第二組龍槍引導',2.5,b2,{status:stat,props:tower2.map(t=>({...tower(t.pos),r:5})),checks:range(sideOnes,b2),custom:nearestLane(2,soak2,tower2)}),
 step('第三跳與龍眼分攤',5,third,{status:stat,checks:[...range(threes,third),stack([...ones,...twos],3)],facing:facing(threes),custom:(pos,mem)=>[...facCheck(threes)(pos,mem),...jumpCheck(threes)(pos,mem),...dodgeStored(pos,mem)],propsAt:laneProps,effects:snapshot(3,threes),cue:'箭頭面向東'}),
 ...combo(1,soak3,other([...twos,southOne]),tower3),
 step('最後龍槍引導',4,b3,{status:stat,checks:range([...twos,southOne],b3),custom:nearestLane(3,soak3,tower3)}),
 step('最後龍槍・移開',3,op,{propsAt:laneProps,custom:dodgeStored})
 ];
 // Four tower total 8, fixed ranged/healers, flex clockwise then ccw then opposite.
 const fixed=fourFixed, positions4=[315,45,135,225].map(d=>polar(d,13));
 const assignments=assignFourTowers(pips);
 const four=byRole(k=>{const pp=positions4[assignments[k]],inc=roles.filter(x=>assignments[x]===assignments[k]).indexOf(k);return [pp[0]+(inc%2-.5)*.6,pp[1]+Math.floor(inc/2)*.6]});
 const fourProps=positions4.map((pp,i)=>({...tower(pp,String(pips[i])),r:5}));
 const fourCheck=(pos)=>{
  const actual=Object.fromEntries(roles.map(k=>[k,positions4.findIndex(v=>dist(pos[k],v)<=5)]));
  const countErrors=positions4.flatMap((v,i)=>{const occ=roles.filter(k=>actual[k]===i);return occ.length!==pips[i]?[...new Set([...occ,...roles.filter(k=>assignments[k]===i)])].map(who=>({who,msg:'四塔人數不符'})):[]});
  // Counts alone are insufficient: a swapped H/R pair still has the right pips
  // but breaks the fixed Geirskogul bait territories. Flex roles must obey the
  // TUUF priority, while any coordinate inside their correct 5y circle is valid.
  const towerNames=['西北','東北','東南','西南'];
  const assignmentErrors=roles.filter(k=>actual[k]!==assignments[k]).map(who=>({who,msg:fixed.includes(who)?'補／遠程固定塔錯誤：應站'+towerNames[assignments[who]]:'坦／近戰四塔優先序錯誤：應站'+towerNames[assignments[who]]}));
  return [...countErrors,...assignmentErrors];
 };
 const cloneIndex=p.cloneIndex;
 const bait={...four,...Object.fromEntries(fixed.map((k,i)=>[k,toward(positions4[i],[0,0],-3)])),MT:[0,0],ST:[0,0],D1:[0,-7.5],D2:[0,7.5]};
 const lines=positions4.flatMap((v,i)=>i===cloneIndex?[]:[line(v,toward(v,[0,0],-20),8,{roles:other([fixed[i]])})]);
 const [bossVictim,cloneVictim]=p.tetherVictims;
 const tetherTargets={...bait};
 // Where the clone's original target is too close, move the victim sideways
 // to make the beam interceptable. Tether source is independent of tower pips.
 if(dist(tetherTargets[cloneVictim],positions4[cloneIndex])<5)tetherTargets[cloneVictim]=toward(positions4[cloneIndex],[0,0],7);
 if(dist(tetherTargets[bossVictim],[0,0])<5)tetherTargets[bossVictim]=polar(180,8);
 tetherTargets.MT=toward([0,0],tetherTargets[bossVictim],dist([0,0],tetherTargets[bossVictim])*.4);
 tetherTargets.ST=toward(positions4[cloneIndex],tetherTargets[cloneVictim],dist(positions4[cloneIndex],tetherTargets[cloneVictim])*.45);
 const beamCheck=(pos,mem)=>{
   const beams=[['MT',[0,0],bossVictim],['ST',positions4[cloneIndex],cloneVictim]],bad=[];
   for(const [tank,from,victim] of beams){
     const to=pos[victim],v=[to[0]-from[0],to[1]-from[1]],den=v[0]*v[0]+v[1]*v[1],d=[pos[tank][0]-from[0],pos[tank][1]-from[1]],t=den?(d[0]*v[0]+d[1]*v[1])/den:0;
     const foot=from.map((x,i)=>x+v[i]*t);
     if(t<.03||t>.97||dist(foot,pos[tank])>1.8)bad.push({who:tank,msg:'未實際截取正確來源的連線'});
     else{mem.tethers??={};mem.tethers[tank]=true}
   }
   return bad;
 };
 const finalBait=(pos,mem)=>{
   const bad=[];mem.lastLanes=[];
   positions4.forEach((v,i)=>{if(i===cloneIndex)return;
     const actual=[...roles].sort((a,b)=>dist(pos[a],v)-dist(pos[b],v))[0];
     if(actual!==fixed[i])bad.push({who:actual,msg:'分身武神槍最近引導者不是固定遠程'});
     const endpoint=toward(v,pos[actual],62);if(dist(v,endpoint)<1e-6)bad.push({who:actual,msg:'站在分身中心，無法正確引導'});else mem.lastLanes.push(line(v,endpoint,8));
   });
   for(const k of ['MT','ST'])if(!mem.tethers?.[k])bad.push({who:k,msg:'未接到上一步連線'});
   // Both invulnerable tanks intentionally share the central spot. Soul
   // Tether's 5y impact is centered on each actual tank at resolution,
   // and every other role must leave both circles.
   for(const tank of ['MT','ST']){
    const h=circle(pos[tank],5);mem.resolvedShapes?.push(h);
    for(const k of other(['MT','ST']))if(hit(h,pos[k]))bad.push({who:k,msg:'被 '+tank+' 的實際追魂砲 5y 坦克傷害波及'});
   }

   return bad;
 };
 const lanceVictim=p.lanceVictim,lanceBait=byRole(k=>polar(roles.indexOf(k)*45,8));
 const lanceSnapshot=(pos,mem)=>{const q=pos[lanceVictim];mem.p3Lance=cone([0,0],Math.atan2(q[1],q[0]),13,Math.PI/2)};
 const escapeFor=a=>[6*Math.cos(a+Math.PI),6*Math.sin(a+Math.PI)];
 const lanceEscape=byRole(()=>escapeFor(Math.atan2(lanceBait[lanceVictim][1],lanceBait[lanceVictim][0])));
 const lanceResolve=(pos,mem)=>{const h=mem.p3Lance;if(!h)return [{who:lanceVictim,msg:'未建立騰龍槍實際面向'}];mem.resolvedShapes?.push(h);return roles.filter(k=>hit(h,pos[k])).map(who=>({who,msg:'被實際隨機目標方向的騰龍槍擊中'}))};
 const sec1=[
 step('騰龍槍・隨機面向快照',2,lanceBait,{initial:op,cue:'王隨機轉向一名玩家（練習標記）',marks:[lanceVictim],effects:lanceSnapshot}),
 step('騰龍槍・離開扇形',3.6,lanceEscape,{propsAt:mem=>mem.p3Lance?[{...mem.p3Lance,color:'#e8605544'}]:[],targetAt:(k,t,pos,mem)=>mem.p3Lance?escapeFor(mem.p3Lance.a):undefined,custom:lanceResolve}),
 step('四塔人數判定',7,four,{props:fourProps,custom:fourCheck}),
 step('追魂砲・截取連線',5,tetherTargets,{props:[prop([0,0],'本體線'),prop(positions4[cloneIndex],'分身線')],marks:p.tetherVictims,status:status(k=>k===bossVictim?'本體連線':k===cloneVictim?'分身連線':''),custom:beamCheck}),
 step('追魂砲、三條武神槍',7,bait,{props:positions4.map((v,i)=>prop(v,i===cloneIndex?'連線':'龍槍')),cue:'雙坦克接線至王下；遠程引導',checks:[near([0,0],2,['MT','ST']),...range(fixed,bait)],action:action(['MT','ST'],'雙坦無敵'),custom:finalBait}),
 step('閃避龍槍',3,op,{propsAt:laneProps,custom:dodgeStored}),
 step('最後南向龍槍',15,op,{hazards:[cone([0,0],Math.PI/2,13,Math.PI/2)]})
 ];
 return {id:'p3',title:'P3 · 尼德霍格',brief:'TUUF Easthogg：數字組、↑西↓東，箭頭朝東。三輪放塔/踩塔；四塔遠程固定。兩次鋼鐵月環使用練習近似。',sections:[['麻將・三輪塔',...sec0],['四塔與靈魂連線',...sec1]]};
}
export default function(random){const p=earlyPatterns(random);return [p1(p),p2(p),p3(p)]}

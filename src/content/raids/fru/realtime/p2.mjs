import {roles,hit,angle,delta,dist} from './rules.mjs';
import {TH,DPS,groups,polar,rotate,shuffle,byRole,place,circle,donut,rect,cone,near,spread,stack,prop} from './helpers.mjs';

const priority=['H1','H2','MT','ST','D1','D2','D3','D4'];
const clocks=['MT','D4','H2','D2','ST','D1','H1','D3'];
const markNames=['A','1','B','2','C','3','D','4'];
const melee=['MT','ST','D1','D2'], ranged=['H1','H2','D3','D4'];
const ci=Array.from({length:8},(_,i)=>45*i);
const norm=n=>(n%360+360)%360, rad=d=>(d-90)*Math.PI/180;
const direction=p=>norm(Math.atan2(p[0],-p[1])*180/Math.PI);
const diff=(a,b)=>Math.abs(((a-b+540)%360)-180);
const pick=(a,r)=>a[Math.floor(r()*a.length)];
const byClock=(r=9)=>byRole(k=>polar(clocks.indexOf(k)*45,r));
const all=p=>byRole(()=>[...p]);
const merge=(...x)=>Object.assign({},...x);
const groupAt=(p,q)=>Object.fromEntries(groups.flatMap((g,i)=>g.map(k=>[k,[...(i?q:p)]])));
const step=(name,sec,targets,extra={})=>({name,sec,targets,...extra});
const fail=(who,msg)=>({who,msg});
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const show=(mem,h)=>mem.resolvedShapes?.push(h);
const roleHaz=(pos,mem,h,rs=roles,msg='被範圍攻擊波及')=>{show(mem,h);return rs.filter(k=>hit(h,pos[k])).map(k=>fail(k,msg))};
const nearest=(pos,p,n)=>[...roles].sort((a,b)=>dist(pos[a],p)-dist(pos[b],p)).slice(0,n);
const towerProp=(p,s='塔')=>prop(p,s,'#ffdd6d',1.4);
const lane=(pos,center,dir,radius=5)=>{const far=add(center,polar(dir,60));return rect([(center[0]+far[0])/2,(center[1]+far[1])/2],rad(dir),60,radius)};
const aimedCones=(pos,mem,p,expected,arc=Math.PI/6)=>{const arr=nearest(pos,p,expected.length),bad=[];
 for(const k of arr)if(!expected.includes(k))bad.push(fail(k,'錯誤承接最近玩家扇形'));
 for(const k of expected)if(!arr.includes(k))bad.push(fail(k,'沒有引到應負責的扇形'));
 for(const k of arr){const h=cone(p,angle(pos[k],...p),60,arc);bad.push(...roleHaz(pos,mem,h,roles.filter(v=>v!==k),'被其他玩家引導的扇形波及'))}
 return bad;
};
const circlesOn=(pos,mem,targets,r,msg)=>targets.flatMap(k=>roleHaz(pos,mem,circle(pos[k],r),roles.filter(x=>x!==k),msg));
// Each real target emits its own stack. A player must be inside exactly one
// stack and each must contain the required number of people. The prescribed
// Hino partner/group identities are guidance, not a server damage rule.
const stackMembership=(pos,arr,r=5)=>arr.map(([target,expected])=>({
 target,expected,h:circle(pos[target],r,{positive:true}),
 actual:roles.filter(k=>dist(pos[k],pos[target])<=r)
}));
const stackFaults=members=>{
 const bad=[];
 for(const {target,expected,actual} of members){
  if(actual.length!==expected.length)bad.push(fail(target,'分攤人數錯誤（應 '+expected.length+' 人）'));
 }
 for(const k of roles){
  const n=members.filter(m=>m.actual.includes(k)).length;
  if(n!==1)bad.push(fail(k,n===0?'未進入任何分攤':'同時吃到多個分攤'));
 }
 return bad;
};
const checkStacks=(pos,mem,arr,r=5)=>{
 const members=stackMembership(pos,arr,r);for(const m of members)show(mem,m.h);
 return stackFaults(members);
};
const adviseStacks=(pos,arr,r=5)=>{
 const members=stackMembership(pos,arr,r);if(stackFaults(members).length)return [];
 return members.flatMap(m=>m.actual.filter(k=>!m.expected.includes(k)).map(k=>fail(k,'分攤成功，但不是日野指定搭檔／分組')));
};
const ringCheck=(p,origin,min,max)=>dist(p,origin)>=min-1e-6&&dist(p,origin)<=max+1e-6;
const sectorCheck=(p,d,tol=22)=>diff(direction(p),d)<=tol;
const groupsFor=(a,b)=>Object.fromEntries(groups.flatMap((g,i)=>g.map(k=>[k,i?b:a])));
const pathAt=(from,to,t,r=18)=>{let a=direction(from),d=((direction(to)-a+540)%360)-180;return polar(a+d*t,r)};
function routeBot(from,to,sec,radial=18){return (k,t)=>{let f=Math.min(1,t/(sec*.85));return pathAt(from[k],to[k],f,radial)}}
function assignment(mark){
 const north=priority.slice(0,4).filter(k=>!mark.includes(k)), south=DPS.filter(k=>!mark.includes(k));
 if(north.length===4)south.push(north.pop());
 if(south.length===4)north.push(south.pop());
 const slots=[...north,...south.slice().reverse()];
 // [north-west, north-mid, north-east, south-east, south-mid, south-west].
 // slots retain initial NW->NE->SE->SW ordering after the single adjustment.
 const degrees=[300,180,60,240,0,120];
 return {slots,tower:Object.fromEntries(slots.map((k,i)=>[k,degrees[i]])),north,south};
}
export function p2Patterns(r){
 const first=pick([0,45,90,135],r), iceGroup=pick([TH,DPS],r).slice(),axe=r()<.5;
 const white=pick(ci,r),gaze=pick(ci,r),stillness=r()<.5;
 const redA=pick(ci,r),reds=[redA,norm(redA+90)],blue=pick(ci.filter(d=>!reds.includes(d)),r);
 const lrMarkers=shuffle(priority,r).slice(0,2).sort((a,b)=>priority.indexOf(a)-priority.indexOf(b));
 const ass=assignment(lrMarkers),cycle=[...priority.slice(0,4),...DPS.slice().reverse()].filter(k=>!lrMarkers.includes(k));
 const g=pick(cycle,r),weights=[g,cycle[(cycle.indexOf(g)+1)%6]];
 const extra=shuffle(roles,r).slice(0,4),stacks=byRole(k=>Number(lrMarkers.includes(k))+Number(extra.includes(k)));
 return {first,iceGroup,axe,white,gaze,stillness,reds,blue,banish1:r()<.5,banish2:r()<.5,lrMarkers,ass,cycle,weights,stacks,burst:r()<.5,hallowed:pick(roles,r),supportBanish1:r()<.5,supportBanish2:r()<.5};
}
function dd(p){
 const {first,iceGroup,axe,white,gaze,stillness}=p,coneGroup=roles.filter(k=>!iceGroup.includes(k));
 const iceDirs=ci.filter(d=>d%90!==first%90), coneDirs=ci.filter(d=>!iceDirs.includes(d));
 const dirs=byRole(k=>{let d=clocks.indexOf(k)*45;const wanted=iceGroup.includes(k)?iceDirs:coneDirs;return wanted.includes(d)?d:norm(d+45)});
 const basic=byClock(9);
 const firstDir=[first,first+180].find(d=>[270,315,0,45].includes(d))??norm(first+180);
 const opposite=norm(firstDir+180), partyDir=groupsFor(firstDir,opposite);
 const wave1=[first,norm(first+180)], wave2=[first+45,first+135,first+225,first+315].map(norm),wave3=[first+90,first+270].map(norm);
 const iceCircles=ds=>ds.map(d=>circle(polar(d,20),10,{show:true,message:'冰柱衝擊命中'}));
 const iceProps=ds=>ds.map(d=>prop(polar(d,19),'冰柱','#d3e8fa88',.9));
 const kick=byRole(k=>polar(dirs[k],axe?(iceGroup.includes(k)?19:17):(iceGroup.includes(k)?3.4:1.5)));
 const drop=byRole(k=>polar(dirs[k],iceGroup.includes(k)?axe?19:8:axe?4:1.6));
 const kb=byRole(k=>polar(partyDir[k],6));
 const land=byRole(k=>polar(partyDir[k],18));
 const dropMem=(pos,mem)=>{mem.ddIce=iceGroup.map(k=>[...pos[k]])};
 const needleHaz=mem=>(mem.ddIce||[]).flatMap(o=>[circle(o,5),...Array.from({length:4},(_,i)=>rect(o,i*Math.PI/4,80,5))]);
 const needleCheck=(pos,mem)=>needleHaz(mem).flatMap(h=>roleHaz(pos,mem,h,roles,'被冰針八方直線／中心冰圈擊中'));
 const knock=(pos,mem)=>{for(const k of roles){const d=Math.hypot(...pos[k]);if(d>.001)pos[k]=pos[k].map(v=>v*(d+12)/d);
 else pos[k]=[100,0]}};
 const steps=[
 step('鏡中顯影、鑽石星塵',7,basic,{initial:basic,cue:'準備觀察第一組對向冰柱、圈點名、迴旋踢讀條'}),
 step(axe?'闊斧迴旋踢（鋼鐵）':'鐮形迴旋踢（月環）',5,kick,{marks:iceGroup,status:byRole(k=>iceGroup.includes(k)?'冰石點名':'無冰石'),props:iceProps(wave1),hazards:[axe?circle([0,0],16):donut([0,0],20,4)],custom:(pos,mem)=>aimedCones(pos,mem,[0,0],coneGroup),cue:'敵對清單讀條；最近四人扇形；第一組冰柱對向'}),
 step('冰石・第一組冰柱衝擊',axe?2.7:2.3,drop,{marks:iceGroup,props:iceProps([...wave1,...wave2]),hazards:iceCircles(wave1),custom:(pos,mem)=>circlesOn(pos,mem,iceGroup,5,'冰石波及他人'),effects:dropMem,cue:'冰石落在實際腳下；釋放後進中'}),
 step('極樂冰柱・12y 徑向擊退',4.1,kb,{props:[...iceProps(wave2),prop(polar(white,10),'白琳','#fff',1.2)],propsAt:mem=>[...iceProps(wave2),prop(polar(white,10),'白琳','#fff',1.2),...(mem.ddIce||[]).map(x=>prop(x,'冰針','#e6e9fa',1))],
 advice:pos=>roles.flatMap(k=>{const d=Math.hypot(...pos[k]);if(d<.01)return [];const q=pos[k].map(v=>v*(d+12)/d);return Math.hypot(...q)<=20&&!iceCircles(wave2).some(h=>hit(h,q))&&!sectorCheck(q,partyDir[k],22)?[fail(k,'安全擊退，但不在日野指定分組側')]:[]}),
 custom:(pos,mem)=>roles.flatMap(k=>{let d=Math.hypot(...pos[k]);if(d<.01)return[fail(k,'站在中心無法判定擊退方向')];let q=pos[k].map(v=>v*(d+12)/d);return Math.hypot(...q)>20||iceCircles(wave2).some(h=>hit(h,q))?[fail(k,'擊退落點出界或進入冰柱範圍')]:[]}),effects:knock,cue:'MT組 D～1側／ST組 B～3側，往第一組跡地；不是防擊退'}),
 step('冰針・躲避後續冰柱',2.9,land,{props:[prop(polar(white,10),'白琳','#fff',1.2)],hazards:iceCircles(wave2),custom:needleCheck,cue:'先等八方冰針判定才開始罪神聖'}),
 ];
 // First-position or opposite => rapid CW 180; perpendicular/CCW-adjacent => CW
 // except exactly CW-adjacent to one camp, which takes CCW to the common opposite area.
 const start=[firstDir,opposite];
 const exception=start.some(d=>norm(white-d)===45);
 const lengths=exception?start.map(d=>norm(white-d)===45?-90:90):[0,1].map(()=>[0,180].includes(norm(white-firstDir))?180:[90,270].includes(norm(white-firstDir))?90:135);
 const route=(i,n)=>polar(start[i]+Math.sign(lengths[i])*(Math.abs(lengths[i])===180?21+45*n:Math.abs(lengths[i])===135?6+32*n:3+20*n),18.5);
 const puddleHistory=(mem)=>mem.ddPools||[];
 const ddPoolHaz=mem=>puddleHistory(mem).map(o=>circle(o.p,6,{color:'#b58d3678'}));
 const livePools=(pos,mem)=>roles.filter(k=>puddleHistory(mem).some(o=>dist(pos[k],o.p)<=6)).map(k=>fail(k,'滑行穿過罪神聖地板'));
 const ddPoolDraw=mem=>ddPoolHaz(mem);
 for(let n=0;n<4;n++){
   const targets=groupAt(route(0,n),route(1,n));
   steps.push(step('罪神聖・第 '+(n+1)+' 次雙四人分攤',n===0?3.5:2.6,targets,{
    props:[prop(polar(white,10),'白琳','#fff',1.2)],persistentAt:ddPoolDraw,hazards:n===0?iceCircles(wave3):[],
    advice:pos=>adviseStacks(pos,[['H1',groups[0]],['H2',groups[1]]],6),
    custom:(pos,mem)=>[...checkStacks(pos,mem,[['H1',groups[0]],['H2',groups[1]]],6),
     ...puddleHistory(mem).flatMap(o=>roleHaz(pos,mem,circle(o.p,6),roles,'仍站在罪神聖地板上'))],
    effects:(pos,mem)=>{mem.ddPools=[...(mem.ddPools||[]),{p:[...pos.H1],n},{p:[...pos.H2],n}]},
    cue:'跟各組補師連續移動；白琳在順時一格時近側逆時，其餘順時'
   }));
 }
 // Both thin-ice cleaves retain the actual stack voidzones. A 32y chord
 // parallel to the boss's forward/back axis can be displaced sideways to find
 // clearance; its whole segment, not just endpoints, must avoid the puddles.
 const frontAngle=rad(white+180),backAngle=rad(white),boss=polar(white,10);
 const firstH=stillness?cone(boss,frontAngle,30,Math.PI*1.5):cone(boss,backAngle,30,Math.PI/2);
 const secondH=stillness?cone(boss,backAngle,30,Math.PI/2):cone(boss,frontAngle,30,Math.PI*1.5);
 const nominalPools=Array.from({length:4},(_,i)=>[{p:route(0,i),n:i},{p:route(1,i),n:i}]).flat();
 const segmentDistance=(p,a,b)=>{
  const v=b.map((x,i)=>x-a[i]),w=p.map((x,i)=>x-a[i]),t=Math.max(0,Math.min(1,(v[0]*w[0]+v[1]*w[1])/(v[0]**2+v[1]**2)));
  return dist(p,a.map((x,i)=>x+v[i]*t));
 };
 function iceChord(pools){
  let best=null,score=-Infinity;
  for(let off=-10;off<=10;off+=.5)for(let shift=-3.5;shift<=3.5;shift+=.5){
   const lateral=polar(white+90,off),back=add(polar(white,16+shift),lateral),front=add(polar(white,-16+shift),lateral);
   if(Math.hypot(...back)>19.8||Math.hypot(...front)>19.8)continue;
   if(hit(firstH,stillness?back:front)||hit(secondH,stillness?front:back))continue;
   const clear=Math.min(...pools.map(o=>segmentDistance(o.p,back,front)));
   if(clear<=6.05)continue;
   // prefer the original central chord if safe, small lateral adjustment otherwise
   const merit=Math.min(clear,7)-.035*(Math.abs(off)+Math.abs(shift));
   if(merit>score){score=merit;best={back,front}}
  }
  return best;
 }
 const nominalChord=iceChord(nominalPools.filter(o=>o.n>0));
 if(!nominalChord)throw new Error('DD nominal puddles blocked both ice sides');
 const chord=mem=>mem.ddIceChord||nominalChord;
 const side=(c,n)=>((n===0)===stillness?c.back:c.front);
 const gatherFor=c=>groupAt(...start.map((a,i)=>dist(route(i,3),c.back)<dist(route(i,3),c.front)?c.back:c.front));
 const gatherSide=gatherFor(nominalChord);
 // Choose a new legal chord after real heater locations are recorded, so an
 // unconventional puddle placement changes both teammates and hint endpoints.
 const dynamicChord=mem=>{
   if(!mem.ddIceChord){mem.ddIceChord=iceChord(puddleHistory(mem).filter(o=>o.n>0))||nominalChord;}
   return mem.ddIceChord;
 };
 const gazePt=polar(gaze,20);
 const gazeFacing=byRole(k=>angle(gatherSide[k],...gazePt));
 const away=(pos,mem)=>roles.filter(k=>Math.abs(delta(mem.facing?.[k]??0,angle(gazePt,...pos[k])))<Math.PI/2).map(k=>fail(k,'面向閃光護甲的外周巫女'));
 const poolSnapshot=(pos,mem,skipFirst=false)=>puddleHistory(mem).filter(o=>!skipFirst||o.n>0).flatMap(o=>roleHaz(pos,mem,circle(o.p,6),roles,'站在罪神聖地板上'));
 steps.push(step('閃光護甲・背對視線',5.8,gatherSide,{boss,bossHeading:frontAngle,props:[prop(gazePt,'視線','#e1c2ef',1.2)],persistentAt:ddPoolDraw,
 targetAt:(k,t,pos,mem)=>gatherFor(dynamicChord(mem))[k],facing:gazeFacing,
 custom:(pos,mem)=>[...away(pos,mem),...poolSnapshot(pos,mem,true)],effects:(pos,mem)=>{mem.ddPools=puddleHistory(mem).filter(o=>o.n>0)},cue:'視線判定前尚可步行調整，背向外周視線；判定時地面結冰，首波地板消退'}));
 const iceStep=(n,h,sec)=>step((stillness?'靜寂':'閒寂')+'的雙劍技・第'+(n===0?'一':'二')+'擊',sec,all(side(nominalChord,n)),{
    boss,bossRadius:3.5,bossHeading:frontAngle,slideDistance:32,slideNeeded:(k,pos)=>hit(h,pos),
    targetAt:(k,t,pos,mem)=>side(chord(mem),n),persistentAt:ddPoolDraw,hazards:[h],tickCheck:livePools,
    custom:(pos,mem)=>poolSnapshot(pos,mem),...(n===1?{effects:(pos,mem)=>{mem.ddPools=[];delete mem.ddIceChord}}:{}),
    cue:n===0?'冰滑固定32y；靜寂先背、閒寂先正面。安全側勿按移動鍵；地板仍持續傷害':'第一擊判定後反方向滑過場地；滑行路線也不能穿過地板'
 });
 // At the gaze snapshot Thin Ice begins. Hino prepositions everyone to
 // the front before the first cleave is read, requiring an initial slide for
 // those behind the Reflection. Players already on the front side wait.
 steps.push(step('薄冰・滑到白琳正面準備',3.2,all(nominalChord.front),{
    boss,bossRadius:3.5,bossHeading:frontAngle,slideDistance:32,slideNeeded:(k,pos)=>hit(cone(boss,backAngle,30,Math.PI/2),pos),
    targetAt:(k,t,pos,mem)=>chord(mem).front,persistentAt:ddPoolDraw,tickCheck:livePools,
    custom:(pos,mem)=>poolSnapshot(pos,mem),
    cue:'視線已判定，薄冰啟動：在白琳背後者滑向正面，原本在正面者等讀條；不再普通步行'
 }));
 steps.push(iceStep(0,firstH,5.2),iceStep(1,secondH,4.3));
 return ['鑽石星塵・冰柱、擊退、罪神聖、雙劍技',...steps];
}
function mirrors(p){
 const {blue,reds,banish1,hallowed,supportBanish1}=p,bluePt=polar(blue,20),bossAngle=norm(blue+180),boss=polar(bossAngle,16);
 const redM=reds.slice().sort((a,b)=>diff(a,bossAngle)-diff(b,bossAngle)||norm(a-bossAngle)-norm(b-bossAngle))[0];
 const redR=reds.find(d=>d!==redM),redMPt=polar(redM,20),redRPt=polar(redR,20);
 const first=merge(Object.fromEntries([['MT',-90],['D1',-33],['D2',33],['ST',90]].map(([k,d])=>[k,add(boss,polar(bossAngle+d,3.6))])),
  Object.fromEntries([['H1',98],['D3',135],['D4',-135],['H2',-98]].map(([k,d])=>[k,add(bluePt,polar(blue+d,3.8))])));
 const mOtherCW=norm(redR-redM)===90;
 const second=merge(Object.fromEntries([['MT',-98],['ST',98],['D1',mOtherCW?-135:180],['D2',mOtherCW?180:135]].map(([k,d])=>[k,add(redMPt,polar(redM+d,3.75))])),
  Object.fromEntries([['H1',98],['H2',-98],['D3',mOtherCW?135:180],['D4',mOtherCW?180:-135]].map(([k,d])=>[k,add(redRPt,polar(redR+d,3.75))])));
 // Tank/healer lateral handedness at red sources is screen-facing-inward;
 // reverse H1/H2 if needed to keep corresponding D3/D4 pair local.
 // A spread/stack is resolved geometrically, not by exact preposition.
 const mSide=redM,rSide=redR;
 const pcenter=([k,d],r,side)=>[k,polar(side+d,r)];
 const firstPairs=[['D1',['MT','D1']],['D2',['ST','D2']],['D3',['H1','D3']],['D4',['H2','D4']]];
 const actualFirstPairs=firstPairs.map(([k,rs])=>[supportBanish1?rs[0]:k,rs]);
 const bp=banish1?merge(Object.fromEntries([['MT',-22],['D1',-22],['ST',22],['D2',22]].map(v=>pcenter(v,17,mSide))),Object.fromEntries([['H1',-35],['D3',-35],['H2',35],['D4',35]].map(v=>pcenter(v,9,rSide)))):merge(Object.fromEntries([['MT',-43],['ST',43],['D1',-15],['D2',15]].map(v=>pcenter(v,17,mSide))),Object.fromEntries([['H1',-60],['H2',60],['D3',-20],['D4',20]].map(v=>pcenter(v,8,rSide))));
 const props=reds.map(d=>prop(polar(d,19.6),'紅鏡','#ea8b90',1));
 const initial=all([0,5]);
 const ray=(pos,mem)=>{const h=lane(pos[hallowed],[0,0],direction(pos[hallowed]),6);show(mem,{...h,positive:true});return roles.filter(k=>!hit(h,pos[k])).map(k=>fail(k,'未在神聖射線同一直線分攤'))};
 // Each source chooses its four nearest players, independently of Hino's
 // preferred groups. Real double-targeting or collateral cones fail; moving
 // to a physically viable alternative source is only strategy advice.
 const mirrorChoices=(pos,centers)=>centers.map(([pt,expected])=>({pt,expected,chosen:nearest(pos,pt,4)}));
 const cast=(pos,mem,centers)=>{
  const sources=mirrorChoices(pos,centers),bad=[];
  for(const {pt,chosen} of sources){
   bad.push(...roleHaz(pos,mem,donut(pt,20,4),roles,'被鏡子月環擊中'));
   for(const k of chosen){const h=cone(pt,angle(pos[k],...pt),60,Math.PI/6);bad.push(...roleHaz(pos,mem,h,roles.filter(v=>v!==k),'被其他玩家引導的扇形波及'));}
  }
  for(const k of roles){const count=sources.filter(s=>s.chosen.includes(k)).length;if(count!==1)bad.push(fail(k,count===0?'未引導任何鏡子扇形':'同時被兩個鏡子扇形點名'));}
  return bad;
 };
 const mirrorAdvice=(pos,centers)=>mirrorChoices(pos,centers).flatMap(({expected,chosen})=>chosen.filter(k=>!expected.includes(k)).map(k=>fail(k,'扇形引導成功，但不是日野指定鏡子組')));
 return ['鏡中奇遇・雙鏡／紅鏡、強放逐',step('神聖射線・八人直線分攤',5,initial,{initial,custom:ray,marks:[hallowed],cue:'隨機點名直線全隊共同分攤'}),
 step('藍鏡出現・坦克拖王至對面',8,first,{boss:[0,0],bossTo:boss,props:[prop(bluePt,'藍鏡','#84cfff'),...props],cue:'近戰與坦克在王側、補師遠程在藍鏡旁'}),
 step('王與藍鏡・鐮形迴旋踢、八扇',5,first,{boss,props:[prop(bluePt,'藍鏡','#84cfff'),...props],advice:pos=>mirrorAdvice(pos,[[boss,melee],[bluePt,ranged]]),custom:(pos,mem)=>cast(pos,mem,[[boss,melee],[bluePt,ranged]]),cue:'雙月環，各四名最近玩家扇形'}),
 step('紅鏡・連鎖反射：鐮形迴旋踢、八扇',8,second,{boss:boss,bossTo:polar(redM,16),props,advice:pos=>mirrorAdvice(pos,[[redMPt,melee],[redRPt,ranged]]),custom:(pos,mem)=>cast(pos,mem,[[redMPt,melee],[redRPt,ranged]]),cue:'近戰就近紅鏡，等距順時；遠程另一紅鏡，避免兩鏡扇形重疊'}),
 step(banish1?'強放逐 1・大球（雙人）':'強放逐 1・四小球（散開）',6,bp,{boss:polar(redM,16),props:[prop(polar(redM,16),banish1?'1大球':'4小球','#ffdf6a')],advice:pos=>banish1?adviseStacks(pos,actualFirstPairs):[],custom:(pos,mem)=>banish1?checkStacks(pos,mem,actualFirstPairs):circlesOn(pos,mem,roles,5,'被強放逐個人圓波及'),cue:banish1?'MT/D1・ST/D2・H1/D3・H2/D4':'八人各自散開，每人皆有個人圓'})];
}
function light(p){
 const {lrMarkers:marks,ass,cycle,weights,stacks,banish2,burst,supportBanish2}=p;
 const towerDirs=[0,60,120,180,240,300],towers=towerDirs.map(d=>polar(d,16)),tethered=cycle;
 const links=cycle.map((k,i)=>[k,cycle[(i+1)%6],'#ffd36c']);
 const nearTor=byRole(k=>marks.includes(k)?polar(k===marks[0]?45:225,5):polar(ass.tower[k],18.2));
 const lineUp=byRole(k=>polar([292.5,337.5,22.5,67.5,247.5,202.5,157.5,112.5][priority.indexOf(k)],8));
 const baitPoint=(k,n)=>polar((k===marks[0]?45:225)+[0,0,45,90,135][n],[3.5,10,10,10,10][n]);
 const dropTargets=n=>byRole(k=>marks.includes(k)?baitPoint(k,n):n<3?nearTor[k]:polar([0,60,300].includes(ass.tower[k])?0:180,18.2));
 const low=roles.filter(k=>stacks[k]+Number(tethered.includes(k))===1);
 const canStack=(k,n)=>stacks[k]+Number(tethered.includes(k)&&n>=3)+Number(n>=6);
 const stacksAt=(n)=>byRole(k=>(marks.includes(k)?'放圈點名':'連線')+(weights.includes(k)?'｜光爆大球':'')+'｜過量光 '+canStack(k,n));
 // Fresh baits resolve as radial snapshots, then persist as lethal Bleed
 // voidzones. No measured spawn delay is available, so allow a transparent
 // 1s practice grace after the last drop (6y at normal movement speed).
 // Older pools activate immediately; the first pair expires on Orbs 1
 // and the others conservatively persist through Orbs 2.
 const activeLightPools=(mem,n,t)=>(mem.lrPools||[]).filter(o=>o.n<n-1||t>=1);
 const poolDraw=(mem,n,t)=>(mem.lrPools||[]).map(o=>circle(o.p,6,{color:o.n<n-1||t>=1?'#edbf4e70':'#edbf4e25'}));
 const poolTick=(pos,mem,n,t)=>roles.filter(k=>activeLightPools(mem,n,t).some(o=>dist(pos[k],o.p)<=6)).map(k=>fail(k,'經過光流侵蝕的持續傷害地板'));
 const poolResolve=(pos,mem,n,t)=>activeLightPools(mem,n,t).flatMap(o=>roleHaz(pos,mem,circle(o.p,6),roles,'被仍存續的光流地板波及'));
 const props=towers.map(t=>towerProp(t));
 const tetherCheck=(pos)=>links.flatMap(([a,b])=>dist(pos[a],pos[b])<25?[fail(a,'光之束縛連線過短'),fail(b,'光之束縛連線過短')]:[]);
 const firstWave=towerDirs.filter(d=>((d/60)%2===0)===burst),secondWave=towerDirs.filter(d=>!firstWave.includes(d)),orbHaz=ds=>ds.map(d=>circle(polar(d,16),11,{show:true,message:'爆炸光球範圍命中'}));
 // Team side by soaked tower, not initial role. Puddle NE comes to south, SW north.
 const north=roles.filter(k=>marks.includes(k)?k===marks[1]:[0,60,300].includes(ass.tower[k]));
 const south=roles.filter(k=>!north.includes(k));
 const stackGroups=[north,south];
 const camps=burst?[40,200]:[20,220]; // tide safe side varies with which alternating triangle explodes first
 const safe1=byRole(k=>polar(north.includes(k)?camps[0]:camps[1],18.6));
 const nextCamps=burst?[0,240]:[60,180];
 const safe2=byRole(k=>polar(north.includes(k)?nextCamps[0]:nextCamps[1],18.6));
 const centre=byRole(k=>low.includes(k)?[0,0]:polar(clocks.indexOf(k)*45,8));
 const finalPairs=[['D3',['MT','D3']],['D4',['H2','D4']],['D1',['H1','D1']],['D2',['ST','D2']]];
 const actualFinalPairs=finalPairs.map(([k,rs])=>[supportBanish2?rs[0]:k,rs]);
 const pairs2={MT:315,D3:315,H2:45,D4:45,H1:225,D1:225,ST:135,D2:135};
 const final=banish2?byRole(k=>polar(pairs2[k],11)):byClock(12);
 const run=[step('光之失控・兩個放圈、六人連線',6,lineUp,{initial:lineUp,marks,status:stacksAt(0),links,cue:'北 H1/H2/MT/ST、南 D1/D2/D3/D4 左到右排；先辨別點名與連線'}),
 step('人數調整與六塔出現',5,nearTor,{props,status:stacksAt(0),marks,links,cue:'3:3；偏北 ST／偏南 D4；②⑤、④⑥對調；放圈優先 H1→D4'})];
 for(let n=0;n<5;n++){
  const targets=dropTargets(n);
  run.push(step('光流侵蝕・第 '+(n+1)+' 圈'+(n===2?' ＋ 六塔':''),n<3?2.5:3.9,targets,{
   marks,links,status:stacksAt(n),targetAt:(k,t)=>{
    if(marks.includes(k)&&n>=2)return pathAt(dropTargets(n-1)[k],targets[k],Math.min(1,t/1.1),10);
    if(!marks.includes(k)&&n===3)return pathAt(nearTor[k],targets[k],Math.min(1,t/3.7),18.2);
    return targets[k];
   },tickCheck:(pos,mem,t)=>[...poolTick(pos,mem,n,t),...(n>=3?tetherCheck(pos):[])],
   persistentAt:(mem,s,t)=>poolDraw(mem,n,t),props:n<=2?props:[],
   advice:n===2?pos=>towers.flatMap((t,i)=>{const occ=roles.filter(k=>dist(pos[k],t)<=4),expected=tethered.find(k=>ass.tower[k]===towerDirs[i]);return occ.length===1&&tethered.includes(occ[0])&&occ[0]!==expected?[fail(occ[0],'塔已踩好，但不是日野指定塔位')]:[]}):undefined,
   custom:(pos,mem)=>{
    const bad=[...circlesOn(pos,mem,marks,6,'被放圈玩家的光流侵蝕波及')];
    bad.push(...poolResolve(pos,mem,n,1));
    if(n===2)for(const [i,t] of towers.entries()){
      const occ=roles.filter(k=>dist(pos[k],t)<=4),expected=tethered.find(k=>ass.tower[k]===towerDirs[i]);show(mem,circle(t,4,{positive:true}));
      if(occ.length!==1||!tethered.includes(occ[0]))bad.push(fail(expected,'塔需單一未點名放圈的連線者'),...occ.filter(k=>!tethered.includes(k)||occ.length!==1).map(k=>fail(k,'六塔人數或資格不符')));
    }
    if(n>=2)bad.push(...tetherCheck(pos));return bad;
   },effects:(pos,mem)=>{mem.lrPools=[...(mem.lrPools||[]),...marks.map(k=>({p:[...pos[k]],n,k}))]},
   cue:n<=2?'放圈由內側起順時；連線六塔':n===3?'連線往 A/C 外圈，沿周邊保持距離':'第五圈後兩人各自合流'
  }));
 }
 run.push(step('光爆・兩組四人分攤，第一批光球預告',4.2,safe1,{links,status:stacksAt(5),targetAt:(k,t)=>marks.includes(k)?t<1.3?polar(direction(dropTargets(4)[k]),18.6):pathAt(dropTargets(4)[k],safe1[k],Math.min(1,(t-1.3)/2.4),18.6):pathAt(dropTargets(4)[k],safe1[k],Math.min(1,t/4),18.6),tickCheck:(pos,mem,t)=>[...tetherCheck(pos),...poolTick(pos,mem,5,t)],persistentAt:(mem,s,t)=>poolDraw(mem,5,t),props:firstWave.map(d=>prop(polar(d,16),'先爆光球','#e3e5fa')),advice:pos=>adviseStacks(pos,stackGroups.map(g=>[weights.find(k=>g.includes(k)),g]),5),custom:(pos,mem)=>[...checkStacks(pos,mem,stackGroups.map(g=>[weights.find(k=>g.includes(k)),g]),5),...tetherCheck(pos),...poolResolve(pos,mem,5,1)],cue:'先分攤、稍候先爆光球；看三顆三角形預告'}));
 run.push(step('爆炸・第一批三顆',1.8,safe1,{hazards:orbHaz(firstWave),links,status:stacksAt(6),tickCheck:(pos,mem,t)=>[...tetherCheck(pos),...poolTick(pos,mem,6,t)],persistentAt:(mem,s,t)=>poolDraw(mem,6,t),custom:(pos,mem)=>poolResolve(pos,mem,6,1),effects:(pos,mem)=>{mem.lrPools=(mem.lrPools||[]).filter(o=>o.n>0)},cue:'先爆三顆；判定後才移動到已爆區'}));
 run.push(step('爆炸・第二批三顆',3.1,safe2,{hazards:orbHaz(secondWave),status:stacksAt(6),targetAt:(k,t)=>pathAt(safe1[k],safe2[k],Math.min(1,t/2.8),18.6),tickCheck:(pos,mem,t)=>poolTick(pos,mem,7,t),persistentAt:(mem,s,t)=>poolDraw(mem,7,t),custom:(pos,mem)=>poolResolve(pos,mem,7,1),cue:'沿外圍躲第二批，連線解除；準備過量光 2 層進中塔',effects:(pos,mem)=>{mem.lrPools=[]}}));
 run.push(step('侵蝕光・中央四人塔',5.5,centre,{status:stacksAt(6),props:[towerProp([0,0],'4人塔')],custom:(pos,mem)=>{const occ=roles.filter(k=>Math.hypot(...pos[k])<=4);return roles.filter(k=>occ.includes(k)!==low.includes(k)).map(k=>fail(k,'僅過量光 2 層的四人入中塔'));},cue:'只有 2 層四人入塔，3 層者勿入'}));
 run.push(step(banish2?'強放逐 2・大球（X 字組）':'強放逐 2・四小球散開',5.8,final,{props:[prop([0,0],banish2?'1大球':'4小球','#ffde70')],status:byRole(()=> '過量光 3'),advice:pos=>banish2?adviseStacks(pos,actualFinalPairs):[],custom:(pos,mem)=>banish2?checkStacks(pos,mem,actualFinalPairs):circlesOn(pos,mem,roles,5,'被強放逐2圓波及'),cue:banish2?'X字 MT/D3・H2/D4・H1/D1・ST/D2':'八方基本散開'}));
 run.push(step('光之海嘯・八方個人扇形',5,byClock(10),{custom:(pos,mem)=>aimedCones(pos,mem,[0,0],roles,Math.PI/3),status:byRole(()=> '過量光 3 → 4'),cue:'每人一扇，勿重疊；再多一層會滅團'}));
 return ['光之失控・六塔到中央塔',...run];
}
function crystals(){
 const cardinal={MT:0,D2:90,ST:180,D1:270},inter={H2:45,D4:135,H1:225,D3:315};
 const lp=Object.entries(cardinal).map(([k,d])=>[k,polar(d,15)]),dp=Object.entries(inter).map(([k,d])=>[k,polar(d,8)]);
 const props=[...lp.map(([k,q])=>prop(q,'光晶','#f3f5ff',1.1)),...dp.map(([k,q])=>prop(q,'暗晶','#c582f6',1.1)),prop([0,0],'永久冰晶','#bff0fa',2)];
 const initial=byRole(k=>polar(cardinal[k]??inter[k],cardinal[k]!=null?18.7:9));
 const base=(n)=>byRole(k=>cardinal[k]!=null?polar(cardinal[k]+(n%2===0?-10:10),18.6):polar(inter[k],9.8));
 const darkChoices=pos=>dp.map(([expected,q])=>({expected,q,actual:nearest(pos,q,1)[0]}));
 const darkAdvice=pos=>darkChoices(pos).filter(c=>c.actual!==c.expected).map(c=>fail(c.actual,'暗晶扇形安全，但不是日野指定引導者'));
 const checkCones=(pos,mem,lightAlive=true)=>{
  const choices=darkChoices(pos),bad=[];
  for(const {q,actual} of choices){
   const h=cone(q,angle(pos[actual],...q),50,Math.PI/9);
   bad.push(...roleHaz(pos,mem,h,roles.filter(k=>k!==actual),'被暗晶罪大暴雪扇形波及'));
   for(const [,cr] of [...(lightAlive?lp:[]),['中心',[0,0]]])if(hit(h,cr))bad.push(fail(actual,'暗晶扇形打中光晶／永久冰晶'));
  }
  for(const k of roles)if(choices.filter(c=>c.actual===k).length>1)bad.push(fail(k,'同時被多顆暗水晶點名扇形'));
  return bad;
 };
 const activeRayPools=(mem,n,t)=> (mem.crystalRayPools||[]).filter(pool=>pool.n<n-1||t>=.7);
 const rayTick=(pos,mem,n,t)=>roles.filter(k=>activeRayPools(mem,n,t).some(pool=>dist(pos[k],pool.p)<=4)).map(k=>fail(k,'嚴冬射線持續地板內移動／停留'));
 const rayShape=(mem,n,t)=>activeRayPools(mem,n,t).map(pool=>circle(pool.p,4,{color:'#ceeaf58a'}));
 const marksAt=mem=>(mem.crystalBaits||lp.map(([k,q])=>({k,p:q}))).map(({p})=>circle(p,7,{show:true}));
 const status=byRole(k=>cardinal[k]!=null?'光晶近戰：誘導圓與線':'暗晶遠程：外引扇，順時攻光晶');
 // BossMod models radial 10y knockback from arena center. The exact-center direction
 // has not been verified in-game. Retain the existing near-zero practice guard,
 // but report it as model ambiguity rather than an out-of-arena collision.
 const steps=[step('寒波・10y 擊退前靠內',5,byRole(k=>polar(cardinal[k]??inter[k],cardinal[k]!=null?8.7:1)),{initial:all([0,5]),nameLive:'寒波',cueTeachOnly:true,cueLive:'中央向外擊退 10y',cue:'靠內站，中央向外擊退 10y',custom:(pos)=>roles.flatMap(k=>{const r=Math.hypot(...pos[k]);return r+10>20?[fail(k,'寒波擊退會出界')]:r<.01?[fail(k,'寒波：過於接近正中心，模擬器無法可靠判定擊退方向')]:[]}),effects:pos=>{for(const k of roles){let r=Math.hypot(...pos[k]);if(r>0)pos[k]=pos[k].map(v=>v*(r+10)/r)}}}),
 step('八冰晶・分工',4,initial,{props,status,cue:'近戰到光水晶附近，遠程在暗水晶外側；切勿攻擊暗晶'})];
 for(let n=0;n<3;n++){
   const targets=base(n);
   steps.push(step('嚴冬風暴・第 '+(n+1)+' 次圓形引導與罪大暴雪',3,targets,{props,status,advice:pos=>[...darkAdvice(pos),...lp.flatMap(([k,p])=>{const a=nearest(pos,p,1)[0];return a!==k?[fail(a,'光晶圓形安全，但不是日野指定引導者')]:[]})],custom:(pos,mem)=>checkCones(pos,mem),effects:(pos,mem)=>{mem.crystalBaits=lp.map(([k,p])=>({k,p:[...pos[nearest(pos,p,1)[0]]]}));if(n===1)mem.crystalLinks=lp.map(([k,p])=>[p,nearest(pos,p,1)[0]])},cue:'暗晶扇朝外；光晶最近玩家的位置會被鎖定'}));
   const dodge=byRole(k=>cardinal[k]!=null?polar(cardinal[k]+(n%2===0?15:-15),18.6):polar(inter[k],10.5));
   steps.push(step('嚴冬風暴・離開已鎖定圓形',3.3,dodge,{propsAt:mem=>[...props,...marksAt(mem).map(h=>prop([h.x,h.y],'圓','#f2af7955',h.r))],linksAt:mem=>mem.crystalLinks||[],status,custom:(pos,mem)=>marksAt(mem).flatMap(h=>roleHaz(pos,mem,h,roles,'未離開光晶鎖定的嚴冬風暴圓')),cue:'看到圓形後側移躲開，保留安全的回位路線'}));
 }
 const rayPath=n=>byRole(k=>cardinal[k]!=null?polar(cardinal[k]+[-20,0,20][n],18.1):polar(inter[k],10.5));
 for(let n=0;n<3;n++)steps.push(step('嚴冬射線・連線地板 '+(n+1),2.5,rayPath(n),{
   props,persistentAt:(mem,s,t)=>rayShape(mem,n,t),tickCheck:(pos,mem,t)=>rayTick(pos,mem,n,t),
   linksAt:mem=>mem.crystalLinks||[],status,advice:darkAdvice,custom:(pos,mem)=>{
    const targets=(mem.crystalLinks||[]).map(l=>l[1]);const bad=[...checkCones(pos,mem),...circlesOn(pos,mem,targets,4,'被其他嚴冬射線點名波及')];
    for(const pool of activeRayPools(mem,n,2.5))bad.push(...roleHaz(pos,mem,circle(pool.p,4),roles,'站在過去嚴冬射線地板內'));
    return bad;
   },effects:(pos,mem)=>{mem.crystalRayPools=[...(mem.crystalRayPools||[]),...(mem.crystalLinks||[]).map(l=>({p:[...pos[l[1]]],n,k:l[1]}))]},
   cue:'有線者每次移走並保留空地；舊地板持續傷害，暗晶仍要向外引扇'
 }));
 const damage=byRole(k=>cardinal[k]!=null?polar(cardinal[k],7):polar(inter[k],10.5));
 const lastProps=[...dp.map(([k,q])=>prop(q,'暗晶','#c582f6',1.1)),prop([0,0],'永久冰晶','#bff0fa',2)];
 steps.push(step('永久冰晶・近戰 LB3 示意',5,damage,{
 props:lastProps,persistentAt:(mem,s,t)=>rayShape(mem,3,t),tickCheck:(pos,mem,t)=>rayTick(pos,mem,3,t),
 advice:darkAdvice,custom:(pos,mem)=>[...checkCones(pos,mem,false),...rayTick(pos,mem,3,5)],
 cue:'四光晶打掉後集火永久冰晶至50%；暗晶仍引扇，遠程維持外側；實際 DPS、可轉交連線與完整時間未模擬',
 action:{roles:['D1'],label:'近戰 LB3（示意）',key:'Q',require:false}}));
 return ['冰晶階段・圓與扇誘導練習',...steps];
}
export default function build(random){
 const p=p2Patterns(random);
 const open=byClock(7);
 return [
 {id:'p2',title:'P2・濕婆・米特隆',brief:'日野／Lily Doll：冰柱、月環鋼鐵、雙劍冰滑、鏡中奇遇、光之失控。數值取自公開遇敵資料，練習時間有放寬。',sections:[
 ['四劍斬・開場',step('四劍斬・連續兩次物理死刑',7,open,{initial:open,cueTeachOnly:true,cueLive:'當前一仇承受',cue:'當前一仇承受；第一下物理耐性下降可驅散或換坦，常用無敵。此段不計HP。',action:{roles:['MT'],label:'無敵（示意）',require:false,key:'Q'}})],
 dd(p),mirrors(p),light(p),
 ['絕對零度・轉階',step('絕對零度・20% 以下轉階',7,all([0,0]),{initial:byClock(10),cue:'DPS檢查不在位置模擬中；轉場寒波前靠內。'})]]},
 {id:'p25',title:'P2.5・冰晶階段',brief:'日野固定光晶／暗晶分工；移動快照練習，非實際 DPS；嚴冬射線採連線快照和地板留存，未模擬可轉交連線與完整戰鬥時間。',sections:[crystals()]}
 ];
}

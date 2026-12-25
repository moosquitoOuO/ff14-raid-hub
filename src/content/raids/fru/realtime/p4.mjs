import {roles,TH,DPS,groups,polar,rotate,shuffle,byRole,place,circle,donut,rect,cone,near,spread,stack,prop,dist} from './helpers.mjs';
import {hit} from './rules.mjs';
const err=(who,msg)=>({who,msg});
const C=[0,0], crystal=[0,-18.5], frag=prop(crystal,'未來碎片','#a9f1ff',1.15);
const boss=(p,label='米特隆',col='#d8e5fa')=>prop(p,label,col,2);
const cp=p=>byRole(k=>[...p[k]]);
const step=(name,sec,targets,extra={})=>({name,sec,targets,...extra});
const posOf=(arr)=>byRole(k=>arr[roles.indexOf(k)]);
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const norm=a=>{const n=Math.hypot(...a);return n>1e-6?a.map(x=>x/n):[0,0]};
const mul=(a,n)=>a.map(x=>x*n);
const angle=(a,b=C)=>Math.atan2(a[1]-b[1],a[0]-b[0]);
const copy=(p)=>Object.fromEntries(Object.entries(p).map(([k,v])=>[k,[...v]]));
const clear=(owner,p,h,mem,msg='傷害波及未來的碎片')=>{
 mem.resolvedShapes??=[];mem.resolvedShapes.push(h);
 return hit({...h,r:h.r===undefined?undefined:h.r+1.1,inner:h.inner===undefined?undefined:Math.max(0,h.inner-1.1)},crystal)?[err(owner,msg)]:[];
};
const avoid=(p,h,except=[],msg='遭範圍攻擊擊中')=>roles.filter(k=>!except.includes(k)&&hit(h,p[k])).map(k=>err(k,msg));
const sorted=(p,ks=roles)=>[...ks].sort((a,b)=>p.indexOf(a)-p.indexOf(b));
const lineupOrder=['H1','H2','MT','ST','D1','D2','D3','D4'];
const westEast=['H1','MT','ST','D1','D2','D3','D4','H2'];
const basic=posOf([[0,-10],[0,10],[-10,0],[10,0],[-7,7],[7,7],[-7,-7],[7,-7]]);
const conga=byRole(k=>{let i=TH.includes(k)?['H1','H2','MT','ST'].indexOf(k):DPS.indexOf(k);return [(i-1.5)*4,TH.includes(k)?-7:7]});
const nearGroup=(p,center,rs,r)=>rs.filter(k=>dist(p[k],center)>r).map(k=>err(k,'未到分組處理範圍'));
// Source macro: H fixed north; square swap T/2nd D, hourglass T/1st D.
// Label "butterfly" here means vertical sides and crossed diagonals, not top & bottom cross.
export function dragonsongAssignment(t,h,ds,pattern,waterIndex,otherIndex){
 const [d1,d2]=sorted(DPS,ds);
 const n=[h,t], s=[d1,d2], soakers=[h,t,d1,d2];
 let cycle, nw=[...n], sw=[...s];
 if(pattern===0)cycle=[h,d1,t,d2]; // initial butterfly (no H-T / D-D links)
 else if(pattern===1){cycle=[h,t,d2,d1];nw=[h,d2];sw=[d1,t];} // square
 else {cycle=[h,t,d1,d2];nw=[h,d1];sw=[t,d2];} // hourglass
 const links=cycle.map((k,i)=>[k,cycle[(i+1)%4],'#f4e998']);
 const free=roles.filter(k=>!soakers.includes(k)), h2=free.find(k=>k[0]==='H'), t2=free.find(k=>k==='MT'||k==='ST');
 const [fd1,fd2]=sorted(DPS,free.filter(k=>k[0]==='D'));
 const water=[soakers[waterIndex%4],free[otherIndex%4]];
 let bN=[h2,t2],bS=[fd1,fd2];
 // Untethered water carrier switches along same E/W column before cones. Both groups remain 4.
 const northWater=nw.includes(water[0]);const b=water[1];
 const freeWaterNorth=bN.includes(b);
 if(northWater===freeWaterNorth){const col=(freeWaterNorth?bN:bS).indexOf(b), temp=bN[col];bN[col]=bS[col];bS[col]=temp;}
 return {soakers,nw,sw,bN,bS,water,links,pattern};
}
function darklit(random){
 const t=shuffle(['MT','ST'],random)[0],h=shuffle(['H1','H2'],random)[0], ds=shuffle(DPS,random).slice(0,2), pattern=Math.floor(random()*3);
 const a=dragonsongAssignment(t,h,ds,pattern,Math.floor(random()*4),Math.floor(random()*4));
 const {soakers,nw,sw,bN,bS,water,links}=a, status=byRole(k=>(soakers.includes(k)?'束縛・連線':'扇形候選')+(water.includes(k)?'・延遲大水花':''));
 const bait=[...bN,...bS];const towers=[{p:[0,-8],rs:nw},{p:[0,8],rs:sw}];
 const towerPos=Object.fromEntries(towers.flatMap(({rs,p})=>rs.map((k,i)=>[k,[i===0?-1.65:1.65,p[1]*1.2]])));
 const cones=Object.fromEntries(bait.map((k,i)=>[k,[i%2===0?-3.5:3.5,i<2?-2:2]]));
 const assigned={...towerPos,...cones};
 const propT=[frag,boss(C),boss([0,2.3],'暗之巫女','#bca2ef'),...towers.map(({p})=>prop(p,'2人塔','#7ddeae',4))];
 const tetherCheck=(p)=>links.flatMap(([a,b])=>dist(p[a],p[b])<8||dist(p[a],p[b])>26?[err(a,'連線過短／過長'),err(b,'連線過短／過長')]:[]);
 // Tower-side choices are Hino coordination, not an intrinsic role restriction.
 // Mechanically each tower takes two of the four tethered players, and every tethered
 // player must take one tower. All players start with three excess-light stacks:
 // a tower actor hit by a cone, or someone hit by two cones, gets the fifth stack.
 const towerOccupants=p=>towers.map(({p:c,rs})=>({c,rs,occ:roles.filter(k=>dist(p[k],c)<=4)}));
 const towerCheck=(p,mem)=>{
  const errors=tetherCheck(p),occupants=towerOccupants(p);
  for(const {c,occ} of occupants){
   mem.resolvedShapes.push(circle(c,4,{positive:true}));
   if(occ.length!==2)for(const k of occ)errors.push(err(k,'南北每座塔必須恰好兩人'));
   for(const k of occ)if(!soakers.includes(k))errors.push(err(k,'兩人塔只能由光之束縛連線者踩塔'));
  }
  for(const k of soakers)if(occupants.filter(t=>t.occ.includes(k)).length!==1)errors.push(err(k,'連線者必須踩一座兩人塔'));
  const closest=[...roles].sort((x,y)=>dist(p[x],C)-dist(p[y],C)).slice(0,4);
  for(const k of closest){
   const shape=cone(C,angle(p[k]),60,Math.PI/3);mem.resolvedShapes.push(shape);
   for(const r of roles.filter(r=>hit(shape,p[r]))){
    if(r!==k)errors.push(err(r,'被其他人的光之波動扇形掃中'));
    if(occupants.some(t=>t.occ.includes(r)))errors.push(err(r,'踩塔者又受到光之波動，過量光達五層'));
   }
   if([crystal,add(crystal,[1.1,0]),add(crystal,[-1.1,0])].some(q=>hit(shape,q)))errors.push(err(k,'光之波動扇形打到未來的碎片'));
  }
  return errors;
 };
 const towerAdvice=p=>{
  const e=[];
  for(const {rs,occ} of towerOccupants(p))for(const k of occ)if(soakers.includes(k)&&!rs.includes(k))e.push(err(k,'日野連線塔分配有偏差（H 固定北，對組隨線形調整）'));
  return e;
 };
 const spreadPos={...Object.fromEntries(nw.map((k,i)=>[k,[i===0?-3.2:3.2,-8.5]])),...Object.fromEntries(sw.map((k,i)=>[k,[i===0?-3.2:3.2,8.5]])),...Object.fromEntries(bait.map((k,i)=>[k,[i%2===0?-11:11,i<2?-4.1:4.1]]))};
 const target=shuffle(roles,random)[0], wing=random()<.5?-1:1,safe=-wing;
 const north=[...nw,...bN],south=[...sw,...bS], stackPos=place([[north,[safe*9,-7.7]],[south,[safe*9,7.7]]]);
 // Water mechanics count actual players in the two simultaneously resolving 6y stacks.
 // The assigned Hino north/south groups are a coordination rule, not a game-side target filter.
 // Four distinct players per circle, exactly one circle per role, both target actors included.
 const waterOccupants=p=>water.map(k=>({k,shape:circle(p[k],6),occ:roles.filter(x=>dist(p[x],p[k])<=6)}));
 const waterCheck=(p,mem)=>{
  const errors=tetherCheck(p),stacks=waterOccupants(p);
  for(const {k,shape,occ} of stacks){
   mem.resolvedShapes.push({...shape,positive:true});
   if(occ.length!==4)for(const x of occ)errors.push(err(x,'大水花：每個分攤必須有四人'));
   errors.push(...clear(k,p,shape,mem));
  }
  for(const k of roles){
   const count=stacks.filter(s=>s.occ.includes(k)).length;
   if(count!==1)errors.push(err(k,count===0?'大水花：未參與任何分攤':'大水花：同時被兩個分攤波及'));
  }
  return errors;
 };
 const waterAdvice=p=>{
  const out=[];
  for(const {k,occ} of waterOccupants(p)){
   const planned=north.includes(k)?north:south;
   for(const x of occ.filter(x=>!planned.includes(x)))out.push(err(x,'日野扇前調整的南北水花分組有偏差；若實際一人一組各四人則分攤成立'));
   if((north.includes(k)&&p[k][1]>=0)||(south.includes(k)&&p[k][1]<=0))out.push(err(k,'日野建議按扇前調整的南北組分攤'));
  }
  return out;
 };
 // Either tank may perform the same two-hit invulnerability strategy, e.g. ST if MT is PLD.
 // The trainer starts with MT, but actual farthest/nearest ranking selects the physical target.
 const danceTank='MT',far=[-safe*18,0],tanks=['MT','ST'];
 const danceFor=k=>place([[roles.filter(r=>r!==k),[safe*3,2]],[[k],far]]);
 const dance=danceFor(danceTank);
 const danceTarget=(k,t,p,mem,first)=>{
  if(first&&!mem.p4DanceVolunteer&&dist(p.ST,far)<10)mem.p4DanceVolunteer='ST';
  const tank=first?(mem.p4DanceVolunteer||danceTank):(mem.p4DanceTank||danceTank);
  return danceFor(tank)[k];
 };
 const danceCheck=(p,mem,first)=>{
  const source=first?C:(mem.p4DanceAt||far),choice=[...roles].sort((x,y)=>(first?-1:1)*(dist(p[x],source)-dist(p[y],source)))[0];
  const shape=circle(p[choice],8);const e=avoid(p,shape,[choice],'真夜舞蹈波及人群');e.push(...clear(choice,p,shape,mem));
  if(!tanks.includes(choice))e.push(err(choice,'真夜舞蹈死刑需由坦克承受'));
  if(first){
   const q=mem.action?.[choice];mem.p4DanceTank=choice;mem.p4DanceAt=[...p[choice]];
   mem.p4DanceImmune=tanks.includes(choice)&&Number.isFinite(q)&&q>=2-1e-5&&q<=5+1e-5;
   if(!mem.p4DanceImmune)e.push(err(choice,'未於正確時間使用 坦克無敵'));
  }else if(choice!==mem.p4DanceTank||!mem.p4DanceImmune)e.push(err(choice,'第二下真夜舞蹈應由仍在無敵時間的坦克承受'));
  return e;
 };
 const raw=[
  step('光與暗的龍詩・線與水花',6,conga,{initial:conga,props:[frag,boss(C),boss([0,2.3],'暗之巫女','#bca2ef')],status,marks:water,links,cue:'北坦補、南輸出列隊。看光之束縛形狀及兩個大水花標記。',effects(p,mem){mem.p4Darklit=a;}}),
  step('兩人塔・光之波動',8,assigned,{props:propT,status,marks:water,links,cue:'H固定北；四角換 T 與右側連線D，沙漏換 T 與左側連線D；水花同側則扇形者先換。',tickCheck(p,mem,t){return t>=3?tetherCheck(p):[]},custom:towerCheck,advice:towerAdvice}),
  step('碎靈一擊',4,spreadPos,{props:propT.slice(0,3),status,marks:water,links,cue:'全員沿東西方向拉開，塔組不可過度往中間移動。',tickCheck:p=>tetherCheck(p),custom(p,mem){const sh=circle(p[target],5);return [...tetherCheck(p),...avoid(p,sh,[target],'碎靈一擊波及其他人'),...clear(target,p,sh,mem)];}}),
  step('黑暗大水花・神聖之翼',5,stackPos,{props:propT.slice(0,3).map((p,i)=>i===1?{...p,wingGlow:wing}:p),status,marks:water,links,cueTeachOnly:true,cue:(wing<0?'西':'東')+'翼發光！到相反安全半場，南北各四人。',hazards:[rect([wing*10,0],0,20,40,{teachPauseOnly:true,message:'被神聖之翼半場攻擊擊中'})],tickCheck:p=>tetherCheck(p),custom:waterCheck,advice:waterAdvice}),
  step('真夜舞蹈一・最遠坦',5,dance,{props:[frag,boss(C,'暗之巫女','#bca2ef')],cue:'預設 MT 無敵引導兩次；ST 也可擔任，實際由最遠坦克開 Q。其他人遠離落點。',action:{roles:tanks,key:'Q',label:'坦克無敵（實際承傷坦）',require:false,window:3},targetAt(k,t,p,mem){return danceTarget(k,t,p,mem,true);},custom(p,mem){return danceCheck(p,mem,true);},advice(p,mem){return mem.p4DanceTank==='ST'?[err('ST','以 ST 代替預設 MT 的無敵引導（合法替代）')]:[];}}),
  step('真夜舞蹈二・最近坦',3.4,dance,{props:[frag,boss(far,'暗之巫女','#bca2ef')],propsAt(mem){return [frag,boss(mem.p4DanceAt||far,'暗之巫女','#bca2ef')];},cue:'同一無敵坦保持最近，其餘七人離開。',targetAt(k,t,p,mem){return danceTarget(k,t,p,mem,false);},custom(p,mem){return danceCheck(p,mem,false);}})
 ];
 return raw;
}
function akh(round){
 const solo=round===1?'MT':'ST',main=round===1?'ST':'MT',soloPos=round===1?[-9,0]:[9,0],seven=roles.filter(k=>k!==solo);
 const p=place([[seven,[0,0]],[[solo],soloPos]]);
 const props=[frag,boss([-3,0]),boss([3,0],'暗之巫女','#bca2ef')];
 const both=(p,mem)=>{
  const errors=[];for(const [k,rs] of [[solo,[solo]],[main,seven]]){
   const sh=circle(p[k],4);mem.resolvedShapes.push({...sh,positive:true});
   const occ=roles.filter(r=>hit(sh,p[r]));
   if(occ.length!==rs.length||rs.some(r=>!occ.includes(r)))for(const r of new Set([...occ,...rs]))errors.push(err(r,'1:7分組錯誤／兩個多段分攤重疊'));
   errors.push(...clear(k,p,sh,mem));
  }return errors;
 };
 const ss=[step('死亡輪迴 '+round+'・1:7',6,p,{props,cue:solo+' 單吃；'+main+' 與其餘六人中央。無敵無法抵銷此傷害。',action:{roles:[solo],key:'Q',label:'單吃減傷',require:true,window:3},custom:both})];
 for(let i=1;i<4;i++)ss.push(step('死亡輪迴連擊 '+(i+1),1.4,p,{props,cue:'保持原分組，不能交換或重疊。',custom:both}));
 const all=place([[roles,[0,0]]]);ss.push(step('無盡頓悟・全員分攤',5,all,{props,cue:'團隊八人集合。實戰須把雙王血量差控制在5個百分點內（此練習不模擬輸出）。',checks:[stack(roles,4,'MT')],custom(p,mem){return clear('MT',p,circle(p.MT,4),mem);}}));return ss;
}

export function crystalAssignment(random){
 const perm=shuffle(roles,random), ice=sorted(westEast,perm.slice(0,2)),air=sorted(westEast,perm.slice(2,4)),blue=perm.slice(4);
 const [eruption,water,blizzard,holy]=blue;
 const northSide=random()<.5?-1:1, EW=random()<.5?-1:1, NS=random()<.5?-1:1;
 const red=ice.concat(air), mark=shuffle(blue,random);
 const remoteIce=ice[northSide<0?1:0], nearIce=ice[northSide<0?0:1];
 const partyAir=air[northSide<0?1:0], loneAir=air[northSide<0?0:1];
 const type=byRole(k=>ice.includes(k)?'紅冰':air.includes(k)?'紅風':k===eruption?'藍暗炎':k===water?'藍大水花':k===blizzard?'藍冰':'藍神聖');
 return {ice,air,blue,eruption,water,blizzard,holy,northSide,EW,NS,red,mark,remoteIce,nearIce,partyAir,loneAir,type};
}
const ctCircle=(deg)=>polar(deg,10.5);
const ctFast=n=>[ctCircle(-n*60),ctCircle(180-n*60)];
const ctSlow=n=>[ctCircle(n*60),ctCircle(180+n*60)];
const ctYellow=[[0,-10.5],[0,10.5]];
const ctProp=(c,str,col)=>prop(c,str,col,1.25);
const timerProps=(n,remain)=>[...(remain.includes('yellow')?ctYellow.map(c=>ctProp(c,'黃','#ffdc69')):[]),...(remain.includes('fast')?ctFast(n).map(c=>ctProp(c,'無','#abb0b9')):[]),...(remain.includes('slow')?ctSlow(n).map(c=>ctProp(c,'紫','#e698f9')):[])];
const timerLinks=(n,remain)=>[...(remain.includes('yellow')?ctYellow.map(c=>[C,c,'#ffdc69']):[]),...(remain.includes('slow')?ctSlow(n).map(c=>[C,c,'#e698f9']):[])];
const clockHaz=c=>circle(c,12,{show:true,message:'被巨漩渦砂漏爆炸命中'});
const ctMarkPoints=[[13,0],[9,9],[-9,9],[-13,0]];
const wave=(axis,side,i)=>{
 const loc=side*(15-10*i);return axis==='x'?rect([loc,0],0,10,40,{show:true,message:'踩中東西光之巨浪'}):rect([0,loc],0,40,10,{show:true,message:'踩中南北光之巨浪'});
};
function crystallize(random){
 const a=crystalAssignment(random),{ice,air,blue,eruption,water,blizzard,holy,northSide:n,EW,NS,red,mark,nearIce,remoteIce,partyAir,loneAir,type}=a;
 const southSide=-n;
 const others=[water,blizzard,holy];
 const ctStatus=(stage,mem={})=>byRole(k=>type[k]+(blue.includes(k)?'・attack me '+(mark.indexOf(k)+1):'')+(mem.ctClean?.includes(k)?'・已解':'')+(stage||''));
 const statusBase=ctStatus('');
 const ctCommon=(remain=[])=>({props:[frag,...timerProps(n,remain)],links:timerLinks(n,remain),status:statusBase,statusAt(mem,k){return ctStatus('',mem)[k]}});
 const ward=place([[roles,C]]);
 const pre=byRole(k=>ice.includes(k)?[(ice.indexOf(k)===0?-1:1)*13,0]:air.includes(k)?polar((air.indexOf(k)===0?-1:1)*140,19):k===eruption?polar(n*38,19):polar(southSide*140,18.3));
 // Blue 3 & red flow carrier stand in south purple diagonal, then move slightly along line.
 const windP=polar(southSide*150,19);
 const loneP=[n*8.2,17.3];
 const northP=polar(n*38,19);
 const blueKB=byRole(k=>pre[k]);
 const dir=norm(sub(northP,windP));
 others.forEach((k,i)=>{const off=mul([-dir[1],dir[0]],(i-1)*.08);blueKB[k]=add(windP,add(mul(dir,1.9),off));});
 blueKB[partyAir]=windP;blueKB[loneAir]=loneP;
 const holyP=place([[blue.concat(nearIce),northP],[[remoteIce],[-n*4.3,-18.5]],[[partyAir],[-n*6.5,17]],[[loneAir],[n*3.8,18.0]]]);
 const holyMembers=blue.concat(nearIce);
 const minimumStack=(p,mem,k,min,label)=>{const h=circle(p[k],6),occ=roles.filter(r=>hit(h,p[r]));mem.resolvedShapes.push({...h,positive:true});return [...(occ.length<min?[err(k,label+'需要至少 '+min+' 人（實際 '+occ.length+' 人）')]:[]),...clear(k,p,h,mem)];};
 const stackAdvice=(p,k,members,label)=>members.filter(r=>dist(p[r],p[k])>6).map(r=>err(r,'日野 '+label+' 的分攤人員有偏差；實際人數足夠仍成立'));
 // Living head follows the circular 13y ring, each side twice. Contact radius and path subdivisions are approximations;
 // actual hazard radius 12; puddles are single-use. Red ice head collision before 17s, red wind after second clock.
 function headStage(base,specs,required=true){
  const {sec}=base;
  const point=(x,t)=>{const f=Math.max(0,Math.min(1,t/sec));return x.from.map((v,i)=>v+(x.to[i]-v)*f)};
  const active=x=>x.id;
  const oldTick=base.tickCheck,oldCustom=base.custom,oldEffects=base.effects,oldAdvice=base.advice;
  function process(p,mem,t){
   mem.ctPops??={};mem.ctClean??=[];mem.ctPopErrors??={};mem.ctPuddle??={};mem.ctHeadTime=t;const errors=[];
   for(const x of specs){
    if(mem.ctPops[active(x)])continue;
    const at=point(x,t), touches=red.filter(k=>!mem.ctClean.includes(k)&&dist(p[k],at)<1.3);
    const touch=touches.sort((k,l)=>dist(p[k],at)-dist(p[l],at))[0];
    if(touch){
     // Any still-red player can dissolve this physical dragon head. Declared west/east
     // order is strategy only; a blue or already-cleansed actor cannot consume its charge.
     if(touch!==x.role){mem.ctHeadAdvice??={};(mem.ctHeadAdvice[base.name]??=[]).push(err(touch,'日野紅色龍頭優先度／路線有偏差，請確認隊友仍能解除'));}
     const h=circle(at,12);
     errors.push(...avoid(p,h,[touch],'被龍頭12米爆炸波及'));
     if(hit(circle(at,13.1),crystal))errors.push(err(touch,'龍頭爆炸擊中未來的碎片'));
     mem.ctClean.push(touch);mem.ctPops[active(x)]={at:[...at],who:touch,stage:base.name,t};mem.ctPuddle[x.mark]=[...at];
     mem.ctPopErrors[x.id]=errors.slice();
    }
   }return errors;
  }
  return {...base,headSpecs:specs,propsAt(mem){let t=mem.ctHeadTime??0;if(t>sec)t=0;return [...(base.props||[]),...specs.filter(x=>!mem.ctPops?.[x.id]).map(x=>{const p=point(x,t);return prop(p,'龍頭','#b4b7ea',1.3)}),...Object.entries(mem.ctPuddle||{}).map(([num,p])=>prop(p,'白'+num,'#b2e6de',1.15)),...Object.values(mem.ctPops||{}).filter(x=>x.stage===base.name&&t-x.t>=0&&t-x.t<.65).map(x=>prop(x.at,'龍頭爆炸','#e7807c',12))]},tickCheck(p,mem,t,s){return [...process(p,mem,t),...(oldTick?.(p,mem,t,s)||[])]},custom(p,mem,s){process(p,mem,sec);return [...specs.flatMap(x=>!mem.ctPops?.[x.id]?(required?[err(x.role,'未在期限內接觸龍頭')]:[]) :mem.ctPopErrors?.[x.id]||[]),...(oldCustom?.(p,mem,s)||[])]},advice(p,mem,s){return [...(mem.ctHeadAdvice?.[base.name]||[]),...(oldAdvice?.(p,mem,s)||[])]},effects(p,mem,s){mem.ctHeadTime=0;oldEffects?.(p,mem,s)}};
 }
 const iceHeads=ice.map((k,i)=>({role:k,id:'ice'+i,mark:i===0?4:1,from:[(i===0?-1:1)*11.8,-4.8],to:[(i===0?-1:1)*13,1]}));
 const airHeads=air.map((k,i)=>({role:k,id:'wind'+i,mark:i===0?3:2,from:[(i===0?-1:1)*12,5.2],to:[(i===0?-1:1)*8.8,9.5]}));
 const ctStart=step('時間結晶・分配 debuff',9,pre,{...ctCommon(['yellow','fast','slow']),initial:ward,cue:'紅冰紅風以西→東優先度分配；藍暗炎找北紫線，其他三藍找南紫線。'});
 const waterStep=step('黃線砂漏・黑暗大水花',3,pre,{...ctCommon(['yellow','fast','slow']),hazards:ctYellow.map(clockHaz),custom(p,mem){return minimumStack(p,mem,water,4,'黑暗大水花');},advice(p){return stackAdvice(p,water,[partyAir,...others],'南方水花');},cue:'南北黃時計先炸；三藍與同側紅風四人分攤。'});
 const iceStep=headStage(step('紅冰接龍頭・紅風準備',3,blueKB,{...ctCommon(['fast','slow']),cue:'黃時計炸完才移動。紅冰等東西龍頭；風組在南方往對面準備擊退。'}),iceHeads);
 const iceWind=step('黑暗大暴雪・黑暗大勁風・暗炎噴發',1.8,blueKB,{...ctCommon(['fast','slow']),cue:'紅冰勿過早疾跑；風組讓三藍由南紫線吹至北紫線；紅冰爆走側準備北逃。',
  custom(p,mem){
   const e=[];const kb={};mem.ctWindAdvice=[];
   for(const k of [...ice,blizzard]){
    const h=donut(p[k],12,3);mem.resolvedShapes.push(h);e.push(...avoid(p,h,[k],'黑暗大暴雪甜甜圈波及其他人'));e.push(...clear(k,p,h,mem,'黑暗大暴雪打到碎片'));
   }
   const ep=circle(p[eruption],6);e.push(...avoid(p,ep,[eruption],'暗炎噴發波及隊友'),...clear(eruption,p,ep,mem));
   for(const k of air){const h=circle(p[k],15);e.push(...clear(k,p,h,mem,'黑暗大勁風打到未來的碎片'));for(const r of roles.filter(r=>r!==k&&hit(h,p[r]))){
      if(k!==partyAir||!others.includes(r)) mem.ctWindAdvice.push(err(r,'日野紅風擊退分組有偏差'));
      const v=norm(sub(p[r],p[k])); if(Math.hypot(...v)<.1){e.push(err(r,'貼得太近，擊退方向不可確定'));continue}
      if(kb[r])e.push(err(r,'同時被兩股紅風擊退'));kb[r]=add(p[r],mul(v,30));
   }}
   for(const [k,q] of Object.entries(kb))if(Math.hypot(...q)>20)e.push(err(k,'紅風擊飛落點出場'));
   for(const k of others)if(!kb[k]||dist(kb[k],northP)>8.5)mem.ctWindAdvice.push(err(k,'日野建議借紅風擊退落向北紫集合'));
   mem.ctKB=kb;return e;
  },advice(p,mem){return mem.ctWindAdvice||[]},effects(p,mem){for(const [k,q] of Object.entries(mem.ctKB||{}))p[k]=q;}
 });
 const partyHead=airHeads.find(x=>x.role===partyAir), loneHead=airHeads.find(x=>x.role===loneAir);
 const holyTargets={...holyP,[partyAir]:partyHead.to};
 const holyStep=headStage(step('黑暗神聖・無線砂漏',3.5,holyTargets,{...ctCommon(['fast','slow']),hazards:ctFast(n).map(clockHaz),cue:'五人北紫分攤；非鋼鐵側紅冰向北爆走。同組紅風擊退後立即撞第二隻龍頭；單獨紅風等待無線砂漏。',advice(p){return stackAdvice(p,holy,holyMembers,'北方神聖');},custom(p,mem){return [...minimumStack(p,mem,holy,5,'黑暗神聖'),...ice.filter(k=>!mem.ctClean?.includes(k)).map(k=>err(k,'紅冰17秒期限未解除'))];}}),[partyHead],false);
 const airHit=copy(holyP);airHit[loneAir]=loneHead.to;airHit[partyAir]=[-n*5,17.8];
 for(const k of blue.concat(ice))airHit[k]=[0,-16.5];
 const partyHeadLate={...partyHead,from:partyHead.to,to:[Math.sign(partyHead.to[0])*6.8,11.8]};
 const airStep=headStage(step('紅風接龍頭',4,airHit,{...ctCommon(['slow']),cue:'無線時計爆完，尚未解除的紅風迎向龍鼻碰撞；已解除者退南，遠離另一隻龍頭。',targetAt(k,t,p,mem){return k===partyAir&&!mem.ctClean?.includes(k)?partyHeadLate.to:airHit[k];}}),[loneHead,partyHeadLate]);
 // A fresh blue player can cleanse on any available pool. Attack-me numbers coordinate the team;
 // red or already-cleansed players waste a nonrenewable pool, making four separate blue cleanses impossible.
 function bedAssignment(mem){
   mem.ctBedAssigned??=Object.fromEntries(mark.map((k,i)=>[k,i+1]));
   return mem.ctBedAssigned;
 }
 function collect(p,mem,stage){
  const e=[];mem.ctConsumed??={};mem.ctClean??=[];
  const assigned=bedAssignment(mem);
  for(const [num,point] of Object.entries(mem.ctPuddle||{})){
   if(mem.ctConsumed[num]||mem.ctExpired?.[num])continue;const inside=roles.filter(k=>dist(p[k],point)<=1.15).sort((x,y)=>dist(p[x],point)-dist(p[y],point));if(!inside.length)continue;
   const who=inside[0],fresh=blue.includes(who)&&!mem.ctClean.includes(who),wanted=mark[+num-1];
   mem.ctConsumed[num]=who;
   if(!fresh){e.push(err(who,'誤踩白色解除床：未需要解除或已解除，浪費一次解除機會'));continue;}
   mem.ctClean.push(who);
   if(who!==wanted){
      if(mem.ctConcurrentPlans)delete mem.ctConcurrentPlans[who];
      mem.ctPickupAdvice??={};(mem.ctPickupAdvice[stage]??=[]).push(err(who,'日野宏原分配 '+(mark.indexOf(who)+1)+' 號，實際解除 '+num+' 號；隊友需改拿剩餘白床'));
   }
   const previous=assigned[who],other=blue.find(k=>k!==who&&!mem.ctClean.includes(k)&&assigned[k]===+num);
   if(other&&previous!==+num){
      assigned[other]=previous;
      // Re-route the displaced bot from its actual location/time during this same pulse.
      if(mem.ctConcurrentPlans)delete mem.ctConcurrentPlans[other];
   }
   assigned[who]=+num;
  }
  return e;
 }
 const puddleProps=mem=>Object.entries(mem.ctPuddle||{}).filter(([i])=>!mem.ctConsumed?.[i]&&!mem.ctExpired?.[i]).map(([num,p])=>prop(p,'白'+num,'#b2e6de',1.45));
 const pickupStatus=(mem,k)=>ctStatus('',mem)[k]+(blue.includes(k)&&!mem.ctClean?.includes(k)?'・解除床未取得（目前 '+(bedAssignment(mem)[k]||mark.indexOf(k)+1)+' 號'+(mem.ctExpired?.[bedAssignment(mem)[k]]?'已消失':'')+'）':'');
 const rewind=byRole(k=>k==='MT'?[4.5*NS,NS*8]:k==='ST'?[-4.5*NS,NS*8]:[(roles.indexOf(k)%3-1)*.8,NS*6]);
 // Source-relative clock: first EW pulse t=0 (purple resolves with first line per XIVJP); EW pulses t=2.1/4.2/6.3,
 // NS first t=6.4 (0.1s apart, deliberately resolve both geometries together), then 8.5/10.6/12.7.
 // Rewind snapshot t=12.4, before last NS pulse. No artificial turn-by-turn pause.
 const events=[
  {name:'光之巨浪・東西 1 ＋ 紫線砂漏',sec:2.2,time:0,haz:[wave('x',EW,0),...ctSlow(n).map(clockHaz)]},
  {name:'光之巨浪・東西 2',sec:2.1,time:2.1,haz:[wave('x',EW,1)]},
  {name:'光之巨浪・東西 3',sec:2.1,time:4.2,haz:[wave('x',EW,2)]},
  {name:'光之巨浪・東西 4 ＋ 南北 1',sec:2.2,time:6.4,haz:[wave('x',EW,3),wave('y',NS,0)]},
  {name:'光之巨浪・南北 2',sec:2.1,time:8.5,haz:[wave('y',NS,1)],expire:[1,4]},
  {name:'光之巨浪・南北 3',sec:2.1,time:10.6,haz:[wave('y',NS,2)]},
  {name:'回返・Y字記錄',sec:1.8,time:12.4,haz:[],record:true},
  {name:'光之巨浪・南北 4',sec:.3,time:12.7,haz:[wave('y',NS,3)]},
 ];
 // Plan reachable snapshot nodes, not independently chosen safe spots. Preserve actual pickups,
 // gate each edge by NPC speed and reject crossing any other unconsumed white bed.
 const grid=Array.from({length:19},(_,i)=>2*i-18).flatMap(x=>Array.from({length:19},(_,j)=>2*j-18).map(y=>[x,y])).filter(p=>Math.hypot(...p)<19.6);
 const segDist=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy;const f=d?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/d)):0;return Math.hypot(p[0]-a[0]-f*dx,p[1]-a[1]-f*dy)};
 const safe=(p,haz)=>Math.hypot(...p)<19.8&&!haz.some(h=>hit(h,p));
 function planRole(k,start,mem,from=0,elapsed=0){
   const number=bedAssignment(mem)[k], idx=number?number-1:-1, own=idx>=0?(mem.ctPuddle?.[idx+1]||ctMarkPoints[idx]):null;
   const obstacles=Object.entries(mem.ctPuddle||{}).filter(([num])=>+num!==idx+1&&!mem.ctConsumed?.[num]&&!mem.ctExpired?.[num]).map(([num,p])=>({num:+num,p}));
   let beam=[{p:[...start],picked:!own||mem.ctClean?.includes(k),path:[],cost:0}];
   for(let i=from;i<events.length;i++){
    const e=events[i],activeObstacles=obstacles.filter(q=>i<=4||![1,4].includes(q.num)).map(q=>q.p),points=i===0?[[0,air.includes(k)?16.5:-16.5]]:e.record||i===events.length-1?[rewind[k]]:[...grid,rewind[k],...(own?[own]:[]),start];
    const candidates=points.filter(p=>safe(p,e.haz)&&!activeObstacles.some(q=>dist(q,p)<1.25));
    const best=new Map();
    for(const prev of beam)for(const p of candidates){
       let d=dist(p,prev.p);
       if(d>6.35*Math.max(0,e.sec-(i===from?elapsed:0))+.08||activeObstacles.some(q=>segDist(q,prev.p,p)<1.18))continue;
       const picked=prev.picked||!!own&&!mem.ctExpired?.[number]&&(!(number===1||number===4)||i<=4)&&segDist(own,prev.p,p)<1.05;
       if((e.record||((number===1||number===4)&&i>=4))&&!picked)continue;
       const goal=picked?rewind[k]:own;
       const cost=prev.cost+d*.06;
       const score=cost+dist(p,goal)*.4+dist(p,rewind[k])*.08+(picked?0:4);
       const key=p.join(',')+'|'+picked;
       if(!best.has(key)||best.get(key).score>score)best.set(key,{p,picked,path:[...prev.path,p],cost,score});
    }
    beam=[...best.values()].sort((a,b)=>a.score-b.score).slice(0,100);
    if(!beam.length)return null;
   }
   return [...Array(from),...beam[0].path];
 }
 const waveSteps=events.map((e,i)=>step(e.name,e.sec,byRole(k=>i===0?airHit[k]:rewind[k]),{
   ...ctCommon(i===0?['slow']:[]),hazards:e.haz,ctWaveTime:e.time,
   cue:(i===0?'東西起浪：'+(EW<0?'西':'東')+'。':i>=3?'南北起浪：'+(NS<0?'北':'南')+'。':'')+(e.record?'朝南北波來源記錄 Y 字，四藍需先解除。':'兩方向光浪未必先後獨立，留意這一刻所有範圍。四藍按頭上數字拾取白床。')+(i===3||i===4?' 1、4 號白床須在南北浪第二道結束前拿取。':i===5?' 未使用的 1、4 號白床已消失。':''),
   propsAt(mem,s,t){return [frag,boss([EW*18,0],'東西波源','#c2e5ff'),...(i>2||i===2&&t>=1.3?[boss([0,NS*18],'南北波源','#c2e5ff')]:[]),...(i===0?timerProps(n,['slow']):[]),...puddleProps(mem)];},
   statusAt:pickupStatus,
   targetAt(k,t,p,mem){
    mem.ctConcurrentPlans??={};
    mem.ctPlanAttempts??={};
    if(!Object.hasOwn(mem.ctConcurrentPlans,k)||(!mem.ctConcurrentPlans[k]&&mem.ctPlanAttempts[k]!==i)){
      mem.ctConcurrentPlans[k]=planRole(k,p[k],mem,i,t);mem.ctPlanAttempts[k]=i;
    }
    return mem.ctConcurrentPlans[k]?.[i]||rewind[k];
   },
   tickCheck(p,mem){return collect(p,mem,e.name)},
   custom(p,mem){return [...collect(p,mem,e.name),...(e.record?returnCheck(p,mem):[])]},
   advice(p,mem){return [...(mem.ctPickupAdvice?.[e.name]||[]),...(e.record?yAdvice(p):[])];},
   effects(p,mem){if(e.expire){mem.ctExpired??={};for(const n of e.expire)if(!mem.ctConsumed?.[n])mem.ctExpired[n]=true;}if(e.record)mem.ctReturn=copy(p)}
 }));
 // Snapshot Y: in the north/south wave frame, tanks on left/right slightly forward;
 // all others inside their x-span, not arbitrarily exact spots. Verify rank and actual predicted landing.
 const spreadAfter=byRole(k=>rotate(basic[k],NS<0?0:180));
 // tanks avoid crystal marker on north and move to exterior left/right of A in rotated frame.
 spreadAfter.MT=[-8*(NS<0?1:-1),NS*15.8];spreadAfter.ST=[8*(NS<0?1:-1),NS*15.8];
 // Spirit Taker separation at selected target, preserve fragment.
 const taker=shuffle(roles,random)[0];
 const finalGather=place([[roles,C]]);
 const yAdvice=p=>{const e=NS*p.MT[0]>NS*p.ST[0]?[]:[err('MT','日野 Y 字：MT 應在相對左前'),err('ST','日野 Y 字：ST 應在相對右前')];
  for(const k of roles.filter(k=>k!=='MT'&&k!=='ST'))if(p[k][0]<=Math.min(p.MT[0],p.ST[0])||p[k][0]>=Math.max(p.MT[0],p.ST[0]))e.push(err(k,'日野 Y 字建議六人在兩坦之間'));return e;};
 const returnCheck=(p,mem)=>{
  const e=[];
  for(const k of roles)if(!mem.ctClean?.includes(k))e.push(err(k,'回返前未解除紅／藍死亡Debuff'));
  const order1=[...roles].sort((x,y)=>EW*(p[y][0]-p[x][0])),order2=[...roles].sort((x,y)=>NS*(p[y][1]-p[x][1]));
  if(!['MT','ST'].includes(order1[0]))e.push(err(order1[0],'東西光翼第一承傷須為坦克'));
  if(!['MT','ST'].includes(order2[0]))e.push(err(order2[0],'南北光翼第一承傷須為坦克'));
  for(const k of roles)if(Math.hypot(...add(p[k],[0,-NS*20]))>20)e.push(err(k,'第二次南北擊退將出場'));
  return e;
 };
 const spreadStep=step('碎靈一擊・減傷與防擊退',6,spreadAfter,{props:[frag,boss(C,'暗之巫女','#bca2ef')],cue:'以南北波起點為北散開；不讓碎靈打到碎片。回返前兩秒全員防擊退（Q）。',action:{roles, key:'Q',label:'防擊退',require:true,window:2},custom(p,mem){const h=circle(p[taker],5);return [...avoid(p,h,[taker],'碎靈一擊波及隊友'),...clear(taker,p,h,mem),...roles.filter(k=>!mem.ctClean?.includes(k)).map(k=>err(k,'未解除即死Debuff'))];},effects(p,mem){mem.ctImmune=Object.fromEntries(roles.map(k=>[k,Number.isFinite(mem.action?.[k])&&mem.action[k]>=4]));for(const k of roles)if(mem.ctReturn?.[k])p[k]=[...mem.ctReturn[k]];}});
 const lockAll=Object.fromEntries(roles.map(k=>[k,0]));
 const wings1=step('神聖之翼一・東西擊退',3,rewind,{props:[frag,boss([EW*18,0],'光翼一','#d4f1f7')],lockAt:lockAll,cue:'暈眩，已回到記錄點；防擊退只抵銷第一下，盾與團減為實戰必要。',custom(p,mem){const e=returnCheck(p,mem);for(const k of roles)if(!mem.ctImmune?.[k])e.push(err(k,'未抵銷東西擊退，Y字失效'));return e;},effects(p,mem){for(const k of roles)if(!mem.ctImmune?.[k])p[k]=add(p[k],[-EW*20,0]);}});
 const landing=byRole(k=>add(rewind[k],[0,-NS*20]));
 const wings2=step('神聖之翼二・南北擊退',3.8,rewind,{props:[frag,boss([0,NS*18],'光翼二','#d4f1f7')],lockAt:lockAll,cue:'第二次防擊退已失效，整隊被擊退。',custom(p,mem){return roles.filter(k=>Math.hypot(...add(p[k],[0,-NS*20]))>20).map(k=>err(k,'Y字第二次擊退出場'));},effects(p){for(const k of roles)p[k]=add(p[k],[0,-NS*20]);}});
 return [ctStart,waterStep,iceStep,iceWind,holyStep,airStep,...waveSteps,spreadStep,wings1,wings2,step('時間結晶結束',4,finalGather,{props:[frag,boss(C)],cue:'雙王回到場中，整理血量與仇恨，準備第二次 1:7。'})];
}
export default function(random){
 // The previous phase determines the actual side: the Usurper respawns
 // farther from the P3 Oracle's death position. This standalone exercise
 // samples both outcomes rather than carrying a mocked P3 kill coordinate.
 // Generate existing random assignments first to preserve their seed mapping.
 const dragonsong=darklit(random), ct=crystallize(random);
 const spawnSide=random()<.5?-1:1, mark=7.071;
 // Hino's two spawn-side intercardinal markers are both viable; the
 // practice NPCs use west/east light parties as an example, not a lock.
 const snapshot=place([[groups[0],[-mark,spawnSide*mark]],[groups[1],[mark,spawnSide*mark]]]);
 const dodge=place([[roles.filter(k=>k!=='MT'),C],[['MT'],[0,-spawnSide*8]]]);
 const spawnBoss=[0,spawnSide*10];
 return [{id:'p4',title:'P4 · 濕婆・米特隆＆暗之巫女',brief:'日野 扇前／1:7／赤冰爆走・Y字防擊退。保護北側碎片，線與扇分離，時間結晶先看紅藍、時計及波源；Q 模擬技能。時間窗略放寬，非完整傷害模擬。',sections:[
 ['天光輪迴與光暗龍詩',
 step('聖光護甲・天光輪迴記錄',4,snapshot,{initial:place([[roles,C]]),props:[frag,boss(spawnBoss)],nameLive:'聖光護甲',cueTeachOnly:true,cue:'看米特隆出現在 A 或 C 側：北側去 4／1、南側去 3／2；分兩團放置天光輪迴，不靠近真北碎片。',custom(p,mem){mem.p4Rhai=copy(p);return roles.flatMap(k=>clear(k,p,circle(p[k],4),mem));}}),
 step('天光輪迴・避開固定圈',4,dodge,{props:[frag,{...boss(spawnBoss),to:C}],nameLive:'天光輪迴',cueTeachOnly:true,cue:'羽翼展開後離開記錄點，MT 向王出生側的對面引導，其餘人往場中；連續攻擊留在原處。',hazardsAt(p,mem){return Object.values(mem.p4Rhai||snapshot).map(q=>circle(q,4,{show:true,message:'踩到已記錄的天光輪迴'}));}}),
 ...dragonsong,...akh(1)],
 ['時間結晶・赤冰爆走／Y字',...ct],
 ['第二次死亡輪迴與均衡', {...akh(2)[0],initial:place([[roles,C]])},...akh(2).slice(1)]
 ]}];
}

const roles=["MT","ST","H1","H2","D1","D2","D3","D4"];
const deadRoles=["ST","D1","D2","D3"];
const gaolRoles=["D4","H1","H2"];
const rezAssignments={D4:["D2","D3"],H1:["ST"],H2:["D1"]};
const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const loc=p=>[p.x,p.y];
const along=(p,q,d)=>{const l=len(p,q)||1;return [p[0]+(q[0]-p[0])*d/l,p[1]+(q[1]-p[1])*d/l]};
const circle=(p,r)=>({kind:"circle",x:p[0],y:p[1],r});
const lane=(a,b,width)=>({kind:"line",x1:a[0],y1:a[1],x2:b[0],y2:b[1],width});

export default {
 title:"泰坦｜新 Minto 自殺三連石牢", description:"按一次開始，自動演算擊退、石牢連爆與覺醒衝拳。石牢、場地與秒數依單人版縮放，並非原作伺服器判定。",
 chapters:[
  {id:"all",label:"完整泰坦",description:"火神退場 → 犧牲與三連石牢 → 覺醒 → 泰坦碎片"},
  {id:"gaol",label:"缺口・擊退・三連石牢",description:"從泰坦落地後開始，重練左右缺口、斜引、封牢後衝拳到連爆"},
  {id:"woken",label:"覺醒後半",description:"覺醒雙衝拳、再跳、單補牢與外圈跑法"}
 ],
 build({role,chapter,seed,api}){
  const {at,danger,check,zone,unit,onTick,onAction}=api;
  const isTank=role==="MT"||role==="ST", sacrifice=deadRoles.includes(role), gaolIndex=gaolRoles.indexOf(role);
  const yaw=((seed>>>3)&3)*Math.PI/2, mirror=(seed&1)?-1:1;
  const C=Math.round(Math.cos(yaw)),S=Math.round(Math.sin(yaw));
  const rot=(p)=>[C*p[0]-S*p[1],S*p[0]+C*p[1]];
  const startBoss=rot([0,-5]), B=rot([0,-62]);
  const gap=rot([mirror*26,55]);
  const side=rot([-mirror*42,-3]);
  const bunker=rot([-mirror*43,38]);
  const near=rot([mirror*5,-37]);
  const bait=rot([-mirror*22,-15]);
  const stageRear=rot([0,49]);
  const group=bunker;
  const rock=rot([mirror*27,57]);
  const barrels=[.13,.40,.68].map(f=>mix(B,rock,f));
  const corpses=Object.fromEntries(deadRoles.map((r,i)=>[r,rot([-24+i*5,31])]));
  const tint=r=>r.startsWith("H")?"#82e9aa":r.endsWith("T")?"#9ec2ff":"#ecc2cb";
  const jobs={all:0,gaol:26,woken:61};
  const offset=jobs[chapter]??0, duration=(chapter==="gaol"?61:113)-offset;
  const begin=(t,f)=>{if(t>=offset&&t-offset<=duration) at(t-offset,f)};
  const endCheck=(t,label,f)=>{if(t>=offset&&t-offset<=duration) check(t-offset,label,f)};
  const z=(t,end,shape,color,label)=>{if(end>offset&&t<offset+duration) zone({start:Math.max(0,t-offset),end:Math.min(end-offset,duration),shape,color,label})};
  const hit=(t,end,shape,label,extras={})=>{if(end>offset&&end-offset<=duration) danger({start:Math.max(0,t-offset),end:end-offset,shape,label,...extras})};
  const living=w=>!w.state.downed, free=w=>living(w)&&!w.state.encased;
  const say=(t,s)=>begin(t,w=>w.cue(s));
  const bossAt=(t,p)=>begin(t,w=>w.unit("titan",{x:p[0],y:p[1]}));
  const setBot=(w,r,p)=>w.unit(r,{x:p[0],y:p[1]});
  const assignments=(w)=>{for(const r of deadRoles){if(r!==role&&w.state.fallen[r]) w.unit(r,{x:corpses[r][0],y:corpses[r][1],label:r+" 倒地",radius:2.6,color:"#949eb2"})}};
  const setupSpawn=chapter==="gaol"?stageRear:chapter==="woken"?group:rot([0,19]);
  unit("titan",{x:startBoss[0],y:startBoss[1],label:"泰坦",color:"#d99760",radius:8});
  for(const [i,r] of roles.entries()) if(r!==role){
    const q=rot([-13+i*3,19+(i%2)*5]); unit(r,{x:q[0],y:q[1],label:r,color:tint(r),radius:3});
  }
  const state=w=>Object.assign(w.state,{fallen:{},reversible:{},encased:false,downed:false,positions:{},botTargets:{},lastGuard:0});
  at(0,w=>{
   state(w);
   if(offset>=24){
    for(const r of deadRoles)w.state.fallen[r]=true;
    w.setArenaRadius(86);
    w.unit("titan",{x:B[0],y:B[1]});
    assignments(w);
    if(sacrifice&&offset===26){
     w.state.downed=true;w.player.locked=true;w.player.hp=1;
     [w.player.x,w.player.y]=corpses[role];
    }
   }
   if(offset>=61){
    w.state.fallen={};w.setArenaRadius(86);
    for(const [i,r] of roles.entries()) if(r!==role){
     const q=[group[0]+(i%3-1)*6,group[1]+(Math.floor(i/3)-1)*5];setBot(w,r,q);
     w.unit(r,{label:r,color:tint(r),radius:3});
    }
   }
  });
  function targets(w,p,opts={}){
   for(const [i,r] of roles.entries()){
    if(r===role||w.state.fallen[r]||(w.state.encasedBy?.[r]&&!opts.encased))continue;
    const base=typeof p==="function"?p(r):p;
    w.state.botTargets[r]=opts.tight?base:[base[0]+(i%3-1)*2.5,base[1]+(Math.floor(i/3)-1)*2.5];
   }
  }
  onTick((w,dt)=>{
   const u=w.state.botTargets;
   if(!u)return;
   for(const [r,p] of Object.entries(u)){
    if(r===role||w.state.fallen[r]||w.state.encasedBy?.[r])continue;
    const bot=w.units.get(r);if(!bot)continue;
    const here=loc(bot), d=len(here,p); if(d>.2)setBot(w,r,mix(here,p,Math.min(1,32*dt/d)));
   }
   const t=w.t+offset;
   if(role==="D4"&&offset===0&&!w.state.ifritLight&&t>5.2&&t<13&&w.distance(...rot([1,17]))<10){
    w.state.ifritLight=true;w.remove("ifritLight");w.note("已踩取火神覺醒碎片。");
   }
   if(role==="D1"&&!w.state.titanLight&&t>=108&&t<113&&w.distance(...B)<12){
    w.state.titanLight=true;w.remove("titanLight");w.note("已踩取泰坦覺醒碎片。");
   }
  });
  const guardDamage=(w,n,label)=>w.hurt(w.has("guard")?Math.ceil(n*.25):n,label);
  onAction((w,a)=>{
   const t=w.t+offset;
   if(w.state.downed){
    if(a==="interact"&&t>=49.1&&t<58&&w.state.reversible[role]){
     w.state.fallen[role]=false;w.state.downed=false;w.player.locked=false;
     w.heal(100);w.buff("rezProtect",2.2);w.note("接受復活，短暫保護。先離泥。");
    }else if(a==="interact")w.note("仍未到這套跑法的起身時點。等石牢連爆後。");
    return;
   }
   if(w.state.encased)return;
   if(a==="guard" && w.use("guard",6)){
    w.buff("guard",3.4); w.note("個人減傷生效");
   }
   if(a==="utility"){
    const assigned=rezAssignments[role];
    if(assigned&&t>=33&&t<=54&&w.use("utility",6)){
     for(const r of assigned)w.state.reversible[r]=true;
     w.note("已向 "+assigned.join("、")+" 提供復活；不要在桶爆前起身。");
    }else if(role.startsWith("H")&&w.use("utility",6))w.heal(36);
   }
   if(a==="hit"&&w.state.singleGaol&&t>=82&&t<87&&w.distance(...w.state.singleGaol.point)<20&&w.use("hit",.62)){
    w.state.singleGaol.hp-=1;
    if(w.state.singleGaol.hp<=0){w.remove("single");w.state.singleGaol=null;w.note("石牢已破");}
   }
  });
  if(offset===0){
   unit("ifritLight",{x:rot([1,17])[0],y:rot([1,17])[1],label:"火神碎片",color:"#ffe786",radius:3});
   say(0,"泰坦即將落在中央。去外圈；D4 等落地再回撿光。");
   hit(1,5.2,circle([0,0],69),"土神落地・距離衰減");
   begin(5.2,w=>targets(w,r=>r==="D4"?rot([1,17]):rot([0,21])));
   begin(8,w=>{if(role!=="D4")w.remove("ifritLight");targets(w,r=>r==="MT"?rot([0,-21]):rot([0,18]));});
   endCheck(13,"D4 未拾火神碎片；先等落地，再經過光柱。",w=>role!=="D4"||w.state.ifritLight);
   const front={kind:"cone",x:startBoss[0],y:startBoss[1],angle:yaw-Math.PI/2,spread:1.65,r:64};
   say(9,"左勾拳 → 山崩：MT 在正面以減傷接，其他人避開正面。");
   hit(9,11.5,front,"左勾拳",{damage:0,onHit:w=>guardDamage(w,49,"左勾拳")});
   hit(11.5,13.6,front,"山崩",{damage:0,onHit:w=>guardDamage(w,72,"山崩")});
   endCheck(11.5,"MT 沒有在正面承受左勾拳。",w=>role!=="MT"||w.distance(...rot([0,-21]))<20);
   endCheck(13.6,"MT 沒有在正面承受山崩。",w=>role!=="MT"||w.distance(...rot([0,-21]))<20);
   begin(13.8,w=>{targets(w,rot([0,23]));if(w.player.hp>0)w.heal(44);});
   say(14.5,"第一輪重量：橙圈落哪就躲哪；這一輪所有人都活。");
   weight(15.6,17.6,rot([0,23]),false);
   begin(15.8,w=>targets(w,rot([-18,32])));
   say(18,"第二輪重量：ST／D1／D2／D3 留在橙圈；MT／H1／H2／D4 離開。");
   weight(19.5,22,rot([-18,32]),true);
   begin(22,w=>{
    for(const r of deadRoles)w.state.fallen[r]=true;
    assignments(w);targets(w,stageRear);
   });
  }
  // Each circle is anchored to positions when cast snapshot lands, not a clickable spot.
  function weight(t,end,p,second){
   let origin=p; const cover=17;
   begin(t,w=>{ if(living(w))origin=loc(w.player); });
   const shape=()=>circle(origin,cover);
   hit(t,end,shape,second?"第二輪大地之重":"大地之重",{
    damage:0,active:living,
    onHit:w=>{
     if(second&&sacrifice){
      w.state.downed=true;w.state.fallen[role]=true;w.player.locked=true;w.player.hp=1;
      corpses[role]=loc(w.player);w.note("已依分工倒地，等待桶爆後起身。");
     }else w.fail(second?"你是存活組，不能倒在第二輪重量。":"踩進大地之重。");
    },onMiss:w=>{if(second&&sacrifice)w.fail("犧牲組要在第二輪重量倒地，不能閃開。");}
   });
  }
  if(offset<61){
   say(22,"泰坦朝一側跳起，跑往相反方向。");
   bossAt(22,B);
   hit(22,26,circle(B,99),"第一次跳躍・離跳點太近",{active:living});
   begin(26,w=>{w.setArenaRadius(86);targets(w,near);});
   const rockGrid=[[-65,37],[-49,55],[-28,56],[0,67],[28,56],[49,55],[65,37]].filter(p=>Math.sign(p[0])!==mirror||Math.abs(p[0])!==28).map(rot);
   begin(26.1,w=>{rockGrid.forEach((p,i)=>w.unit("rock"+i,{x:p[0],y:p[1],label:"落石",color:"#ccb094",radius:8}));});
   say(26.1,"看對岸落石缺口。在王前稍偏同側，讓擊退把你送進空隙。");
   begin(31.8,w=>{
    if(!living(w))return;
    if(w.distance(...B)<10){w.fail("不要站在泰坦身上接擊退");return}
    w.knockback(...B,94);
   });
   for(const p of rockGrid)hit(26.1,32.2,circle(p,12),"擊退落進落石",{active:living});
   endCheck(32.2,"擊退沒有落到石間空隙。從王前稍偏缺口側。",w=>!living(w)||w.distance(...gap)<=16);
   say(32.25,"擊退到缺口後立刻回斜側；補落石要下來了。");
   begin(32.25,w=>targets(w,bait));
   hit(33.3,35.7,circle(rock,15),"缺口後補落石",{active:living});
   begin(35.7,w=>w.unit("lastRock",{x:rock[0],y:rock[1],label:"末顆落石",color:"#e6bc85",radius:9}));
   const firstEnd=rot([-mirror*84,47]);
   const firstFans=[[-mirror*86,4],[-mirror*79,38],[-mirror*52,74],[-mirror*14,84],[mirror*32,72]].map(rot);
   let aim=firstEnd;
   begin(36,w=>{
    const finite=w.distance(...bait)<34;
    if(!finite&&living(w))w.note("斜引時靠近隊伍，別先排石牢。");
    const b=w.units.get("H1");aim=b&&len(B,loc(b))>22?along(B,loc(b),119):firstEnd;
   });
   say(35.7,"第一波衝拳已出：先躲線，判定後才排桶。復活者可在 3 送出復活邀請。");
   for(const p of firstFans)hit(36,39.1,lane(B,p,10),"封桶前・第一波衝拳",{active:living});
   hit(36,39.1,()=>lane(B,aim,11),"封桶前・斜向衝拳",{active:living});
   begin(39.12,w=>{
    rockGrid.forEach((_,i)=>w.remove("rock"+i));
    targets(w,r=>r==="MT"?side:barrels[gaolRoles.indexOf(r)]??side,{tight:true});
    // Range/adjacency feedback maps world geometry without requiring a point-and-click.
    for(const [i,p] of barrels.entries())w.unit("gaolAim"+i,{x:p[0],y:p[1],label:["近","中","遠"][i],radius:2.5,color:"#92c0d5"});
   });
   say(39.15,"第一波已過。D4 近、H1 中、H2 遠；排成王到末顆落石的連線。MT 讓出桶線。");
   begin(42.6,w=>{
    w.state.encasedBy={};
    for(const [i,r] of gaolRoles.entries()){
     const p=r===role?loc(w.player):loc(w.units.get(r));
     w.state.positions[r]=p;w.state.encasedBy[r]=true;
     w.remove("gaolAim"+i);
     w.unit("gaol"+i,{x:p[0],y:p[1],label:r+" 石牢",color:"#b2a8f6",radius:8});
    }
    if(gaolIndex>=0){w.state.encased=true;w.player.locked=true;}
    for(const r of deadRoles)if(!rezAssignments[role]?.includes(r))w.state.reversible[r]=true;
   });
   const preEnds=[[-mirror*83,-14],[-mirror*81,30],[-mirror*53,68],[0,87],[mirror*56,65]].map(rot);
   say(43,"石牢封閉。泰坦還沒覺醒，另有一次看得見的衝拳；MT 躲紅線，牢內免疫。");
   for(const p of preEnds)hit(43.1,46.1,lane(B,p,12),"封桶後・第二次可見衝拳",{active:free});
   begin(46.25,w=>{
    const list=gaolRoles.map(r=>w.state.positions[r]);
    const u=along(B,rock,1), dot=p=>(p[0]-B[0])*(u[0]-B[0])+(p[1]-B[1])*(u[1]-B[1]);
    const d=list.map(dot);
    const onAxis=p=>Math.abs((p[0]-B[0])*(u[1]-B[1])-(p[1]-B[1])*(u[0]-B[0]))<=12;
    const chain=list.every(onAxis)&&len(B,list[0])<=24&&d[0]<d[1]-15&&d[1]<d[2]-15&&len(list[0],list[1])<=39&&len(list[1],list[2])<=39&&len(list[2],rock)<=43;
    if(!chain)w.fail("石牢連爆沒接上。D4／H1／H2 由王往末顆石排，別隔太遠。");
   });
   [rock,barrels[2],barrels[1],barrels[0]].forEach((base,i)=>{
    hit(46.35+i*.58,47.15+i*.58,w=>circle(i===0?rock:w.state.positions[gaolRoles[3-i]]??base,14),"三連石牢・連爆",{active:free});
    const blastAt=47.16+i*.58;
    begin(blastAt,w=>{if(i===0)w.remove("lastRock");else w.remove("gaol"+(3-i));});
   });
   begin(49.1,w=>{
    w.state.encasedBy={}; w.state.encased=false;
    if(living(w))w.player.locked=false;
    for(const r of deadRoles)if(r!==role&&w.state.reversible[r]){
     w.state.fallen[r]=false;w.unit(r,{label:r,color:tint(r),radius:3});
    }
    w.state.ooze=true;targets(w,group);
   });
   say(49.1,"三桶爆完，離開泥地。犧牲組現在按 E 起身；泰坦留泥裡疊四層。");
   [50.4,51.5,52.6,53.7].forEach((t,i)=>begin(t,w=>w.note("泰坦沾泥 "+(i+1)+"/4")));
   for(const [i,p] of barrels.entries()){
    z(49.05,60, w=>circle(w.state.positions[gaolRoles[i]]??p,16),"rgba(140,102,205,.35)","泥");
    for(let t=52;t<59;t++)hit(t-.05,t,w=>circle(w.state.positions[gaolRoles[i]]??p,15),"泥地持續傷害",{hidden:true,damage:25,active:w=>living(w)&&!w.has("rezProtect")});
   }
   endCheck(55,"有人沒收到復活，或犧牲組還沒按 E 起身。未輪到你時別搶復。",w=>!w.state.downed&&!deadRoles.some(r=>w.state.fallen[r]));
   say(55.1,"隊伍集合，接八連踩並保持泰坦在泥中。");
   for(let i=0;i<8;i++)begin(55.4+i*.62,w=>{
    w.hurt(7,"八連踩");
    if(w.distance(...group)<37)w.heal(8);
   });
   say(60,"泰坦覺醒。第一波看紅線，之後無新預兆；回第一波走過的縫隙。");
  }

  if(chapter!=="gaol"){
   const dir=(ang)=>rot([Math.sin(ang),Math.cos(ang)]);
   function double(start,B0,toggle=0){
    const make=(angle)=>{
     const d=dir(angle+toggle);
     return [B0[0]+d[0]*151,B0[1]+d[1]*151];
    };
    const first=[-1.02,-.51,0,.51,1.02];
    const second=[-1.275,-.765,-.255,.255,.765,1.275];
    say(start,"覺醒第一波：躲開有預兆的紅線。");
    first.forEach(a=>hit(start,start+3,lane(B0,make(a),11),"覺醒衝拳・第一波"));
    say(start+3.005,"第一波已打過。現在踩回它打過的線，第二波沒有預兆。");
    first.forEach(a=>z(start+3,start+5,lane(B0,make(a),4),"rgba(117,183,218,.32)","剛結算"));
    second.forEach(a=>hit(start+3,start+5,lane(B0,make(a),14),"覺醒衝拳・無預兆第二波",{hidden:true}));
   }
   say(61,"覺醒後重量：仍然會照腳下落點。");
   weight(62,64.4,group,false);
   begin(62.2,w=>targets(w,rot([-mirror*37,17])));
   double(66,B);
   const B2=rot([64,0]);
   say(73,"泰坦再轉身起跳、跳往側邊。跑到相反方向，別追王。");
   bossAt(73,B2);
   hit(73,77,circle(B2,94),"第二次跳躍・離跳點太近");
   begin(77,w=>{w.setArenaRadius(81);targets(w,rot([-43,16]));});
   const healer=(seed>>>5)&1?"H2":"H1";
   say(79,"單補石牢點 "+healer+"。靠團讓人救，這次不靠落石。");
   begin(82,w=>{
    const bot=w.units.get(healer), p=healer===role?loc(w.player):bot?loc(bot):rot([-43,16]);
    w.state.singleGaol={point:p,hp:role.startsWith("D")?2:1};
    w.unit("single",{x:p[0],y:p[1],label:healer+" 石牢",color:"#b2a8f6",radius:8});
    if(role===healer){w.state.encased=true;w.player.locked=true;}
   });
   endCheck(82,"被點名的補師要靠近隊友，不能在邊角被關。",w=>role!==healer||w.distance(...rot([-43,16]))<29);
   begin(85.5,w=>{
    if(w.state.singleGaol&&!role.startsWith("D")){
     w.remove("single");w.state.singleGaol=null;
     w.state.encased=false;w.player.locked=false;
    }
   });
   endCheck(87,"單補牢沒打破。DPS 靠近石牢按 1 集火。",w=>!w.state.singleGaol);
   say(87.1,"山崩輪替：MT → ST → MT。正面除了持仇坦別站。");
   bossAt(87.15,B);
   const cleave={kind:"cone",x:B[0],y:B[1],angle:yaw-Math.PI/2,spread:1.5,r:32};
   for(const [j,r] of ["MT","ST","MT"].entries()){
    const t=88.5+j*2.2;
    hit(t,t+1.6,cleave,"山崩順劈",{damage:0,onHit:w=>guardDamage(w,68,"山崩順劈")});
    begin(t+1.6,w=>{
     if(r===role){guardDamage(w,49,"你的山崩");if(w.player.hp>0)w.heal(42);}
     else if(w.player.hp>0)w.heal(12);
    });
   }
   say(95,"四顆落石封中央。三輪重量不要抄中場，沿外圍跑。");
   for(const p of [[-16,-16],[16,-16],[-16,16],[16,16]].map(rot)){
    z(95,102.6,circle(p,13),"rgba(194,125,86,.52)","落石");
    for(let t=96;t<103;t+=.7)hit(t-.1,t,circle(p,13),"中央落石",{hidden:true,damage:100});
   }
   weight(96,98,rot([-55,13]),false);
   weight(98,100,rot([-47,43]),false);
   weight(100,102,rot([-23,58]),false);
   double(102.5,B);
   begin(108,w=>{
    w.remove("titan");
    if(role==="D1")w.unit("titanLight",{x:B[0],y:B[1],label:"泰坦碎片",color:"#ffe786",radius:6});
   });
   say(108,role==="D1"?"泰坦覺醒擊倒。走入光柱拾取。":"泰坦覺醒擊倒，避開 D1 的碎片，準備轉場。");
   endCheck(112.98,"D1 還沒拾取泰坦碎片；走入光柱即可。",w=>role!=="D1"||w.state.titanLight);
  }
  return {duration,spawn:setupSpawn,actions:{hit:"攻擊石牢",guard:"個人減傷",utility:"復活／補血",interact:"接受復活"}};
 }
}

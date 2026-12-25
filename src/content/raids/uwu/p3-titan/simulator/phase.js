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
 staticWaymarks:true,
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
  const gap=rot([mirror*19,55]);
  const side=rot([mirror*62,4]);
  const teamLeft=rot([-53,29]);
  const near=rot([mirror*3.9,-38]);
  const leaveGap=rot([mirror*30,39]);
  const bait=rot([mirror*54,18]);
  const firstAim=34.25, firstHit=37.35, gaolLock=40.25;
  const stageRear=rot([0,49]);
  const group=teamLeft;
  const rock=gap;
  // Relative gaol targets near the actual static cardinal/center waymarks.
  const barrels=[rot([0,-38]),rot([0,-2]),rot([mirror*17,31])];
  const rockRadius=28, gaolRadius=38, mudRadius=26;
  const knockDistance=94;
  const pulledFan=(p,width)=>{
   const heading=Math.atan2(p[1]-B[1],p[0]-B[0]);
   return [-1.48,-.74,0,.74,1.48].map(spread=>lane(B,[B[0]+145*Math.cos(heading+spread),B[1]+145*Math.sin(heading+spread)],width));
  };
  const spawnRock=(w,id,p,label="落石")=>w.unit(id,{x:p[0],y:p[1],label,color:"#b58a60",radius:6,sprite:"boulder"});
  const corpses=Object.fromEntries(deadRoles.map((r,i)=>[r,rot([-24+i*5,31])]));
  const tint=r=>r.startsWith("H")?"#82e9aa":r.endsWith("T")?"#9ec2ff":"#ecc2cb";
  const jobs={all:0,gaol:26,woken:61};
  const offset=jobs[chapter]??0, duration=(chapter==="gaol"?61:113)-offset;
  const begin=(t,f)=>{if(t>=offset&&t-offset<=duration) at(t-offset,f)};
  const endCheck=(t,label,f)=>{if(t>=offset&&t-offset<=duration) check(t-offset,label,f)};
  const z=(t,end,shape,color,label)=>{if(end>offset&&t<offset+duration) zone({start:Math.max(0,t-offset),end:Math.min(end-offset,duration),shape,color,label})};
  const hit=(t,end,shape,label,extras={})=>{if(end>offset&&end-offset<=duration) danger({start:Math.max(0,t-offset),end:end-offset,shape,label,...extras})};
  const living=w=>!w.state.downed, free=w=>living(w)&&!w.state.encased;
  const say=(t,s,observed=s)=>begin(t,w=>w.cue(s,observed));
  const bossAt=(t,p)=>begin(t,w=>w.unit("titan",{x:p[0],y:p[1]}));
  const setBot=(w,r,p)=>w.unit(r,{x:p[0],y:p[1]});
  const assignments=(w)=>{for(const r of deadRoles){if(r!==role&&w.state.fallen[r]) w.unit(r,{x:corpses[r][0],y:corpses[r][1],label:r+" 倒地",radius:2.6,color:"#949eb2"})}};
  const setupSpawn=chapter==="gaol"?stageRear:chapter==="woken"?group:rot([0,19]);
  unit("titan",{x:startBoss[0],y:startBoss[1],label:"泰坦",color:"#d99760",radius:8});
  for(const [i,r] of roles.entries()) if(r!==role){
    const q=rot([-13+i*3,19+(i%2)*5]); unit(r,{x:q[0],y:q[1],label:r,color:tint(r),radius:3});
  }
  const state=w=>Object.assign(w.state,{fallen:{},reversible:{},encased:false,downed:false,positions:{},botTargets:{},lastGuard:0,follow:false,flights:{},weightOrigins:[]});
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
   w.state.follow=!!opts.follow;
   for(const [i,r] of roles.entries()){
    if(r===role||w.state.fallen[r]||(w.state.encasedBy?.[r]&&!opts.encased))continue;
    const base=typeof p==="function"?p(r):p;
    w.state.botTargets[r]=opts.tight?base:[base[0]+(i%3-1)*2.5,base[1]+(Math.floor(i/3)-1)*2.5];
   }
  }
  const onLane=(shape,p,pad=0)=>{
   const dx=shape.x2-shape.x1,dy=shape.y2-shape.y1;
   const k=cap(((p[0]-shape.x1)*dx+(p[1]-shape.y1)*dy)/(dx*dx+dy*dy||1),0,1);
   return Math.hypot(p[0]-shape.x1-k*dx,p[1]-shape.y1-k*dy)<=shape.width/2+pad;
  };
  function evade(w,lines,want,{spots=[],required=[],seconds=2.7,inBounds=()=>true,avoidPath=[]}={}){
   w.state.follow=false;
   for(const [i,r] of roles.entries()){
    const bot=w.units.get(r);
    if(!bot||w.state.fallen[r]||w.state.encasedBy?.[r])continue;
    const here=loc(bot),desired=typeof want==="function"?want(r):want;let best=null,value=Infinity;
    for(let x=-82;x<=82;x+=3)for(let y=-82;y<=82;y+=3){
     const p=[x,y];
     if(!inBounds(p)||Math.hypot(x,y)>w.radius-4||len(here,p)>34*seconds||
        lines.some(l=>onLane(l,p,2))||spots.some(([a,n])=>len(a,p)<n+2)||
        avoidPath.some(([a,n])=>onLane(lane(here,p,2*n),a,1))||
        (required.length&&!required.some(l=>onLane(l,p,-1))))continue;
     const target=[desired[0]+(i%3-1)*3,desired[1]+(Math.floor(i/3)-1)*3];
     const cost=len(p,target)+.28*len(p,here);
     if(cost<value){value=cost;best=p;}
    }
    if(best)w.state.botTargets[r]=best;
   }
  }
  onTick((w,dt)=>{
   const u=w.state.botTargets;
   if(!u)return;
   for(const [r,p] of Object.entries(u)){
    if(r===role||w.state.fallen[r]||w.state.encasedBy?.[r])continue;
    const bot=w.units.get(r);if(!bot)continue;
    const flight=w.state.flights[r];
    if(flight){
     const f=cap((w.t-flight.start)/.32,0,1);
     setBot(w,r,mix(flight.from,flight.to,f));
     if(f>=1)delete w.state.flights[r];
     continue;
    }
    const leader=w.state.follow&&living(w)&&!w.player.locked;
    const i=roles.indexOf(r), target=leader?[w.player.x+(i%3-1)*4,w.player.y+(Math.floor(i/3)-1)*4]:p;
    const here=loc(bot),d=len(here,target);
    if(d>.2){
     const v=mix(here,target,Math.min(1,(w.state.follow?31:35)*dt/d));
     const n=Math.hypot(...v);
     setBot(w,r,n>w.radius-2?mix([0,0],v,(w.radius-2)/n):v);
    }
   }
   for(const [i,r] of gaolRoles.entries()){
    if(!w.units.has("gaolMark"+i))continue;
    const actor=r===role?w.player:w.units.get(r);
    if(actor)w.unit("gaolMark"+i,{x:actor.x,y:actor.y-7});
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
     w.heal(100);w.buff("rezProtect",2.2);w.note("接受復活，短暫保護。先離泥。","接受復活。");
    }else if(a==="interact")w.note("仍未到這套跑法的起身時機。等石牢連爆後。","尚未復活。");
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
     w.note("已向 "+assigned.join("、")+" 提供復活；不要在桶爆前起身。","已向 "+assigned.join("、")+" 提供復活。");
    }else if(role.startsWith("H")&&w.use("utility",6))w.heal(36);
   }
   if(a==="hit"&&w.state.singleGaol&&t>=82&&t<87&&w.distance(...w.state.singleGaol.point)<20&&w.use("hit",.62)){
    w.state.singleGaol.hp-=1;
    if(w.state.singleGaol.hp<=0){w.remove("single");w.state.singleGaol=null;w.note("石牢已破");}
   }
  });
  if(offset===0){
   begin(0,w=>targets(w,rot([0,78]),{follow:true}));
   unit("ifritLight",{x:rot([1,17])[0],y:rot([1,17])[1],label:"火神碎片",color:"#ffe786",radius:3});
   say(0,"泰坦即將落在中央。去外圈；D4 等落地再回撿光。","泰坦現身。");
   hit(1,5.2,circle([0,0],69),"土神落地・距離衰減");
   begin(5.2,w=>targets(w,r=>r==="D4"?rot([1,17]):rot([0,21])));
   begin(8,w=>{if(role!=="D4")w.remove("ifritLight");targets(w,r=>r==="MT"?rot([0,-21]):rot([0,18]));});
   endCheck(13,"D4 未拾火神碎片；先等落地，再經過光柱。",w=>role!=="D4"||w.state.ifritLight);
   const front={kind:"cone",x:startBoss[0],y:startBoss[1],angle:yaw-Math.PI/2,spread:1.65,r:64};
   say(9,"左勾拳 → 山崩：MT 在正面以減傷接，其他人避開正面。","左勾拳、山崩");
   hit(9,11.5,front,"左勾拳",{damage:0,onHit:w=>guardDamage(w,49,"左勾拳")});
   hit(11.5,13.6,front,"山崩",{damage:0,onHit:w=>guardDamage(w,72,"山崩")});
   endCheck(11.5,"MT 沒有在正面承受左勾拳。",w=>role!=="MT"||w.distance(...rot([0,-21]))<20);
   endCheck(13.6,"MT 沒有在正面承受山崩。",w=>role!=="MT"||w.distance(...rot([0,-21]))<20);
   begin(13.8,w=>{targets(w,rot([0,23]),{follow:true});if(w.player.hp>0)w.heal(44);});
   say(14.5,"第一輪重量：橙圈落哪就躲哪；這一輪所有人都活。","第一輪重量");
   weight(15.6,17.6,rot([0,23]),false);

   say(18,"第二輪重量：ST／D1／D2／D3 留在橙圈；MT／H1／H2／D4 離開。","第二輪重量");
   weight(19.5,22,rot([-18,32]),true);
   begin(22,w=>{
    for(const r of deadRoles){const u=w.units.get(r);if(u)corpses[r]=loc(u);w.state.fallen[r]=true;}
    assignments(w);targets(w,stageRear);
   });
  }
  // Four players' positions are snapshotted, not a single field that follows
  // the local avatar. Stacking compresses the four circles into one dodgable patch.
  const playerOrBot=(w,r)=>r===role?w.player:w.units.get(r);
  const weightTargets=(pool,t,n)=>{
   const start=((seed>>>5)+(Math.floor(t*10)))%pool.length;
   return Array.from({length:n},(_,i)=>pool[(start+i)%pool.length]);
  };
  function weight(t,end,p,second){
   let origins=[];const cover=22;
   begin(t,w=>{
    const pool=roles.filter(r=>!w.state.fallen[r]);
    origins=weightTargets(pool,t,Math.min(4,pool.length)).map(r=>loc(playerOrBot(w,r)));
    const spots=origins.map(origin=>[origin,cover]);
    const bossBack=t>=61?rot([mirror*35,12]):rot([-22,44]);
    evade(w,[],bossBack,{spots,seconds:end-t-.05});
    if(second)for(const r of deadRoles){const u=w.units.get(r);if(u)w.state.botTargets[r]=loc(u);}
   });
   if(t===15.6)begin(end+.02,w=>targets(w,rot([-18,32]),{follow:true}));
   function touched(w){
    if(second&&sacrifice){
     w.state.downed=true;w.state.fallen[role]=true;w.player.locked=true;w.player.hp=1;
     corpses[role]=loc(w.player);w.note("已依分工倒地，等待桶爆後起身。","倒地。");
    }else w.fail(second?"你是存活組，不能倒在第二輪重量。":"踩進大地重壓。");
   }
   for(let i=0;i<4;i++)hit(t,end,()=>origins[i]?circle(origins[i],cover):null,second?"第二輪大地重壓":"大地重壓",{
    damage:0,active:living,onHit:touched
   });
   if(second&&sacrifice)endCheck(end,"犧牲組要在第二輪重量倒地，不能閃開。",w=>!living(w));
  }
  if(offset<61){
   say(22,"泰坦朝一側跳起，跑往相反方向。","泰坦跳起。");
   bossAt(22,B);
   hit(22,26,circle(B,99),"第一次跳躍・離跳點太近",{active:living});
   begin(26,w=>{w.setArenaRadius(86);targets(w,near,{tight:true});});
   // Two inner rocks and a four-slot outer row. The slot directly behind
   // one inner rock is the only one missing; that exact slot is filled next.
   const rockGrid=[[-19,24],[19,24],[-55,55],[-19,55],[19,55],[55,55]]
    .filter(([x,y])=>x!==mirror*19||y!==55).map(rot);
   rockGrid.forEach((p,i)=>{
    const land=i<2?28.05:28.30;
    begin(land,w=>spawnRock(w,"rock"+i,p));
    hit(land-.35,land,circle(p,rockRadius),"首批落石・落地傷害",{active:living});
   });
   say(26.1,"對面兩排落石，外排左右內側會缺一格。站進王身位圈箭頭的缺口那側，等擊退。","");
   z(26.1,31.82,{kind:"ring",x:B[0],y:B[1],inner:23.2,r:25.6},"#c7e8f8");
   const arrowLeft=rot([-4,-39]), arrowTip=rot([0,-34]), arrowRight=rot([4,-39]);
   z(26.1,31.82,lane(arrowLeft,arrowTip,2.5),"#f4fcff");
   z(26.1,31.82,lane(arrowRight,arrowTip,2.5),"#f4fcff");
   begin(31.56,w=>{if(living(w))w.player.locked=true;});
   begin(31.8,w=>{
    for(const r of roles){
     const u=w.units.get(r);
     if(!u||w.state.fallen[r])continue;
     const q=loc(u),dist=len(B,q);
     w.state.flights[r]={from:q,to:along(B,q,dist+knockDistance),start:w.t};
    }
    if(!living(w))return;
    if(w.distance(...B)<10){w.fail("不要站在泰坦身上接擊退");return}
    w.knockback(...B,knockDistance);
   });
   begin(32.2,w=>{if(living(w))w.player.locked=false;});
   begin(32.21,w=>gaolRoles.forEach((r,i)=>{
    const actor=r===role?w.player:w.units.get(r);
    if(actor)w.unit("gaolMark"+i,{x:actor.x,y:actor.y-7,label:"◆ "+r,radius:1.4,color:"#79dfff"});
   }));
   for(const p of rockGrid)hit(28.30,32.24,circle(p,rockRadius),"擊退落進落石",{active:living});
   endCheck(32.24,"擊退沒有落到石間空隙。從王的身位圈箭頭稍偏缺口側。",w=>!living(w)||w.distance(...gap)<=16);
   say(32.25,"落地立刻同側斜前跑，別切中！D4、H1、H2 一邊斜引，一邊認自己的石牢落點。","擊退已結算。");
   begin(32.25,w=>{
    rockGrid.forEach((_,i)=>w.remove("rock"+i));
    targets(w,leaveGap,{tight:true});
    const p=barrels[2];
    w.unit("gaolAim2",{x:p[0],y:p[1],label:"H2・遠標靠缺口側",radius:2.5,color:"#92c0d5"});
   });
   begin(33.02,w=>targets(w,bait,{tight:true}));
   hit(33.25,35.7,circle(rock,rockRadius),"缺口後補落石",{active:living});
   begin(35.7,w=>spawnRock(w,"lastRock",rock,"末顆落石"));
   let firstLines=pulledFan(bait,27);
   const placement=r=>barrels[gaolRoles.indexOf(r)]??side;
   begin(firstAim,w=>{
    // One survivor baits the whole fan. Once it locks, the three
    // targets move toward their own spot, bypassing any live lane.
    const chosen=["MT",...gaolRoles][(seed>>>1)&3];
    const actor=chosen===role?w.player:w.units.get(chosen);
    firstLines=pulledFan(actor?loc(actor):bait,27);
    evade(w,firstLines,placement,{seconds:firstHit-firstAim-.08,avoidPath:[[rock,rockRadius]]});
   });
   say(firstAim,"衝拳已鎖，別等打完才跑！D4 朝近標、H1 朝中央 1、H2 朝遠標缺口側；先繞開紅線。","沖拳預兆");
   for(let i=0;i<5;i++)hit(firstAim,firstHit,()=>firstLines[i],"封桶前・第一波衝拳",{active:living});
   begin(firstHit+.02,w=>targets(w,placement,{tight:true}));
   say(firstHit+.02,"第一波已判定。沿原路到桶位，立刻放好；MT 讓出桶線。","第一波已結算。");
   begin(gaolLock,w=>{
    w.state.encasedBy={};
    for(const [i,r] of gaolRoles.entries()){
     const p=r===role?loc(w.player):loc(w.units.get(r));
     w.state.positions[r]=p;w.state.encasedBy[r]=true;
     w.remove("gaolMark"+i);w.remove("gaolAim"+i);
     w.unit("gaol"+i,{x:p[0],y:p[1],label:r+" 石牢",color:"#b2a8f6",radius:8});
    }
    if(gaolIndex>=0){w.state.encased=true;w.player.locked=true;}
    for(const r of deadRoles)if(!rezAssignments[role]?.includes(r))w.state.reversible[r]=true;
   });
   let secondLines=pulledFan(side,27);
   say(43,"封牢後還有一次看得到的衝拳。MT 離開紅線及中間連爆區；牢內的人不用動。","沖拳預兆");
   begin(43.1,w=>{
    const mt=role==="MT"?loc(w.player):w.units.has("MT")?loc(w.units.get("MT")):side;
    secondLines=pulledFan(mt,27);
    // Avoid straight-line routing across the gaol chain before it bursts.
    // Unrotate the MT dodge so it stays on the flank used to bait.
    const onBaitFlank=p=>mirror*(p[0]*C+p[1]*S)>=43;
    const occupied=gaolRoles.map(r=>w.state.positions[r]);
    evade(w,secondLines,rot([mirror*60,28]),{
     spots:[[rock,rockRadius],...occupied.map(p=>[p,gaolRadius])],seconds:4.35,inBounds:onBaitFlank
    });
   });
   for(let i=0;i<5;i++)hit(43.1,47.55,()=>secondLines[i],"封桶後・第二次可見衝拳",{active:free});
   begin(46.25,w=>{
    const list=gaolRoles.map(r=>w.state.positions[r]);
    const u=along(B,rock,1), dot=p=>(p[0]-B[0])*(u[0]-B[0])+(p[1]-B[1])*(u[1]-B[1]);
    const d=list.map(dot);
    const chain=len(B,list[0])<=mudRadius&&d[0]<d[1]-12&&d[1]<d[2]-12&&len(list[0],list[1])<=gaolRadius&&len(list[1],list[2])<=gaolRadius&&len(list[2],rock)<=rockRadius;
    if(len(list[2],rock)>rockRadius)w.fail("末顆落石沒有炸到 H2。不要站遠標正中，要偏缺口側。");
    else if(!chain)w.fail("石牢連爆沒接上。D4／H1／H2 由王往末顆石排，D4 的泥須覆蓋王腳。");
   });
   [rock,barrels[2],barrels[1],barrels[0]].forEach((base,i)=>{
    hit(46.35+i*.58,47.15+i*.58,w=>circle(i===0?rock:w.state.positions[gaolRoles[3-i]]??base,i===0?rockRadius:gaolRadius),"三連石牢・連爆",{active:free});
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
    if(mirror>0&&role!=="MT")w.state.botTargets.MT=rot([55,55]);
   });
   if(mirror>0&&role!=="MT"){
    [50.85,52.65,54.3].forEach((t,i)=>begin(t,w=>{
     w.state.botTargets.MT=[rot([0,77]),rot([-53,55]),group][i];
    }));
   }
   say(49.1,"三桶爆完，繞開紫泥，面向王看左側集合。犧牲組按 E 起身；泰坦留在泥裡疊四層。","石牢連爆結算。");
   [50.4,51.5,52.6,53.7].forEach((t,i)=>begin(t,w=>w.note("泰坦沾泥 "+(i+1)+"/4")));
   for(const [i,p] of barrels.entries()){
    z(49.05,60, w=>circle(w.state.positions[gaolRoles[i]]??p,mudRadius),"rgba(140,102,205,.35)","泥");
    for(let t=52;t<59;t++)hit(t-.05,t,w=>circle(w.state.positions[gaolRoles[i]]??p,mudRadius),"泥地持續傷害",{hidden:true,damage:25,active:w=>living(w)&&!w.has("rezProtect")});
   }
   endCheck(55,"有人沒收到復活，或犧牲組還沒按 E 起身。未輪到你時別搶復。",w=>!w.state.downed&&!deadRoles.some(r=>w.state.fallen[r]));
   say(55.1,"隊伍集合，接八連踩並保持泰坦在泥中。","連續踩地");
   for(let i=0;i<8;i++)begin(55.4+i*.62,w=>{
    w.hurt(7,"八連踩");
    if(w.distance(...group)<37)w.heal(8);
   });
   say(60,"泰坦覺醒。第一波看紅線，之後無新預兆；回第一波走過的縫隙。","泰坦覺醒。");
  }

  if(chapter!=="gaol"){
   function double(start,B0,after=()=>group){
    const heading=Math.atan2(-B0[1],-B0[0]);
    const make=(a)=>(w)=>{
     const basis=w.state["wake"+start]??heading;
     return lane(B0,[B0[0]+151*Math.cos(basis+a),B0[1]+151*Math.sin(basis+a)],21);
    };
    const first=[-.98,-.49,0,.49,.98].map(make);
    // Five offset rays. The wider flank round the furthest ray is part of the pattern.
    const second=[-1.225,-.735,-.245,.245,.735].map(make);
    begin(start,w=>{
     // The five visible rays follow a raid-side target at the cast snapshot.
     const targetRole=["H1","D1","D4"][(seed>>>7)%3];
     const target=role===targetRole?w.player:w.units.get(targetRole);
     const v=target?[target.x-B0[0],target.y-B0[1]]:[-B0[0],-B0[1]];
     w.state["wake"+start]=Math.hypot(...v)>8?Math.atan2(v[1],v[0]):heading;
     evade(w,first.map(f=>f(w)),after(w),{seconds:2.8,spots:start>100?(w.state.splitSpots??[]):[]});
    });
    say(start,"覺醒第一波：躲開有預兆的紅線。","沖拳預兆");
    first.forEach(shape=>hit(start,start+3,shape,"覺醒衝拳・第一波"));
    begin(start+3.005,w=>evade(w,second.map(f=>f(w)),after(w),{required:first.map(f=>f(w)),seconds:1.8}));
    say(start+3.005,"第一波已打過。現在踩回它打過的線，第二波沒有預兆。","第一波已結算。");
    first.forEach(shape=>z(start+3,start+5,shape,"rgba(117,183,218,.27)","剛結算"));
    second.forEach(shape=>hit(start+3,start+5,shape,"覺醒衝拳・無預兆第二波",{hidden:true}));
   }
   say(61,"覺醒後重量：仍然會照腳下落點。","重量");
   weight(62,63.55,group,false);
   weight(64.15,65.65,group,false);
   begin(61,w=>targets(w,group,{follow:true}));
   double(66,B);
   const B2=rot([64,0]);
   say(73,"泰坦再轉身起跳、跳往側邊。跑到相反方向，別追王。","泰坦跳起。");
   bossAt(73,B2);
   begin(73,w=>targets(w,rot([-56,16])));
   hit(73,77,circle(B2,94),"第二次跳躍・離跳點太近");
   begin(77,w=>{w.setArenaRadius(81);targets(w,rot([-43,16]));});
   const healer=(seed>>>5)&1?"H2":"H1";
   say(79,"單補石牢點 "+healer+"。靠團讓人救，這次不靠落石。","石牢點 "+healer+"。");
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
   double(84.5,B2,()=>rot([-43,16]));
   for(let j=0;j<6;j++)begin(89.6+j*.42,w=>{w.hurt(6,"六連踩");if(w.distance(...rot([-43,16]))<58)w.heal(7);});
   say(89.7,"山崩輪替：MT → ST → MT。正面除了持仇坦別站。","山崩");
   bossAt(89.75,B);
   const cleave={kind:"cone",x:B[0],y:B[1],angle:yaw-Math.PI/2,spread:1.5,r:32};
   for(const [j,r] of ["MT","ST","MT"].entries()){
    const t=89.9+j*1.7;
    hit(t,t+1.6,cleave,"山崩順劈",{damage:0,onHit:w=>guardDamage(w,68,"山崩順劈")});
    begin(t+1.6,w=>{
     if(r===role){guardDamage(w,49,"你的山崩");if(w.player.hp>0)w.heal(42);}
     else if(w.player.hp>0)w.heal(12);
    });
   }
   const rockPattern=[[-22,-22],[22,-22],[22,22],[-22,22]].map(rot);
   const perimeter=(r,i)=>{
    const k=r==="MT"?-1:1;
    const a=-.86+k*i*.66;
    return rot([75*Math.sin(a),-75*Math.cos(a)]);
   };
   begin(92.65,w=>targets(w,r=>perimeter(r,0)));
   say(94.7,"中央落四顆石頭。全隊先在外圈疊第一輪重量，鎖定後 MT 逆時針、大隊順時針。","");
   rockPattern.forEach((p,i)=>{
    const appear=95.05+i*1.15, blast=98.65+i*.8;
    begin(appear,w=>spawnRock(w,"lateRock"+i,p));
    hit(appear,blast,circle(p,40),"中央落石爆炸");
    begin(blast+.01,w=>w.remove("lateRock"+i));
   });
   function splitWeight(start,end,i){
    let mt,raid=[];
    begin(start,w=>{
     const tank=playerOrBot(w,"MT");
     const group=weightTargets(roles.filter(r=>r!=="MT"),start,3);
     mt=tank?loc(tank):perimeter("MT",i);
     raid=group.map(r=>{const target=playerOrBot(w,r);return target?loc(target):perimeter("H1",i);});
     w.state.splitSpots=[mt,...raid].map(origin=>[origin,23]);
     targets(w,r=>perimeter(r,i+1));
     if(i===0)w.cue("第一輪重量已鎖：現在分開。MT 逆時針，大隊順時針，不從中間抄近路。","第一輪重量");
    });
    hit(start,end,()=>circle(mt??perimeter("MT",i),23),"大地重壓・主坦誘導");
    for(let j=0;j<3;j++)hit(start,end,()=>raid[j]?circle(raid[j],23):null,"大地重壓・大隊誘導");
   }
   splitWeight(96,98,0);
   splitWeight(98.1,100.1,1);
   splitWeight(100.2,103.5,2);
   double(101.1,B,()=>r=>perimeter(r,3));
   begin(108,w=>{
    w.remove("titan");
    if(role==="D1")w.unit("titanLight",{x:B[0],y:B[1],label:"泰坦碎片",color:"#ffe786",radius:6});
   });
   say(108,role==="D1"?"泰坦覺醒擊倒。走入光柱拾取。":"泰坦覺醒擊倒，避開 D1 的碎片，準備轉場。","泰坦倒下。");
   endCheck(112.98,"D1 還沒拾取泰坦碎片；走入光柱即可。",w=>role!=="D1"||w.state.titanLight);
  }
  return {duration,spawn:setupSpawn,actions:{hit:"攻擊石牢",guard:"個人減傷",utility:"復活／補血",interact:"接受復活"}};
 }
}

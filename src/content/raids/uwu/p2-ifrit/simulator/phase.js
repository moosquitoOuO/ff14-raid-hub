const ROLES=["MT","ST","H1","H2","D1","D2","D3","D4"];
const HEALERS=["H1","H2"];
const DPS=["D1","D2","D3","D4"];
const BAIT=["D3","D4"];
const chapters=[
 {id:"all",label:"火神完整流程",description:"入場 → 四柱覺醒 → 雙熱風 → 四連衝 → 土神落地，時間不中斷。"},
 {id:"entry",label:"入場與第一次三連死刑",description:"找缺口、避開衝鋒、各坦分工。"},
 {id:"nails",label:"火柱：地火養柱與逆 Z",description:"兩名遠隔引火，每柱養兩次，分開拆。"},
 {id:"awake",label:"覺醒後雙熱風與六人分攤",description:"斜角牽王、連續地火、正點十字與熱風交接。"},
 {id:"dash",label:"覺醒四連衝",description:"四柱衝鋒軸加上藍火十字，移動途中也會判定。"},
 {id:"tail",label:"第二次死刑與土神落地",description:"末輪地火、分攤、距離衰減與 D4 拾光。"},
];
const mod=n=>(n%8+8)%8;
const heading=(i,r)=>[Math.sin(i*Math.PI/4)*r,-Math.cos(i*Math.PI/4)*r];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const xy=u=>[u.x,u.y];
const player=w=>xy(w.player);
const circ=(p,r)=>({kind:"circle",x:p[0],y:p[1],r});
const line=(a,b,width)=>({kind:"line",x1:a[0],y1:a[1],x2:b[0],y2:b[1],width});
const axis=(i,width)=>line(heading(i,103),heading(i+4,103),width);
const IDOL="#f19c71", FIRE="#ff9064", BLUE="#7ad9ff", BOT="#d6be92";
const AWAKE_COLOR="#84b5ff";
// Solo training scale for the two ranged players baiting the four nails.
const NAIL_ERUPTION={radius:23,preview:1.95};

export default {
 staticWaymarks:true,
 title:"火神・伊弗利特｜新 Minto 逆 Z",
 description:"走位、地火、拆柱與衝鋒都在場上按時間結算。可使用數字鍵作戰：1 攻擊最近的火柱，2 防護，3 職能技能；D4 走到覺醒光上自動拾取。單人版以隊友機器人示範分工；場地尺度／秒數為練習用。",
 chapters,
 build({role,chapter,seed,api}){
  const raw=seed>>>0;
  const start=(raw>>>5)%8;
  const lanes=[5,2,7,0].map(o=>mod(start+o));
  const blueIndex=(raw>>>11)%4;
  const diagonal=start%2?start:mod(start-1);
  const entry=((raw>>>2)%4)*2, entrySafe=mod(entry+((raw&2)?2:6));
  const nailHot=HEALERS[(raw>>>9)&1], firstHot=HEALERS[(raw>>>13)&1], secondHot=HEALERS.find(x=>x!==firstHot);
  const chained=DPS[(raw>>>16)%DPS.length];
  const nails=lanes.map((i,k)=>heading(i,k<2?68:57));
  const nailsNames=["①","②","③","④"];
  const selected=(chapter&&chapter!=="all")?chapter:null;
  const botTargets=new Map(), nailTracks=new Map();
  let boss=[0,0], windowName="", spikes=[0,0,0,0], dead=0, lastKilled=-100, nextCondition="";let picked=false;
  let actualAggro="ST", wakeTarget=[0,0]; let eruptionIndex=0; const activeHeat=new Set();
  let lastBaitWarning=-100; let runEnd=0,t=0;
  const spawn=selected==="nails"?[0,0]:selected==="awake"?heading(diagonal,24):selected==="dash"?heading(start+(role===secondHot?4:0),72):selected==="tail"?heading(start+(blueIndex%2?2:1),70):[0,0];
  const timings=[];
  const initParty=()=>ROLES.forEach((r,i)=>{if(r!==role){const p=add(spawn,heading(i,3)); api.unit(r,{x:p[0],y:p[1],label:r,color:BOT,radius:3}); botTargets.set(r,p)}});
  initParty();
  const place=(w,id,p,label,color,r=6)=>w.unit(id,{x:p[0],y:p[1],label,color,radius:r});
  const setBoss=(w,p,awakened=false)=>{boss=p; place(w,"boss",p,awakened?"伊弗利特・覺醒":"伊弗利特",awakened?AWAKE_COLOR:IDOL,9)};
  const spread=(w,p,excluded=[])=>ROLES.forEach((r,i)=>{if(r!==role&&!excluded.includes(r))botTargets.set(r,add(p,heading(i,3)))});
  const aim=(r,p)=>{if(r!==role)botTargets.set(r,p)};
  const pos=(w,r)=>r===role?player(w):w.units.has(r)?xy(w.units.get(r)):botTargets.get(r)||boss;
  const partyCentroid=(w,excluded=[])=>{
   const group=ROLES.filter(r=>r!==role&&!excluded.includes(r)).map(r=>pos(w,r));
   return group.length?[group.reduce((n,p)=>n+p[0],0)/group.length,group.reduce((n,p)=>n+p[1],0)/group.length]:boss;
  };
  const heat=(w,r,on)=>{
   if(on)activeHeat.add(r);else{activeHeat.delete(r);w.remove("heat-"+r);}
   if(r===role&&on)w.note("你被點「熱風」：離開人群。","你被點「熱風」。");
  };
  api.onTick((w,dt)=>{
   for(const [r,target] of botTargets){
    const u=w.units.get(r); if(!u)continue;
    const track=nailTracks.get(r);
    if(track && w.t>=track[0].t){
     const i=track.findIndex(p=>p.t>=w.t);
     const next=i>=0?track[i]:track.at(-1), prev=i>0?track[i-1]:next;
     const part=next.t===prev.t?1:(w.t-prev.t)/(next.t-prev.t);
     // Clear the third circle promptly, then take shorter strides toward the fourth drop.
     const f=i===3?(part<.67?part*1.31:.8777+(part-.67)*(.1223/.33)):part;
     const [x,y]=heading(prev.angle+(next.angle-prev.angle)*f,prev.radius+(next.radius-prev.radius)*f);
     w.unit(r,{x,y,color:BOT});
     continue;
    }
    const from=xy(u),delta=[target[0]-from[0],target[1]-from[1]],l=Math.hypot(...delta);
    if(l>.15){const d=Math.min(1,dt*33/l);w.unit(r,{x:from[0]+d*delta[0],y:from[1]+d*delta[1],color:activeHeat.has(r)?FIRE:BOT});}
   }
   if(windowName==="pickup"&&!picked){
    if(w.distance(...wakeTarget)<11){
     if(role!=="D4"){w.fail("你踩到了 D4 的覺醒光。");return;}
     picked=true;w.remove("light");w.note("D4 已拾取覺醒光。");
    } else if(role!=="D4"&&dist(pos(w,"D4"),wakeTarget)<11){
     picked=true;w.remove("light");w.note("D4 已拾取覺醒光。");
    }
   }
   for(const r of activeHeat){
    const p=pos(w,r);
    place(w,"heat-"+r,p,r===role?"熱風":r+" 熱風","rgba(242,110,82,.43)",18);
   }
  });
  const say=(s,text)=>api.at(s,w=>w.cue(text));
  const closeTo=(p,r,w)=>w.distance(...p)<=r;
  const hitGuard=(w)=>w.has("guard");
  const healBot=w=>{if(!HEALERS.includes(role))w.heal(55);};
  const snapshotErupt=(s,{round,targets,spots,nailRound=false,radius=16,preview=1.27})=>{
   let centers=[];
   api.at(s,w=>{
    eruptionIndex=round+1;
    const valid=ROLES.filter(r=>!activeHeat.has(r));
    // The two farthest eligible players actually get it, also if your selected role steals.
    const sorted=valid.sort((a,b)=>dist(pos(w,b),boss)-dist(pos(w,a),boss));
    centers=sorted.slice(0,2).map(r=>pos(w,r).slice());
    if(sorted.slice(0,2).some((r)=>!targets.includes(r))&&w.t-lastBaitWarning>2.3){
     lastBaitWarning=w.t;w.note("地火點了非預期的遠距玩家；注意誰離王最遠。","地火已鎖定。");
    }
    if(nailRound) w.cue("地火 "+(round+1)+"／4：圈已鎖定，沿原方向往前，不回頭。"+(round===3?" 最後一圈在身後，從自己這側往內撤。":""),"地火 "+(round+1)+"／4");
   });
   api.danger({start:s,end:s+preview,shape:()=>circ(centers[0]||spots[0],radius),label:"地火"});
   api.danger({start:s,end:s+preview,shape:()=>circ(centers[1]||spots[1],radius),label:"地火"});
   if(nailRound)api.at(s+preview+.01,w=>{
    nails.forEach((p,i)=>{
     const k=centers.filter(c=>dist(c,p)<=radius).length;
     if(k){spikes[i]+=k;place(w,"nail"+i,p,nailsNames[i]+" "+spikes[i]+"/2",spikes[i]>2?FIRE:IDOL,6+Math.min(spikes[i],3)*1.25);}
    });
   });
  };
  const tankRound=(s,tankRole,turn)=>{
   const far=heading(turn,29), behind=heading(turn+4,17), northAngle=(turn*Math.PI/4)-Math.PI/2;
   api.at(s,w=>{
    setBoss(w,[0,0]);spread(w,behind,[tankRole]);aim(tankRole,far);
    windowName=tankRole==="ST"?"tank1":"tank2";actualAggro=tankRole==="ST"&&role==="ST"&&selected!=="tail"?"":tankRole;
    w.cue((tankRole==="ST"?"第一次":"第二次")+"三連焚燬：由 "+tankRole+" 把正面朝離團一側，減傷後接三發。","焚燬");
   });
   const cone=()=>({kind:"cone",x:0,y:0,angle:northAngle,spread:1.28,r:58});
   for(let j=0;j<3;j++){
    const end=s+4.1+j*.92;
    if(role===tankRole)api.check(end,"三連死刑未接住",w=>{
     if(actualAggro!==tankRole)return "沒有先用職能技能建立仇恨。";
     const [x,y]=player(w), radius=Math.hypot(x,y), face=Math.atan2(y,x);
     if(radius<13||radius>59||Math.cos(face-northAngle)<Math.cos(.6))return "死刑坦需要在王正面隔離接招。";
     return hitGuard(w)||"三連焚燬前沒有開防護。";
    });
    api.danger({start:end-.86,end,shape:cone,label:"焚燬：避開正面扇形",active:()=>role!==tankRole});
   }
   api.at(s+6.2,w=>{
    if(tankRole==="ST"){
     actualAggro=role==="MT"?"":"MT";windowName="taunt";
     w.cue("第三下已判定：由 MT 接回仇恨，ST 留二仇。","三連焚燬結算。");
    }else{windowName="";w.cue("三連死刑結束，留意遠隔地火。","三連焚燬結算。");}
    healBot(w);
   });
   if(tankRole==="ST"&&role==="MT")api.check(s+9,"MT 沒有接回仇恨",()=>actualAggro==="MT");
  };
  function popNail(w,i){
   if(i!==dead){w.fail("打破的不是下一支逆 Z 火柱。");return;}
   if(spikes[i]!==2){w.fail("火柱必須剛好吃兩次地火才可擊殺。");return;}
   if(w.t-lastKilled<1.05){w.fail("兩支火柱太早連爆，沒有留出治療空間。");return;}
   dead++;lastKilled=w.t;w.remove("nail"+i);w.note(nailsNames[i]+" 柱已爆；覺醒充能 "+dead+"／4。");
   w.hurt(33,"拆柱團傷");
   if(role===nailHot){w.hurt(8,"外置熱風及火柱同時結算");}
  }
  function heatPulses(s,amount,spacing){
   for(let i=0;i<amount;i++)api.at(s+i*spacing,w=>{
    for(const r of activeHeat){
     const p=pos(w,r);
     if(r===role){
      if(ROLES.some(q=>q!==r&&dist(pos(w,q),p)<20))return w.fail("你身上的熱風波及了隊友。");
     } else if(closeTo(p,20,w))return w.fail(r+" 的熱風擊退命中；不要站在熱風補身旁。");
    }
   });
  }
  api.onAction((w,action)=>{
   if(action==="guard"&&w.use(action,9)){w.buff("guard",6);w.note("防護：6 秒。");}
   if(action==="utility"){
    if(HEALERS.includes(role)&&w.use(action,2.3)){w.heal(43);w.buff("shield",3);w.note("治療／盾已用。");}
    else if((role==="MT"||role==="ST")&&w.use(action,1.1)){
     if(windowName==="tank1"&&role==="ST"||windowName==="taunt"&&role==="MT"||windowName==="tank2"&&role==="MT"){
      actualAggro=role;w.note(role+" 建立仇恨。");
     }else if(windowName==="awakeDraw"&&role==="MT"){
      actualAggro=role;w.note("已重新鎖定火神；帶向斜角。","已重新鎖定火神。");
     }
    }
   }
   if(action==="hit"&&windowName==="killNails"){
    const nearby=nails.map((p,i)=>[i,w.distance(...p)]).filter(([i,d])=>i>=dead&&d<24).sort((a,b)=>a[1]-b[1])[0];
    if(!nearby){w.note("靠近要打的柱（24 格內）。");return;}
    if(!w.use(action,.36))return;
    const i=nearby[0];
    if(DPS[i]!==role){w.fail("拆柱由相應 DPS 負責：① D1、② D2、③ D3、④ D4。");return;}
    popNail(w,i);
   }
   if(action==="hit"&&windowName==="growNails"){
    if(nails.some(p=>w.distance(...p)<24))w.fail("地火還沒結束，不要提早擊破火柱。");
   }
  });
  const sections={
  entry:(o)=>{
   const origin=heading(entry,93), arrival=heading(entry+4,93);
   const fireField={
    kind:"diskCutouts",x:0,y:0,r:106,
    holes:[heading(entry+4,80),heading(entrySafe,80)].map(([x,y])=>({x,y,r:25})),
   };
   api.at(o,w=>{
    place(w,"entry",origin,"火神",IDOL,8);
    spread(w,heading(entrySafe,76));
    w.cue("火神從正點出現。看地面：兩個缺口之中，衝線終點是假安地；另一個才安全。","火神現身。");
   });
   api.danger({start:o+.8,end:o+5.3,shape:fireField,label:"入場炎柱"});
   api.danger({start:o+1.1,end:o+4.3,shape:axis(entry,52),label:"入場火神直衝",tone:"charge"});
   api.at(o+4.31,w=>{
    place(w,"entry",arrival,"火神",IDOL,8);
    w.cue("衝鋒已過，但炎柱還沒炸。留在側邊缺口，別急著回中。","直衝結算。");
   });
   api.at(o+5.65,w=>{
    w.remove("entry");setBoss(w,[0,0]);spread(w,heading(entry+4,12));
    w.cue("炎柱已炸，回王附近。團傷後接擊退，可用防護模擬防擊退。","炎柱已結算。");
   });
   api.at(o+8.1,w=>{w.hurt(w.has("shield")?8:22,"火神團傷"); if(!hitGuard(w))w.knockback(0,0,23);healBot(w);});
   tankRound(o+9, "ST",entry);
   return 20;
  },
  nails:(o)=>{
   const bail=heading(start+4,86), tetherBoss=[0,0];
   const nailCasts=[4.8,7.6,12.1,15];
   // Advance along each outer side. Drop the first two circles before/after
   // passing the near nail, then the same for the far nail. Never turn back.
   const tracks=BAIT.map((r,k)=>{
    const direction=k===0?1:-1, near=lanes[k], far=near+2*direction;
    const plan=[
     [near-direction*.38,72],
     [near+direction*.35,72],
     [far-direction*.40,66],
     [far+direction*.18,66],
     [far+direction*.24,28], // after the last snapshot, peel inward on your side
    ];
    return plan.map(([angle,radius],i)=>({angle,radius,t:o+(nailCasts[i]??17.2)}));
   });
   api.at(o,w=>{
    setBoss(w,tetherBoss);spread(w,boss,BAIT.concat(nailHot));aim(nailHot,bail);heat(w,nailHot,true);
    nails.forEach((p,i)=>place(w,"nail"+i,p,nailsNames[i]+" 0/2",IDOL,7));windowName="growNails";
    w.cue("D3／D4 沿自己的外側一路往前跑：前兩圈覆蓋近柱，後兩圈覆蓋遠柱。不折返；圈鎖定就繼續跑。","炎獄之楔出現。");
    tracks.forEach((track,k)=>{
     const first=track[0];
     aim(BAIT[k],heading(first.angle,first.radius));
     if(role!==BAIT[k])nailTracks.set(BAIT[k],track);
    });
   });
   for(let i=0;i<4;i++){
    const fallback=tracks.map(track=>heading(track[i].angle,track[i].radius));
    snapshotErupt(o+nailCasts[i],{round:i,targets:BAIT,spots:fallback,nailRound:true,...NAIL_ERUPTION});
   }
   api.at(o+6.4,w=>w.note("炎獄之鎖：ST 連 "+chained+"。近距離較安全，不要因此搶到遠隔地火。","炎獄之鎖：ST 連 "+chained+"。"));
   for(const s of [8.9,13.5]) api.at(o+s,w=>{
    if(role==="ST"||chained===role){
     const other=role==="ST"?chained:"ST";
     if(w.distance(...pos(w,other))>47)w.hurt(12,"炎獄之鎖距離太遠");
    }
   });
   heatPulses(o+3,7,2.1);
   api.check(o+17.1,"火柱未全部養成",()=>spikes.every(n=>n===2)||"四柱必須各吃兩次地火，才會全部覺醒。");
   api.at(o+17.2,w=>{
    windowName="killNails";nailTracks.clear();heat(w,nailHot,false);
    DPS.forEach((r,i)=>aim(r,nails[i]));spread(w,boss,DPS);
    w.cue("拆柱：柱已養成，等前一支爆完並回好血，再依 D1 → D2 → D3 → D4 攻擊。","炎獄之楔");
    if(DPS.includes(role))w.note("你負責 "+nailsNames[DPS.indexOf(role)]+" 柱，靠近它按 1。","");
   });
   // Scripted teammate windows, but actual grown/kill state is required.
   for(let i=0;i<4;i++){
    const from=o+20+i*4.2;
    if(DPS[i]!==role)api.at(from,w=>{
     if(dead===i){popNail(w,i);if(HEALERS.includes(role))w.note("團傷後按 3 治療。","");}
    });
    else api.at(from-1.4,w=>w.cue("你是 "+role+"，等前柱爆完後，靠近並攻擊 "+nailsNames[i]+"。",""));
    api.check(from+2.7,"漏拆 "+nailsNames[i]+" 柱",()=>dead>=i+1);
    api.at(from+3.2,w=>{healBot(w);if(i<3&&DPS[i]!==role)aim(DPS[i],boss);});
   }
   api.at(o+36,w=>{windowName="";w.cue("四柱覺醒完成，火神升空；準備地獄火焰。","火神升空。");w.remove("boss");healBot(w);});
   return 39;
  },
  awake:(o)=>{
   const group=heading(diagonal,42), tankEnd=heading(diagonal,55), hotFar=heading(diagonal+4,84), baitRoad=[5,6,7,8].map(k=>heading(diagonal+k,83));
   const split2=[heading(diagonal+6,81),heading(diagonal+2,82)];
   const stackPoint=heading(diagonal,38);
   api.at(o,w=>{
    windowName="awakeDraw";w.cue("地獄火焰：先接團傷，MT 將王帶到 ④ 一側的斜角。若 ④ 是正點，先用旁邊的斜角。","地獄火焰");
    setBoss(w,[0,0],true);spread(w,group,["MT",firstHot,...BAIT]);aim("MT",tankEnd);aim(firstHot,hotFar);
    aim("D3",baitRoad[0]);aim("D4",add(baitRoad[0],heading(diagonal+5,2)));
   });
   api.at(o+1.7,w=>{w.hurt(w.has("shield")?14:30,"地獄火焰");healBot(w);});
   api.at(o+4.1,w=>{
    if(role==="MT"){
     if(w.distance(...tankEnd)>20)return w.fail("王沒有帶到 ④ 一側的正確斜角。");
     setBoss(w,player(w),true);
    }else setBoss(w,tankEnd,true);
    heat(w,firstHot,true);
    w.cue(firstHot+" 熱風：在隊伍對側分開。D3／D4 由對側順時針偏 45° 起，沿外圈帶四輪。",firstHot+" 熱風。");
   });
   for(let i=0;i<4;i++){
    const s=o+5.6+i*2.65,p=baitRoad[i];
    api.at(s-1.75,()=>{aim("D3",p);aim("D4",add(p,heading(diagonal+i+5,2)));});
    snapshotErupt(s,{round:i,targets:BAIT,spots:[p,p],radius:15});
    api.at(s+.05,()=>{const next=i<3?baitRoad[i+1]:stackPoint;aim("D3",next);aim("D4",add(next,[1,1]));});
   }
   for(const cardinal of [0,2])api.danger({start:o+12.9,end:o+15.15,shape:axis(cardinal,21),label:"覺醒正點十字衝"});
   api.at(o+15.35,w=>{
    heat(w,secondHot,true);aim(firstHot,split2[0]);aim(secondHot,split2[1]);
    spread(w,stackPoint,[firstHot,secondHot]);
    w.cue(secondHot+" 也被點熱風。補師在不同空位，其他六人到隊內分攤。",secondHot+" 熱風。");
   });
   api.zone({start:o+16.45,end:o+19.8,shape:circ(stackPoint,17),color:"rgba(255,211,98,.3)",label:"六人分攤"});
   api.check(o+19.8,"六人火球沒有正確分攤",w=>{
    if(HEALERS.includes(role))return !closeTo(stackPoint,23,w)||"熱風補師不能帶著熱風進六人分攤。";
    return closeTo(stackPoint,17,w)||"雙坦與四 DPS 都要進六人分攤。";
   });
   heatPulses(o+5.7,5,2.2); heatPulses(o+17.9,2,2.0);
   api.at(o+20.2,w=>{
    heat(w,firstHot,false);w.note(firstHot+" 先解除熱風，才可回隊。後熱風補師往隊伍正對面。",firstHot+" 熱風已解除。");
    const startP=heading(start,73);
    spread(w,startP,[secondHot]);aim(secondHot,heading(start+4,73));
    w.cue("留意 ④ 柱原方向。隊伍往 ④ 起跑，後熱風補師在正對面。","");
   });
   return 26;
  },
  dash:(o)=>{
   const distRoute=(blueIndex%2===0?1:2);
   const startP=heading(start,73), otherP=heading(start+4,73);
   const firstMove=o+5.4, secondMove=o+8.2, third=o+11, last=o+13.8, cross=o+17.4;
   const cloneMarks=[];
   api.at(o,w=>{
    windowName="dash";w.remove("boss");
    if(!activeHeat.has(secondHot))heat(w,secondHot,true);
    lanes.forEach((lane,i)=>{
     const id="clone"+i;cloneMarks.push(id);place(w,id,heading(lane,92),i===blueIndex?"藍火 "+nailsNames[i]:nailsNames[i],i===blueIndex?BLUE:FIRE,7);
    });
    spread(w,startP,[secondHot]);aim(secondHot,otherP);
    w.cue("四連衝：四隻依拆柱順序衝。藍火會留一個轉向 45° 的十字；熱風補師仍在大團正對面。","火神分身出現。");
   });
   const limits=[firstMove,secondMove,third,last];
   limits.forEach((end,i)=>{
    api.danger({start:end-1.4,end,shape:axis(lanes[i],22),label:"四連衝 "+nailsNames[i]});
    api.at(end+.04,w=>{
     const clear=heading(lanes[i]+4,95);
     place(w,cloneMarks[i],clear,i===blueIndex?"藍火":nailsNames[i],i===blueIndex?BLUE:FIRE,5);
     if(i!==blueIndex)w.remove(cloneMarks[i]);
     if(i===0){spread(w,heading(start+1,73),[secondHot]);aim(secondHot,heading(start+5,73));w.cue("第一衝已過；沿外側順時針。第二道衝線若還沒判定，不要提前踏入。","第一道直衝已結算。");}
     if(i===1&&distRoute===2){spread(w,heading(start+2,73),[secondHot]);aim(secondHot,heading(start+6,73));}
    });
   });
   heatPulses(o+4.4,6,2.15);
   for(const lane of [lanes[blueIndex]+1,lanes[blueIndex]-1]){
    api.danger({start:cross-1.6,end:cross,shape:axis(lane,25),label:"藍火追加十字",hidden:true});
   }
   api.at(last+.15,w=>w.cue("四隻衝完，還有藍火追加十字；不要急著回中。","四道直衝已結算。"));
   api.at(cross+.04,w=>{
    heat(w,secondHot,false);cloneMarks.forEach(id=>w.remove(id));
    spread(w,[0,0]);w.cue("追加十字結束，熱風也解除了。回王身邊。","熱風已解除。");
   });
   return 21.4;
  },
  tail:(o)=>{
   const tankHeading=mod(diagonal+4), stackPoint=heading(tankHeading+4,24);
   const baits=[0,1,2,3].map(i=>heading(tankHeading+2+i,79));
   const retreat=heading(tankHeading+2,88);
   tankRound(o,"MT",tankHeading);
   api.at(o+6.55,w=>{
    spread(w,stackPoint,BAIT);aim("D3",baits[0]);aim("D4",add(baits[0],[1,1]));
    w.cue("D3／D4 帶尾段四輪地火。其他人靠王，各組等安全再集合。","地火");
   });
   for(let i=0;i<4;i++){
    const p=baits[i], s=o+9+i*2.6;
    snapshotErupt(s,{round:i,targets:BAIT,spots:[p,p],radius:15});
    api.at(s+.06,()=>{const q=baits[i+1]||stackPoint;aim("D3",q);aim("D4",add(q,[1,1]));});
   }
   api.zone({start:o+18.1,end:o+20.95,shape:circ(stackPoint,17),color:"rgba(255,211,98,.3)",label:"分攤"});
   api.check(o+20.95,"尾段火球少人分攤",w=>closeTo(stackPoint,17,w)||"地火結束後全員回來分攤。");
   api.at(o+21.17,w=>{
    wakeTarget=boss.slice();w.remove("boss");place(w,"light",wakeTarget,"覺醒光","#fef5a9",4);
    windowName="titan";spread(w,retreat);w.cue("土神要落在中央，這是距離衰減。全員先退外側；D4 等落地後才拾光。","距離衰減標記出現。");
   });
   api.danger({start:o+23.4,end:o+25.65,shape:circ([0,0],67),label:"土神落地距離衰減"});
   api.at(o+25.72,w=>{
    windowName="pickup";w.cue(role==="D4"?"土神已落地，走到覺醒光上拾取。":"土神落地已結算，把覺醒光留給 D4。","土神落地已結算。");
    if(role!=="D4")aim("D4",wakeTarget);
   });
   api.check(o+30.8,"D4 尚未拾取覺醒光",()=>picked);
   return 32;
  }};
  for(const [id,fn] of Object.entries(sections))if(!selected||selected===id)t+=fn(t);
  return {duration:t,spawn,actions:{hit:"攻擊",guard:"防護／防擊退",utility:HEALERS.includes(role)?"治療・盾":role.endsWith("T")?"挑釁／接仇":"職能技能"}};
 }
};

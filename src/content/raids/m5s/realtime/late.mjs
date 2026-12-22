// Spatial practice scripts based on the original MMW diagrams:
// https://xivstrat.cn/07/m5s/p2 and https://xivstrat.cn/07/m5s/p3
// Relative intervals use MMW's cast/resolution data-time and, for the unlisted
// Remix cadence and final Echo, https://github.com/OverlayPlugin/cactbot/blob/main/ui/raidboss/data/07-dt/raid/r5s.txt.
// Non-interactive waits are shortened between checkpoints. Individual unlisted
// replay attacks are evenly distributed across the sourced mechanic window.
import {waveSteps as makeWaveSteps} from './waves.mjs';
const R=['MT','ST','H1','H2','D1','D2','D3','D4'];
const TH=R.slice(0,4), DPS=R.slice(4);
const P=Math.PI;
const pos=(a,r=12)=>[Math.cos(a)*r,Math.sin(a)*r];
const shift=([x,y],u,v)=>[x+u,y+v];
const map=(f)=>Object.fromEntries(R.map((r,i)=>[r,f(r,i)]));
const shape=(x,y,w,h,a=0)=>({kind:'rect',x,y,w,h,a});
const disk=(r)=>({kind:'circle',x:0,y:0,r});
const donut=(inner)=>({kind:'donut',x:0,y:0,r:30,inner});
const cone=(x,y,a,arc=P/4,r=40)=>({kind:'cone',x,y,a,arc,r});
const prop=(kind,[x,y],label,r)=>({kind,x,y,label,r});
const step=(name,sec,targets,hazards=[],checks=[],props=[])=>({name,sec,targets,hazards,checks,props});
const phase=(id,title,brief,steps)=>({id,title,brief,steps});
const secs=(end,start)=>Number((end-start).toFixed(3));
const spreadAngles=[-5*P/8,-3*P/8,-7*P/8,-P/8,5*P/8,3*P/8,7*P/8,P/8];
const spreadPos=(rad)=>map((r,i)=>pos(spreadAngles[i],rad));
const frogPairs=[['MT','D3'],['ST','D4'],['H1','D1'],['H2','D2']];
const messages={spread:'8 拍：散開，別吃到其他人的圓形判定。',stack:'4 拍：兩人一組，圈內必須剛好兩人。',bait:'伴舞扇形：指定引導位要最接近青蛙，扇形不可碰隊友。',fixed:'扇形重疊：拉開方向，不要與目標站在同一條射線。'};
const rhythm=(pair,pairs,thMark=true)=>pair?pairs.map(roles=>({kind:'stack',roles,target:roles[thMark?0:1],min:2,max:2,r:4,message:messages.stack})):[{kind:'spread',roles:R,r:5,message:messages.spread}];
const bait=(xy,role,fixed=false)=>({kind:'bait',x:xy[0],y:xy[1],role,arc:P/4,r:48,fixed,message:fixed?messages.fixed:messages.bait});
const card=['東','南','西','北'];
const arrows=['→','↘','↓','↙','←','↖','↑','↗'];
const arrow=(angle)=>arrows[((Math.round(angle/(P/4))%8)+8)%8];
const half=(d)=>shape(...pos(d*P/2,10),d%2?40:20,d%2?20:40);
const safeHalf=(d,depth=10)=>map((r,i)=>{
  const a=(d+2)*P/2, center=pos(a,depth+(i<4?-.25:.25)), offset=pos(a+P/2,((i%4)-1.5)*1.2);
  return shift(center,...offset);
});
const inout=(inside)=>inside?donut(5):disk(7);
const eightGrid=(sx,sy)=>map((r,i)=>[sx*((i%4)-1.5),sy*(i<4?-1:1)]);
const floor=(flag)=>Array.from({length:64},(_,i)=>i).filter(i=>((i%8+Math.floor(i/8))%2===Number(flag))).map(i=>shape(-17.5+5*(i%8),-17.5+5*Math.floor(i/8),5,5));
const set=(targets,roles,xy,gap=0.7)=>{roles.forEach((r,i)=>targets[r]=shift(xy,(i-(roles.length-1)/2)*gap,0));};
const waypointCell=(i)=>i*5-17.5;
const shuffle=(xs,rng)=>{
  const a=[...xs];
  for(let i=a.length-1;i>0;i--){const j=rng(i+1);[a[i],a[j]]=[a[j],a[i]];}
  return a;
};
const seedPick=(seed)=>{
  let n=0x93f1ab37;
  for(const c of String(seed)) n=Math.imul(n^c.codePointAt(0),0x01000193);
  return (m)=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return Math.floor(n*m/0x100000000);};
};
function frogP2(safeNorth,pair){
  const t={};
  if(safeNorth){
    const order=[['MT','D3'],['ST','D4'],['D1','H1'],['D2','H2']];
    for(let i=0;i<4;i++) set(t,order[i],[(i%2?-1:1)*-3.4,i<2?-13.5:13.5],0);
    for(let i=0;i<4;i++) for(let j=0;j<2;j++) t[order[i][j]][1]=(i<2?-1:1)*(pair?12+j*.8:11+6*j);
  }else{
    const order=[['MT','D3'],['ST','D4'],['D1','H1'],['D2','H2']];
    for(let i=0;i<4;i++) for(let j=0;j<2;j++) t[order[i][j]]=[(i%2?1:-1)*(pair?12+j*.8:11+6*j),(i<2?-1:1)*3.4];
  }
  const hazards=safeNorth?[shape(-12.5,0,15,40),shape(12.5,0,15,40),shape(0,0,10,20)]:[shape(0,-12.5,40,15),shape(0,12.5,40,15),shape(0,0,20,10)];
  return {t,hazards};
}
// Stay in assigned waymark color, following actual spotlight rotation.
const colorsTH=['MT','ST','H2','H1'], colorsDPS=['D3','D4','D2','D1'];
const colorAngle=(i)=>-3*P/4+i*P/2;
function disco(spotOffset,move,thShort){
  return [0,1].map(wave=>{
    const lightTH=wave===0?thShort:!thShort;
    const light=lightTH?colorsTH:colorsDPS, baiters=lightTH?colorsDPS:colorsTH;
    const spotPhase=(spotOffset+wave)%2;
    const t={},checks=[],props=[];
    for(let i=0;i<4;i++){
      const spotA=colorAngle(i)+spotPhase*P/4;
      const xy=pos(spotA,16), src=pos(spotA,7.5);
      // Lamp and frog share the same color radial, so outward bait would cleave the dancer.
      t[light[i]]=xy; t[baiters[i]]=shift(src,...pos(spotA+move*P*3/8,4.5));
      const initial=pos(spotA-move*P/4,16);
      props.push({...prop('spotlight',initial,`${wave===0?10:20} 秒`,2.7),to:xy},prop('frog',src,'伴舞'));
      checks.push({kind:'near',roles:[light[i]],x:xy[0],y:xy[1],r:2.7,message:'倒數歸零時，去自己色標的聚光燈。'},bait(src,baiters[i]));
    }
    const cue=wave===0?` · 燈光${move>0?'順':'逆'}時針`:' · 換人引導';
    return {...step(`激熱跳舞街${cue} · ${lightTH?'坦補踩燈':'輸出踩燈'}`,wave===0?secs(335.964,324.141):secs(346.038,335.964),t,[],checks,props),freeze:light,status:map(role=>light.includes(role)?'舞姿倒數・聚光燈':'伴舞扇形・找同色青蛙')};
  });
}
function replay(rng,side,castAt,firstHeroHit,recordHit,recordAlreadySet=false){
  const count=2+rng(3), front=rng(2)?0:2, swords=[...Array(count).fill(front),(front+2)%4];
  const record=recordAlreadySet?'定格與播放':`放入 ${side?'A':'B'} 面`;
  const steps=[step(`${record} · 先${card[front]} ${count} 次，再${card[(front+2)%4]}`,secs(firstHeroHit,castAt)-0.9,safeHalf(front,2))];
  steps[0].status=map(()=>`已錄入 ${side?'A':'B'} 面`);
  // The analysis log gives first cast and A/B damage, not each individual replay swipe.
  // Reserve the last 2.0s for the record resolution; divide the span among the swipes.
  const replayInterval=(recordHit-firstHeroHit-2)/count;
  swords.forEach((d,i)=>steps.push(step(`定格與播放 · ${i+1}/${swords.length}`,i===0?.9:replayInterval,safeHalf(d,1.1),[half(d)],[],[prop('frog',[0,0],arrow(d*P/2))])));
  const spots={MT:[-3.75,-3.75],ST:[-3.75,3.75],H1:[0,-8],H2:[0,8],D1:[3.2,3.75],D2:[3.8,3.75],D3:[3.2,-3.75],D4:[3.8,-3.75]};
  if(side){
    const groups=[['MT','ST'],['H1','H2'],DPS], targets=groups.map(g=>g[rng(g.length)]);
    const allowed=role=>role==='D1'||role==='D2'?['D1','D2']:role==='D3'||role==='D4'?['D3','D4']:[role];
    // MT and ST are separate western quadrants; only the marked tank casts a cone.
    // DPS of the same combat range share one east-side quadrant (the macro).
    steps.push(step('播放 A 面 · 職能分散',2,spots,[],targets.map(r=>({...bait([0,0],r,true),allow:allowed(r)}))));
  }else{
    const teams=[['H1','MT','D3','D4'],['H2','ST','D1','D2']];
    steps.push(step('播放 B 面 · 四四分攤',2,spots,[],teams.map(roles=>({kind:'lineStack',roles,target:roles[0],min:4,max:4,r:4,message:'B 面：兩道直線各需四人。'}))));
  }
  return steps;
}
function buster(){
  const t=eightGrid(2,10);
  t.MT=[-5,-12];t.ST=[5,-12];
  for(const [i,r] of R.slice(2).entries()) t[r]=[((i%3)-1)*5,8+(i>2?3:0)];
  return step('經典銘心 · 雙坦扇形',5,t,[],[bait([0,0],'MT',true),bait([0,0],'ST',true)]);
}
function overlapSafe(d,third=false,side=0){
  const a=d*P/2;
  const hazards=[cone(0,0,a+3*P/4,P,48),cone(0,0,a-3*P/4,P,48)];
  if(third)hazards.push(half(side));
  const center=pos(a+(third?(side===0?1:-1)*(d===3?-1:1)*P/8:0),12);
  const t=map((r,i)=>shift(center,((i%4)-1.5)*.9,i<4?-.7:.7));
  return {t,hazards};
}
function crossBaits(vertical,sides,thFirst,spawn){
  const lanes=vertical?[1,0]:[0,1];
  const hazard=(k,w)=>shape(k*lanes[0],k*lanes[1],vertical?w:40,vertical?40:w);
  const hazards=sides?[hazard(0,20)]:[hazard(-12.5,15),hazard(12.5,15)];
  const t={},checks=[],props=[];
  for(let i=0;i<4;i++){
    const a=colorAngle(i),src=pos(a,7.4);
    const tank=colorsTH[i],damage=colorsDPS[i],baitRole=thFirst?tank:damage,waitRole=thFirst?damage:tank;
    const axisSign=Math.sign(vertical?src[0]:src[1]), otherSign=Math.sign(vertical?src[1]:src[0]);
    const baitAlong=axisSign*(sides?10.8:4.2), waitAlong=axisSign*(sides?11.1:1.0);
    const baitCross=otherSign*(sides?5.8:8.3), waitCross=otherSign*(sides?0.6:3.4);
    t[baitRole]=vertical?[baitAlong,baitCross]:[baitCross,baitAlong];
    t[waitRole]=vertical?[waitAlong,waitCross]:[waitCross,waitAlong];
    props.push(prop('frog',src,'伴舞'));
    checks.push(bait(src,baitRole));
  }
  for(const side of [-1,1]){
    const start=vertical?[side*10,spawn*19]:[spawn*19,side*10];
    const end=vertical?[side*10,-spawn*19]:[-spawn*19,side*10];
    const turned=vertical?[sides?0:side*19,end[1]]:[end[0],sides?0:side*19];
    props.push({...prop('frog',start,sides?'向內':'向外'),via:end,to:turned});
  }
  return {t,hazards,checks,props};
}
function floorBeat(pair,parity,thMark){
  const lane={MT:[1,-1],ST:[2,-1],D3:[1,-3],D4:[2,-3],D1:[1,1],D2:[2,1],H1:[1,3],H2:[2,3]};
  const t=map(r=>{
    const [laneIndex,row]=lane[r], y=(row<0?-1:1)*(Math.abs(row)===1?3.75:12.5), rowIndex=Math.floor((y+20)/5);
    const firstColumn=laneIndex*2, c=(firstColumn+rowIndex)%2===Number(parity)?firstColumn+1:firstColumn;
    return [waypointCell(c),y];
  });
  if(pair)for(const [a,b] of [['MT','D3'],['ST','D4'],['D1','H1'],['D2','H2']]) t[b]=shift(t[a],.65,0);
  return step(pair?'熱舞場地 · 4 拍分攤':'熱舞場地 · 8 拍分散',5,t,floor(parity),rhythm(pair,frogPairs,thMark));
}

export function late(seed){
  const rng=seedPick(seed), result=[];
  const thMark=()=>rng(2)===0, roll=()=>rng(2)===0;
  const variant=roll(), firstPair=roll(), firstSide=roll();
  const southBoss=[variant?5:-5,14], bendBoss=[0,14];
  const waveSetup={...step(`放入 ${firstSide?'A':'B'} 面 · MT 拉王至南方`,4,spreadPos(8)),boss:[0,0],bossTo:southBoss};
  waveSetup.targets.MT=[southBoss[0],18];
  const waveSteps=makeWaveSteps(variant,firstPair,thMark(),thMark()).map((s,i,all)=>({
    ...s,
    boss:s.waveSecond&&all[i-1]?.waveSecond?bendBoss:southBoss,
    bossTo:s.waveSecond&&!all[i-1]?.waveSecond?bendBoss:undefined,
    status:map(r=>[s.status?.[r], `已錄入 ${firstSide?'A':'B'} 面`].filter(Boolean).join('　')),
  }));
  const weave=roll(), swap=(first)=>[step(first?'外側 · 鋼鐵':'內側 · 月環',secs(261.122,253.76),spreadPos(first?12:4),[inout(!first,8)]),step(first?'內側 · 月環':'外側 · 鋼鐵',2.5,spreadPos(first?4:12),[inout(first,8)])];
  result.push(phase('waves','舞浪全開','地火由北向南推進。處理第一次節奏時，近戰組留南、遠程組留北；等地火拐彎，再調整南側站位。',[
    waveSetup,...waveSteps,...swap(weave),...replay(rng,firstSide,266.1,271.1,275.233,true),buster(),step('歡慶時刻 · 全體傷害',5,spreadPos(8)),
  ]));

  const safeNorth=roll(), frogPair=roll(), frogs=frogP2(safeNorth,frogPair);
  const strips=[], turns=[],spawns=[roll()?1:-1,roll()?1:-1];
  for(const axis of [0,1]) for(const side of [-1,1]){
    const start=axis===0?[side*5,-19*spawns[axis]]:[-19*spawns[axis],side*5];
    const end=axis===0?[side*5,19*spawns[axis]]:[19*spawns[axis],side*5];
    const out=(axis===0)===safeNorth;
    const turn=axis===0?[out?side*19:0,end[1]]:[end[0],out?side*19:0];
    strips.push({...prop('frog',start,'划線'),to:end});
    turns.push({...prop('frog',end,out?'相背':'相向'),to:turn});
  }
  result.push(phase('frog-lanes','青蛙劃線・節奏','從 A／C 出發的一組折返時相背，選 A／C 外側；相向就選 B／D 外側。在安全帶內照節奏分攤或分散。',[
    step('青蛙劃線 · 先看折返方向',secs(311.014,301.849),spreadPos(7),[],[],strips),
    step(frogPair?'4 拍節奏 · 雙人':'8 拍節奏 · 分散',5,frogs.t,frogs.hazards,rhythm(frogPair,frogPairs,thMark()),turns),
  ]));
  result.push(phase('disco-frogs','激熱跳舞街・輪流引導','短倒數先踩燈、長倒數先引導；下一輪換手。聚光燈及青蛙皆按同色標點分配，引導扇形不要掃進燈。',[
    ...disco(rng(2),roll()?1:-1,roll()),...replay(rng,roll(),347.508,352.508,356.641),step('歡慶時刻 · 全體傷害',5,spreadPos(8)),
  ]));

  const thEncore=roll(),supportOrder=shuffle(TH,rng), dpsOrder=shuffle(DPS,rng);
  const encore=[];
  let previous=null;
  const encoreTime=[383.956,386.404,388.855,391.306,393.757,396.208,398.656,401.111,403.711];
  for(let i=0;i<9;i++){
    const inside=i%2===1, target=i<8?(i%2===Number(thEncore)?supportOrder:dpsOrder)[i>>1]:null;
    const destinations=spreadPos(i===8?7:inside?3.6:9);
    if(previous){
      const active=TH.includes(previous)?TH:DPS;
      const other=active.filter(k=>k!==previous).sort((x,y)=>{
        const a=spreadAngles[R.indexOf(previous)], d=(role)=>Math.abs(Math.atan2(Math.sin(a-spreadAngles[R.indexOf(role)]),Math.cos(a-spreadAngles[R.indexOf(role)])));
        return d(x)-d(y);
      })[0];
      destinations[previous]=[...destinations[other]];
    }
    const note=i===8?'第九拍 · 最後的復讀扇形':`返場夜狂熱 · ${inside?'月環':'鋼鐵'} · ${target} 扇形`;
    encore.push({...step(note,secs(encoreTime[i],i===0?378.474:encoreTime[i-1]),destinations,i===8?[]:[inout(inside)],target?[{...bait([0,0],target,true),replay:true}]:[]),repeat:!!previous,marks:target?[target]:[],memoryRole:previous});
    previous=target;
  }
  const dance=Array.from({length:8},()=>rng(4));
  for(let i=0;i<8;i++){
    const d=dance[i];
    encore.push(step(`徹夜狂歡 · ${i+1}／8`,i===0?secs(411.05,405.25):i===1?1.6:1.5,safeHalf(d,3),[half(d)],[],dance.map((direction,j)=>({...prop('frog',[-16.8+j*4.8,-18.7],arrow(direction*P/2)),active:j===i}))));
  }
  encore.push(step('在這停頓！ · 舞步結算',secs(429.596,421.65),spreadPos(8)));
  result.push(phase('encore','返場夜狂熱・徹夜狂歡','先切換鋼鐵／月環並保持八方扇形距離；再依青蛙舉手的方向躲半場刀。這次沒有 α／β 炸彈。',encore));

  const frogSide=rng(4), side1=rng(4), side2=rng(4), kingSide=roll()?0:2;
  // The cut boundary passes through its dancer's diagonal and the boss.
  // Associate the cue with that body, even if the adjacent pair moved to a
  // different side. The same two dancers can leave either northern/southern wedge.
  const dancers=(spawn,hazards)=>[-1,1].map(i=>{
    const origin=spawn*P/2+i*P/4;
    const cut=hazards.slice(0,2).reduce((a,b)=>Math.abs(Math.cos(a.a-origin))<Math.abs(Math.cos(b.a-origin))?a:b);
    return prop('frog',pos(origin,16),arrow(cut.a));
  });
  const dan=(d,spawn,n)=>{
    const {t,hazards}=overlapSafe(d);
    return step(`青蛙左右刀 · 第 ${n} 組`,n===1?5:secs(460.293,456.194),t,hazards,[],dancers(spawn,hazards));
  };
  const lineVertical=roll(), sideSafe=roll(), lineSpawn=roll()?1:-1;
  const first=crossBaits(lineVertical,sideSafe,true,lineSpawn), second=crossBaits(!lineVertical,!sideSafe,false,-lineSpawn);
  const lastSafe=roll()?1:3,lastKing=roll()?0:2,lastSpawn=roll()?0:2;
  const last=overlapSafe(lastSafe,true,lastKing);
  result.push(phase('frog-finale','青蛙舞團・小運動會','先後躲過兩組青蛙和王的左右刀。接著坦補先引導、輸出後引導，不要站進青蛙劃線的發光區；末輪王與兩隻青蛙會同時攻擊。',[
    dan(side1,frogSide,1),dan(side2,(frogSide+2)%4,2),
    {...step('王的左右刀',secs(464.255,460.293),safeHalf(kingSide),[half(kingSide)]),cue:arrow(kingSide*P/2)},
    step('劃線 · 坦補引導扇形',secs(481.188,471.688),first.t,first.hazards,first.checks,first.props),step('劃線 · 重新找安全帶',secs(487.689,481.188),spreadPos(10)),
    step('劃線 · 輸出引導扇形',secs(497.178,487.689),second.t,second.hazards,second.checks,second.props),
    {...step('青蛙與王 · 同時左右刀',secs(506.674,501.584),last.t,last.hazards,[],dancers(lastSpawn,last.hazards)),cue:arrow(lastKing*P/2)},buster(),
  ]));

  const endPair=roll(), endStartParity=roll(), endSteel=roll(), end=[];
  // Cactbot captures the individual checkerboard hits every ~4 s. Align the
  // repeated packet cadence to XivStrat's first Rhythm cast resolution (532.737).
  // Rhythm and in/out stay separate from the nearby grid impacts (not a combined proxy hit).
  const p=(n)=>n%2===0?endStartParity:!endStartParity;
  // Start preparation at the boss reposition (519.900), before the floor cast.
  // The first impact comes only .557 s after the cast ends, so waiting for cast end is too late.
  let lastFloorTime=519.9;
  function floorEvent(at,s,nextPulse){
    // Keep the imminent hot parity visible throughout a concurrent mechanic.
    // A pulse can resolve damage, but non-floor casts only carry this display.
    end.push({...s,sec:secs(at,lastFloorTime),floorDisplay:nextPulse===undefined?undefined:floor(p(nextPulse))});
    lastFloorTime=at;
  }
  function tile(at,idx,targets=floorBeat(false,p(idx),true).targets){
    floorEvent(at,step('熱舞場地 · 交替跳格',1,targets,floor(p(idx))),idx);
  }
  function radial(inside,parity){
    const y=inside?-2.5:-8.8,row=Math.floor((y+20)/5);
    const c=(row+3)%2===Number(parity)?4:3;
    return map((r,j)=>[waypointCell(c)+(j%4-1.5)*.7,y+(inside?0:(j<4?-.35:.35))]);
  }
  tile(525.137,-1);
  tile(529.137,0);
  const beat1=floorBeat(endPair,p(1),thMark());
  floorEvent(532.737,{...beat1,hazards:[]},1);
  tile(533.137,1,beat1.targets);
  tile(537.137,2);
  const radial1=radial(!endSteel,p(3));
  floorEvent(540.886,step(!endSteel?'熱舞場地 · 月環':'熱舞場地 · 鋼鐵',1,radial1,[inout(!endSteel)]),3);
  tile(541.137,3,radial1);
  const radial2=radial(endSteel,p(4));
  floorEvent(543.186,step(endSteel?'熱舞場地 · 月環':'熱舞場地 · 鋼鐵',1,radial2,[inout(endSteel)]),4);
  tile(545.137,4,radial2);
  tile(549.137,5);
  const beat2=floorBeat(!endPair,p(6),thMark());
  floorEvent(552.874,{...beat2,hazards:[]},6);
  tile(553.237,6,beat2.targets);
  floorEvent(559.998,step('歡慶時刻 · 全體傷害',1,spreadPos(8)));
  floorEvent(570.162,step('歡慶時刻 · 再一次全體傷害',1,spreadPos(8)));
  end.push(step('舞團終演',3,spreadPos(8)),step('高能夜狂熱 · 狂暴倒數',12,spreadPos(8)));
  result.push(phase('final-floor','熱舞場地・最後節奏','在自己的一對格子左右橫移。先躲地板，再配合 4／8 拍及鋼鐵／月環；本段沒有聚光燈。狂暴為練習時間軸終點，不模擬輸出。',end));
  return result;
}

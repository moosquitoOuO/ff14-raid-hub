// Original MMW: https://xivstrat.cn/07/m5s/p2 . Rhythm resolutions are at
// 242.454s and 250.611s. The independent encounter observer times the first
// tile packet ~4s after the setup cast and subsequent packets 2.1s apart:
// https://github.com/awgil/ffxiv_bossmod/blob/master/BossMod.Modules/Dawntrail/Savage/RM05SDancingGreen/RM05SDancingGreenStates.cs
// Its tile mask retains swept rows, with an extra north-edge mask on packets 2–7.
import {roles} from './rules.mjs';
const cell = i => 5*i-17.5;
const pairs = [['MT','D1'],['ST','D2'],['H1','D3'],['H2','D4']];
const south = [2,5];
export function waveSteps(variant,firstPair,firstTH,secondTH) {
  const north = variant ? [3,6] : [1,4];
  const beatTime = [242.454,250.611];
  const firstFire = 228.804+3.5+4;
  const period = 2.1;
  const rounds = [];
  let prev = 228.804;
  const steps = [];
  function add(at,name,targets,hazards,checks,waveSecond,marks=[],cast=null,preview=hazards,fireRow=null) {
    const props = preview.map(h=>({kind:"fire", x:h.x,y:h.y-1,to:[h.x,h.y],r:.85}));
    const status = cast ? Object.fromEntries(roles.map(role=>[role,"王正在讀條："+cast])) : undefined;
    steps.push({sec:at-prev,name,targets,hazards,checks,waveSecond,marks,props,status,fireRow});
    prev=at;
  }
  for (let i=0;i<2;i++) {
    const pair = i ? !firstPair : firstPair;
    const th = i ? secondTH : firstTH;
    const checks = pair ? pairs.map(roles=>({
      kind:'stack',roles,target:roles[th?0:1],r:4,min:2,max:2,
      message:'4 拍：確認相對應的兩人分攤',
    })) : [{kind:'spread',roles,r:5,message:'8 拍：與其他人相隔超過五米'}];
    const marks = pair ? checks.map(c=>c.target) : roles;
    const targets={};
    for(let k=0;k<2;k++) {
      const [tank,melee]=pairs[k], [heal,ranged]=pairs[k+2];
      const nearX=cell((i?south:north)[k]), farX=cell(north[k]);
      targets[tank]=[nearX,16.8]; targets[melee]=[nearX,pair?17.45:10];
      targets[heal]=[farX,-2.5]; targets[ranged]=[farX,pair?-3.15:-8];
    }
    const cast = pair ? "4 拍節奏" : "8 拍節奏";
    const castAt = beatTime[i] - 5;
    rounds.push({pair,checks,marks,targets,cast,castAt});
  }
  function footprint(row) {
    const tiles=[];
    for(let y=0;y<=row;y++) {
      const northEdge=y===0 && row>=1 && row<=6;
      const safe=northEdge?[]:y===4?[...new Set([...north,...south])]:y>=5?south:north;
      for(let x=0;x<8;x++) if(!safe.includes(x)) tiles.push({
        kind:'rect',x:cell(x),y:cell(y),w:5,h:5,show:true,message:'地火已掃過這一排',
      });
    }
    return tiles;
  }
  const events=[
    ...rounds.map((r,i)=>({at:r.castAt,kind:'cast',i})),
    ...rounds.map((r,i)=>({at:beatTime[i],kind:'rhythm',i})),
    ...Array.from({length:8},(_,row)=>({at:firstFire+row*period,kind:'fire',row})),
  ].sort((a,b)=>a.at-b.at);
  for(const e of events) {
    const second=prev>=beatTime[0];
    const r=rounds[Number(second)];
    const casting=prev>=r.castAt&&prev<beatTime[Number(second)];
    const marks=casting?r.marks:[], cast=casting?r.cast:null;
    if(e.kind==='cast'){
      const next=events.find(f=>f.kind==='fire' && f.at>e.at);
      add(e.at,'舞浪全開 · 讀取節奏',r.targets,[],[],second,[],null,next?footprint(next.row):[]);
      const alreadySwept=events.filter(f=>f.kind==='fire'&&f.at<e.at).at(-1);
      if(alreadySwept) steps.at(-1).floorDisplay=footprint(alreadySwept.row);
    } else if(e.kind==='rhythm'){
      add(e.at,r.pair?'4 拍節奏 · 雙人分攤':'8 拍節奏 · 全員散開',r.targets,[],r.checks,second,marks,cast);
      // Keep the traced shape visible at the rhythm without dealing another fire packet.
      steps.at(-1).floorDisplay=footprint(second?7:3);
    } else {
      const field=footprint(e.row);
      add(e.at,'舞浪全開 · 地火第 '+(e.row+1)+' 排',r.targets,field,[],second,marks,cast,field,e.row);
    }
  }
  // MapEffect 0x0C after packet 8 moves the retained mask one row south.
  // Omit off-board squares, and do not model unsupported additional packets.
  const tail=footprint(7).filter(h=>h.y<cell(7)).map(h=>({...h,y:h.y+5}));
  const followup={...rounds[1].targets};
  for(let k=0;k<2;k++) {
    const [tank,melee]=pairs[k];
    // Row six previously had only the common gaps; the shifted bend now
    // opens the matching original lane again. MT/ST close in via row seven.
    followup[tank]=[cell(south[k]),12.5];
    followup[melee]=[cell(north[k]),7.5];
  }
  add(firstFire+8*period,'舞浪全開 · 地火最後一輪',followup,tail,[],true,[],null,tail,8);
  add(253.760,'舞浪全開 · 王回場中前',followup,[],[],true,[],null,[]);
  steps.at(-1).floorDisplay=tail;
  return steps;
}

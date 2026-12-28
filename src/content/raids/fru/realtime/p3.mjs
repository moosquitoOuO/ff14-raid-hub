// FRU P3, JP PF / Traditional Chinese 日野 (Lily Doll, Atobe/Poni Kone, Apoc-origin).
// Observed spell sizes from TC Action data and BossMod FRU; exact actor animations/HP not simulated.
import {roles,TH,DPS,polar,rotate,shuffle,byRole,circle,donut,rect,cone,spread,stack,prop,dist} from './helpers.mjs';
import {hit,angle,delta} from './rules.mjs';
const step=(name,sec,targets,extra={})=>({name,sec,targets,boss:[0,0],bossRadius:4.5,bossLabel:'暗之巫女',...extra});
const err=(who,msg)=>({who,msg});
const sum=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const scale=(p,n)=>p.map(v=>v*n);
const norm=p=>Math.hypot(...p);
const unit=(p)=>norm(p)>1e-7?scale(p,1/norm(p)):[0,0];
const fromAng=a=>[Math.cos(a),Math.sin(a)];
const deg=n=>n*Math.PI/180;
const compass=n=>((n%360)+360)%360;
const groupAt=(rs,p,spacing=.4)=>Object.fromEntries(rs.map((k,i)=>[k,sum(p,[((i%2)-.5)*spacing,(Math.floor(i/2)-(Math.ceil(rs.length/2)-1)/2)*spacing])]));
const center=groupAt(roles,[0,0],.45);
const relMarks=['晚③／冰','早②','中②','晚②','早③／冰','晚①','中①','早①'];
const targetName=(r)=>r.fire==='ice'?'冰':r.fire===10?'早火':r.fire===20?'中火':'晚火';
export function relativityPattern(random){
  const th=shuffle(TH,random), d=shuffle(DPS,random), iceTH=random()<.5, base=45*Math.floor(random()*8);
  // Poni Kone's macro gives distinct marker numbers to the two early DPS / late TH.
  // Number order is unconstrained by role, represented by the shuffled assignment.
  // Tuufless 2026-11-13 correction c1b200b3: exactly four eruption,
  // three eyes, one water. The older XIVJP 3–4 count is superseded;
  // TH mid always has eruption, regardless of the ice holder.
  const spec=[
    [th[0],iceTH?'ice':10,180,'早③／冰',2,16,'erupt'],
    [th[1],20,270,'中①',3,16,'erupt'],
    [th[2],30,225,'晚①',1,26,'eye'],
    [th[3],30,135,'晚②',1,26,'eye'],
    [d[0],10,315,'早①',2,16,'erupt'],
    [d[1],10,45,'早②',2,16,'erupt'],
    [d[2],20,90,'中②',3,16,'water'],
    [d[3],iceTH?30:'ice',0,'晚③／冰',1,26,'eye'],
  ];
  const data=Object.fromEntries(spec.map(([k,fire,dir,marker,wave,ret,end])=>[k,{fire,dir:compass(dir+base),marker,wave,ret,end,spin:random()<.5?1:-1}]));
  // Holy candidates use the observed no-same-timer subset. Sources disagree on
  // the exact holy recipient RNG, so do not claim this is its exhaustive distribution.
  // Ice holder is never the holy carrier at 20, and all three holy carriers are distinct.
  const holy={};
  for(const t of [10,20,30]){
    const legal=roles.filter(k=>!Object.values(holy).includes(k)&&data[k].fire!==t&&!(t===20&&data[k].fire==='ice'));
    holy[t]=shuffle(legal,random)[0];
  }
  return {data,holy,base,iceTH};
}
const relClock=r=>polar(r.dir,9.5);
const relReturn=r=>polar(r.dir,r.end==='erupt'?9:r.end==='water'?2:2.2);
const relBait=r=>sum(relClock(r),scale(fromAng(angle(polar(r.dir,1))-r.spin*deg(67.5)),1.55));
function relStatus(p,t){
  return k=>{const r=p.data[k],ft=r.fire==='ice'?20:r.fire;
    const bits=[r.marker];
    if(t<=ft) bits.push((r.fire==='ice'?'冰':'火')+' '+Math.ceil(ft-t)+'s');
    const ht=Object.keys(p.holy).find(h=>p.holy[h]===k);
    if(ht&&t<=+ht)bits.push('神聖 '+Math.ceil(+ht-t)+'s');
    if(t<=r.ret)bits.push('回返設置 '+Math.ceil(r.ret-t)+'s');
    else if(t<=40)bits.push('回返 '+Math.ceil(40-t)+'s');
    if(t<=43)bits.push(({erupt:'噴發',eye:'視線',water:'水花'})[r.end]+' '+Math.ceil(43-t)+'s');
    return bits.join('・');
  };
}
function beam(src,a,length=50){return rect(sum(src,scale(fromAng(a),length/2)),a,length,5,{message:'被罪熔毀旋轉光束命中'});}
const ticks=[0,2,3,4,5,6,7,8,9,10];
function relWaveEvents(){
  const o={};for(let w=1;w<=3;w++)for(let i=0;i<10;i++){
    const t=16+(w-1)*10+ticks[i];(o[t]??=[]).push({wave:w,shot:i});
  }return o;
}
function relativeTargets(p,t){
  const {data}=p;
  if(t===10||t===20||t===30)return byRole(k=>data[k].fire===t?polar(data[k].dir,14):center[k]);
  if(t===16)return byRole(k=>data[k].wave===1?relBait(data[k]):relReturn(data[k]));
  if(t===26)return byRole(k=>data[k].wave===2?relBait(data[k]):data[k].ret===26?relReturn(data[k]):center[k]);
  if(t===36)return byRole(k=>data[k].wave===3?relBait(data[k]):center[k]);
  if(t>=40&&t<=44)return byRole(k=>t===40?center[k]:relReturn(data[k]));
  // Between first shots, moving in immediately lets all non-fire recipients stack.
  // Begin travel for upcoming baits 2s before it resolves.
  if(t===18||t===19)return relativeTargets(p,20);
  if(t===25)return relativeTargets(p,26);
  if(t===28||t===29)return relativeTargets(p,30);
  if(t===35)return relativeTargets(p,36);
  return center;
}
const nearestTo=(src,pos)=>roles.reduce((a,b)=>dist(src,pos[a])<=dist(src,pos[b])?a:b);
function relBeamAdvice(p,wave,pos){
  const result=[];
  for(const k of roles.filter(k=>p.data[k].wave===wave)){
    const nearest=nearestTo(relClock(p.data[k]),pos);
    if(nearest===k)continue;
    // The first ray chooses the actual closest player. Neither marker identity
    // nor the recommended laser order is an encoded targeting filter.
    result.push(err(nearest,'日野提醒：錯誤引導沙漏（宏標記應為 '+k+'）'),err(k,'日野提醒：未成為自己負責沙漏的最近玩家'));
  }
  return result;
}
// Fire and hourglass hits grant 12s Fire Resistance Down II; the actual
// previous hit (not the assigned bait identity) determines eligibility.
function relFireHit(k,t,mem,failures){
  mem.p3FireResist??={};
  if((mem.p3FireResist[k]??-Infinity)>t)failures.push(err(k,'火屬性耐性降低期間再次被爆火／罪熔毀命中'));
  mem.p3FireResist[k]=t+12;
}
function relBeamCheck(p,events,pos,mem,t){
  const result=[];mem.p3Rays??={};
  for(const {wave,shot} of events){
    for(const k of roles.filter(k=>p.data[k].wave===wave)){
      const r=p.data[k],src=relClock(r),key=k;
      if(shot===0){
        const nearest=nearestTo(src,pos);
        if(dist(src,pos[nearest])<.01)result.push(err(nearest,'不可與沙漏完全重疊，光束沒有方向'));
        mem.p3Rays[key]={angle:angle(pos[nearest],...src),target:nearest};
      }
      const record=mem.p3Rays[key]||{angle:angle(relBait(r),...src),target:k};
      const h={...beam(src,record.angle+r.spin*deg(15)*shot,shot?50:60),relativityBeam:true};
      mem.resolvedShapes.push(h);
      for(const who of roles)if((shot===0&&who===record.target)||hit(h,pos[who])){
        relFireHit(who,t,mem,result);
        if(shot>0||who!==record.target)result.push(err(who,'被罪熔毀光束命中（沙漏 '+r.marker+' 第'+(shot+1)+'發）'));
      }
    }
  }
  return result;
}
function relBeamProps(p,events,mem){
  const props=[];
  for(const {wave,shot} of events)for(const k of roles.filter(k=>p.data[k].wave===wave)){
    const r=p.data[k],src=relClock(r),a=mem.p3Rays?.[k]?.angle;
    // Only already-locked sweep directions are shown to users; first cast has a rotation indicator.
    if(shot>0&&Number.isFinite(a))props.push(beam(src,a+r.spin*deg(15)*shot,50));
  }return props;
}
function relativitySteps(random){
  const p=relativityPattern(random),{data}=p,events=relWaveEvents(),returnSlots=byRole(k=>relReturn(data[k]));
  const gazeFace=byRole(k=>angle(returnSlots[k]));
  const ts=[10,16,18,19,20,21,22,23,24,25,26,28,29,30,31,32,33,34,35,36,38,39,40,41,42,43,44,45,46];
  let prior=0;
  const steps=ts.map(t=>{
    const duration=t-prior,start=prior;prior=t;
    const fire=roles.filter(k=>data[k].fire===t),firing=events[t]||[],firstWave=firing.find(e=>e.shot===0)?.wave;
    const ret=roles.filter(k=>data[k].ret===t);
    const visProps=(mem,step,localTime=0)=>[
      ...roles.map(k=>{const d=data[k],reveal=11+(d.wave-1)*10,now=start+localTime;
        // The observed rotation tell precedes each first laser by 5s.
        // Angle here is ornamental ring phase, not a preview of the laser's facing.
        const color=d.wave===1?'#f6d665':d.wave===3?'#bd93e3':'#8ed4aa';
        const showSpin=now+1e-6>=reveal&&now<reveal+5;
        return {...prop(relClock(d),'沙漏',color,1.05),
          ...(showSpin?{rotationCue:{spin:d.spin,angle:d.spin*(now-reveal)*Math.PI*1.25}}:{})};}),
      ...Object.entries(mem.p3Returns||{}).map(([k,r])=>prop(r,k+'回返','#65b4f4',.5)),
    ];
    const finalReturn=byRole(k=>returnSlots[k]),targets=relativeTargets(p,t);
    let title='時間壓縮・絕／迴避轉動光束',cue='光束已按起始方向轉動；在自己處理完成後回中央，避免光束及其他人的爆炎。';
    if(fire.length){title='時間壓縮・絕／'+({10:'早',20:'中',30:'晚'})[t]+'火與神聖';
      cue='黑暗大火焰與黑暗神聖即將到期；按剩餘時間與宏標記處理。'+(t===20?'冰封同時在中央爆發，靠內抱團。':'');}
    if(t===16||t===26){title='時間壓縮・絕／回返'+(t===16?'①':'②')+'與沙漏引導';cue='看各沙漏旋轉箭頭，負責者引導向外；回返倒數歸零會記錄你此刻的位置。';}
    if(t===36){title='時間壓縮・絕／慢沙漏引導';cue='最後兩個慢沙漏；中火玩家引導，第一發後避開並準備面向外側。';}
    if(t===40){title='回返・強制返回存檔';cue='回返將強制移回存檔點，現在就要朝安全方向（以回返位置為準）。';}
    if(t===43){title='暗影之眼／黑暗大水花／暗炎噴發';cue='回返暈眩中，各延遲法術同時結算；不能再靠走位改變存檔。';}
    if(t===45||t===46){title='等待暈眩結束';cue='光束仍有尾段，待結束再集合。';}
    const held=t>40&&t<=44,checkpts=t===10?{initial:center}:{};
    return step(title,duration,held?finalReturn:targets,{...checkpts,propsAt:visProps,
      cueTeachOnly:true,cueLive:'',
      ...(t===10?{links:roles.filter(k=>data[k].wave!==2).map(k=>[[0,0],relClock(data[k]),data[k].wave===1?'#f5d758':'#b68cff'])}:{}),
      status:byRole(relStatus(p,start)),statusAt(mem,k,s,time){const t=start+time,remaining=(mem.p3FireResist?.[k]??0)-t;return relStatus(p,t)(k)+(remaining>0?'・火耐低下 '+Math.ceil(remaining)+'s':'');},cue,
      ...(t===40?{facing:gazeFace,freeze:roles,freezeSeconds:4}:{}),
      ...(held?{facing:gazeFace}:{}),
      marks:fire,
      ...(firing.length?{hazardsAt(pos,mem){return relBeamProps(p,firing,mem);}}:{}),
      ...(fire.length||firstWave||ret.some(k=>data[k].end==='erupt')?{advice(pos){
        // A physically safe fire/eruption placed on a different spoke can
        // still be a PF coordination issue. Warn only for clear differences;
        // near-center eye/water spots are deliberately flexible.
        const farFromOwnSpoke=k=>norm(pos[k])>6&&Math.abs(delta(angle(pos[k]),angle(polar(data[k].dir,1))))>deg(32);
        const advice=[...(firstWave?relBeamAdvice(p,firstWave,pos):[]),...fire.filter(farFromOwnSpoke).map(k=>err(k,'日野提醒：爆火應往自己的宏標記沙漏方向放置')),
          ...ret.filter(k=>data[k].end==='erupt'&&farFromOwnSpoke(k)).map(k=>err(k,'日野提醒：噴發回返應設在自己的宏標記沙漏內側'))];
        if(fire.length){const holy=p.holy[t];
          for(const k of roles.filter(k=>!fire.includes(k)&&dist(pos[k],pos[holy])>6))
            advice.push(err(k,'日野提醒：未輪到爆火的人請回中央分攤黑暗神聖'));
        }
        return advice;
      }}:{}),
      custom(pos,mem){
        const failures=[];
        if(fire.length){
          for(const k of fire){
            const h=circle(pos[k],8);mem.resolvedShapes.push(h);
            for(const other of roles)if(hit(h,pos[other])){
              relFireHit(other,t,mem,failures);
              if(other!==k)failures.push(err(other,'黑暗大火焰波及其他玩家'));
            }
          }
          const holy=p.holy[t],s=roles.filter(k=>dist(pos[holy],pos[k])<=6);mem.resolvedShapes.push(circle(pos[holy],6,{positive:true}));
          if(s.length<5)failures.push(...s.map(k=>err(k,'黑暗神聖需至少五人分攤')));
          if(t===20){const ice=roles.find(k=>data[k].fire==='ice'),zone=donut(pos[ice],12,3);mem.resolvedShapes.push(zone);
            for(const k of roles)if(hit(zone,pos[k]))failures.push(err(k,'踏入黑暗大暴雪環形範圍'));}
        }
        if(firing.length)failures.push(...relBeamCheck(p,firing,pos,mem,t));
        if(ret.length){mem.p3Returns??={};for(const k of ret)mem.p3Returns[k]=[...pos[k]];}
        if(t===43){
          // At the rewind snapshot, player's facing is locked. Check each actual saved
          // eye position and actual return position, not the fixed expected spot.
          const facing=mem.p3Facing||mem.facing||{};
          const eyes=roles.filter(k=>data[k].end==='eye'),water=roles.find(k=>data[k].end==='water');
          const erupts=roles.filter(k=>data[k].end==='erupt');
          for(const e of erupts){const z=circle(pos[e],6);mem.resolvedShapes.push(z);
            for(const k of roles)if(k!==e&&hit(z,pos[k]))failures.push(err(k,'回返點被暗炎噴發波及'));}
          const s=roles.filter(k=>dist(pos[water],pos[k])<=6);mem.resolvedShapes.push(circle(pos[water],6,{positive:true}));
          // Water's actual requirement is >=4. All eruption owners must stay
          // separate (same radius as water); therefore a clean solve is four
          // non-eruption players, not a separate fixed-role membership rule.
          if(s.length<4)failures.push(...s.map(k=>err(k,'黑暗大水花分攤不足四人')));
          for(const k of erupts.filter(k=>s.includes(k)))failures.push(err(k,'暗炎噴發與黑暗大水花同時命中'));
          for(const k of roles)for(const eye of eyes){if(k===eye)continue;
            const a=facing[k],d=dist(pos[k],pos[eye]);
            if(d<.01||!Number.isFinite(a)||Math.abs(delta(angle(pos[eye],...pos[k]),a))<Math.PI/4)failures.push(err(k,'回返時面向看到了暗影之眼'));}
        }
        return failures;
      },
      ...(t===40?{effects(pos,mem){
        mem.p3Facing={...(mem.facing||{})};for(const k of roles)pos[k]=[...(mem.p3Returns?.[k]||returnSlots[k])];
      }}:{}),
    });
  });
  steps.unshift(step('融合／地獄審判',4,center,{initial:center,cueTeachOnly:true,cueLive:'融合／地獄審判',cue:'融合團傷後暗之巫女將全隊血量降至1；補滿、上盾及減傷準備時間壓縮。此為壓縮開場，練習不計血量。'}));
  const shellTarget=shuffle(roles,random)[0],wrap=groupAt(roles,[0,0],.45);
  steps.push(step('破盾一擊',3.8,wrap,{cue:'回返與光束結束後集合，暗之巫女跳向隨機玩家全隊分攤。',checks:[stack(roles,6,shellTarget,'破盾一擊八人分攤不足')]}),
    step('脈衝星震波',5,wrap,{cue:'團傷，治療與團隊減傷需事先安排；血量不在走位練習計算。'}),
    step('黑色光環',5.2,{...groupAt(['MT','ST'],[0,-4],.7),...groupAt(roles.filter(k=>!['MT','ST'].includes(k)),[0,4],.5)},{
      cue:'主仇方向死刑；本練習以雙坦分攤為例，其他人離開坦克方向。亦可由一坦無敵／充分減傷承受。',
      custom(pos,mem){const h=cone([0,0],angle(pos.MT),60,Math.PI/3);mem.resolvedShapes.push(h);return roles.filter(k=>!TH.slice(0,2).includes(k)&&hit(h,pos[k])).map(k=>err(k,'被黑色光環錐形死刑波及'));},
      advice(pos){const h=cone([0,0],angle(pos.MT),60,Math.PI/3);return !hit(h,pos.ST)?[err('ST','日野提醒：雙坦分攤應同方向；若主坦充分減傷／無敵也可單吃（本練習不計傷害）')]:[];}
    }));
  return {steps,pattern:p};
}
const apOrder=['MT','ST','H1','H2','D1','D2','D3','D4'];
const zOrder=['D1','D2','MT','ST','D3','H1','D4','H2'];
export function apocalypsePattern(random){
  const list=shuffle([10,10,29,29,38,38,0,0],random),water=Object.fromEntries(roles.map((k,i)=>[k,list[i]]));
  const swapped=[];
  for(const rs of [TH,DPS])for(const value of [10,29,38,0]){
    const same=rs.filter(k=>water[k]===value).sort((a,b)=>apOrder.indexOf(a)-apOrder.indexOf(b));if(same.length===2)swapped.push(same[0]);
  }
  const gs=[TH.filter(k=>!swapped.includes(k)).concat(DPS.filter(k=>swapped.includes(k))),DPS.filter(k=>!swapped.includes(k)).concat(TH.filter(k=>swapped.includes(k)))].map(rs=>rs.sort((a,b)=>zOrder.indexOf(a)-zOrder.indexOf(b)));
  const origin=45*Math.floor(random()*8),spin=random()<.5?-45:45;
  const belongsTH=origin>=270||origin<=45;
  const axes=belongsTH?[origin,compass(origin+180)]:[compass(origin+180),origin];
  return {water,swapped,gs,origin,spin,axes,spirit:shuffle(roles,random)[0],tank:'MT'};
}
export function apocalypseZones(origin,spin,wave){
  const out=[];for(const i of [wave,wave-1,wave-2]){
    if(i===-1){if(!out.some(p=>p.x===0&&p.y===0))out.push(circle([0,0],9));}
    else if(i>=0){out.push(circle(polar(origin+spin*i,14),9),circle(polar(origin+spin*i+180,14),9));}
  }return out.map(h=>({...h,message:'被啟示爆炸命中'}));
}
// Two independent, simultaneous four-person stacks. Each player must be
// hit once: with eight living actors and min 4 per stack this yields 4+4.
// The actual current debuff carriers are centers; chosen Hino grouping is
// coordination advice rather than the encounter's membership check.
const apStack=(p,n)=>{
  const carriers=p.gs.map(g=>g.find(k=>p.water[k]===n));
  const groups=pos=>carriers.map(k=>roles.filter(r=>dist(pos[k],pos[r])<=6));
  return {
    custom(pos,mem){
      const gs=groups(pos),bad=[];
      for(const [i,g] of gs.entries()){
        mem.resolvedShapes.push(circle(pos[carriers[i]],6,{positive:true}));
        if(g.length<4)bad.push(...g.map(k=>err(k,'黑暗大水花分攤不足四人')));
      }
      for(const k of roles){
        const hits=gs.filter(g=>g.includes(k)).length;
        if(hits>1)bad.push(err(k,'黑暗大水花雙重命中'));
        if(hits===0)bad.push(err(k,'未進入任何黑暗大水花分攤'));
      }
      return bad;
    },
    advice(pos){
      const gs=groups(pos);
      return roles.filter(k=>gs[1-p.gs.findIndex(g=>g.includes(k))].includes(k))
        .map(k=>err(k,'日野提醒：請保持換組後原四人組的水花分攤'));
    }
  };
};
const apStatus=(p,t)=>byRole(k=>{const n=p.water[k];return n&&t<=n?'水花 '+n+'s・剩餘 '+Math.ceil(n-t)+'s':'—';});
const apLightProps=(p,n)=>{const idx=Math.max(0,Math.min(5,n)),rot=p.spin,dir=p.origin;
  return [
    ...apocalypseZones(dir,rot,idx).map(h=>prop([h.x,h.y],'白光','#d6eef3',.7)),
    {x:polar(dir+rot*idx,14)[0],y:polar(dir+rot*idx,14)[1],
     to:polar(dir+rot*Math.min(5,idx+1),14),r:1.0,label:rot>0?'↻':'↺',color:'#e8eef9'},
    {x:polar(dir+rot*idx+180,14)[0],y:polar(dir+rot*idx+180,14)[1],
     to:polar(dir+rot*Math.min(5,idx+1)+180,14),r:1.0,label:rot>0?'↻':'↺',color:'#e8eef9'}
  ];
};
const apInitialGroups=p=>({...groupAt(p.gs[0],polar(337.5,8),1.6),...groupAt(p.gs[1],polar(157.5,8),1.6)});
const apPrep=()=>({...groupAt(TH,polar(337.5,7),1.6),...groupAt(DPS,polar(157.5,7),1.6)});
function apSpiritTargets(p){
  const result={};
  p.gs.forEach((g,i)=>{const a=i===0?337.5:157.5;
    [polar(a-26,8),polar(a+26,8),polar(a-19,14.9),polar(a+19,14.9)].forEach((v,j)=>result[g[j]]=v);}); return result;
}
export function apEruptionTargets(p){
  const result={};p.gs.forEach((g,i)=>{
    const dir=p.axes[i],mid=dir-p.spin,other=dir-2*p.spin;
    const inner=p.spin>0?[polar(other,10),polar(mid,10)]:[polar(mid,10),polar(other,10)];
    const outer=[polar(mid-15,19),polar(mid+15,19)];
    [...inner,...outer].forEach((v,j)=>result[g[j]]=v);
  });return result;
}
// Distinguish PF coordination from encounter collision. A safe alternate spread
// may pass the mechanic; the original-color group and Z order are strategy advice.
export function apEruptionAdvice(p,pos){
 const warnings=new Map(),warn=(k,msg)=>{if(!warnings.has(k))warnings.set(k,msg);};
 for(const [i,g] of p.gs.entries()){
  const out=polar(p.axes[i]-p.spin,1),right=rotate(out,90);
  const side=k=>pos[k][0]*out[0]+pos[k][1]*out[1];
  const lateral=k=>pos[k][0]*right[0]+pos[k][1]*right[1];
  const validSide=k=>side(k)>=-1.5;
  for(const k of g)if(!validSide(k))warn(k,'日野提醒：應往換組後自己組的第一啟示色區之安區散開');
  // Compare the actual positions of group members, with slack for flexible
  // safe placements. Never require a distance to an ideal target point.
  for(const inner of g.slice(0,2))for(const outer of g.slice(2)){
    if(validSide(inner)&&validSide(outer)&&norm(pos[inner])>norm(pos[outer])+1.5){
      warn(inner,'日野提醒：Z 字散開優先序應在內側');
      warn(outer,'日野提醒：Z 字散開優先序應在外側');
    }
  }
  for(const [leftK,rightK] of [g.slice(0,2),g.slice(2)]){
    if(validSide(leftK)&&validSide(rightK)&&lateral(leftK)>lateral(rightK)+1.5){
      warn(leftK,'日野提醒：Z 字散開優先序應在左側（面場外）');
      warn(rightK,'日野提醒：Z 字散開優先序應在右側（面場外）');
    }
  }
 }
 return [...warnings].map(([who,msg])=>({who,msg}));
}
const apCenter=(p)=>Object.assign({},...p.gs.map((g,i)=>groupAt(g,polar(p.axes[i]-p.spin*2,4.1),.35)));
const farthestFromCenter=pos=>roles.reduce((a,b)=>norm(pos[a])>=norm(pos[b])?a:b);
const apBait=(p)=>{const i=p.gs.findIndex(g=>g.includes(p.tank));return polar(p.axes[i]-2*p.spin,19);};
function knockbackPosition(source,pos){return sum(pos,scale(unit(sub(pos,source)),21));}
function knockStack(p,source,d=2.1){
 const toCenter=unit(scale(source,-1)),groupAngle=[24,-24],result={};
 p.gs.forEach((g,i)=>g.forEach((k,j)=>{const a=groupAngle[i]+(j-1.5)*1.3;result[k]=sum(source,scale(rotate(toCenter,a),d));}));
 return result;
}
function apocalypseSteps(random){
  const p=apocalypsePattern(random),init=apPrep(),first=apInitialGroups(p),spirit=apSpiritTargets(p),erupt=apEruptionTargets(p),mid=apCenter(p),bait=apBait(p),preKB=knockStack(p,bait),last=knockStack(p,bait,11.5),tBait={...mid,[p.tank]:bait};
  const entry={...mid};p.gs.forEach((g,i)=>g.slice(2).forEach(k=>entry[k]=polar(p.axes[i]-p.spin,6.5)));
  const apSt=(name,sec,targets,t,extra={})=>step(name,sec,targets,{status:apStatus(p,t),statusAt(mem,k,step,elapsed){return apStatus(p,t+elapsed)[k]},...extra});
  const steps=[
    apSt('延遲詠唱・遞進／水花分組',7,first,0,{initial:init,cue:'兩份10秒、29秒、38秒水花及兩名無職。找同秒數／雙無職，組內高優先者交換到另一側。',advice(pos){
      const side=k=>dist(pos[k],polar(337.5,8))<dist(pos[k],polar(157.5,8))?0:1;return roles.filter(k=>side(k)!==p.gs.findIndex(g=>g.includes(k))).map(k=>err(k,'日野提醒：水花秒數分組，該交換或該留在原側'));
    }}),
    apSt('啟示光線／第一次黑暗大水花',3,first,7,{cue:'第一組水花落地後立即散；TH組4–A，DPS組2–C，保持交換後的四人組。',...apStack(p,10)}),
    apSt('碎靈一擊・散開',2,spirit,10,{cue:'王會跳向一人，其他人不可被5米圓範圍波及。觀察最初兩側白光和旋轉方向。',props:apLightProps(p,0),
      custom(pos,mem){const z=circle(pos[p.spirit],5);mem.resolvedShapes.push(z);return roles.filter(k=>k!==p.spirit&&hit(z,pos[k])).map(k=>err(k,'被碎靈一擊打飛'));},
      effects(pos,mem){mem.p3Spirit=[...pos[p.spirit]];}}),
    ...[1,2,3,4].map((wave,i)=>apSt('啟示・觀察白光 '+(wave+1),2,erupt,12+i*2,{cue:'沿最初白光方向的反旋轉側找安區；以第一次啟示的色塊決定本組方向。',props:apLightProps(p,wave),...(wave===1?{bossAt:mem=>mem.p3Spirit||[0,0],bossTo:[0,0]}:{})})),
    apSt('啟示爆炸①',1,erupt,20,{cue:'第一波先在最初白光落地，中心仍不安全。',props:apLightProps(p,5),hazards:apocalypseZones(p.origin,p.spin,0)}),
    apSt('啟示爆炸②／暗炎噴發',2,erupt,21,{cue:'維持四人Z形各自散開，等待噴發真正結算後再入中。',hazards:apocalypseZones(p.origin,p.spin,1),checks:[spread(roles,6,'暗炎噴發重疊')],advice(pos){return apEruptionAdvice(p,pos);}}),
    apSt('啟示爆炸③・中央安全',2,entry,23,{cue:'中心不再爆炸；內側立即入中，外側跟隨安全軸靠入，保持兩組間距。',hazards:apocalypseZones(p.origin,p.spin,2)}),
    apSt('啟示爆炸④',2,mid,25,{cue:'繼續留在中央安全半徑；等待第二輪水花。',hazards:apocalypseZones(p.origin,p.spin,3)}),
    apSt('啟示爆炸⑤／第二次黑暗大水花',2,mid,27,{cue:'交換後四人組在中心兩側分攤；誘導坦請等水花命中才出發。',hazards:apocalypseZones(p.origin,p.spin,4),...apStack(p,29)}),
    apSt('啟示爆炸⑥・坦克外周誘導',2,tBait,29,{cue:'暗夜詠唱中：MT 往距第一啟示90度的安全外側跑，其餘留在中央。',hazards:apocalypseZones(p.origin,p.spin,5)}),
    apSt('暗夜舞蹈・跳躍死刑',1,tBait,31,{cue:'王跳向距離最遠的玩家；本次安排 MT 誘導。坦克以無敵／減傷承受。',action:{roles:[p.tank],label:'無敵／減傷（示意）',require:false},
      custom(pos,mem){const far=farthestFromCenter(pos),z=circle(pos[far],8);mem.resolvedShapes.push(z);
        return [...(!TH.slice(0,2).includes(far)?[err(far,'暗夜舞蹈最遠引導者不是坦克')]:[]),...roles.filter(k=>k!==far&&hit(z,pos[k])).map(k=>err(k,'被暗夜舞蹈死刑波及'))];},
      advice(pos){const far=farthestFromCenter(pos);return far!==p.tank?[err(far,'日野提醒：本次約定由 '+p.tank+' 引導暗夜舞蹈'),err(p.tank,'日野提醒：指定坦應成為最遠引導者')]:[];},
      effects(pos,mem){const far=farthestFromCenter(pos);mem.p3DanceBoss=[...pos[far]];}}),
    apSt('暗夜舞蹈・不可防擊退',3,preKB,32,{boss:bait,bossAt:mem=>mem.p3DanceBoss||bait,cue:'靠近王內側，面王左 TH組／右 DPS組；將按每人與王的位置推離21米（不可免擊退）。',
      targetAt(k,time,pos,mem){return knockStack(p,mem.p3DanceBoss||bait)[k];},
      custom(pos,mem){const src=mem.p3DanceBoss||bait,result=[];
        for(const k of roles){
          const off=sub(pos[k],src),end=knockbackPosition(src,pos[k]);
          if(norm(off)<.01||norm(end)>=20)result.push(err(k,'暗夜舞蹈擊退出界'));
        }return result;},
      advice(pos,mem){
        const src=mem.p3DanceBoss||bait,axis=unit(src);
        return roles.filter(k=>{
          const off=sub(pos[k],src),side=axis[0]*off[1]-axis[1]*off[0];
          return p.gs.findIndex(g=>g.includes(k))===0?side>.2:side<-.2;
        }).map(k=>err(k,'日野提醒：面對王時坦補組左、DPS 組右，方便擊退後分攤'));
      },
      effects(pos,mem){const src=mem.p3DanceBoss||bait;for(const k of roles)pos[k]=knockbackPosition(src,pos[k]);}}),
    apSt('第三次黑暗大水花',3,last,35,{boss:bait,bossAt:mem=>mem.p3DanceBoss||bait,cue:'擊退後回到各自四人組集合，第三次水花結算。',...apStack(p,38),targetAt(k,time,pos,mem){return knockStack(p,mem.p3DanceBoss||bait,11.5)[k];}}),
    step('脈衝星震波／記憶終結',8,last,{boss:bait,cue:'最後團傷；記憶終結前王血量需低於20%。走位練習不計輸出、裝備與減傷數值。'})
  ];
  return {steps,pattern:p};
}
export default function(random){
 const ur=relativitySteps(random),ap=apocalypseSteps(random);
 return [{id:'p3',title:'P3 · 暗之巫女',brief:'跡部王國改時間壓縮・絕與日野主流第一啟示基準；回返實際記錄站位與面向，三波旋轉光束、三輪水花、強制擊退。時間／場地只模擬移動判定，不含DPS、治療、仇恨及血量。',sections:[['時間壓縮・絕（跡部王國改）',...ur.steps],['啟示基準／三次水花與暗夜舞蹈',...ap.steps]],pattern:{ur:ur.pattern,ap:ap.pattern}}];
}

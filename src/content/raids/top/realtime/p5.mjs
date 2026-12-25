import {roles,dist,polar,rotate,shuffle,byRole,circle,donut,rect,cone,near,prop} from './helpers.mjs';
import {angle,delta,hit} from './rules.mjs';
const priority=['H1','MT','ST','D1','D2','D3','D4','H2'];
const sorted=xs=>priority.filter(k=>xs.includes(k));
const rad=d=>d*Math.PI/180, R=19;
const at=(p,a=0)=>rotate(p,a);
const transform=(o,a)=>byRole(k=>at(o[k],a));
const status=(fn)=>byRole(fn);
const bug=(who,msg)=>({who,msg});
const roleMap=(keys,points,a=0)=>Object.fromEntries(keys.map((k,i)=>[k,at(points[i],a)]));
const clock={MT:[0,-8],ST:[8,0],H1:[-8,0],H2:[0,8],D1:polar(225,8),D2:polar(135,8),D3:polar(315,8),D4:polar(45,8)};
const line=(p,q,w,msg,except=[])=>rect([(p[0]+q[0])/2,(p[1]+q[1])/2],angle(q,...p),dist(p,q),w,{message:msg,roles:roles.filter(k=>!except.includes(k))});
const through=(a,w=12,msg='旋轉雷射')=>rect([0,0],rad(a-90),80,w,{message:msg});
const assign=(p)=>Object.fromEntries(roles.map(k=>[k,p[k]]));
const setOf=rs=>new Set(rs);
const others=(a,b)=>a.filter(k=>!b.includes(k));
function endpoints(name,sec,targets,opts={}){return {name,sec,targets:assign(targets),...opts};}
function proximity(targets,r=2.3,message='未完成莫古力站位'){return roles.map(k=>near(targets[k],r,[k],message));}
function drawPairs(pairs,pos,labels){return pairs.flatMap((pair,i)=>pair.map(k=>prop(pos[k],labels[i],i<2?'#74d6a0':'#78baff',.8)));}
function tetherCheck(pairs,min,max,label){return (pos)=>pairs.flatMap(([a,b])=>{const d=dist(pos[a],pos[b]);return d<min||d>max?[bug(a,label),bug(b,label)]:[];});}
function pairsFrom(rs){return Array.from({length:rs.length/2},(_,i)=>rs.slice(i*2,i*2+2));}
function bounce(pos,source,far){return others(roles,[source]).sort((a,b)=>(far?-1:1)*(dist(pos[a],pos[source])-dist(pos[b],pos[source])))[0];}
function worlds(prefix,targets,nearOrigin,farOrigin,expected,stackBefore,otherChecks,props,baseStatus) {
 const allExpected=[nearOrigin,farOrigin,...expected.flat()], receive=allExpected;
 const after=byRole(k=>(stackBefore[k]||0)+(receive.includes(k)?1:0));
 const src=[nearOrigin,farOrigin], ss=[];
 for(let i=0;i<3;i++){
  const stageStatus=status(k=>`${baseStatus[k]||''}｜潛能量高漲 ${(stackBefore[k]||0)+(ss.slice(0,i).some((_,j)=>[src,expected[0],expected[1]][j].includes(k))?1:0)}`);
  const planned=[src,...expected][i];
  ss.push(endpoints(prefix+'・'+['世界起爆','第一次傳遞','第二次傳遞'][i],i===0?(prefix==='二傳'?6.2:5):1,targets,{
   status:stageStatus,props,cue:i===0?'遠、近世界分別起爆；其他人保持距離。':'保持站位，世界依上一個實際受擊者傳遞。',
   custom(pos,mem){
    const prev=mem[prefix+'last']||[src,...expected][Math.max(0,i-1)];
    const actual=i===0?src:[bounce(pos,prev[0],false),bounce(pos,prev[1],true)];
    const seen=mem[prefix+'seen']||[src,...expected].slice(0,i).flat();
    const bad=[];
    actual.forEach((k,j)=>{
      const radius=i===0?8:4;
      mem.resolvedShapes.push({...circle(pos[k],radius),positive:true});
      if(k!==planned[j])bad.push(bug(k,j===0?'近端世界傳錯人':'遠端世界傳錯人'));
      if(seen.includes(k)||actual[1-j]===k)bad.push(bug(k,'魔法易傷：同一輪世界重複命中'));
      for(const r of roles)if(r!==k&&dist(pos[k],pos[r])<=radius)bad.push(bug(r,'被世界範圍波及'));
    });
    mem[prefix+'pending']=actual;
    return [...bad,...(i===0&&otherChecks?otherChecks(pos,mem):[])];
   },
   effects(pos,mem){
    const actual=mem[prefix+'pending']||planned;
    const old=mem[prefix+'seen']||[src,...expected].slice(0,i).flat();
    mem[prefix+'seen']=[...old,...actual];mem[prefix+'last']=actual;
    const count=mem.p5Stacks||{...stackBefore};
    for(const k of actual)count[k]=(count[k]||0)+1;
    mem.p5Stacks=count;
   }
  }));
 }
 return {steps:ss,after};
}
function planWorlds(t,n,f){return [[bounce(t,n,false),bounce(t,f,true)]].map(x=>x).concat([[bounce(t,bounce(t,n,false),false),bounce(t,bounce(t,f,true),true)]]);}
function deltaRun(random){
 const a=90*Math.floor(random()*4),flip=random()<.5?-1:1;
 const r=shuffle(roles,random),g=r.slice(0,4),b=r.slice(4),gps=pairsFrom(g),bps=pairsFrom(b),pairs=[...gps,...bps];
 const [n,f]=shuffle(b,random).slice(0,2),idle=others(b,[n,f]);
 const swapG=random()<.5,swapB=random()<.5;
 // Pair color pattern: the two outer members exchange north/south only.
 const p=transform(roleMap(r,[[-13,-9],[-13,9],[-9,-9],[-9,9],[13,-4],[13,4],[9,-8],[9,8]]),a);
 const gN=swapG?g[1]:g[0],gS=swapG?g[0]:g[1],bN=swapB?b[1]:b[0],bS=swapB?b[0]:b[1];
 const merges=[[gN,g[2]],[gS,g[3]],[bN,b[2]],[bS,b[3]]];
 const mergePos=transform(roleMap([gN,g[2],gS,g[3],bN,b[2],bS,b[3]],[[-11.4,-10],[-10.6,-10],[-11.4,10],[-10.6,10],[11.4,-7],[10.6,-7],[11.4,7],[10.6,7]]),a);
 const color=Object.fromEntries(merges.flatMap(([x,y],i)=>[[x,i%2?'黃拳':'藍拳'],[y,i%2?'藍拳':'黃拳']]));
 const armProps=[prop(at([0,-19],a),'眼睛','#8fb8ff',1.3),prop(at([-19,0],a),'甲蟲 Ω','#9aa1a7',1.5),prop(at([19,0],a),'Final Ω','#c6a6e3',1.5),prop([0,0],'Ω-M','#b0d5ff',1)];
 const st=status(k=>`${g.includes(k)?'綠線':'藍線'}｜${gps[0].includes(k)||bps[0].includes(k)?'外組':'內組'}${k===n?'｜近端世界':k===f?'｜遠端世界':''}`);
 const armKeys=[g[2],bN,bS,g[3],gS,gN], armAngles=Array.from({length:6},(_,i)=>a+i*60),armDirs=armAngles.map(()=>random()<.5?-1:1);
 const armPos=armAngles.map(d=>polar(d,20)), armBait=Object.fromEntries(armKeys.map((k,i)=>[k,polar(armAngles[i]-5*armDirs[i],18.8)]));
 armBait[b[2]]=at([0,-5],a);armBait[b[3]]=at([0,5],a);
 const armVis=armPos.map((p,i)=>prop(p,armDirs[i]===1?'手臂 ↻':'手臂 ↺','#e5b6a0',1.2));
 const links=pairs.map((p,i)=>[...p,i<2?'#74d6a0':'#78baff']);
 // Exact game break-distance constants are not publicly documented. Trainer thresholds
 // reproduce the observable Moogle short/long positions: inner blue starts 16, outer 8.
 const BLUE_BREAK=15,GREEN_BREAK=3;
 function activeLinks(mem){return links.filter((_,i)=>!mem.deltaBroken?.[i]);}
 function breaks(pos,mem,allowed=[]){const bad=[];mem.deltaBroken??={};for(let i=0;i<pairs.length;i++){
   if(mem.deltaBroken[i])continue;const [u,v]=pairs[i],d=dist(pos[u],pos[v]),broken=i<2?d<=GREEN_BREAK:d>=BLUE_BREAK;
   if(!broken)continue;mem.deltaBroken[i]=true;
   if(!allowed.includes(i))for(const k of [u,v])bad.push(bug(k,'連線過早斷裂（易傷或機制時序尚未完成）'));
 }return bad;}
 function tetherStage(step,allow=[],require=[]){
   const f=step.custom;
   return {...step,links:undefined,linksAt:mem=>activeLinks(mem),tickCheck(pos,mem,t){return breaks(pos,mem,step.name.includes('內側綠線斷線')&&t<2?[]:allow);},
    custom(pos,mem,s){const bad=breaks(pos,mem,allow);for(const i of require)if(!mem.deltaBroken?.[i])for(const k of pairs[i])bad.push(bug(k,'指定連線尚未斷開'));return [...(f?.(pos,mem,s)||[]),...bad];}};
 }

 const steps=[endpoints('一運・辨識連線',8,p,{initial:clock,status:st,props:armProps,links,cue:'眼睛作北；綠找甲蟲、藍找 Final。外組換位只在拳頭同色時發生。',checks:proximity(p)}),
 endpoints('一運・連線啟動：先斷內側長藍線',2,p,{status:st,props:armProps,cue:'內側長藍線拉遠斷線；外側短藍維持，綠線互不靠近。'}),
 endpoints('一運・異色拳頭會合',4,mergePos,{status:status(k=>st[k]+'｜'+color[k]),targetAt(k,t){if(swapG&&(k===g[0]||k===g[1])&&t<2)return at([k===g[0]?-8.5:-16.5,0],a);return mergePos[k];},props:[...armProps,...roles.map(k=>prop(p[k],color[k],color[k]==='黃拳'?'#efc462':'#6ba9f0'))],links,hazards:[through(a,16,'光學射線F')],cue:'同側拳頭必須異色。若同色，外組兩人南北交換；綠線需沿兩側錯身，不可相撞提前斷線。',custom(pos,mem){const bad=[];for(const [u,v] of merges){const q=[(pos[u][0]+pos[v][0])/2,(pos[u][1]+pos[v][1])/2];if(dist(pos[u],pos[v])>2)for(const k of [u,v])bad.push(bug(k,'異色拳頭沒有碰合'));mem.resolvedShapes.push(circle(q,3,{positive:true}));for(const k of others(roles,[u,v]))if(dist(pos[k],q)<3)bad.push(bug(k,'被其他組拳頭爆炸波及'));}return bad;}}),
 endpoints('一運・六支手臂取樣引導',4,armBait,{status:st,props:[...armProps,...armVis],links,cue:'六臂先瞄準最近玩家。箭頭提示旋轉方向，隨後移動躲開旋轉射線。',custom(pos,mem){const bad=[];mem.deltaArms=armPos.map((p,i)=>{const k=roles.slice().sort((x,y)=>dist(pos[x],p)-dist(pos[y],p))[0];if(k!==armKeys[i])bad.push(bug(k,'手臂引導錯人'));return angle(pos[k],...p);});return bad;}})];
 const shotAngle=armPos.map((p,i)=>angle(armBait[armKeys[i]],...p));
 function armShapes(angles,i){return armPos.map((p,j)=>{const d=angles[j]+rad(20*armDirs[j]*i);return rect([p[0]+25*Math.cos(d),p[1]+25*Math.sin(d)],d,50,8,{message:'被手臂旋轉超能脈衝命中'});});}
 // Yellow source telegraph: same sampled attack axis/width as the hitbox, not a safe-position hint.
 function armTelegraphs(mem,i){return armShapes(mem.deltaArms||shotAngle,i).flatMap(h=>[{...h,color:'#eac77e35'},{...h,h:.26,color:'#eac77e'}]);}
 // Search a deterministic reachable safe solution for the six arm snapshots.
 let previous=armBait;
 for(let i=0;i<6;i++){
   const h=armShapes(shotAngle,i),sec=i===0?2.8:.9,grid=[];
   for(let x=-19;x<=19;x+=.5)for(let y=-19;y<=19;y+=.5)if(Math.hypot(x,y)<19.5&&h.every(v=>!hit({...v,h:v.h+1},[x,y])))grid.push([x,y]);
   const targets=byRole(k=>{const candidates=grid.filter(q=>dist(q,previous[k])<6.3*sec);candidates.sort((u,v)=>dist(u,previous[k])-dist(v,previous[k]));return candidates[0]||previous[k];});
   steps.push(endpoints('一運・旋轉超能脈衝 '+(i+1)+'/6',sec,targets,{status:st,props:[...armProps,...armVis],propsAt(mem,step){return [...step.props,...armTelegraphs(mem,i)];},hazardsAt(pos,mem){return armShapes(mem.deltaArms||shotAngle,i);},cue:'看六臂的射線旋轉方向，移到剛掃過／即將安全的位置。'}));
   previous=targets;
 }
 const shieldHit=random()<.5?b[2]:b[3],shieldOther=others(b.slice(2),[shieldHit])[0],stackRs=others(b,[shieldHit]);
 const shield=transform(roleMap([shieldHit,shieldOther,...others(stackRs,[shieldOther]),gN,gS,g[2],g[3]],[[0,-2],[0,2.2],[4,4],[5,4],[-11,-8],[-11,8],[-8,-12],[-8,12]]),a);
 steps.push(endpoints('一運・盾連擊S：雙人靠近引導',5,shield,{status:st,props:armProps,cue:'兩名藍線內側玩家靠近 Ω-M，盾擊隨機命中其中一人。',custom(pos,mem){const close=roles.slice().sort((x,y)=>dist(pos[x],[0,0])-dist(pos[y],[0,0])).slice(0,2);const bad=[];if(!close.includes(shieldHit)||!close.includes(shieldOther))for(const k of close)bad.push(bug(k,'盾擊引導錯人'));const target=close.includes(shieldHit)?shieldHit:close[0];mem.deltaShield=target;mem.resolvedShapes.push(circle(pos[target],3));for(const k of roles)if(k!==target&&dist(pos[target],pos[k])<3)bad.push(bug(k,'盾連擊S波及他人'));return bad;}}));
 const stackTargets=transform(roleMap([shieldHit,...stackRs,gN,gS,g[2],g[3]],[[10,0],[0,2],[1,2],[2,2],[-11,-8],[-11,8],[-8,-12],[-8,12]]),a);
 steps.push(endpoints('一運・能量投射三人分攤',3,stackTargets,{status:status(k=>st[k]+(k===shieldHit?'｜受盾擊，離群':b.includes(k)?'｜三人分攤':'')),props:armProps,cue:'剛受盾擊者離群，其餘三名藍線玩家一起分攤。',custom(pos,mem){const hitRole=mem.deltaShield||shieldHit,rs=others(b,[hitRole]),target=others(roles,[hitRole]).sort((x,y)=>dist(pos[x],[0,0])-dist(pos[y],[0,0]))[0];mem.resolvedShapes.push({...circle(pos[target],3),positive:true});return roles.flatMap(k=>(rs.includes(k)!==(dist(pos[target],pos[k])<=3))?[bug(k,'能量投射分攤人數錯誤')]:[]);}}));
 const safeSide=random()<.5?-1:1,bossDirection=a+90*safeSide*-1,playerDirection=a+90*safeSide;
 // Angle is screen-based; aiming the side monitor at +y for south, -y for north.
 const bossAim=rad(a-90*safeSide),playerAim=rad(a+90*safeSide);
 const monitorRole=shuffle(b,random)[0],monitorOutside=monitorRole===shieldHit?others(b,[monitorRole])[0]:shieldHit, monitorSide=random()<.5?'左':'右', playerFace=playerAim+(monitorSide==='左'?Math.PI/2:-Math.PI/2);
 const monitor=transform(roleMap([gN,gS,g[2],g[3],monitorRole,monitorOutside,...others(b,[monitorRole,monitorOutside])],[[-7,-13],[-7,13],[7,-13],[7,13],[0,5*safeSide],[15,2.5*safeSide],[-1.4,2.5*safeSide],[1.4,2.5*safeSide]]),a);
 const bossTargets=safeSide===1?[gN,g[2]]:[gS,g[3]],playerTargets=others(g,bossTargets);
 function half(origin,dir){return rect([origin[0]+25*Math.cos(dir),origin[1]+25*Math.sin(dir)],dir,50,100);}
 steps.push(endpoints('一運・雙探測式波動砲（小電視）',6,monitor,{props:[...armProps,prop(at([19,7*-safeSide],a),'Final 小電視發光側','#edbd63',1.2)],status:status(k=>st[k]+(k===monitorRole?'｜小電視'+monitorSide:g.includes(k)?bossTargets.includes(k)?'｜接 Final 小電視':'｜接玩家小電視':'｜躲開兩側')),
 facing:{[monitorRole]:playerFace},cue:'Final 及玩家各照兩名綠線；有小電視的玩家須調整面向（I/J/K/L）使亮側朝對應綠線。',custom(pos,mem){const bad=[], h1=half(at([19,0],a),bossAim),face=mem.facing?.[monitorRole]??playerFace,h2=half(pos[monitorRole],face+(monitorSide==='左'?-Math.PI/2:Math.PI/2));for(const h of [h1,h2])mem.resolvedShapes.push(h);for(const k of roles){if(hit(h1,pos[k])!==bossTargets.includes(k))bad.push(bug(k,'Final 小電視照錯人'));if(k!==monitorRole&&hit(h2,pos[k])!==playerTargets.includes(k))bad.push(bug(k,'玩家小電視照錯人'));}for(const k of g){mem.resolvedShapes.push(circle(pos[k],7,{positive:true}));for(const j of others(roles,[k]))if(dist(pos[k],pos[j])<=7)bad.push(bug(j,'小電視個人範圍重疊'));}return bad;}}));
 steps.push(endpoints('一運・內側綠線斷線',6,transform(roleMap([gN,gS,g[2],g[3],...b],[[-7,-13],[-7,13],[0,-5],[0,-5.8],[9,-2],[9,2],[12,-5],[12,5]]),a),{status:st,targetAt(k,t,p,mem){return t<2&&gps[1].includes(k)?monitor[k]:undefined;},props:armProps,cue:'等小電視魔法易傷結束，內側綠線靠近斷線；外側長綠線先保留。',custom(pos,mem){return dist(pos[g[2]],pos[g[3]])>3?[bug(g[2],'內側綠線尚未斷開'),bug(g[3],'內側綠線尚未斷開')]:[];}}));
 const points={...roleMap([n,f,flip===1?gN:gS,flip===1?gS:gN,flip===1?g[3]:g[2],flip===1?g[2]:g[3],...idle],[[0,6],[0,19],[-16,2],[15,11],[-9,8],[-12,12],[9,15],[10,16]])};
 const final=byRole(k=>at([points[k][0],points[k][1]*flip],a));
 const planned=planWorlds(final,n,f);
 const nearSet=[n,...planned.map(x=>x[0])],farSet=[f,...planned.map(x=>x[1])];
 const world=worlds('一傳',final,n,f,planned,byRole(()=>0),null,armProps,status(k=>st[k]+(g.includes(k)?gps[0].includes(k)?'｜長綠線':'｜已斷綠線':'') ));
 steps.push(endpoints('一運・甲蟲側掃及世界就位',5.5,final,{status:st,props:[...armProps,prop(at([-16,-7*flip],a),'甲蟲砲口','#f4a26c',1.2)],cue:'讀取甲蟲側掃，先到安全側，再按綠線長短分配；兩名閒人去甲蟲對面數字點。',hazards:[cone(at([-19,0],a),rad(a-90*flip),50,rad(210),{message:'被迴旋式波動砲命中'})],checks:proximity(final,2.5)}),...world.steps);
 // All remaining long-green members hold separation until the world's last vulnerability expires.
 steps.push(endpoints('一運・一傳完成：等待易傷消退',4,final,{status:status(k=>st[k]+(gps[0].includes(k)?'｜Twice-come Ruin：勿斷線':'')),props:armProps,cue:'長綠線維持距離，待世界傳完且易傷消失。練習等待時間近似。'}));
 const finalBreak={...final,[g[0]]:at([-1,0],a),[g[1]]:at([-1,1],a)};
 steps.push(endpoints('一運・最後長綠線靠近斷線',5,finalBreak,{status:st,props:armProps,cue:'等易傷退去後長綠線才互相靠近斷開，準備二運。'}));
 for(let i=1;i<steps.length;i++){
  const name=steps[i].name,allow=name.includes('先斷內側長藍線')?[3]:name.includes('六支手臂取樣')?[2]:name.includes('內側綠線斷線')?[1]:name.includes('最後長綠線靠近')?[0]:[];
  const req=allow.length?allow:[];
  steps[i]=tetherStage(steps[i],allow,req);
 }
 return {steps,after:world.after,worlds:[n,f]};
}
function sigmaRun(random,prior){
 const a=45*Math.floor(random()*8),remote=random()<.5,clockDir=random()<.5?1:-1;
 const r=shuffle(roles,random),pairs=pairsFrom(r).map(sorted),symbols=['○','×','△','□'];
 const doubles=shuffle([0,1,2,3],random).slice(0,2).sort(),singles=others([0,1,2,3],doubles);
 const singleTop=singles.map(()=>random()<.5?0:1);
 const marks=roles.filter(k=>pairs.some((p,i)=>doubles.includes(i)?p.includes(k):p[singleTop[singles.indexOf(i)]]===k));
 const lineUp=transform(Object.fromEntries(pairs.flatMap((p,i)=>p.map((k,j)=>[k,[(-3+2*i)*2.2,j?4:-4]]))),a);
 const dirs={};doubles.forEach((i,j)=>pairs[i].forEach((k,h)=>dirs[k]=(j===0?[0,180]:[270,90])[h]));singles.forEach((i,j)=>pairs[i].forEach((k,h)=>dirs[k]=(j===0?[135,315]:[225,45])[h===singleTop[j]?0:1]));
 const spread=byRole(k=>polar(dirs[k]+a,remote?18:11));
 // Geometric patterns from the actual six/five-tower arena diagrams (Tuufless Sigma 05a/05b).
 // The orientation is relative M or M opposite; mid towers sit on 22.5° intervals.
 const towerGroups=remote?[{d:0,n:2},{d:90,n:1},{d:144,n:2},{d:216,n:2},{d:270,n:1}]:[{d:22.5,n:1},{d:112.5,n:2},{d:157.5,n:1},{d:202.5,n:1},{d:247.5,n:2},{d:337.5,n:1}];
 const towerRotation=random()<.5?0:180;
 const towers=towerGroups.map(t=>({...t,d:(t.d+towerRotation)%360}));
 const diff=(x,y)=>Math.abs(delta(rad(x),rad(y)))*180/Math.PI;
 const chosen={};for(const k of roles){
   const candidates=towers.filter(t=>diff(t.d,dirs[k]+22.5)>1&&diff(t.d,dirs[k]+22.5)<=45.0001);
   chosen[k]=(candidates.find(t=>t.n===2)||candidates[0]);
 }
 for(const t of towers)if(roles.filter(k=>chosen[k]===t).length!==t.n)throw Error('Sigma tower pattern cannot satisfy Moogle rule');
 const towerR=17.8, landingR=remote?19.4:towerR,knock=13;
 const towerPos=byRole(k=>polar(chosen[k].d+a,landingR)),towerProps=towers.map(t=>prop(polar(t.d+a,towerR),t.n+'人塔','#f3d276',2.7));
 const armStart=[polar(a+135,8.5),polar(a+225,8.5)];
 const props=[prop(polar(a,19),'Ω-M','#c9d6ed',1.5),...armStart.map(p=>prop(p,'手臂','#f5a16d'))];
 const knocked=pos=>byRole(k=>{const n=dist(pos[k],[0,0]);return n>0?pos[k].map(v=>v*(n+knock)/n):[0,0];});
 const towerCheck=(pos,mem)=>{const bad=tetherCheck(pairs,remote?34:20,remote?50:26,'擊退後故障連線距離錯誤')(pos);
   for(const t of towers){const point=polar(t.d+a,towerR),occ=roles.filter(k=>dist(pos[k],point)<=3);mem.resolvedShapes.push({...circle(point,3),positive:true});if(occ.length!==t.n)for(const k of roles.filter(k=>chosen[k]===t||occ.includes(k)))bad.push(bug(k,'塔人數錯誤'));}
   for(const k of roles){if(dist(pos[k],[0,0])>20)bad.push(bug(k,'擊退出場'));if(dist(pos[k],polar(chosen[k].d+a,towerR))>3)bad.push(bug(k,'未落入相鄰正確塔（忽略正後方塔）'));}
   return bad;};
 const st=status(k=>symbols[pairs.findIndex(p=>p.includes(k))]+'｜'+(remote?'故障：遠':'故障：中')+(marks.includes(k)?'｜波動砲點名':''));
 const steps=[endpoints('二運・符號兩行排隊',7,lineUp,{initial:clock,status:st,props,links:pairs.map(p=>[...p,'#ed85bc']),cue:'面向 Ω-M，左至右 ○×△□。同符號兩人依優先序排上下。',checks:proximity(lineUp,3)}),
 endpoints('二運・正米字八方波動砲',5,spread,{status:st,props,links:pairs.map(p=>[...p,'#ed85bc']),cue:'左雙點名上下、右雙點名左右；單點名依斜線箭頭，讀中／遠線距離。',checks:proximity(spread,3),custom(pos,mem){const errors=tetherCheck(pairs,remote?34:20,remote?50:26,'故障連線距離錯誤')(pos);
   for(const k of marks){const h=cone([0,0],angle(pos[k],0,0),50,rad(45),{message:'波動砲重疊',roles:others(roles,[k])});mem.resolvedShapes.push(h);for(const t of h.roles)if(hit(h,pos[t]))errors.push(bug(t,'被其他人的波動砲打中'));}
   for(const p of armStart){const k=roles.slice().sort((u,v)=>dist(pos[v],p)-dist(pos[u],p))[0];if(marks.includes(k))errors.push(bug(k,'手臂必須由無紅點名者引導'));const d=angle(pos[k],...p),h=rect([p[0]+25*Math.cos(d),p[1]+25*Math.sin(d)],d,50,6);mem.resolvedShapes.push(h);for(const t of others(roles,[k]))if(hit(h,pos[t]))errors.push(bug(t,'被初次手臂超能脈衝波及'));}
   return errors;}}),
 endpoints('二運・順時針 22.5° 找塔',3,byRole(k=>polar(dirs[k]+a+22.5,remote?16:11)),{props:towerProps,status:st,cue:'順轉半個標點，忽略正後方塔，兩側有雙人塔就優先。',checks:[]}),
 endpoints('二運・靠內準備強制擊退',4,byRole(k=>polar(chosen[k].d+a,landingR-knock)),{props:towerProps,status:st,cue:'朝選定塔方向靠內，判定強制擊退時將檢查實際落點，遠線貼外緣。',custom(pos,mem){return towerCheck(knocked(pos),mem);},effects(pos){const p=knocked(pos);for(const k of roles)pos[k]=p[k];}}),
 endpoints('二運・擊退後踩塔',1.5,towerPos,{status:st,props:towerProps,cue:'檢查塔人數及實際落地後連線距離。',custom:towerCheck})];
 // All non-world zero-stack roles must receive one. Two chosen one-stack non-worlds bait arms.
 const worlds=shuffle(roles,random).slice(0,2),[n,f]=worlds;
 const eligible=shuffle(roles.filter(k=>prior[k]===1&&!worlds.includes(k)),random);
 const no=eligible.slice(1,3),recipients=others(roles,[...worlds,...no]);
 const attacks=[eligible[0],...no,...eligible.slice(3)],othersForNear=others(recipients,[attacks[0],attacks[3]||recipients[0]]);
 const farA=attacks[0],farB=attacks[3]||recipients.find(k=>k!==farA);
 const nearPair=others(recipients,[farA,farB]);
 const finalBase=roleMap([n,f,farA,farB,...nearPair,...no],[[0,-9],[9,0],[-18.5,0],[18.5,0],[-2.5,-17.8],[3.5,-18.1],[-13,13],[13,13]]);
 const fAngle=45*Math.floor(random()*8),ref=fAngle-180;
 const mirror=o=>byRole(k=>[o[k][0]*clockDir,o[k][1]]);
 const final=transform(mirror(finalBase),ref),st2=status(k=>`潛能量高漲 ${prior[k]}｜${k===n?'近端世界':k===f?'遠端世界':attacks.includes(k)?'攻擊'+(attacks.indexOf(k)+1):'禁止／補位'}`);
 const pre=transform(mirror(roleMap([n,f,farA,farB,...nearPair,...no],[[-9,-12],[-8,-14],[8,15],[-12,-13],[-6,-16],[-4,-17],[11,14],[14,11]])),ref);
 steps.push(endpoints('二運・二傳標記、靠 F 或對面',6,pre,{status:st2,props:[prop(polar(fAngle,15),'Ω-F','#d9aafa',1.4),prop([0,0],clockDir===1?'背環 ↻':'背環 ↺','#e9c372',1.5)],cue:'一層非世界者自標攻擊；閒人標禁止。攻擊1、2、3往 F，其餘對面。',checks:proximity(pre,3)}));
 // Rear laser rotates in 9° snapshots. Weapon shape lands during rotation.
 const rotBase=ref,staff=random()<.5,fPos=polar(fAngle,15),aF=rad(fAngle-90);
 const fHaz=staff?[rect(fPos,aF,80,10),rect(fPos,aF+Math.PI/2,80,10)]:(()=>{const d=polar(fAngle+90,22);return [rect([fPos[0]+d[0],fPos[1]+d[1]],aF,80,36),rect([fPos[0]-d[0],fPos[1]-d[1]],aF,80,36)];})();
 const shotHaz=Array.from({length:14},(_,i)=>[through(rotBase+clockDir*i*9),...(i===5?fHaz.map(h=>({...h,message:'Ω-F 腿／杖範圍'})):[])]);
 const grids=shotHaz.map(h=>{let c=[];for(let x=-19;x<=19;x+=1)for(let y=-19;y<=19;y+=1)if(Math.hypot(x,y)<19.5&&h.every(v=>!hit(v,[x,y])))c.push([x,y]);return c;});
 const traj=Object.fromEntries(roles.map(k=>{
   const result=[],mid=grids[5].slice().sort((u,v)=>dist(u,pre[k])+dist(u,final[k])-dist(v,pre[k])-dist(v,final[k]))[0];result[5]=mid;
   for(let i=4;i>=0;i--){const available=grids[i].filter(p=>dist(p,result[i+1])<=3.7);available.sort((x,y)=>dist(x,pre[k])-dist(y,pre[k]));result[i]=available[0]||mid;}
   for(let i=6;i<14;i++){const available=grids[i].filter(p=>dist(p,result[i-1])<=3.7);available.sort((x,y)=>dist(x,final[k])-dist(y,final[k]));result[i]=available[0]||mid;}
   return [k,result];
 }));
 for(let i=0;i<14;i++){
   const t=byRole(k=>traj[k][i]);
   steps.push(endpoints('二運・背環雷射 '+(i+1)+'/14',i===0?5:.6,t,{status:st2,props:[prop(fPos,'Ω-F '+(staff?'杖':'腿'),'#d9aafa',1.4),prop([0,0],clockDir===1?'背環 ↻':'背環 ↺','#e9c372',1.5)],showHazards:true,hazards:shotHaz[i],cue:i===5?'同時躲 F 腿／杖：讀武器避開範圍。':'跟隨旋轉方向移動，不穿過雷射。'}));
 }
 const armSources=[polar(fAngle+135,20),polar(fAngle+225,20)];
 const world=worldsFn('二傳',final,n,f,prior,st2,(pos,mem)=>{
  const bad=[],targets=armSources.map(p=>roles.slice().sort((u,v)=>dist(pos[v],p)-dist(pos[u],p))[0]);
  for(let i=0;i<2;i++){const k=targets[i];if(!no.includes(k))bad.push(bug(k,'超能脈衝應由一層攻擊2/3引導'));const d=angle(pos[k],...armSources[i]),p=armSources[i],h=rect([p[0]+25*Math.cos(d),p[1]+25*Math.sin(d)],d,50,6);mem.resolvedShapes.push(h);for(const j of others(roles,[k]))if(hit(h,pos[j]))bad.push(bug(j,'被手臂超能脈衝波及'));}
  if(targets[0]===targets[1])bad.push(bug(targets[0],'兩支手臂不可由同一人引導'));return bad;
 },armSources.map(p=>prop(p,'手臂','#efb48a',1.3)));
 steps.push(...world.steps);
 return {steps,after:world.after};
}
function worldsFn(label,final,n,f,prior,st,checks,props){return worlds(label,final,n,f,planWorlds(final,n,f),prior,checks,props,st);}
function omegaRun(random,prior){
 const a=45+90*Math.floor(random()*4),firstSword=random()<.5,firstStaff=random()<.5;
 const firstPair=shuffle(roles,random).slice(0,2),secondPair=shuffle(others(roles,firstPair),random).slice(0,2);
 const [n1,f1]=firstPair,[n2,f2]=secondPair;
 const monitorPool=roles.filter(k=>prior[k]===2&&!firstPair.includes(k));
 const monitor=sorted(others(monitorPool,[]).filter(k=>secondPair.includes(k))).concat(sorted(others(monitorPool,secondPair))).slice(0,2);
 const receive=others(roles,[...firstPair,...monitor]),low=sorted(receive.filter(k=>prior[k]===1)),chains=sorted(others(receive,low));
 const attacks=[...low,...chains];
 function cloneGeometry(axis,sword,staff){
  const m=polar(axis,10),f=polar(axis+180,10),d=rad(axis-90),h=[sword?circle(m,10):donut(m,40,10)];
  if(staff)h.push(rect(f,d,80,10),rect(f,d+Math.PI/2,80,10));
  else {const u=polar(axis+90,22);h.push(rect([f[0]+u[0],f[1]+u[1]],d,80,36),rect([f[0]-u[0],f[1]-u[1]],d,80,36));}
  return h.map(x=>({...x,message:'被男女分身組合命中'}));
 }
 function diffuse(axis){return [cone([0,0],rad(axis-90),40,rad(120)),cone([0,0],rad(axis+90),40,rad(120))].map(h=>({...h,message:'被擴散波動砲命中'}));}
 function safeGroup(h,preferred=[0,0]){
  let c=[];for(let x=-18;x<=18;x+=.5)for(let y=-18;y<=18;y+=.5)if(Math.hypot(x,y)<18.2&&Array.from({length:8},(_,i)=>[x+.75*Math.cos(i*Math.PI/4),y+.75*Math.sin(i*Math.PI/4)]).every(v=>h.every(a=>!hit(a,v))))c.push([x,y]);
  c.sort((p,q)=>dist(p,preferred)-dist(q,preferred));
  return c[0]?byRole(k=>[c[0][0]+.45*Math.cos(roles.indexOf(k)*Math.PI/4),c[0][1]+.45*Math.sin(roles.indexOf(k)*Math.PI/4)]):null;
 }
 const h1=cloneGeometry(a,firstSword,firstStaff),h2=cloneGeometry(a+90,!firstSword,!firstStaff);
 const options=shuffle([a-45,a+45],random);
 let hh1,hh2,p1,p2,selectedAxis;
 for(const d of options){hh1=[...h1,...diffuse(d)];hh2=[...h2,...diffuse(d+90)];p1=safeGroup(hh1);p2=safeGroup(hh2,p1?.MT);if(p1&&p2){selectedAxis=d;break;}}
 if(!p1||!p2)throw Error('Omega clone and diffuse combination has no legal safe region');
 const st=status(k=>`潛能量高漲 ${prior[k]}｜${k===n1?'麻將1・近端世界':k===f1?'麻將1・遠端世界':k===n2?'麻將2・近端世界':k===f2?'麻將2・遠端世界':'無世界'}`);
 const ringCue=d=>[d,d+180].map(a=>{const p=polar(a,5.5), heading=rad(a-90);return {...rect(p,heading,3.0,.85),label:'擴散砲口',color:'#e8b775'};});
 const cloneProps=(x,sword,staff)=>[prop(polar(x,10),'Ω-M '+(sword?'劍':'盾'),'#a3c8ed',1.4),prop(polar(x+180,10),'Ω-F '+(staff?'杖':'腿'),'#d7baf2',1.4)];
 const steps=[endpoints('三運・第一組 M/F 幻影',8,p1,{initial:clock,status:st,props:[...cloneProps(a,firstSword,firstStaff).map(p=>({...p,label:'1 '+p.label})),...cloneProps(a+90,!firstSword,!firstStaff).map(p=>({...p,label:'2 '+p.label}))],propsAt(mem,step,t){return [...(t<1.5?step.props.slice(0,2):step.props),...ringCue(selectedAxis)];},bossLabel:'Final Ω',bossRadius:3.2,hazards:hh1,cue:'記住兩組幻影的武器、出場順序和安全區。',checks:[]}),
 endpoints('三運・第二組 M/F 幻影及擴散波動砲',4.1,p2,{status:st,props:[...cloneProps(a+90,!firstSword,!firstStaff),...ringCue(selectedAxis+90)],bossLabel:'Final Ω',bossRadius:3.2,hazards:hh2,cue:'第一組消失後立即換第二組安全區，中央 Final 擴散波動砲同時判定。',checks:[]})];
 const mAngle=90+180*Math.floor(random()*2),fourAngle=90+180*Math.floor(random()*2);
 const worldSlots=[[-18.5,1],[-2.5,17.8],[3.5,18.1],[18.5,1]];
 const third=transform(roleMap([n1,f1,...attacks,...monitor],[[0,9],[-9,1],...worldSlots,[-10,-15],[10,-15]]),mAngle);
 const ignoreRs=sorted(roles.filter(k=>prior[k]===2&&secondPair.includes(k))),bindRs=sorted(roles.filter(k=>prior[k]===2&&!firstPair.includes(k)&&!secondPair.includes(k)));
 const monitorStatus=status(k=>st[k]+'｜'+(firstPair.includes(k)?'不標':ignoreRs.includes(k)?'禁止'+(ignoreRs.indexOf(k)+1)+'｜小電視 '+(monitor.indexOf(k)+1):bindRs.includes(k)?'鎖鏈'+(bindRs.indexOf(k)+1)+(monitor.includes(k)?'｜小電視 '+(monitor.indexOf(k)+1):'｜補攻擊 '+(attacks.indexOf(k)+1)):'攻擊'+(attacks.indexOf(k)+1)));
 steps.push(endpoints('三運・三傳標記與小電視',7,third,{status:monitorStatus,props:[prop([0,0],'小電視 Ω','#7ecdd7',1.5),prop(polar(mAngle,5),'發光側','#edbd63',1.2)],cue:'麻將1不標；一層攻擊；二層麻將2禁止；純二層鎖鏈。禁止＞鎖鏈選兩名小電視。',checks:proximity(third,3)}));
 const thirdWorld=worldsFn('三傳',third,n1,f1,prior,monitorStatus,(pos,mem)=>{const h=cone([0,0],rad(mAngle-90),25,Math.PI,{roles:roles.filter(k=>!monitor.includes(k))});mem.resolvedShapes.push(h);return roles.flatMap(k=>hit(h,pos[k])!==monitor.includes(k)?[bug(k,'小電視應僅命中兩名指定玩家')]:[]);});
 steps.push(...thirdWorld.steps);
 const before=thirdWorld.after;
 const tether=roles.filter(k=>before[k]===3),fourAttack=sorted(others(roles,[...tether,...secondPair]));
 const fourth=transform(roleMap([n2,f2,...fourAttack,...tether],[[0,9],[-9,1],...worldSlots,[-10,-15],[10,-15]]),fourAngle);
 const st4=status(k=>`潛能量高漲 ${before[k]}｜${tether.includes(k)?'禁止'+(tether.indexOf(k)+1):secondPair.includes(k)?k===n2?'近端世界・不標':'遠端世界・不標':'攻擊'+(fourAttack.indexOf(k)+1)}`);
 const beetle=polar(fourAngle,19);
 // Canonical Blaster: two random initial owners, steal by entering the visible
 // tether segment, then player-centered R15. Intercept tolerance is a trainer estimate.
 const original=shuffle(roles,random).slice(0,2);
 // Keep already-correct owners on their line; assign the other line to the remaining 3-stack.
 const claim=original.map(k=>tether.includes(k)?k:null),free=tether.filter(k=>!claim.includes(k));
 for(let i=0;i<2;i++)if(!claim[i])claim[i]=free.shift();
 const catchPos={...fourth};
 for(let i=0;i<2;i++)if(claim[i]!==original[i]){
  const p=fourth[original[i]],t=i===0?.22:.42;catchPos[claim[i]]=beetle.map((v,j)=>v+(p[j]-v)*t);
 }
 function onSegment(q,p){const v=p.map((x,j)=>x-beetle[j]),w=q.map((x,j)=>x-beetle[j]);const n=v[0]*v[0]+v[1]*v[1]||1,t=(w[0]*v[0]+w[1]*v[1])/n;
   return t>=.08&&t<=.92&&dist(q,beetle.map((x,j)=>x+t*v[j]))<=1.25;
 }
 function catchLines(pos,mem){
  const picked=mem.omegaTethers||original.slice();
  for(let i=0;i<2;i++){
   // During this training window the intended 3-stack can acquire a line by actually
   // crossing the segment. Once secured, the training window keeps the line with its owner.
   if(tether.includes(picked[i]))continue;
   const candidates=roles.filter(k=>!picked.includes(k)&&onSegment(pos[k],pos[picked[i]])).sort((u,v)=>dist(pos[u],beetle)-dist(pos[v],beetle));
   if(candidates.length)picked[i]=candidates[0];
  }
  mem.omegaTethers=picked;return picked;
 }
 steps.push(endpoints('三運・取得甲蟲隨機雙線',6,catchPos,{status:status(k=>st4[k]+(original.includes(k)?'｜初始甲蟲線':'')),props:[prop(beetle,'甲蟲 Ω','#a3a3a3',1.7)],linksAt(mem){return (mem.omegaTethers||original).map(k=>[beetle,k,'#efcf73']);},cue:'兩條線隨機出現；三層的禁止1/2穿過實際連線接取，其他人不要搶線。',
  targetAt(k,t,pos,mem){if(!tether.includes(k))return catchPos[k];const held=mem.omegaTethers||original;if(held.includes(k))return pos[k];const free=tether.filter(x=>!held.includes(x)),uncaught=held.map((x,i)=>tether.includes(x)?-1:i).filter(x=>x>=0);const i=uncaught[free.indexOf(k)];if(i==null)return catchPos[k];const h=pos[held[i]],f=i===0?.22:.42;return beetle.map((v,j)=>v+(h[j]-v)*f);},
  tickCheck(pos,mem){catchLines(pos,mem);return [];},custom(pos,mem){const picked=catchLines(pos,mem);return picked.filter(k=>!tether.includes(k)).map(k=>bug(k,'甲蟲衝擊波線尚未交給三層玩家'));}}));
 steps.push(endpoints('三運・四傳標記及甲蟲雙線',6,fourth,{status:st4,props:[prop(beetle,'甲蟲 Ω','#a3a3a3',1.7)],linksAt(mem){return (mem.omegaTethers||claim).map(k=>[beetle,k,'#efcf73']);},cue:'三層接線者左右場緣拉開；衝擊波以接線玩家為中心，15 碼範圍內不得有人。',custom(pos,mem){const bad=[],targets=mem.omegaTethers||claim;for(const k of targets){if(!tether.includes(k))bad.push(bug(k,'非三層玩家被甲蟲衝擊波命中'));mem.resolvedShapes.push(circle(pos[k],15));for(const j of others(roles,[k]))if(dist(pos[k],pos[j])<=15)bad.push(bug(j,'被甲蟲衝擊波15碼圓波及'));}return bad;},checks:proximity(fourth,3)}));
 const last=worldsFn('四傳',fourth,n2,f2,before,st4);
 steps.push(...last.steps,endpoints('三運・確認全員三層潛能量',5,clock,{status:status(k=>'潛能量高漲 3'),cue:'全員必須剛好三層；進入最後階段。',custom(pos,mem){const actual=mem.p5Stacks||last.after;return roles.filter(k=>actual[k]!==3).map(k=>bug(k,'潛能量不等於 3'));}}));
 return steps;
}
// World stack labels must report the actual resolved hits, not the scripted route.
// New checkpoints have no preceding world history; their generated legal starting
// distribution remains the fallback. Keep planned strategy markers for repeat practice.
const dynamisLabel='潛能量高漲 ';
export function actualDynamisStatus(mem,k,step) {
 const raw=step.status?.[k]||'';
 const parts=raw.split(/[｜|]/).map(x=>x.trim()).filter(Boolean);
 const planned=parts.filter(x=>x.startsWith(dynamisLabel)).at(-1);
 const current=mem.p5Stacks?.[k];
 if(!Number.isFinite(current)&&!planned)return raw||'—';
 const labels=parts.filter(x=>!x.startsWith(dynamisLabel));
 const count=Number.isFinite(current)?current:Number(planned.slice(dynamisLabel.length));
 return [...labels,dynamisLabel+count].join('｜');
}
export default function(random){const d=deltaRun(random),s=sigmaRun(random,d.after),o=omegaRun(random,s.after);for(const step of [...d.steps,...s.steps,...o]){step.statusAt=actualDynamisStatus;}
 // Delta inner/outer is a strategy assignment, not a separate debuff. Preserve all other role/status cues.
 for(const step of d.steps)step.challengeStatusAt=(mem,k,s)=>actualDynamisStatus(mem,k,s).split(/[｜|]/).filter(label=>!['外組','內組'].includes(label.trim())).join('｜');return [{id:'p5',title:'P5｜潛能量運動會',brief:'莫古力一、二、三運；四次遠近世界傳遞。訓練用站位、時間與部分範圍近似；並非全戰鬥演算。Delta 斷線距離、易傷等待時間及甲蟲接線容差為訓練近似；沒有 HP／減傷循環。標記採合法可重現分配。',sections:[['一運 Delta',...d.steps],['二運 Sigma',...s.steps],['三運 Omega',...o]]}];}

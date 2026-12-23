// Moogle TOP P3: original infographic, Moogle Hello World video, observed BossMod TOP mechanics.
// Coordinates are normalized practice positions; tether break distances/contact radius approximate.
import {roles,byRole,shuffle,polar,prop,circle,cone,dist} from './helpers.mjs';
import {hit} from './rules.mjs';
const priority=['H1','MT','ST','D1','D2','D3','D4','H2'];
const labels=['大圈','藍線','分攤','紅綠線'];
const deg=n=>n*Math.PI/180;
const step=(name,sec,targets,extra={})=>({name,sec,targets,boss:[0,0],bossRadius:6,bossLabel:'歐米茄',...extra});
const ordered=rs=>priority.filter(k=>rs.includes(k));
const err=(who,msg)=>({who,msg});
const list=(rs,msg)=>rs.map(k=>err(k,msg));
const center=byRole(k=>polar(45*roles.indexOf(k),5));
const lineup=byRole(k=>[0,(priority.indexOf(k)-3.5)*3]);
const monitorQueue=byRole(k=>[-13/Math.SQRT2,(priority.indexOf(k)/7*2-1)*13/Math.SQRT2]);
const allPriority=priority;
export function helloPattern(random){
 const rs=shuffle(roles,random),initial=Object.fromEntries(rs.map((k,i)=>[k,Math.floor(i/2)]));
 return {initial,bigRed:random()<.5,mids:Array.from({length:4},()=>90*Math.floor(random()*4))};
}
function cycle(pattern,round){
 return [0,1,2,3].map(n=>ordered(roles.filter(k=>(pattern.initial[k]+round)%4===n)));
}
const shapeCheck=(pos,mem,source,r,expected,msg)=>{
 const h=circle(pos[source],r,{positive:true});mem.resolvedShapes.push(h);
 const seen=roles.filter(k=>hit(h,pos[k]));
 return seen.length===expected.length&&expected.every(k=>seen.includes(k))?[]:list([...new Set([...seen,...expected])],msg);
};
function towerPlan(p,i){
 const [big,remote,stacks,local]=cycle(p,i),mid=p.mids[i];
 const dir=s=>mid+s;const side=(arr,k)=>arr.indexOf(k)===0?-1:1;
 const towerB=[-45,45].map(s=>polar(dir(s),12.5)),towerS=[-45,45].map(s=>polar(dir(180+s),12.5));
 const target=byRole(k=>{
  if(big.includes(k))return polar(dir(side(big,k)*45),15.5);
  if(stacks.includes(k))return polar(dir(180+side(stacks,k)*25),12.5);
  if(remote.includes(k))return polar(dir(180+side(remote,k)*12),12.5);
  return i===3?polar(dir(180+side(local,k)*10),11.8):polar(dir(side(local,k)*75),15.5);
 });
 const links=[[remote[0],remote[1],'#65b1ff'],[local[0],local[1],'#e48859']];
 const status=byRole(k=>{
  const j=[big,remote,stacks,local].findIndex(rs=>rs.includes(k));
  return labels[j] + ((j===0||j===2)?'・'+((j===0)===p.bigRed?'紅毒':'藍毒'):'');
 });
 const props=[...towerB.map(t=>prop(t,(p.bigRed?'紅':'藍')+'塔',p.bigRed?'#d65e58':'#438bd2',6)),...towerS.map(t=>prop(t,(p.bigRed?'藍':'紅')+'塔',p.bigRed?'#438bd2':'#d65e58',6))];
 const check=(pos,mem)=>{
  const bad=[];
  for(const [ts,rs] of [[towerB,big],[towerS,stacks]])for(const t of ts){
   const ok=rs.filter(k=>dist(t,pos[k])<=6),occ=roles.filter(k=>dist(t,pos[k])<=6);
   if(ok.length!==1||occ.length!==1)bad.push(...list([...new Set([...rs,...occ])],'塔內須有一位具同色毒的正確持有者'));
  }
  const seen={};
  for(const [sources,r,kind] of [[big,20,'big'],[stacks,5,'stack']]){
   for(const k of sources){
    const h=circle(pos[k],r,{positive:true});mem.resolvedShapes.push(h);
    const occ=roles.filter(x=>hit(h,pos[x])),others=occ.filter(x=>x!==k);
    const valid=kind==='big'?(i===3?others.length===0:others.length===1&&local.includes(others[0])):(i===3?others.length===2&&others.filter(x=>remote.includes(x)).length===1&&others.filter(x=>local.includes(x)).length===1:others.length===1&&remote.includes(others[0]));
    if(!valid)bad.push(...list(occ,kind==='big'?'大圈波及錯誤玩家':'分攤成員錯誤'));
    for(const x of occ)seen[x]=(seen[x]||0)+1;
   }
  }
  for(const k of roles)if(seen[k]!==1)bad.push(err(k,'每人應只承受一個大圈或分攤'));
  if(i>0) for(const k of [...big,...stacks]) {
    const color=big.includes(k)?'big':'stack';if(mem.rot?.[k]!==color)bad.push(err(k,'沒有在上一輪取得正確顏色的傳毒'));
  }
  return bad;
 };
 return {big,remote,stacks,local,mid,target,status,props,check,links};
}
function helloSteps(p){
 const sections=[];
 const start=step('Hello, World・讀取初始錯誤',5,center,{cue:'認清大圈、分攤、藍線、紅綠線。大圈毒的顏色由開場決定。',status:towerPlan(p,0).status,initial:lineup});
 const s=[start];
 for(let i=0;i<4;i++){
  const a=towerPlan(p,i),{big,remote,stacks,local,mid,target,status,props,links}=a,final=i===3;
  const transfer={...target};
  // Move the two tether pairs to their own poison carrier, never through a different group.
  for(let j=0;j<2;j++){
   for(const [to,from] of [[local[j],big[j]],[remote[j],stacks[j]]]){
    if(!final){const f=target[from];transfer[to]=[f[0]*.94,f[1]*.94];}
   }
  }
  const moveOut={...transfer};
  const localMeet=polar(mid+(final?180:0),final?11.9:9);
  const split=remote.map((k,j)=>polar(mid+180+(j===0?-60:60),16));
  const isolate=byRole(k=>{
    if(big.includes(k)||stacks.includes(k))return target[k];
    if(local.includes(k)){const j=local.indexOf(k); return final?[localMeet[0]+(j-.5)*.7,localMeet[1]]:polar(mid+(j===0?-8:8),6);}
    return split[remote.indexOf(k)];
  });
  // First blue tether breaks away from each other, red/green stays stretched.
  for(let j=0;j<2;j++)moveOut[remote[j]]=split[j];
  const rotCheck=(pos,mem)=>[...big,...stacks].flatMap(k=>shapeCheck(pos,mem,k,5,[k],'傳毒爆炸波及隊友'));
  const close=(pos,rs)=>dist(pos[rs[0]],pos[rs[1]]);
  const blueCheck=pos=>close(pos,remote)>=20?[]:list(remote,'藍線沒有拉遠');
  const redCheck=pos=>close(pos,local)<=4?[]:list(local,'紅綠線沒有靠近');
  const recordTransfer=(pos,mem)=>{
   mem.rotPass??={};for(const k of [...remote,...local]){
    const nearby=[...big,...stacks].filter(x=>dist(pos[k],pos[x])<=2.5);
    const desired=local.includes(k)?'big':'stack';
    const cols=[...new Set(nearby.map(x=>big.includes(x)?'big':'stack'))];
    if(cols.length===1)mem.rotPass[k]=cols[0];
    else if(cols.length>1)mem.rotPass[k]='mixed';
   }
  };
  const checkTransfer=(pos,mem)=>{
   recordTransfer(pos,mem);const bad=[];mem.rot={};
   for(const k of [...remote,...local]){
    const desired=local.includes(k)?'big':'stack';
    if(mem.rotPass[k]!==desired)bad.push(err(k,'傳毒失敗：沒有接觸正確顏色毒持有者'));
    else mem.rot[k]=desired;
   }
   mem.rotPass={};return bad;
  };
  s.push(step('第'+(i+1)+'輪・潛在錯誤準備',i===0?14.2:3.1,i===0?center:s[s.length-1].targets,{status,cue:'兩種顏色的塔即將出現，帶毒者先與同伴確認分線。'}));
  s.push(step('第'+(i+1)+'輪・四塔與大圈／分攤',10,target,{status,props,links,cue:final?'最後一輪：紅綠線也去分攤側，絕不能再吃大圈。':'大圈出外、分攤靠內；紅綠線吃大圈、藍線吃分攤。',custom:a.check}));
  if(!final){
   s.push(step('第'+(i+1)+'輪・傳毒',2.7,transfer,{status,links,cue:'線持有者接觸同組塔持有者，取得相應顏色的毒。',tickCheck:(pos,mem)=>{recordTransfer(pos,mem);return [];},custom:checkTransfer}));
   // After contact, both tether types must separate from the rot carriers immediately.
   const breakBlue={...moveOut};for(let j=0;j<2;j++)breakBlue[local[j]]=polar(mid+(j===0?-18:18),10);
   s.push(step('第'+(i+1)+'輪・拉斷藍線',2.3,breakBlue,{status,links,custom:blueCheck,cue:'藍線拉開，紅綠線稍後才靠攏，避免團傷重疊。'}));
   s.push(step('第'+(i+1)+'輪・毒爆炸',1,breakBlue,{status,custom:rotCheck,cue:'原塔持有者的毒以自身為中心爆炸，遠離其他人。'}));
   s.push(step('第'+(i+1)+'輪・靠近斷紅綠線',2,isolate,{status,links:[links[1]],custom:redCheck,cue:'藍線已斷，現在紅綠線靠近斷線。'}));
  }else{
   // Final locals break first, with no rot transfer; blue tether afterwards.
   const redFirst={...target};for(let j=0;j<2;j++)redFirst[local[j]]=isolate[local[j]];
   s.push(step('第4輪・先斷紅綠線',2,redFirst,{status,links,custom:redCheck,cue:'最後一輪不傳毒，先靠近斷紅綠線。'}));
   s.push(step('第4輪・再斷藍線',2, isolate,{status,links:[links[0]],custom:blueCheck,cue:'藍線拉開。'}));
   // Move locals toward safe middle so the last poison does not clip them.
   const finalOut={...isolate};for(let j=0;j<2;j++)finalOut[local[j]]=polar(mid+180+(j===0?-16:16),5);
   s.push(step('第4輪・最後毒爆炸',2,finalOut,{status,custom:rotCheck}));
  }
 }
 s.push(step('嚴重錯誤・團傷',15.2,monitorQueue,{cue:'四輪完整完成，保留修復錯誤：溢位抵擋最後一次嚴重錯誤；由標點4往3，按高至低順位在西側排成直線。'}));
 sections.push(['Hello, World（四輪）',...s]);
 return sections;
}
export function monitorPattern(random){
 const m=ordered(shuffle(roles,random).slice(0,3)),n=allPriority.filter(k=>!m.includes(k)),bossSide=random()<.5?1:-1;
 const side=Object.fromEntries(m.map(k=>[k,random()<.5?1:-1]));return {m,n,bossSide,side};
}
function monitors(p){
 const {m,n,bossSide,side}=p,safe=-bossSide;
 // Original Moogle mirror variant: all monitors in safe half; unmarked 2/3 in boss half.
 const baseM=[[6,-16],[13.4,-5.5],[13.4,5.5]],baseN=[[1,-10.4],[-3.6,0],[-15.2,0],[1,10.4],[1,18.6]];
 const target=Object.fromEntries([...m.map((k,j)=>[k,[baseM[j][0]*safe,baseM[j][1]]]),...n.map((k,j)=>[k,[baseN[j][0]*safe,baseN[j][1]]])]);
 const shots=[safe===1?0:Math.PI,-Math.PI/2,Math.PI/2];
 const facing=Object.fromEntries(m.map((k,j)=>[k,shots[j]-side[k]*Math.PI/2]));
 const status=byRole(k=>m.includes(k)?'小電視'+(m.indexOf(k)+1)+'・'+(side[k]===1?'右':'左'):'無點名'+(n.indexOf(k)+1));
 const custom=(pos,mem)=>{
  const bad=[],hits={};
  const sources=[{shape:cone([0,0],bossSide===1?0:Math.PI,40,Math.PI),expect:[n[1],n[2]],label:'王'},...m.map((k,j)=>({shape:cone(pos[k],(mem.facing?.[k]??0)+side[k]*Math.PI/2,40,Math.PI),source:k,expect:[[m[1],m[2]],[m[0],n[0]],[n[3],n[4]]][j],label:'小電視'+(j+1)}))];
  for(const {shape,source,expect,label} of sources){
   mem.resolvedShapes.push(shape);const occ=roles.filter(k=>k!==source&&hit(shape,pos[k]));
   if(occ.length!==2)bad.push(...list([...new Set([...occ,...expect,...(source?[source]:[])])],label+'掃射方向或人數錯誤'));
   for(const k of occ){hits[k]=(hits[k]||0)+1;const h=circle(pos[k],7);mem.resolvedShapes.push(h);for(const other of roles)if(other!==k&&hit(h,pos[other]))bad.push(err(other,'探測式波動砲點名範圍重疊'));}
  }
  for(const k of roles)if(hits[k]!==1)bad.push(err(k,'每個人必須恰好承受一次探測式波動砲'));
  return bad;
 };
 return step('探測式波動砲・小電視（鏡像換邊）',10.1,target,{initial:monitorQueue,bossRadius:Math.hypot(1,10.4),status,facing,cue:'看王左／右半場；小電視在安全側，無點名2/3在危險側。以 I/J/K/L 轉面向，依自身螢幕側將半場射向兩名隊友。',props:[{...cone([0,0],bossSide===1?0:Math.PI,6.8,Math.PI),color:'#4c92b8aa'},prop([bossSide*5,0],bossSide===1?'王右半側':'王左半側','#4c92b8',1.5)],bossHeading:-Math.PI/2,custom});
}
export default function(random){
 const p=helloPattern(random),m=monitorPattern(random),sections=helloSteps(p);
 sections.push(['小電視・鏡像換邊式',monitors(m),step('離子流出・狂暴前輸出',10,center,{cue:'此段只演練機制，未計算職業輸出與血量。'})]);
 return [{id:'p3',title:'P3 · Hello, World／小電視',brief:'莫古力：四輪傳毒踩塔、鏡像換邊小電視。色塔、初始身份、左右螢幕隨機。面向鍵 I/J/K/L。',sections}];
}

// Moogle TOP P4: 8 line bait positions, fixed repeats, two south stacks, expanding rings.
// 6m line widths and sequence timings cross-checked against game action data/BossMod.
import {roles,polar,byRole,shuffle,rect,circle,donut,dist} from './helpers.mjs';
import {hit,angle} from './rules.mjs';
const west=['MT','D3','H1','D1'],east=['ST','D4','H2','D2'];
const laneAngles=[292.5,270,247.5,225,67.5,90,112.5,135];
const spreadPos=Object.fromEntries([...west,...east].map((k,i)=>[k,polar(laneAngles[i],16)]));
const spawn=byRole(k=>polar(roles.indexOf(k)*45,8));
const step=(name,sec,targets,extra={})=>({name,sec,targets,boss:[0,0],bossRadius:6,bossLabel:'歐米茄',...extra});
const beam=a=>rect([50*Math.cos(a),50*Math.sin(a)],a,100,6,{message:'被波動砲直線命中'});
const err=(who,msg)=>({who,msg});
export function stackGroups(markers){
 const l=[...west],r=[...east];
 if(markers.every(k=>west.includes(k))){
  const low=west[Math.max(...markers.map(k=>west.indexOf(k)))];
  l[l.indexOf(low)]='D2';r[r.indexOf('D2')]=low;
 }else if(markers.every(k=>east.includes(k))){
  const low=east[Math.max(...markers.map(k=>east.indexOf(k)))];
  r[r.indexOf(low)]='D1';l[l.indexOf('D1')]=low;
 }
 return [l,r];
}
function stackPlan(markers){
 const groups=stackGroups(markers);
 const pos=Object.fromEntries(groups.flatMap((rs,i)=>rs.map((k,j)=>[k,polar(i===0?202.5:157.5,10.1+j*.3)])));
 const status=byRole(k=>markers.includes(k)?'波動砲分攤點名':'—');
 return {groups,pos,status,markers};
}
function bait(pos,mem){
 const lines=roles.map(k=>beam(angle(pos[k])));
 mem.p4Lines=lines;mem.resolvedShapes.push(...lines);
 return roles.flatMap(k=>lines.filter(h=>hit(h,pos[k])).length===1?[]:[err(k,'八方波動砲重疊')]);
}
function replay(pos,mem){
 if(!mem.p4Lines)return roles.map(k=>err(k,'缺少前一次波動砲的引導位置'));
 mem.resolvedShapes.push(...mem.p4Lines);return roles.flatMap(k=>mem.p4Lines.some(h=>hit(h,pos[k]))?[err(k,'未避開前一次引導位置的延遲波動砲')]:[]);
}
function stacks(plan,pos,mem){
 const lines=plan.markers.map(k=>beam(angle(pos[k])));
 mem.resolvedShapes.push(...lines.map(h=>({...h,positive:true})));const bad=[];
 for(let j=0;j<2;j++){
  const occ=roles.filter(k=>hit(lines[j],pos[k]));
  if(occ.length!==4)bad.push(...[...new Set([...occ,plan.markers[j]])].map(k=>err(k,'每條分攤波動砲需要四人')));
 }
 for(const k of roles)if(lines.filter(h=>hit(h,pos[k])).length!==1)bad.push(err(k,'分攤波動砲必須只吃一條'));
 return bad;
}
const ring=(n)=>n===0?circle([0,0],6,{message:'波動環第一圈'}):donut([0,0],6*(n+1),6*n,{message:'波動環第'+(n+1)+'圈'});
const ringStep=(n,sec,targets,status)=>step('速射式波動砲・第'+(n+1)+'圈',sec,targets,{hazards:[ring(n)],status,cue:'由內向外逐圈結算；看前一圈爆炸後才移動。'});
function toward(p,q,max){const d=dist(p,q);return d<=max?q:[p[0]+(q[0]-p[0])*max/d,p[1]+(q[1]-p[1])*max/d];}
export default function(random){
 const plans=Array.from({length:3},()=>stackPlan(shuffle(roles,random).slice(0,2)));
 const [a,b,c]=plans,s=[];
 const marks=p=>({status:p.status,marks:p.markers});
 const safeStack=p=>p.pos;
 const baitStep=(n,sec,p,extra={})=>step('第'+n+'輪・八方波動砲（引導）',sec,spreadPos,{...marks(p),custom:bait,cue:'每位玩家各引導一條直線；結算記錄實際引導方向，再前往 C 點兩側。',...extra});
 const replayStep=(n,sec,p)=>step('第'+n+'輪・延遲波動砲',sec,safeStack(p),{...marks(p),custom:replay,propsAt:(mem,step,t)=>t>Math.max(0,step.sec-1)?(mem.p4Lines||[]).map(h=>({...h,color:'#ee876044'})):[],cue:'直線在上一個引導方向重播，不會跟隨玩家。'});
 const stackStep=(n,sec,p)=>step('第'+n+'輪・雙直線分攤',sec,safeStack(p),{...marks(p),custom:(pos,mem)=>stacks(p,pos,mem),cue:'C 點兩側各四人；同側雙分攤時較靠南點名者與對側 D1／D2 換組。'});
 s.push(step('進場・預備站位',11.8,spreadPos,{initial:spawn,cue:'左右各四人按莫古力固定方向分散。'}));
 s.push(baitStep(1,3.1,a));
 s.push(replayStep(1,4.7,a));
 s.push(stackStep(1,.2,a));
 // second markers are revealed 2.1s after stacks. Players already run back to the fixed bait spots.
 const prep2=byRole(k=>toward(a.pos[k],spreadPos[k],6.4*2.1));
 s.push(step('第2輪・回八方位置',2.1,prep2,{cue:'返回自己的八方引導道。'}));
 const ring1=byRole(k=>toward(prep2[k],spreadPos[k],6.4*.4));
 s.push({...ringStep(0,.4,ring1,b.status),marks:b.markers});
 s.push({...ringStep(1,2.1,spreadPos,b.status),marks:b.markers});
 s.push(baitStep(2,.7,b));
 // Move in through the just-resolved second ring, then to the C-side stack ray.
 const in2=byRole(k=>toward(spreadPos[k],b.pos[k],6.4*1.4-.1));
 s.push({...ringStep(2,1.4,in2,b.status),marks:b.markers});
 s.push({...ringStep(3,2.1,byRole(k=>toward(in2[k],b.pos[k],6.4*2.1-.1)),b.status),marks:b.markers});
 s.push(replayStep(2,1.3,b));
 s.push(stackStep(2,.2,b));
 const prep3=byRole(k=>toward(b.pos[k],spreadPos[k],6.4*2.2));
 s.push(step('第3輪・回八方位置',2.2,prep3));
 s.push(baitStep(3,3.1,c));
 s.push({...ringStep(0,4.5,c.pos,c.status),marks:c.markers});
 s.push(replayStep(3,.3,c));
 s.push(stackStep(3,.2,c));
 const inner=byRole(k=>polar(angle(c.pos[k])*180/Math.PI+90,5));
 s.push(ringStep(1,1.7,inner));
 s.push(ringStep(2,2.1,inner));
 s.push(ringStep(3,2.1,inner));
 s.push(step('藍屏・狂暴前輸出',9,spawn,{cue:'實戰需在藍屏前壓到指定血量；此處未模擬輸出、治療、血量。'}));
 return [{id:'p4',title:'P4 · 藍屏',brief:'莫古力八方引導、C點兩邊四人分攤、同邊南點名與對側近戰換位，三輪獨立點名與雙擴散波。',sections:[['三輪波動砲',...s]]}];
}

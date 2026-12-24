import {roles,TH,DPS,polar,rotate,shuffle,byRole,circle,rect,prop,dist} from './helpers.mjs';
import {hit,angle} from './rules.mjs';
const T=['MT','ST'], party=roles.filter(k=>!T.includes(k));
const clock={MT:0,D4:45,ST:90,D2:135,H2:180,D1:225,H1:270,D3:315};
const metClock={...clock,MT:315,D3:0};
const clockPos=(r=14,cl=clock)=>byRole(k=>polar(cl[k],r));
const pt=(p,k)=>[p[0]+((roles.indexOf(k)%3)-1)*.12,p[1]+(Math.floor(roles.indexOf(k)/3)-1)*.12];
const grouped=p=>byRole(k=>pt(p,k));
const errors=(keys,msg)=>keys.map(who=>({who,msg}));
const action=(r,label,window)=>({roles:[r],label,key:'Q',require:true,window});
const non=(rs)=>roles.filter(k=>!rs.includes(k));
const radial=(p)=>Math.hypot(...p);
const nearest=(p)=>[...roles].sort((a,b)=>radial(p[a])-radial(p[b]));
const union=(...fns)=>(p,m,s)=>fns.flatMap(f=>f?.(p,m,s)||[]);
const line=(p,extra={})=>{const a=angle(p);return rect([20*Math.cos(a),20*Math.sin(a)],a,40,8,extra)};
const status=(rs,label)=>Object.fromEntries(rs.map(k=>[k,label]));
const actualSpread=(rs,r,msg)=>({kind:'spread',roles:rs,r,message:msg});
const step=(name,sec,targets,extras={})=>({name,sec,targets,bossRadius:12,...extras});
const stack6=(p,m)=>{const order=nearest(p),ts=order.slice(0,2),far=order.at(-1),bad=[];
 if(!T.every(k=>ts.includes(k)))bad.push(...errors(ts,'最近兩位必須是雙坦'));
 if(T.includes(far))bad.push(...errors([far],'最遠者必須在人群'));
 for(const t of ts){m.resolvedShapes.push(circle(p[t],6));for(const k of non([t]))if(dist(p[k],p[t])<=6)bad.push(...errors([k],'被宇宙龍炎死刑波及'))}
 m.resolvedShapes.push(circle(p[far],8,{positive:true}));
 if(party.some(k=>dist(p[k],p[far])>8)||T.some(k=>dist(p[k],p[far])<=8))bad.push(...errors(roles,'宇宙龍炎需要六人分攤，雙坦分開'));
 return bad;};
const divePos=(a,partyR=14)=>byRole(k=> k==='MT'?polar(a+55,6.8): k==='ST'?polar(a-55,6.8):pt(polar(a,partyR),k));
const dive=(a,n,r=14)=>step('宇宙龍炎 '+n,4,n===1?byRole(k=>k==='MT'?polar(0,7):k==='ST'?polar(a,4.5):pt(polar(a,r),k)):divePos(a,r),{cue:'最近兩人死刑、最遠者六人分攤。',custom:stack6});
function autoTargets(a=180){return byRole(k=>k==='MT'?polar(a+180,8):k==='ST'?polar(a,16):pt(polar(a+90,7),k))}
function flashCheck(p,m){const far=nearest(p).at(-1),bad=[];
 if(far!=='ST')bad.push(...errors([far],'閃光風的最遠目標不是 ST'));
 for(const k of ['MT',far]){m.resolvedShapes.push(circle(p[k],5));for(const t of non([k]))if(dist(p[k],p[t])<5)bad.push(...errors([t],'閃光風波及隊友'))}
 return bad}
function autos(a=180){return [1,2].map(i=>step('閃光風 '+i,3,autoTargets(a),{cue:'主仇恨與最遠者各承受小範圍攻擊。',custom:flashCheck}))}
const bands=(xs,w,show=false)=>xs.flatMap(x=>[rect([x,0],Math.PI/2,80,w,{show}),rect([0,x],0,80,w,{show})]);
const crossAt=i=>i===0?bands([0],10,true):i<4&&i>0?bands([-(2.5+5*i),2.5+5*i],5):[];
const outAt=i=>i===0?bands([-15,15],10,true):i>0&&i<7?bands([-(15-7.5-5*(i-1)),15-7.5-5*(i-1)],5):[];
export const arrowHazards=(crossFirst,i)=>[...crossAt(i-(crossFirst?0:1)),...outAt(i-(crossFirst?1:0))];
// TOPStates.cs reports a six-second Cosmo Arrow cast, then first impact
// two seconds later and subsequent impacts every two seconds. Tuufless's
// P6 diagram shows both initial telegraphs in sequence BEFORE first damage.
// https://github.com/awgil/ffxiv_bossmod/blob/master/BossMod.Ultimate/Endwalker/Ultimate/TOP/TOPStates.cs
// https://ffxiv.tuufless.com/elemental/top/06_alpha_omega/#cosmo-arrow--cosmo-dive
// https://thaliak.com/ultimates/top/ (15:17 cast end, 15:19 first impact).
// The precise reveal timestamp was not established; 4s is a training approximation.
// A prop is visual only: the second set remains non-damaging until pulse 2.
export const arrowCastSeconds=6, arrowInitialDelay=2, arrowPreviewReveal=4;
export const arrowWarning=(crossFirst,t)=>t>=arrowPreviewReveal&&t<arrowCastSeconds+arrowInitialDelay
 ?(crossFirst?outAt(0):crossAt(0)).map(h=>({...h,color:'#ffcb7650'})):[];
const coord=(a,x,y=x)=>{const q=polar(a,1);return [q[0]<0?-x:x,q[1]<0?-y:y]};
function arrowPoint(k,i,inFirst,second){
 const isTH=second?TH.includes(k):k==='MT'; const a=second?clock[k]:k==='MT'?0:225;
 // Cardinal roles initially use adjacent inner quadrant, then return to their own radial axis
 // before Wave Cannon. Diagonal roles remain on their own diagonal.
 const diag=isTH?a+45:a;
 const d=inFirst?[7,2.6,2.6,11,11,11,7.6,7.6]:[8,11.4,11.4,7.4,11.2,7.6,7.6];
 if(isTH){
   if(inFirst&&i>=5)return polar(a,i===5?12.4:i===6?8.4:12.5);
   if(!inFirst&&i>=4)return polar(a,i===4?12.5:i===5?8.5:12.5);
 }
 const p=coord(diag,d[i]);return !second&&k!=='MT'?pt(p,k):p;
}
function beamCheck(rs){return (p,m)=>{const bad=[];for(const t of rs){const h=line(p[t]);m.resolvedShapes.push(h);for(const k of non([t]))if(hit(h,p[k]))bad.push(...errors([k],'被別人的八方波動砲擊中'))}return bad}}
function charge(a=180,random=Math.random){const aimRole=party[Math.floor(random()*party.length)];return step('波動砲 · 八人直線分攤',5,byRole(k=>polar(a,k==='MT'?7:k==='ST'?8.5:13.2+party.indexOf(k)*.65)),{cue:'八方雷射結束，C 點集合；雙坦站在線首承受高傷害。',advice:p=>roles.filter(k=>Math.abs(p[k][0])>3||p[k][1]<3).map(who=>({who,msg:'莫古力：請在 C 南側集合'})),custom:(p,m)=>{
 const h=line(p[aimRole],{positive:true});m.resolvedShapes.push(h);
 const inside=roles.filter(k=>hit(h,p[k])),rank=[...inside].sort((a,b)=>radial(p[a])-radial(p[b]));
 return inside.length!==8||!T.every(k=>rank.slice(0,2).includes(k))?errors(roles,'八人須同線、雙坦必須在最前方'):[];}})}
function arrowSection(second,firstIn,random){
 const n=firstIn?8:7, order=shuffle(roles,random),beams=[order.slice(0,4),order.slice(4)],ss=[];
  for(let i=0;i<n;i++){
   const targets=byRole(k=>arrowPoint(k,i,firstIn,second));
   const bIndex=second?(i===(firstIn?5:4)?0:i===(firstIn?6:5)?1:-1):-1;
   ss.push(step('宇宙天箭 '+(i+1)+(bIndex>=0?' ＋ 波動砲 '+(bIndex+1):''),i===0?arrowCastSeconds+arrowInitialDelay:2,targets,{
    cue:i===0?'先辨認紅色預兆，金色是第二組預兆，尚未判定。讀條結束後仍要等首擊。':i===1?(firstIn?'首擊已判定，向內穿入剛炸過的十字。':'首擊已判定，向外穿入剛炸過的外圈。'):i===2?'留在目前安全區，等重複地火判定後再移動。':bIndex>=0?'八方向各自維持射線間隔。':'跟著地火判定移動，不要搶跑。',
    propsAt:i===0?(_mem,_s,t)=>arrowWarning(firstIn,t):undefined,
    hazards:arrowHazards(firstIn,i),custom:bIndex<0?undefined:beamCheck(beams[bIndex])
   }));
 }
 if(second)ss.push(charge(180,random));else ss.push(dive(225,1));
 return [second?'宇宙天箭②＋波動砲':'宇宙天箭①＋宇宙龍炎',...autos(),...ss];
}
const exaOrigins=(a,d)=>Array.from({length:4},(_,i)=>a+d*i*45);
const exaCenter=(a,j)=>polar(a,24-8*j);
const exaEvents=(a,d)=>exaOrigins(a,d).flatMap((ang,i)=>Array.from({length:7},(_,j)=>({t:1.5+1.1*(i+j),p:exaCenter(ang,j),a:ang}))).filter(e=>radial(e.p)<28.01).sort((x,y)=>x.t-y.t);
const route=(a,d)=>[[0,0],polar(a-d*67.5,7.2),polar(a-d*67.5,14.5),polar(a-d*37.5,14.5),polar(a-d*7.5,14.5),polar(a+d*22.5,14.5),polar(a+d*52.5,14.5)];
const blend=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
function exaSection(second,a,d,random){
 const path=route(a,d), events=exaEvents(a,d), snapshots=Array.from({length:6},(_,i)=>i*2), dets=snapshots.map(x=>x+2.7), end=12.7;
 const coords=t=>{if(t<0)return [0,0];let i=Math.min(5,Math.floor(t/2));return blend(path[i],path[i+1],Math.min(1,(t-2*i)/1.8))};
 const keyTimes=[...new Set([...snapshots,...dets,...events.map(e=>+e.t.toFixed(2))].filter(t=>t<=end))].sort((x,y)=>x-y);
 const firstTele=exaOrigins(a,d).map((ang,i)=>prop(polar(ang,19),'地火 '+(i+1),'#f69a5f',1.7));
 const ss=[...autos(),step('波動砲：限制解除 · 讀條',6,grouped([0,0]),{
  cue:'在中央集合，看場外地火箭頭依序出現。',props:[firstTele[0]],
  effects:(p,m)=>{m.p6Baits={};},initial:autoTargets()}),...firstTele.slice(1).map((_,i)=>step('觀察地火箭頭',.5,grouped([0,0]),{props:firstTele.slice(0,i+2),cue:'地火箭頭依次出現；留意旋轉方向。'}))];
 let prev=-.1;
 for(const t of keyTimes){
  const cap=snapshots.findIndex(x=>Math.abs(t-x)<.01), det=dets.findIndex(x=>Math.abs(t-x)<.01);
  const active=events.filter(e=>Math.abs(e.t-t)<.01);
  const h=active.map(e=>circle(e.p,8,{show:false,message:'未避開向場內連續推進的地火'}));
  const name=cap>=0?'黃圈 '+(cap+1)+' · 放置':det>=0?'黃圈 '+(det+1)+' · 爆炸':'地火向內推進';
  const duration=Math.max(.1,t-prev), dest=grouped(coords(t)), start=grouped(coords(prev));
  ss.push(step(name,duration,dest,{cue:cap>=0?'黃圈已定位腳下，放好才移動。':'放置型黃圈與地火會照原位置爆炸。',
   props:firstTele.filter(p=>t<4),hazards:h,
   targetAt:(k,dt)=>blend(start[k],dest[k],Math.min(1,dt/duration)),
   hazardsAt:(p,m)=>det<0?[]:Object.values(m.p6Baits?.[det]||{}).map(q=>circle(q,6,{show:true,message:'被已落地的黃圈擊中'})),
   persistentAt:(m)=>Object.entries(m.p6Baits||{}).filter(([i])=>+i*2<=t&&+i*2+2.7>t).flatMap(([,map])=>Object.values(map).map(q=>circle(q,6,{color:'#e6bb4d66'}))),
   effects:cap<0?undefined:(p,m)=>{m.p6Baits??={};m.p6Baits[cap]=byRole(k=>[...p[k]])}
  }));
  prev=t;
 }
 if(second){
  ss.push(dive(a+d*52.5,2,14.5));
 }else{
  const first=shuffle(roles,random).slice(0,4);
  ss.push(step('波動砲 · 四人雷射①',5,clockPos(15),{cue:'按八方散開，第一批四人承受雷射。',custom:beamCheck(first)}),
   step('波動砲 · 四人雷射②',2,clockPos(15),{cue:'另外四人的雷射；待判定後才集合。',custom:beamCheck(non(first))}),charge(180,random));
 }
 return [second?'波動砲：限制解除②＋宇宙龍炎':'波動砲：限制解除①＋波動砲',...ss];
}
function meteorSection(random){
 const initial=autoTargets(), mid='H2', outside={...clockPos(15,metClock),D3:[0,-18]};
 const after=byRole(k=>k===mid?[0,0]:outside[k]);
 const meteorProps=[prop([0,-11],'大隕石','#92c7f0',1.5),prop([0,11],'大隕石','#92c7f0',1.5),...[45,90,135,225,270,315].map(a=>prop(polar(a,11),'小隕石','#6dc0ce',.8))];
 // Q deliberately auto-targets: ground-centered caster circle or enemy-targeted line to the south meteor.
 // Client Action IDs 205 (radius 15, range 25) and 4244/4245 (length 30, width 8).
 const casterLB=(p,m)=>{
  if(!Number.isFinite(m.action?.D4))return [];
  const origin=m.actionPosition?.D4||p.D4, h=circle([0,0],15,{positive:true});
  m.resolvedShapes.push(h);
  return dist(origin,[0,0])>25||meteorProps.some(v=>dist([v.x,v.y],[0,0])>15+v.r)?errors(['D4'],'法系 LB3 未覆蓋八個隕石'):[];};
 const rangedLB=(p,m)=>{
  if(!Number.isFinite(m.action?.D3))return [];
  const origin=m.actionPosition?.D3||p.D3, south=[0,11], a=angle(south,origin[0],origin[1]);
  const h=rect([origin[0]+15*Math.cos(a),origin[1]+15*Math.sin(a)],a,30,8,{positive:true});
  m.resolvedShapes.push(h);
  // Rectangle intersects each meteor hitbox; target must also be within action range.
  const intersects=v=>{const dx=v.x-h.x,dy=v.y-h.y,c=Math.cos(a),sn=Math.sin(a);
   return Math.hypot(Math.max(0,Math.abs(dx*c+dy*sn)-15),Math.max(0,Math.abs(-dx*sn+dy*c)-4))<=v.r;};
  return dist(origin,south)>30||!meteorProps.slice(0,2).every(intersects)?errors(['D3'],'遠敏 LB3 未貫穿兩顆大隕石'):[];};
 const f=shuffle(roles,random).slice(0,3), nonf=non(f),stackTarget=nonf[Math.floor(random()*nonf.length)];
 const s=f.includes('D3')?180:0;
 let slots=f.includes('D3')?[90,270]:[90,180,270];
 const flex=f.filter(k=>k!=='D3').sort((a,b)=>metClock[a]-metClock[b]);
 const assigned={};if(f.includes('D3'))assigned.D3=0;
 // choose remaining cardinal assignment with minimum total clockwise/counterclockwise deviation.
 const perms=arr=>arr.length<2?[arr]:arr.flatMap((v,i)=>perms(arr.filter((_,j)=>i!==j)).map(p=>[v,...p]));
 const cost=p=>p.reduce((acc,x,i)=>acc+Math.min(Math.abs(x-metClock[flex[i]]),360-Math.abs(x-metClock[flex[i]])),0);
 const pick=perms(slots).sort((a,b)=>cost(a)-cost(b))[0];flex.forEach((k,i)=>assigned[k]=pick[i]);
 const final=byRole(k=>f.includes(k)?(k==='D3'?outside.D3:polar(assigned[k],19)):k==='D3'?outside.D3:pt(polar(s,15),k));
 const four1=shuffle(roles,random).slice(0,4),four2=shuffle(roles,random).slice(0,4);
 const checkFlares=(p,m)=>{
 const bad=[];for(const k of f){m.resolvedShapes.push(circle(p[k],12));if(nonf.some(t=>dist(p[t],p[k])<20)||f.some(t=>t!==k&&dist(p[t],p[k])<20))bad.push(...errors([k],'距離衰減未遠離其他人'))}
 const target=stackTarget;if(nonf.some(k=>dist(p[k],p[target])>6)||f.some(k=>dist(p[k],p[target])<=6))bad.push(...errors(nonf,'其餘五人需分攤'));
 m.resolvedShapes.push(circle(p[target],6,{positive:true}));
 if(dist(p.D3,outside.D3)>2.5)bad.push(...errors(['D3'],'遠敏 LB 動畫鎖定於 A 點，其他人應繞開'));
 return bad;};
 return ['宇宙流星',...autos(),
 step('宇宙流星 · 中央引導',5,grouped([0,0]),{initial,cue:'中央集合引導黃圈；讀條結束後散開。',effects:(p,m)=>{m.p6MeteorBaits=byRole(k=>[...p[k]])}}),
 step('宇宙流星 · 黃圈爆炸',4,outside,{cue:'散開，MT 與 D3 換位。',hazardsAt:(p,m)=>Object.values(m.p6MeteorBaits||{}).map(q=>circle(q,10,{show:true})),props:meteorProps}),
 step('法系 LB3 ＋ 第一批個人隕石',3,after,{cue:'小隕石與大隕石出現；Q 自動將法系 LB3 放在場中，H2 回中間。',props:meteorProps,action:action('D4','法系 LB3（中央）'),custom:casterLB,checks:[actualSpread(four1,6,'個人隕石重疊')]}),
 step('第一輪 · 其餘四人',.6,after,{props:meteorProps.slice(0,2),checks:[actualSpread(non(four1),6,'個人隕石重疊')]}),
 step('第二輪 · 第一批四人',5,after,{props:meteorProps.slice(0,2),checks:[actualSpread(four2,6,'個人隕石重疊')]}),
 step('第二輪 · 其餘四人',.6,after,{props:meteorProps.slice(0,2),checks:[actualSpread(non(four2),6,'個人隕石重疊')]}),
 step('遠敏 LB3 · 由 A 向 C',3,after,{props:meteorProps.slice(0,2),lockAt:{D3:.5},action:action('D3','遠敏 LB3（A→C）'),cue:'在 A 按 Q，自動鎖定南側大隕石；不必手動轉向。射線必須穿過南北兩顆大隕石。',custom:rangedLB,checks:[{kind:'near',roles:['D3'],x:0,y:-18,r:2.5,message:'遠敏 LB 需於 A 點方向貫穿南北大隕石'}]}),
 step('三個距離衰減＋五人分攤',8,final,{status:byRole(k=>f.includes(k)?'距離衰減':k===stackTarget?'五人分攤點名':'五人分攤'),lockAt:{D3:0},cue:'D3 有距離衰減：其餘分攤去 C 南；D3 無距離衰減：分攤去 A 北。',custom:checkFlares})];
}
function magic(){
 const p=grouped([0,6]);return ['魔數與狂暴',
 step('魔數① · 坦克 LB3',5,p,{initial:p,action:action('MT','坦克 LB3',2),cue:'全體致命傷害，坦克需於傷害前使用 LB3。'}),
 step('魔數① · 治療 LB3',6,p,{status:status(roles,'魔數 · 6 秒'),action:action('H1','治療 LB3'),cue:'魔數已生效；治療 LB3 清除全隊即死狀態。'}),
 step('魔數② · 坦克 LB3',10,p,{action:action('ST','坦克 LB3',2),cue:'換另一坦克 LB3。'}),
 step('魔數② · 治療 LB3',6,p,{status:status(roles,'魔數 · 6 秒'),action:action('H2','治療 LB3'),cue:'第二位治療 LB3 清除魔數。'}),
 step('狂暴前 · 輸出結算',18,p,{cue:'實戰須擊殺王；本站僅驗證機制與必要 LB，不模擬輸出。'})];
}
export default function p6(random){
 const a1=random()<.5,a2=random()<.5;
 const heading=()=>Math.floor(random()*8)*45, dir=()=>random()<.5?-1:1;
 const opener=['宇宙記憶',step('宇宙記憶 · 坦克 LB3',6,grouped([0,6]),{action:action('MT','坦克 LB3',2),cue:'P5 需全員三層潛能與滿 LB；開場用坦克 LB3。'})];
 return [{id:'p6',title:'P6 · 阿爾法歐米茄',brief:'莫古力：宇宙天箭、波動砲、宇宙龍炎、宇宙流星、魔數。實戰尺寸有近似，練習 LB 與站位，不模擬完整血量輸出。',sections:[opener,arrowSection(false,a1,random),exaSection(false,heading(),dir(),random),arrowSection(true,a2,random),exaSection(true,heading(),dir(),random),meteorSection(random),magic()]}]
}

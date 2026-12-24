import {obj,roles,th,dps,heals,dist,mul,add,circle,rect,hits,point} from './rules.mjs';
const rad=d=>d*Math.PI/180;
const arc=([x,y],r,a,b)=>Array.from({length:49},(_,i)=>{const t=rad(a+(b-a)*i/48);return [x+r*Math.sin(t),y+r*Math.cos(t)];});
const sector=(p,a,b)=>[...arc(p,32.9,a,b),...arc(p,28,b,a)];
const waterPoly=[sector([31.716,-7.558],195,264),sector([27.773,-17.081],-40,0),sector([.903,32.594],199,250),[
 ...arc([-1.712,13.004],8.9,135,210),
 ...arc([-10.408,-7.984],8.9,20,86),
 ...arc([12.119,-5.022],8.9,258,330)
]];
export const bridges=[[-8.422,3.488,22.5],[7.05,5.787,142.5],[1.19,-9.038,82.5]].map(([x,y,a])=>rect(x,y,4.95,7.2,'橋',-rad(a)));
const polyContains=(p,ps)=>ps.reduce((inside,a,i)=>{const b=ps[(i+1)%ps.length];return ((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])?!inside:inside;},false);
export const inBridge=p=>bridges.findIndex(b=>hits(p,b));
const inRiver=p=>waterPoly.some(ps=>polyContains(p,ps))&&inBridge(p)===-1;
const insideLand=p=>!inRiver(p)&&inBridge(p)===-1&&p.every(x=>Math.abs(x)<20);
const lavaAt=p=>!insideLand(p);
export const islands=[[15,-8],[0,15],[-13,-8]];
const islandNames=['東北島','南島','西北島'];
const islandOf=p=>islands.map((q,i)=>[i,(p[0]*q[0]+p[1]*q[1])/Math.hypot(...q)])
  .sort((a,b)=>b[1]-a[1])[0][0];
const terrain={water:waterPoly,bridges};
const fireGroups=[['MT','H1','D1','D2'],['ST','H2','D3','D4']];
export const arrowLayout=n=>{
 const locations=n?[-10.5,3.5,17.5]:[-17.5,-3.5,10.5];
 return locations.flatMap(p=>[rect(p,0,7,40,'箭矢突進'),rect(0,p,40,7,'箭矢突進')]);
};
function lightning(steps,initialBait,landing){
 steps.push({name:'糖糖雷電：等提示出現才離開',sec:3,targets:initialBait,apply({pos,mem}){mem.swirls=roles.map(k=>circle(...pos[k],3,'糖糖雷電'));}},
  {name:'糖糖雷電：離開原站位',sec:3.1,targets:landing,apply({pos,mem,fail}){
    for(const h of mem.swirls||[]){mem.resolvedShapes.push(h);for(const k of roles)if(hits(pos[k],h))fail(k,'停留在延遲閃雷');}
  }});
}
function rivers(r){
 const fire=r(2)===0,n=r(2),hs=arrowLayout(n),points=[];
 for(let y=-19;y<=19;y+=.5)for(let x=-19;x<=19;x+=.5){
   if(hs.some(h=>hits([x,y],h)))continue;
   if(inRiver([x,y])===fire)points.push([x,y]);
 }
 const wishes=fire?[[-14,14],[0,0]]:[[-3,1],[4,5],[-14,15],[13,15],[-12,4],[0,14],[-13,-13],[14,-13]];
 const used=[];
 const goal=wishes.map(p=>{
  const q=[...points].filter(q=>used.every(a=>dist(a,q)>6.1)).sort((a,b)=>dist(a,p)-dist(b,p))[0];
  if(!q)throw Error('No arrow safe cell');
  used.push(q);return q;
 });
 const targets=obj((k,i)=>goal[fire?fireGroups.findIndex(g=>g.includes(k)):i]);
 return {name:fire?'火焰＋箭矢：溪水四四分攤':'閃電＋箭矢：離開溪水八人散開',sec:10.2,targets,terrain,hazards:hs,showHazards:true,boss:[-8.422,3.488],marks:fire?heals:roles,cue:fire?'火＋箭':'雷＋箭',strategyStatus:fire,status:fire?obj(k=>fireGroups[0].includes(k)?'MMW：西南外側溪水':'MMW：場中內側溪水'):undefined,apply({pos,fail,effect}){
   for(const k of roles)if(inRiver(pos[k])!==fire)fail(k,fire?'火焰必須在溪水吃減傷':'閃電不能在溪水承受');
   if(fire)heals.forEach((k,i)=>effect(k,6,4,'火焰要四四分攤',fireGroups[i]));
   else for(const k of roles)effect(k,6,1,'閃電分散重疊',[k]);
 }};
}
const seq=r=>{let p=[0,1,2,3];for(let i=3;i>0;i--){const j=r(i+1);[p[i],p[j]]=[p[j],p[i]];}return p;};
let stormGround;
function stormPoints(){
 if(stormGround)return stormGround;
 stormGround=[];
 for(let y=-19.5;y<=19.5;y+=1)for(let x=-19.5;x<=19.5;x+=1)if(!inRiver([x,y]))stormGround.push([x,y]);
 return stormGround;
}
function storm(r){
 const stars=[...islands];let last=r(3);const it=seq(r),id=seq(r),steps=[];
 const bridgeFor=(i)=>[[bridges[0].x,bridges[0].y],[bridges[2].x,bridges[2].y],[bridges[1].x,bridges[1].y]][i];
 const start=bridgeFor(0);
 const avoid=obj(()=>last===0?[-11.7,6.1]:bridgeFor(last));
 lightning(steps,obj(()=>start),avoid);
 steps.forEach(s=>Object.assign(s,{terrain,boss:start}));
 // One initial cloud strike, then four synchronized cloud/mark snapshots.
 const initial=stars[last],initialHit=circle(...initial,21,'雷雲界雷');
 steps.push({name:'第一次界雷：避開雷雲所在島',sec:.8,targets:avoid,terrain,boss:start,
  props:[point(initial,1.65,'雷雲')],showHazards:true,hazards:[initialHit]});
 let final=bridgeFor(last),prev=avoid;
 const randomBolt=()=>circle((r(77)-38)/2,(r(77)-38)/2,4,'落雷：踩入半徑 4m 地面圈');
 const boltTargets=(aimed,from,hs)=>obj(k=>{
   const p=aimed[k];
   let pick=null,score=Infinity;
   for(const q of [p,...stormPoints()]){
    if(hs.some(h=>dist(q,[h.x,h.y])<4.25)||dist(from[k],q)>16.5)continue;
    const cost=dist(p,q)+dist(from[k],q)*.08;
    if(cost<score){pick=q;score=cost;}
   }
   return pick;
 });
 const healer=heals[r(2)];
 for(let z=0;z<4;z++){
  last=(last+1+r(2))%3;
  const k=th[it[z]],j=dps[id[z]],cloud=stars[last];
  const li=(last+2)%3,ri=(last+1)%3;
  const [a,b]=[stars[li],stars[ri]];
  const out=p=>mul(p,1.1);
  final=bridgeFor(last);
  const bridgeId=inBridge(final);
  const aimed=obj(kk=>kk===k?out(a):kk===j?out(b):final);
  const props=[point(cloud,1.65,'雷雲')], marks=[k,j];
  const status=obj(kk=>kk===k?'點名：坦補在左下島':kk===j?'點名：DPS 在右下島':'對側橋上集合');
  for(let wave=0;wave<2;wave++){
   const from=prev;
   // The packet count, radius and cast length are known; individual ground
   // caster positions are seeded training samples, not recorded coordinates.
   let hs,targets;
   do{
    hs=[];
    for(let n=0;n<6;n++){
     const h=randomBolt();
     while(hs.some(q=>q.x===h.x&&q.y===h.y))h.x=h.x===19?-19:h.x+.5;
     hs.push(h);
    }
    targets=boltTargets(aimed,from,hs);
   }while(roles.some(kk=>!targets[kk]));
   steps.push({name:'百雷 '+(z+1)+'/4：落雷 '+(wave+1)+'/2',sec:3,targets,terrain,marks,props,boss:final,status,
    showHazards:true,hazards:hs,cue:'先閃六個落雷圈，保留到指定島／橋的路'});
   prev=targets;
  }
  steps.push({name:'百雷 '+(z+1)+'/4：界雷與雙點名結算',sec:4.6,targets:aimed,terrain,marks,props,boss:final,status,
   showHazards:true,hazards:[circle(...cloud,21,'雷雲界雷')],
   apply({pos,fail,effect}){
    for(const kk of roles)if(inRiver(pos[kk]))fail(kk,'雷雨時不可踏入溪水');
    for(const kk of roles)if(kk!==k&&kk!==j&&inBridge(pos[kk])!==bridgeId)fail(kk,'未點名者必須在雷雲對側橋上，避免整島傳雷');
    for(const [t,i] of [[k,li],[j,ri]])if(!insideLand(pos[t])||islandOf(pos[t])!==i)fail(t,'坦補和 DPS 點名要分到各自對應的左右兩島');
    effect(k,8,1,'百雷 8m 分散重疊',[k]);effect(j,8,1,'百雷 8m 分散重疊',[j]);
   }});
  prev=aimed;
 }
 for(let z=0;z<5;z++)steps.push({name:'布丁派對 · '+(z+1)+'/5',sec:z?1:4,targets:obj(()=>final),terrain,boss:final,apply({effect}){effect(healer,6,8,'五連全隊分攤，必須八人就位',roles);}});
 return steps;
}
const nearM=['D1','MT','ST','D2'],pg=[nearM,['H1','D3'],['H2','D4']];
const south=[[0,8],[-15,14],[-2,17],[12,16],[-8,10],[-9,17],[7,11],[5,17]];
const west=[[-17,-9],[-7,-11],[-8,-4],[-17,2],[-6,-16],[-17,-12],[-10,-11],[-17,-5],[-10,-2.5],[-17,4]];
const east=[[10,-7],[17,-8],[9,-3],[15,5],[10,-17],[17,-15],[10,-9],[17,-4],[11,0],[17,6]];
const towerStep=(name,goal,boss)=>({name,sec:3.1,boss,terrain:{...terrain,lava:true},targets:goal,props:roles.map(k=>point(goal[k],3,'塔',{active:true,hintLabel:k})),apply({pos,fail,mem}){
 for(const k of roles){
   const soaks=roles.filter(a=>dist(pos[a],goal[k])<=3);
   if(soaks.length!==1){fail(k,soaks.length===0?'塔沒有踩到':'一座塔只可一人');for(const a of soaks)fail(a,'同塔重複踩');}
 }
 for(const k of roles)for(const h of mem.swirls||[])if(hits(pos[k],h))fail(k,'踩到延遲閃雷');
}});
function lava(r){
 const fmt=r(3),clockwise=fmt===1,allSouth=fmt===0;
 const lava={...terrain,lava:true},boss=[0,12];
 const first={MT:south[4],ST:south[6],H1:east[2],H2:west[2],D1:south[5],D2:south[7],D3:east[1],D4:west[3]};
 const bait=obj(k=>k==='MT'?[-3,12]:k==='ST'?[3,12]:k==='D1'?[-1.5,16]:k==='D2'?[1.5,16]:k==='H1'?[12,-2]:k==='D3'?[15,-3]:k==='H2'?[-13,-2]:[-16,-3]);
 const steps=[{name:'添筆：預先上島，橋接下來會熔毀',sec:9,targets:bait,boss,terrain,props: roles.map(k=>point(bait[k],.6,k)).filter(p=>p.label==='D3'||p.label==='D4')},{name:'熔岩：D3、D4 誘導最遠分攤',sec:5,targets:bait,boss,terrain:lava,marks:['D3','D4'],apply({pos,mem,fail}){
    mem.farthest=[...roles].sort((a,b)=>dist(pos[b],boss)-dist(pos[a],boss)).slice(0,2);
    for(const k of mem.farthest)if(!['D3','D4'].includes(k))fail(k,'遠程輸出才引導最遠分攤');
 }}];
 const marks={D3:[[17,5],[16,-1],[16,-7],[15,-13]],D4:[[-18.5,4.5],[-16,-1],[-16,-7],[-15,-13]]};
 const dripPositions=i=>obj(k=>nearM.includes(k)?bait[k]:marks[k==='H1'||k==='D3'?'D3':'D4'][i]);
 for(let i=0;i<4;i++){
  // Combat timeline: Drip #3 at 555.0, Moussacre snapshot at 556.9,
  // then Drip #4 at 557.1. Preserve each position snapshot separately.
  if(i===3)steps.push({
   name:'啪嘰慕斯怪：最近四人扇形',sec:1.9,targets:dripPositions(3),
   boss,terrain:lava,persistent:mem=>mem.mousse||[],apply({pos,mem,fail}){
    const near=[...roles].sort((a,b)=>dist(pos[a],boss)-dist(pos[b],boss)).slice(0,4);
    for(const k of near)if(!nearM.includes(k))fail(k,'近戰四人引導扇形');
    for(const k of near){
     const h={kind:'cone',x:boss[0],y:boss[1],r:60,arc:Math.PI*2/9,a:Math.atan2(pos[k][1]-boss[1],pos[k][0]-boss[0]),desc:'近距離扇形'};
     mem.resolvedShapes.push(h);
     for(const a of roles)if(a!==k&&hits(pos[a],h))fail(a,'近距離扇形重疊');
    }
   }
  });
  steps.push({name:'啪嘰慕斯怪：連續分攤 '+(i+1)+'/4',sec:[5,2.05,2.05,.2][i],targets:dripPositions(i),boss,terrain:lava,persistent:mem=>mem.mousse||[],apply({pos,mem,effect,fail}){
   mem.mousse??=[];
   for(const k of roles)if(mem.mousse.some(h=>hits(pos[k],h)))fail(k,'踩到上一次分攤留下的圈');
   for(const k of mem.farthest||['D3','D4']){
    const group=k==='D3'?['D3','H1']:k==='D4'?['D4','H2']:undefined;
    effect(k,5,2,'最遠點名兩人分攤',group);
    mem.mousse.push(circle(...pos[k],5,'殘留的慕斯圈'));
   }
  }});
 }
 steps.push({name:'第一輪：等待閃雷，然後踩塔',sec:2,targets:bait,boss,terrain:lava,props:roles.map(k=>point(first[k],3,'塔',{active:true})),apply({pos,mem}){mem.swirls=roles.map(k=>circle(...pos[k],3,'糖糖雷電'));}},towerStep('第一輪塔：4／2／2',first,boss));
 // Exact in-game tower coordinates with MMW role assignments from Explosion diagrams 2–4.
 const second=allSouth?{
   MT:south[0],ST:south[2],H1:south[4],H2:south[6],D1:south[5],D2:south[7],D3:south[1],D4:south[3]
 }:clockwise?{
   MT:west[6],ST:west[7],H1:south[4],H2:east[7],D1:west[4],D2:west[9],D3:south[7],D4:east[4]
 }:{
   MT:east[8],ST:east[6],H1:west[8],H2:south[5],D1:east[9],D2:east[5],D3:west[5],D4:south[6]
 };
 const flyDirs={},launch={},land={};
 const starts=allSouth?[[16,17],[12,-13],[-12,-13]]:[[0,16],[15,-10],[-15,-10]];
 // In the 008 pattern the ranged flights cross: NE -> southwest half, NW -> southeast half.
 const ends=allSouth?[[-18,17],[-9,17],[9,17]]:clockwise?[[-15,-13],[-1,18],[16,-10]]:[[17,-12],[-17,-10],[1,18]];
 const landingIslands=allSouth?[1,1,1]:clockwise?[2,1,0]:[0,2,1];
 const originIslands=[1,0,2];
 pg.forEach((g,i)=>{
   const goal=ends[i],sources=[];
   for(let y=-19;y<=19;y+=.5)for(let x=-19;x<=19;x+=.5)if(insideLand([x,y])&&islandOf([x,y])===originIslands[i]&&dist([x,y],starts[i])<10)sources.push([x,y]);
   let best=Infinity,choice=null;
   for(const from of sources){
    const w=goal.map((v,j)=>v-from[j]),n=Math.hypot(...w),u=mul(w,1/n),to=add(from,mul(u,34));
    if(!insideLand(to)||islandOf(to)!==landingIslands[i]||dist(to,goal)>7)continue;
    const score=dist(to,goal)+dist(from,starts[i])*.4;if(score<best){best=score;choice={from,u,to};}
   }
   const d=choice||{from:starts[i],u:[0,-1],to:add(starts[i],[0,-34])};
   for(const k of g){launch[k]=d.from;flyDirs[k]=d.u;land[k]=d.to;}
 });
 const waiting=obj(k=>{
   const origin=land[k], options=[];
   for(let y=-19;y<=19;y+=.5)for(let x=-19;x<=19;x+=.5)if(insideLand([x,y])&&islandOf([x,y])===islandOf(second[k])&&dist([x,y],origin)<8&&roles.every(k=>dist(second[k],[x,y])>3.15))options.push([x,y]);
   const cost=p=>.7*dist(p,origin)+5*Math.max(0,dist(p,second[k])-16);
   return options.sort((a,b)=>cost(a)-cost(b))[0]||origin;
 });
 const nextprops=roles.map(k=>point(second[k],3,'塔',{active:true,hintLabel:k}));
 const landStatus=obj(k=>'MMW：飛往'+islandNames[landingIslands[pg.findIndex(g=>g.includes(k))]]);
 const slots=islands.map((_,i)=>roles.filter(k=>islandOf(second[k])===i).length);
 const checkLanding=({pos,fail})=>{
   const on=islands.map((_,i)=>roles.filter(k=>insideLand(pos[k])&&islandOf(pos[k])===i));
   for(const k of roles)if(!insideLand(pos[k]))fail(k,'飛進熔岩／飛出場外');
   for(let i=0;i<on.length;i++)if(on[i].length>slots[i])for(const k of on[i])
     fail(k,islandNames[i]+'只有 '+slots[i]+' 座塔，降落人數過多');
 };
 steps.push(
 {name:allSouth?'第二輪：南島 8 塔':'第二輪：4 塔在'+(clockwise?'西北':'東北'),sec:10,boss,terrain:lava,props:nextprops,targets:launch,status:landStatus},
 {name:'第二輪：面向目的島飛行',sec:1.8,boss,terrain:lava,props:nextprops,flight:34,flyDirs,status:landStatus,apply:checkLanding},
 {name:'第二輪：落地等糖糖雷電',sec:2,boss,terrain:lava,props:nextprops,targets:waiting,apply({pos,mem}){mem.swirls=roles.map(k=>circle(...pos[k],3,'糖糖雷電'));}},
 towerStep('第二輪：一人一座塔',second,boss)
 );
 return steps.map(step=>({...step,lavaCheck:step.terrain.lava?lavaAt:null}));
}
export const river=r=>[['山川：火雷配箭矢',[rivers(r)]],['雷雲：百雷與五連分攤',storm(r)],['熔岩：連續分攤、飛行與兩輪塔',lava(r)]];

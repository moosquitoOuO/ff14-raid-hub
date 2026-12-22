import {p1EarthWind} from './earth-wind.mjs';
import {p1Sections,p1Extra,p1Wolves} from './p1.mjs';
import {p5Sections} from './p5.mjs';
import {moonlight} from './moonlight.mjs';
import {addsSections} from './adds.mjs';
import {roles,rng,hit,dist,islandAt,islands} from './rules.mjs';
export const TH=roles.slice(0,4), DD=roles.slice(4);
const G=[['MT','D1','D3','H1'],['ST','D2','D4','H2']];
export {islands};
const edge=(a,r)=>[r*Math.sin(a),-r*Math.cos(a)];
const fl=(p,r=4)=>({kind:'circle',x:p[0],y:p[1],r,show:true});
const beam=(a,w=6,p=[0,0])=>({kind:'rect',x:p[0],y:p[1],a,w:80,h:w,show:true});
const seek=(p,r,rs,message)=>({kind:'near',x:p[0],y:p[1],r,roles:rs,message});
const spread=(rs,r)=>({kind:'spread',roles:rs,r,message:'分散範圍重疊'});
const stack=(rs,r,aim=rs.at(-1))=>({kind:'stack',target:aim,roles:rs,r,message:'分攤人數不符'});
const place=(groups)=>Object.fromEntries(groups.flatMap(([rs,p])=>rs.map((k,j)=>[k,[p[0]+(j%4-1)*.65,p[1]+Math.floor(j/4)*.8]])));
const pairBy=(rs,p)=>Object.fromEntries(rs.map(k=>[k,p(k)]));
const entries={p1:'風嘯劍嚎',p2:'光狼召喚',p3:'殘影幻狼',p4:'風震魔印',p5:'颶風之相',p6:'咒刃之相',p7:'八連光彈'};
export function getPhases(seed){
 const random=rng(seed), coin=()=>random()<.5, num=n=>Math.floor(random()*n), all=[];
 const add=(id,brief,sections)=>{
  let n=0;const island=Number(id.slice(1))>=4;
  // Every front-half packet and approach frame shares the actual 12y arena.
  const steps=sections.flatMap(([, ...ss])=>ss).map(step=>island?step:{...step,arenaRadius:12});
  const checkpoints=sections.map(([name,...ss],i)=>{const v={name,index:n,id:id+'-'+i,brief};n+=ss.length;return v;});
  all.push({id,title:id.toUpperCase()+' · '+entries[id],island,brief,steps,checkpoints});
 };
 const earthCast=()=>p1EarthWind(random);
 const center=place([[roles,[0,0]]]);
 const tremors=(firstSec=6)=>Array.from({length:8},(_,i)=>({name:'連震擊・第 '+(i+1)+' 下',sec:i?(i===5?1.1:1):firstSec,arenaRadius:12,targets:center,checks:[stack(roles,6)]}));
 const divide=role=>{const others=roles.filter(k=>k!==role);return {name:'一刀兩斷・'+role+' 單獨引導',sec:5,arenaRadius:12,targets:place([[[role],[0,-7]],[others,[0,4]]]),marks:[role],checks:[{kind:'line',target:role,roles:[role],width:6,min:1,message:'一刀兩斷直線只由指定坦克承受'}]};};
 add('p1','錯開光牙；讀土離王、讀風進王。群狼劍以衝鋒終點當北。', [['土／風魔技',earthCast()],['群狼劍',...p1Wolves(random)],...p1Sections(random),['連震擊／一刀兩斷',...tremors(),divide('MT')],...p1Extra(random),['第二次群狼劍',...p1Wolves(random)]]);
 add('p2','先換到非連線的狼，狼陣後按短至長、先風後土消除詛咒；乙太用實際接觸判定。',addsSections(random));
 function shadowChase(){
  const slash=coin()?Math.PI/4:-Math.PI/4;
  const normal=d=>[Math.cos(slash+Math.PI/2)*d,Math.sin(slash+Math.PI/2)*d];
  const first=coin()?TH:DD, second=first===TH?DD:TH;
  const notices=(r)=>({marks:r,status:pairBy(roles,k=>r.includes(k)?'分散':'分攤')});
  const radialProps=(hs,label)=>hs.map(h=>({label,...Object.fromEntries(['x','y'].map(k=>[k,h[k]])),r:.8,color:'#98d0fb'}));
  const lines1=[-4.2,4.2].map(d=>beam(slash,6,normal(d)));
  const lines2=[0,coin()?8.5:-8.5].map(d=>beam(slash,6,normal(d)));
  const ds=[['MT','D3'],['ST','D4'],['H2','D2'],['H1','D1']];
  const firstTs={...place([[second,[0,0]]]),...pairBy(first,k=>edge(ds.findIndex(p=>p.includes(k))*Math.PI/2,11.65))};
  const mid=normal(4.5);
  const secondTs={...place([[first,mid]]),...pairBy(second,k=>{
    const i=ds.findIndex(p=>p.includes(k));
    const around=[0,.16,-.16,.3,-.3,.45,-.45,.57,-.57];return around.map(a=>edge(i*Math.PI/2+a,11.65)).find(p=>!lines2.some(h=>hit(h,p)));
  })};
  const mode=coin(), clones=mode?0:Math.PI/5;
  const rays=(phase)=>{
    const start=phase?clones+Math.PI/5:clones;
    return Array.from({length:5},(_,i)=>{
      const a=start+i*Math.PI*2/5;
      return {p:edge(a,6.7),end:edge(a,11.35),ray:{kind:'rect',x:edge(a,-13.3)[0],y:edge(a,-13.3)[1],a:a-Math.PI/2,w:40,h:8,show:true}};
    });
  };
  const cl=rays(0), wl=rays(1);
  const ordered=[['D4','ST'],['D2','H2'],['D1','H1'],['D3','MT']];
  const rtarget={...place([[first,cl[0].end.map(v=>v*.94)]]),...pairBy(second,k=>cl[1+ordered.findIndex(p=>p.includes(k))].end)};
  const wtarget=pairBy(roles,k=>wl[roles.indexOf(k)%5].end);
  return [
   {name:'突進光牙・第一輪',sec:7.0,arenaRadius:12,hazards:lines1,props:radialProps(lines1,'光牙'),targets:firstTs,...notices(first)},
   {name:'大地之怒・第一次分散／分攤',sec:1.4,arenaRadius:12,targets:firstTs,...notices(first),checks:[spread(first,6),stack(second,6)]},
   {name:'突進光牙・第二輪',sec:1.2,arenaRadius:12,hazards:lines2,props:radialProps(lines2,'光牙'),targets:{...pairBy(first,k=>secondTs[ds.find(p=>p.includes(k)).find(n=>n!==k)]),...place([[second,mid]])},...notices(first)},
   {name:'大地之怒・第二次分散／分攤',sec:5.6,arenaRadius:12,props:cl.map(({p:[x,y]})=>({x,y,label:'殘影'})),targets:rtarget,...notices(second),checks:[spread(second,6),stack(first,6)]},
   {name:'殘影劍・五條直線',sec:.3,arenaRadius:12,hazards:cl.map(v=>v.ray),props:cl.map(({p:[x,y]})=>({x,y,label:'殘影'})),targets:rtarget,...notices(second)},
   {name:'風狼豪波・交錯五條直線',sec:4.6,arenaRadius:12,hazards:wl.map(v=>v.ray),props:wl.map(({p:[x,y]})=>({x,y,label:'風狼首'})),targets:wtarget},
  ];
 }
 const moon=moonlight(random);
 function fourWeal(){
   // MMW source art: two parallel 6y lanes touch on each diagonal.
   // All four mouths are on the north semicircle; the four cardinals
   // are consequently the only connected safe wedges on the boundary.
   const locations=[], hazards=[];
   for(const a of [Math.PI/4,3*Math.PI/4])for(const d of [-3,3]){
      const u=[Math.cos(a),Math.sin(a)], n=[-u[1],u[0]], along=Math.sqrt(11.85**2-d*d);
      const p=u.map((v,i)=>-v*along+d*n[i]);
      locations.push({x:p[0],y:p[1],r:.9,label:'土狼首',color:'#f7d4a4'});
      hazards.push({kind:'rect',x:p[0]+20*u[0],y:p[1]+20*u[1],w:40,h:6,a,show:true,message:'踩進四隻土狼的六米地烈波'});
   }
   const prev=moon.at(-1).targets;
   const targets=pairBy(roles,k=>[0,1,2,3].map(i=>edge(i*Math.PI/2,11.1)).sort((a,b)=>dist(a,prev[k])-dist(b,prev[k]))[0]);
   return [
      {name:'土狼首・辨認四條斜向地烈波',sec:1.7,arenaRadius:12,initial:prev,targets,cue:'四個正點外緣才安全'},
      {name:'地烈波・四條六米直線同時結算',sec:2.5,arenaRadius:12,targets,props:locations,hazards},
   ];
 }
 function raidwide(name,sec,enrage=false){
    return {name,sec,arenaRadius:12,targets:center,raidwide:true,enrage,cue:enrage?'狂暴無法靠走位躲避':'全屏團傷；練習只顯示節奏'};
 }
 add('p3','兩輪分散職能互換；幻狼依分身的半場刀交集辨認安全象限。', [
   ['大地之怒／殘影劍',...shadowChase()],
   ['群狼劍／一刀兩斷',...p1Wolves(random,true),divide('ST')],
   ['幻狼召喚',...moon],
   ['地烈波／土風魔技',...fourWeal(),{...earthCast(),sec:4.9}],
   ['八次連震擊與狂暴',{...tremors(9.9)[0],initial:center},...tremors(9.9).slice(1),raidwide('空間斬・第一次',5.9),raidwide('空間斬・第二次',14.8),{name:'回到場中・準備狂暴',sec:1,arenaRadius:12,targets:center},raidwide('空間滅斬・狂暴',4,true)]
 ]);
 const islandSpot=(i,dx=0,dy=0)=>[islands[i][0]+dx,islands[i][1]+dy];
 const spawn=place([[roles,islands[0]]]);
 const groupSide=place(G.map((g,i)=>[g,islands[i?4:1]]));
 const burst={name:'大地槌・四四分攤',sec:5,initial:spawn,targets:groupSide,marks:['H1','H2'],checks:G.map(g=>({kind:'islandStack',target:g.at(-1),roles:g,message:'大地槌：指定補師所在平台須四人分攤'}))};
 function beams(facing=0){
   const removed=[];const from=i=>(i+facing)%5;
   const first=coin()?TH:DD, other=first===TH?DD:TH, marked=[...first,other[num(4)]];
   const used=new Map(), safe=Array.from({length:5},coin);
   G.forEach((g,i)=>{const m=g.filter(k=>marked.includes(k));m.forEach((k,j)=>used.set(k,j===0?(i?3:2):j===1?(i?4:1):0));});
   const radial=(i)=>Math.atan2(islands[i][1],islands[i][0]);
   const ray=(i)=>{
      const a=radial(i), p=islands[i], side=safe[i]?1:-1;
      const x=p[0]-5.5*Math.cos(a)+side*4*Math.cos(a+Math.PI/2),y=p[1]-5.5*Math.sin(a)+side*4*Math.sin(a+Math.PI/2);
      return {kind:'rect',x,y,a,w:31,h:8,show:true,message:'踩進此島的閃光炮半島刀'};
   };
   const rays=islands.map((_,i)=>ray(i));
   const targets=pairBy(roles,k=>{const i=from(used.get(k)??(G[0].includes(k)?1:4)), a=radial(i)+Math.PI/2;
     const d=safe[i]?-3:3, y=G.find(g=>g.includes(k)).indexOf(k)*.8-1;
     return islandSpot(i,d*Math.cos(a)+y*Math.cos(a-Math.PI/2),d*Math.sin(a)+y*Math.sin(a-Math.PI/2));});
   const setup=place(G.map((g,i)=>[g,islands[from(i?4:1)]]));
   return {name:'魔光・一島一藍標＋半島刀',sec:9,targets,initial:setup,marks:marked,status:pairBy(roles,k=>marked.includes(k)?'藍標':'無點名'),rayShapes:rays,removed,checks:[{kind:'markedIslands',roles:marked},{kind:'islandRays',rays}]};
 }
 const tank={name:'雙牙擊・雙坦分島',sec:7,targets:place([[['MT'],islands[1]],[['ST'],islands[4]],[roles.slice(2),islands[0]]]),checks:[seek(islands[1],7,['MT'],'MT 去西南島'),seek(islands[4],7,['ST'],'ST 去東南島'),seek(islands[0],7,roles.slice(2),'人群回南島')]};
 const bait={name:'剛刃一閃・集合引導南島',sec:6,targets:spawn,checks:[seek(islands[0],8,roles,'全員先回南島鎖定')]};
 const breakS={name:'剛刃一閃・鎖島後離開',sec:5,breaking:0,breakTarget:roles[num(8)],targets:groupSide,checks:[{kind:'notIsland',island:0}]};
 function sigil(){
   const west=coin(), island=west?2:3, windRole=west?'MT':'ST', tankRole=west?'ST':'MT';
   const nonT=roles.slice(2), earthRole=nonT[num(nonT.length)];
   const status=pairBy(roles,k=>k===windRole?'風印：十六米、在原島單吃':k===earthRole?'土印：六人分攤':k===tankRole?'無風印：負責扇形':'去風印側北島');
   const pre=place([[['MT'],islands[1]],[['ST'],islands[4]],[G[0].slice(1),islands[2]],[G[1].slice(1),islands[3]]]);
   const targets={...place([[nonT,islands[island]]]),MT:[...islands[1]],ST:[...islands[4]]};
   const prep={name:'風震魔印・先到北島待機',sec:6,removed:[0],targets:pre};
   const lock={name:'風震魔印・點名與一仇鎖定',sec:5,removed:[0],targets,marks:[windRole,earthRole],status,lockSigil:{windRole,tankRole},checks:[seek(islands[island],7,nonT,'補師與輸出去風印側北島')]};
   const dots={name:'定時震擊／定時風擊',sec:5,removed:[0],targets,marks:[windRole,earthRole],status,checks:[
     {kind:'stack',target:earthRole,roles:nonT,r:6,message:'定時震擊：土印持有者身旁六人分攤'},
     {kind:'onlyWind',target:windRole,r:16,message:'定時風擊：風印死刑波及他人'},
     seek(islands[1],8,['MT'],'MT 留西南島'),seek(islands[4],8,['ST'],'ST 留東南島')
   ]};
   const cone={name:'貪狼之劍・210° 死刑',sec:.3,removed:[0],targets,status,checks:[{kind:'sigilCone',tankRole,message:'被貪狼之劍掃到'}]};
   return [prep,lock,dots,cone];
 }
 function sleeve(){
   const left=coin(), donut=coin(), start=place([[roles,islands[0]]]);
   return {name:'鎧袖一觸',cue:(left?'左半刀':'右半刀')+'＋'+(donut?'月環':'鋼鐵'),sec:7,initial:start,targets:place([[roles,[left?2.8:-2.8,donut?12.5:23.5]]]),islandSide:[left, ...Array(4).fill(null)],checks:[{kind:'islandHalf',safe:[left,...Array(4).fill(null)]},seek(islands[0],8,roles,'由南島處理鎧袖一觸')],hazards:[donut?{kind:'donut',x:0,y:0,r:30,inner:15,show:true}:fl([0,0],22)]};
 }
 add('p4','靠近傳送點換島。藍標由北到南分北島、原位、南島。', [['大地槌／魔光／雙牙擊',burst,beams(),tank],['鎧袖一觸／第二次魔光',sleeve(),{name:'魔光・回兩側排隊',sec:6,targets:groupSide},{...beams(),initial:undefined},{...burst,initial:undefined}],['剛刃一閃／風震魔印',{...bait,initial:spawn},breakS,...sigil()]]);
 const towerLayout=[['MT','H1'],['D1','D3'],['D2','D4'],['ST','H2']];
 const towers={name:'風狼陣・四座雙人塔',sec:8,removed:[0],initial:place(towerLayout.map((g,i)=>[g,islandSpot(i+1,0,2)])),targets:place(towerLayout.map((g,i)=>[g,islands[i+1]])),tower:islands.slice(1),towerRadius:2,checks:towerLayout.map((g,i)=>({kind:'stack',x:islands[i+1][0],y:islands[i+1][1],roles:g,r:2,message:'雙人塔人數不符'}))};
 add('p5','紅門七秒。辨認首線坦克，分別處理連線與最近分攤；回天動地則看島上光牙。', [['風狼陣',towers],...p5Sections(random),['魔光／雙牙擊',burst,beams(),tank]]);
 const l=coin()?['MT','ST']:['ST','MT'],h=coin()?['H1','H2']:['H2','H1'];
 const shuffled=[...DD];for(let i=3;i>0;i--){const j=num(i+1);[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
 const alicePair=[[l[0],shuffled[0],true],[l[1],shuffled[1],false],[h[0],shuffled[2],true],[h[1],shuffled[3],false]];
 const alicePre=place([[l,islands[2]],[h,islands[0]],[DD,islands[4]]]);
 const aliceSites=[[islands[3],[l[0],shuffled[0],shuffled[3]]],[islands[1],[l[1]]],[islands[4],[shuffled[1]]],[islands[0],[...h,shuffled[2]]]];
 const curseStatus=pairBy(roles,k=>alicePair.find(p=>p.includes(k))[2]?'近線':'遠線');
 const alice={name:'獨狼的詛咒・Alice',sec:10,watchLinksAfter:5.5,initial:alicePre,red:true,targets:place(aliceSites.map(([p,rs])=>[rs,p])),status:curseStatus,links:alicePair,checks:[...aliceSites.map(([p,rs])=>seek(p,7,rs,'Alice 對應島嶼')), {kind:'links',links:alicePair}]};
 const towerSide=coin()?2:3;
 const aliceTowers=[[islands[towerSide],[l[0],shuffled[0]]],[islands[5-towerSide],[shuffled[3]]],...aliceSites.slice(1)];
 const towerStep={name:'風狼陣・看北邊雙人塔在哪島',sec:11,watchLinksAfter:0,red:true,targets:place(aliceTowers.map(([p,rs])=>[rs,p])),status:curseStatus,links:alicePair,tower:aliceTowers.map(([p])=>p),towerRadius:2,checks:[...aliceTowers.map(([p,rs])=>({kind:'stack',x:p[0],y:p[1],r:2,roles:rs,message:'塔人數不足或超出'})),{kind:'links',links:alicePair}]};
 const face=num(5), a=Math.atan2(islands[face][1],islands[face][0]), left=coin(), n=a+(left?1:-1)*Math.PI/2, donut=coin();
 const fall=[{kind:'cone',x:0,y:0,a:n,r:40,arc:Math.PI,show:true},donut?{kind:'donut',x:0,y:0,r:30,inner:15,show:true}:fl([0,0],22)];
 const localSafe=(i)=>Array.from({length:16},(_,j)=>[0,2,4,6].map(r=>islandSpot(i,r*Math.cos(j*Math.PI/8),r*Math.sin(j*Math.PI/8)))).flat().filter(p=>fall.every(h=>!hit(h,p)));
 const followFace=pairBy(roles,k=>{
    const origin=islandAt(towerStep.targets[k],islands);
    return [origin,(origin+1)%5,(origin+4)%5].flatMap(localSafe).sort((a,b)=>dist(a,towerStep.targets[k])-dist(b,towerStep.targets[k]))[0];
 });
 const cb={name:'鎧袖一觸・看王新朝向',sec:7,red:true,targets:followFace,hazards:fall,cue:(left?'左刀':'右刀')+'＋'+(donut?'月環':'鋼鐵'),props:[{x:islands[face][0],y:islands[face][1],r:1,label:'王正面'}]};
 const lineup=place(G.map((g,i)=>[g,islands[(face+(i?4:1))%5]]));
 const queueBeams={name:'魔光・以王正面為新南島',sec:7,initial:cb.targets,targets:lineup,checks:[seek(islands[(face+1)%5],7,G[0],'MT 組到新西南'),seek(islands[(face+4)%5],7,G[1],'ST 組到新東南')]};
 const finalMagic=beams(face);
 add('p6','先由線找對島，再看兩座北島哪邊雙人塔；補師不換島。', [['獨狼的詛咒',alice,towerStep,cb],['魔光',queueBeams,finalMagic]]);
 const startIsland=face;
 const spiral=Array.from({length:5},(_,i)=>(i+startIsland)%5);
 const finale=spiral.flatMap((dest,i)=>{
    const out=islands[dest], takes=[roles,['MT'],['ST'],['MT','ST'],roles][i];
    const prior=spiral.slice(0,i), other=islands[spiral[i+1]??dest];
    const here=place([[roles,out]]);
    const formation=place([[takes,out],[roles.filter(k=>!takes.includes(k)),other]]);
    // Helper casts are centered on the locked island, including the final repeat.
    const cadence=[i===0?9.1:6.1,1,.9,.8,.6,.5,.4,1.8];
    const casts=Array.from({length:8},(_,j)=>({name:'八連光彈・第 '+(i+1)+' 輪 第 '+(j+1)+' 下',sec:cadence[j],removed:prior,targets:formation,props:[{x:out[0],y:out[1],label:'分攤島',r:1}],checks:[{kind:'islandStack',island:dest,roles:takes,message:'全島範圍：本輪島上的分攤人員不符'}]}));
    const gather={name:'八連光彈・第 '+(i+1)+' 輪 集合鎖定',sec:i?3:7,initial:i?undefined:finalMagic.targets,removed:prior,targets:here,checks:[seek(out,8,roles,'分攤標之前所有人必須同島')]};
    const shatter={name:'剛刃一閃・等鎖定再順時針撤離',sec:4,removed:prior,breaking:dest,breakTarget:takes[num(takes.length)],targets:place([[roles,other]]),checks:[{kind:'notIsland',island:dest}]};
    return [gather,...casts,...(i<4?[shatter]:[])];
 });
 add('p7','81128：先集合鎖分攤，再按順序留人；每輪光彈後看鎖島，轉去順時針鄰島。',[['八連光彈',...finale,{name:'剛刃一閃・終（狂暴）',cue:'無法迴避；實戰須在詠唱完成前擊倒王',sec:10,removed:spiral.slice(0,4),targets:finale.at(-1).targets}]]);
 return all;
}

// MMW / XivStrat M8S P1, 千年風化 IQ6000【改】.
// BossMod: 12y circular floor, 8y radial knockback, 8y beam, 5y spread,
// four single 2y towers, then 30-degree cones from four tether wolves.
// cactbot r8s: 66.0, 76.8, 78.2, 78.6, 80.1, 82.1, 83.7, 84.3, 86.3, 92.4, 94.5, 94.6.
const roles=['MT','ST','H1','H2','D1','D2','D3','D4'];
const TH=roles.slice(0,4),DPS=roles.slice(4),Pi=Math.PI;
const edge=(a,r)=>[Math.sin(a)*r,-Math.cos(a)*r];
const map=fn=>Object.fromEntries(roles.map((k,i)=>[k,fn(k,i)]));
const as=(r,p)=>Object.fromEntries(r.map((k,i)=>[k,p[i]]));
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const scale=(p,s)=>[p[0]*s,p[1]*s];
const inside=(p,r=11.85)=>Math.hypot(...p)<=r;
const cross=(p,a)=>p[0]*Math.cos(a)+p[1]*Math.sin(a);
const angle=(from,to)=>Math.atan2(to[1]-from[1],to[0]-from[0]);
const wrap=(a)=>Math.atan2(Math.sin(a),Math.cos(a));
const move=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
const nearKnock=p=>scale(p,Math.max(.8,Math.hypot(...p)-8)/Math.hypot(...p));
const shape=a=>({kind:'rect',x:0,y:0,a:a-Pi/2,h:8,w:45,show:true,message:'未避開千年風嘯直線'});
const props=arr=>arr.map(([x,y],i)=>({x,y,r:.55,label:'狼'+(i+1)}));
const spreadChecks=r=>[{kind:'spread',roles:r,r:5,message:'狂風圓形分散波及隊友'}];
function choose(p,ok,cost){
 let best=null,score=Infinity;
 function tryPoint(q){if(ok(q)){const s=cost(q);if(s<score){score=s;best=q;}}}
 tryPoint(p);
 for(let x=-11.75;x<=11.75;x+=.25)for(let y=-11.75;y<=11.75;y+=.25)tryPoint([x,y]);
 if(!best)throw Error('No reachable Millennial Decay solution');
 return best;
}
export function p1Sections(random){
 const firstTH=random()<.5, south=random()<.5,cw=random()<.5;
 const angle0=south?Pi:0, sign=cw?1:-1;
 const first=firstTH?TH:DPS, second=firstTH?DPS:TH;
 const xs=(south?-1:1)*sign, ys=south?-1:1;
 const mirror=k=>xs>0?k:({MT:'ST',ST:'MT',H1:'H2',H2:'H1',D1:'D2',D2:'D1',D3:'D4',D4:'D3'}[k]);
 const transform=p=>[p[0]*xs,p[1]*ys];
 const adapt=o=>map(k=>transform(o[mirror(k)]));
 const beamAngles=Array.from({length:5},(_,i)=>angle0+sign*i*Pi/5);
 const wolves=beamAngles.map(a=>edge(a,12));
 // North/CW drawings are the canonical reference. x/y transforms are applied to the pattern.
 const b1=adapt(firstTH?
  {MT:[-4.8,-7.1],ST:[8.1,-6.0],H1:[-8.2,6.5],H2:[7.3,7.2],D1:[-5.4,0],D2:[5.4,0],D3:[-10.3,0],D4:[10.3,0]}:
  {MT:[-5.4,0],ST:[5.4,0],H1:[-10.3,0],H2:[10.3,0],D1:[-8.2,6.5],D2:[7.3,7.2],D3:[-4.8,-7.1],D4:[8.1,-6.0]});
 const b2=adapt(firstTH?
  {D1:[7.4,-2.8],D2:[-7.4,2.8],D3:[0,-10.8],D4:[0,10.8],MT:[1.2,-5.4],H1:[-1.2,-5.4],ST:[-1.2,5.4],H2:[1.2,5.4]}:
  {MT:[7.4,-2.8],ST:[-7.4,2.8],H1:[0,-10.8],H2:[0,10.8],D1:[1.2,-5.4],D3:[-1.2,-5.4],D2:[-1.2,5.4],D4:[1.2,5.4]});
 const line=(i,p)=>Math.abs(cross(p,beamAngles[i]));
 const target2=map(k=>choose(move(b1[k],b2[k],.25),p=>inside(p)&&line(1,p)>4.17&&dist(p,b1[k])<9.6,p=>dist(p,move(b1[k],b2[k],.27))+.1*dist(p,b2[k])));
 const target3=map(k=>choose(move(target2[k],b2[k],.6),p=>inside(p)&&line(2,p)>4.17&&dist(p,target2[k])<11.8,p=>dist(p,move(target2[k],b2[k],.65))+.22*dist(p,b2[k])));
 const target4=map(k=>choose(b2[k],p=>inside(p)&&line(3,p)>4.17&&dist(p,b2[k])<3.7,p=>dist(p,b2[k])));
 const target5=map(k=>choose(target4[k],p=>inside(p)&&line(4,p)>4.17&&dist(p,target4[k])<11.8,p=>dist(p,target4[k])));
 const tTH=random()<.5,tCardinal=random()<.5;
 const towerRoles=tTH?TH:DPS, linked=tTH?DPS:TH;
 const towerAgents=tTH?['MT','ST','H2','H1']:['D3','D4','D2','D1'];
 const base=tCardinal?0:-Pi/4;
 const towers=Array.from({length:4},(_,i)=>edge(base+i*Pi/2,9.8));
 const wolfAngles=Array.from({length:4},(_,i)=>base+Pi/4+i*Pi/2);
 const tetherWolves=wolfAngles.map(a=>edge(a,9.0));
 const linkedOrder=[...linked];
 for(let i=3;i>0;i--){const j=Math.floor(random()*(i+1));[linkedOrder[i],linkedOrder[j]]=[linkedOrder[j],linkedOrder[i]];}
 const lines=linkedOrder.map((k,i)=>[k,tetherWolves[i]]);
 const output={...as(towerAgents,towers),...as(linkedOrder,wolfAngles.map(a=>edge(a+Pi,11.65)))};
 const towerStatus=map(k=>linked.includes(k)?'連線：拉到對側，偏離對面狼嘴':'無連線：找到自己的單人塔');
 const roleStatus=r=>map(k=>r.includes(k)?'狂風分散點名':'無點名，別進別人的圓');
 const step=(name,sec,targets,more={})=>({name,sec,targets,arenaRadius:12,...more});
 const kb={distance:8,origin:[0,0],radius:12};
 const tower=(p)=>({kind:'stack',x:p[0],y:p[1],r:2,roles:towerRoles,min:1,max:1,message:'單人塔漏踩、重踩或連線者誤踩'});
 // Failing a tower hits everybody. For cones each hit is against actual connected position,
 // not membership of a predetermined visual stand spot.
 function coneResolve(pos,mem){
   mem.resolvedShapes=[];
   const bad=[];
   lines.forEach(([k,from])=>{
     const a=angle(from,pos[k]);
     mem.resolvedShapes.push({kind:'cone',x:from[0],y:from[1],a,r:40,arc:Pi/6});
     if(dist(from,pos[k])<17.5)bad.push({who:k,msg:'連線距離不足（練習門檻）'});
     for(const other of roles){
       if(other!==k&&Math.abs(wrap(angle(from,pos[other])-a))<Pi/12)bad.push({who:other,msg:'被他人的千年狂風扇形掃到'});
     }
   });
   return bad;
 }
 const beam=(i,sec,targets,r)=>step('千年風嘯・第 '+(i+1)+' 道',sec,targets,{
   hazards:[shape(beamAngles[i])],props:props(wolves.slice(0,Math.min(5,i+3))),marks:r,status:r?roleStatus(r):undefined});
 const tt={tetherMin:17.5,tethers:lines,props:props(tetherWolves),tower:towers,status:towerStatus};
 const init=map(k=>nearKnock(b1[k]));
 return [['千年風化・IQ6000 改',
   step('千年風化・讀第一、第二隻狼首',7.5,map(k=>[(k==='MT'||k==='H1'||k==='D1'||k==='D3')?-2:2,0]),
      {initial:init,props:props(wolves.slice(0,2))}),
   step('大勁風・讀首輪點名',3.3,init,{knockback:kb,marks:first,status:roleStatus(first),
      props:props(wolves.slice(0,4)),previewHazards:beamAngles.slice(0,2).map(shape),cue:'大勁風：從場心向外擊退 8m'}),
   beam(0,1.4,b1,first),
   step('狂風・首輪分散',.4,b1,{marks:first,status:roleStatus(first),checks:spreadChecks(first),props:props(wolves.slice(0,4))}),
   beam(1,1.5,target2,second),beam(2,2,target3,second),
   step('狂風・第二輪分散',1.6,b2,{marks:second,status:roleStatus(second),checks:spreadChecks(second),props:props(wolves)}),
   beam(3,.6,target4),beam(4,2,target5),
   step('大勁風・第二次擊退',6.1,map(k=>nearKnock(output[k])),{...tt,knockback:kb}),
   step('風狼陣・四座單人塔',2.1,output,{...tt,checks:towers.map(tower)}),
   step('千年狂風・四道拉遠線',.1,output,{...tt,custom:coneResolve}),
 ]];
}

// Actual circular arena, perpendicular column axis and fang axis. Lower parts
// remain in place; the cut determines the fall's diagonal line, not its origin.
export function p1Extra(random){
 const colRot=random()<.5?0:Pi/2, diag=random()<.5?-Pi/4:Pi/4, side=random()<.5?1:-1;
 const rot=([x,y])=>[x*Math.cos(colRot)-y*Math.sin(colRot),x*Math.sin(colRot)+y*Math.cos(colRot)];
 const columns=[rot([-7,0]),rot([7,0])];
 const fangs=[rot([0,-8.45*side]),rot([0,8.45*side])];
 const rect=(p,a,w,h,label)=>({kind:'rect',x:p[0],y:p[1],a,w,h,show:true,message:label});
 const circles=columns.map(([x,y])=>({kind:'circle',x,y,r:5,show:true,message:'站進隆起的石柱'}));
 const falls=columns.map(p=>rect(p,diag+colRot,60,10,'被石柱倒塌橫掃'));
 const crosses=fangs.flatMap((p,i)=>[0,Pi/2].map(q=>rect(p,q+colRot+(i===0?Pi/4:0),42,7,'被十字／X 光牙擊中')));
 const safeCandidates=diag<0?[[-1,-1],[1,1]]:[[1,-1],[-1,1]];
 const wanted=rot(scale(safeCandidates.find(p=>Math.sign(p[1])===-side),8));
 const margin=(p,h)=>Math.abs((p[1]-h.y)*Math.cos(h.a)-(p[0]-h.x)*Math.sin(h.a))-h.h/2;
 const point=choose(wanted,p=>inside(p)&&[...falls,...crosses].every(h=>margin(p,h)>.17),p=>dist(p,wanted));
 const toSafe=map(()=>point), center=map((_,i)=>edge(i*Pi/4,1.65));
 const labels=columns.map(([x,y])=>({x,y,r:1,label:'石柱'}));
 const fangLabel=fangs.map(([x,y],i)=>({x,y,r:1,label:i?'＋光牙':'×光牙'}));
 const diagLabel=Math.sin(2*(diag+colRot))<0?'左上↘右下':'左下↗右上';
 return [['大地之喚',
  {name:'大地之喚・石柱隆起',sec:4,arenaRadius:12,targets:center,initial:center,hazards:circles,props:labels},
  {name:'斬空劍・看斜切',sec:8,arenaRadius:12,targets:center,props:labels,cue:'斬空劍切口：'+diagLabel,previewHazards:falls},
  {name:'石柱崩塌與十字光牙',sec:7,arenaRadius:12,targets:toSafe,props:[...labels,...fangLabel],hazards:[...falls,...crosses],cue:'用切口縮小到兩角，再選靠 × 光牙的外角'},
 ]];
}

// MMW's 1–3–3–1. North is the destination of the visible dash, not arena north.
// BossMod RevolutionaryReign confirms the radius of all four opening circles,
// the dash width, the final 14y/120° union, and exact role cone apertures.
export function p1Wolves(random, ground=false){
  const triangle=random()<.5?0:Pi;
  const selection=Math.floor(random()*3);
  const spin=random()<.5;
  const startAngle=triangle+selection*2*Pi/3;
  const lastAngle=startAngle+Pi;
  const ghosts=Array.from({length:3},(_,i)=>edge(triangle+i*2*Pi/3,10.25));
  const from=ghosts[selection], to=edge(lastAngle,Math.sin(lastAngle)>.1?7:7.5);
  const direction=Math.atan2(-to[1],-to[0]);
  const G=[['D1','D3','H1'],['D2','D4','H2']];
  const point=(a,r)=>[to[0]+Math.cos(direction+a)*r,to[1]+Math.sin(direction+a)*r];
  const deg=a=>a*Pi/180;
  const side=k=>k==='MT'||G[0].includes(k)?1:-1;
  const positions=map((k,i)=>{
    const t=i<2;
    const h=k==='H1'||k==='H2', m=k==='D1'||k==='D2';
    const a=spin?(t?53:11.8):(t?145:75);
    const aim=side(k)*(a+(t||h?0:m?-.4:.4));
    return point(deg(aim),spin?(t?14.38:17.9):(t?4:7));
  });
  const danger=spin
    ?{kind:'circle',x:to[0],y:to[1],r:14,show:true,message:'踩進旋擊群狼劍'}
    :{kind:'cone',x:to[0],y:to[1],a:direction,r:40,arc:2*Pi/3,show:true,message:'踩進掃擊群狼劍'};
  const gap=map(k=>edge(startAngle+side(k)*Pi/3,10.55));
  const dashSide=map(k=>edge(startAngle+side(k)*Pi/3,7.2));
  const circles=[[0,0],...ghosts.filter((_,i)=>i!==selection),from].map(([x,y])=>({kind:'circle',x,y,r:6,show:true,message:'踩進尚未結算的群狼劍黃圈'}));
  const actors=ghosts.map(([x,y])=>({x,y,r:1,label:'幻影'}));
  const dash={kind:'rect',x:0,y:0,w:55,h:10,a:direction,show:true,message:'被直線衝鋒擊中'};
  const cast=spin?'旋擊群狼劍':'掃擊群狼劍';
  const build=(name,sec,targets,extra={})=>({name,sec,targets,arenaRadius:12,...extra});
  const stages=[
    build(cast+'・讀三角幻影',5.1,gap,{boss:[0,0],cue:triangle?'倒三角':'正三角',props:actors,previewHazards:[circles[0]]}),
    build('王移至其中一個幻影',1.6,gap,{boss:[0,0],bossTo:from,props:actors,previewHazards:circles}),
    ...circles.map((h,i)=>build('群狼劍・黃圈 '+(i+1),i?.1:.1,gap,{boss:from,props:actors,hazards:[h],previewHazards:circles.slice(i+1)})),
    build('群狼劍・直線衝鋒',1.5,dashSide,{boss:from,props:actors,hazards:[dash],bossImpact:to}),
    build(cast+'・1–3–3–1',3,positions,{boss:to,hazards:[danger],
      checks:[{kind:'roleCones',p:to,groups:[[['MT'],Pi/3],[['ST'],Pi/3],[G[0],Pi/6],[G[1],Pi/6]]}],
      knockback:{origin:to,distance:8,radius:12,shape:danger},
    })
  ];
  if(ground){
    const sign=random()<.5?1:-1, localX=[-9*sign,3*sign];
    const rot=(x,y)=>[Math.cos(direction)*y-Math.sin(direction)*x,Math.sin(direction)*y+Math.cos(direction)*x];
    const sources=localX.map(x=>rot(x,-Math.sqrt(12*12-x*x)));
    const hazards=sources.map(([x,y])=>({kind:'rect',x:x+20*Math.cos(direction),y:y+20*Math.sin(direction),w:40,h:6,a:direction,show:true,message:'未避開土狼首前方的地烈波'}));
    const nearest=map(k=>choose(positions[k],p=>inside(p)&&localX.every(x=>Math.abs(-p[0]*Math.sin(direction)+p[1]*Math.cos(direction)-x)>3.3),p=>dist(p,positions[k])));
    stages.push(build('地烈波・躲土狼直線',2.9,nearest,{boss:to,props:sources.map(([x,y])=>({x,y,r:.7,label:'土狼首'})),hazards}));
  }
  return stages;
}

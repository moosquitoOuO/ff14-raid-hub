// Geometry is normalized to the training arena, not extracted client hitboxes.
// Timing anchors: https://github.com/quisquous/cactbot/blob/main/ui/raidboss/data/05-shb/ultimate/the_epic_of_alexander.txt
// Routes: https://neko14.com/?p=7895 and https://jp.finalfantasyxiv.com/lodestone/character/29855765/blog/5384593/
export const roles=['MT','ST','H1','H2','D1','D2','D3','D4'], phases=['stasis','inception','wormhole','finish'];
export const labels={stasis:'時間停止',inception:'時空潛行',wormhole:'次元斷絕 34 固定',finish:'三人圈・三體轉場',full:'全程'};
export const C=[50,50], RAD=44, SPEED=14, dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const side=(p,left)=>left?p:[100-p[0],p[1]], rot=(p,k)=>{let a=k*Math.PI/2,x=p[0]-50,y=p[1]-50;return [50+x*Math.cos(a)-y*Math.sin(a),50+x*Math.sin(a)+y*Math.cos(a)]};
const unit=(a,b)=>{let d=dist(a,b)||1;return [(b[0]-a[0])/d,(b[1]-a[1])/d]};
const add=(a,v,s)=>[a[0]+v[0]*s,a[1]+v[1]*s], clamp=p=>dist(p,C)>RAD?add(C,unit(C,p),RAD):p;
const lineHit=(p,a,b,w)=>{let u=unit(a,b), d=(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1];return d>=-0.7&&d<=dist(a,b)+.7&&dist(p,add(a,u,d))<=w};
const coneHit=(p,a,b,half,len=90)=>{let u=unit(a,b),v=unit(a,p);return dist(a,p)<=len&&u[0]*v[0]+u[1]*v[1]>=Math.cos(half*Math.PI/180)};
const stages={stasis:42.9,inception:91.4,wormhole:40.8,finish:117.3};
const perm=(arr,seed)=>{const p=[...arr];for(let i=p.length-1;i>0;i--){const j=seed%(i+1);seed=Math.floor(seed/(i+1));[p[i],p[j]]=[p[j],p[i]]}return p};
const pairs=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
const shift=(i,k,n=4)=>(i+k)%n;
export function makeGame({phase='full',role=0,pattern=0,number=1,mode='guided',seed=pattern}={}){
  const g={phase,role,pattern,number,mode,seed,t:0,total:0,phaseIndex:phase==='full'?0:phases.indexOf(phase),actors:roles.map((r,i)=>({role:r,i,p:add(C,[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)],1.7),face:0,armUntil:-1,armCd:0,sprintUntil:-1,sprintCd:0,route:[],cmd:0,wp:0,kb:null,issues:[],dead:false})),logs:[],events:[],hazards:[],bosses:[],done:false,passed:false,heart:false,failed:false};
  setup(g);return g;
}
function note(g,s,bad=false){g.logs.unshift({t:g.total,text:s,bad});if(g.logs.length>80)g.logs.pop()}
function fail(g,s,a){if(a)a.issues.push(s);g.failed=true;note(g,(a?a.role+'：':'')+s,true);if(g.mode==='challenge'){g.done=true;g.passed=false}}
function waypoint(a,t,...ps){a.route.push({t,ps:ps.map(clamp)})}
function event(g,t,name,fn,preview){g.events.push({t,name,fn,preview,done:false})}
const boss=(g,p,name,type='boss')=>{g.bosses.push({p,name,type});return p};
function hazard(g,shape,life=.5){g.hazards.push({...shape,end:g.t+life})}
const circle=(p,r)=>({kind:'circle',p,r}), line=(a,b,w)=>({kind:'line',a,b,w}), cone=(a,b,half,len=90)=>({kind:'cone',a,b,half,len});
function hit(shape,p){return shape.kind==='circle'?dist(shape.p,p)<shape.r:shape.kind==='line'?lineHit(p,shape.a,shape.b,shape.w):((shape.includeApex&&dist(p,shape.a)<=.001)||coneHit(p,shape.a,shape.b,shape.half,shape.len))}
function aoe(g,shape,name,allowed=[],life=.5){hazard(g,shape,life);for(const a of g.actors)if(!allowed.includes(a)&&hit(shape,a.p))fail(g,name,a)}
function group(g,a,p,r,name){if(dist(a.p,p)>r)fail(g,name,a)}
function rank(g,p,far=false){return [...g.actors].sort((a,b)=>(dist(a.p,p)-dist(b.p,p))*(far?-1:1))}
function raidwide(g,name,power){g.raidwide={name,power,end:g.t+.65};note(g,name+'（全場團傷；補盾／減傷腳本，示意強度 '+power+'）')}
// Both P3 tankbuster sequences use the same actions (4A80 / 4A82).
// BossMod TEA.cs / TEAEnums.cs: radius 5y, frontal range 24.2y incl. boss
// radius, 45-degree half-angle explicitly estimated. Normalize radius 20y
// to RAD=44; no future ground telegraph. The tank is the scripted enmity
// holder, not a complete tank-swap / invulnerability simulation.
function primeTankbuster(g,tank,heatAt,spearAt){
  event(g,heatAt,'神罰熱線',()=>{const a=g.actors[tank];aoe(g,circle([...a.p],5*RAD/20),'坦重擊／槍擊波及',[a])});
  spearAt.forEach((t,i)=>event(g,t,'三連槍 '+(i+1),()=>{
    const a=g.actors[tank],b=g.bosses[0],aim=dist(b.p,a.p)>.001?a.p:add(b.p,[Math.cos(b.face),Math.sin(b.face)],1);
    aoe(g,{...cone(b.p,[...aim],45,24.2*RAD/20),includeApex:true},'坦重擊／槍擊波及',[a]);
  }));
}
function primeBaitRoute(a,t,tank){
  waypoint(a,t,a.i===tank?[50,32]:[50+(a.i-4)*1.7,62]);
}
function stack(g,p,need,r,name,expected){const occupants=g.actors.filter(a=>dist(a.p,p)<=r);hazard(g,circle(p,r));if(occupants.length!==need||expected&&expected.some(a=>!occupants.includes(a)))fail(g,name+'：'+occupants.length+'/'+need+' 人，或人員錯誤')}
function arm(a,t){if(a.armCd<=t){a.armUntil=t+6;a.armCd=t+120;return true}return false}
function sprint(a,t){if(a.sprintCd<=t){a.sprintUntil=t+10;a.sprintCd=t+60;return true}return false}
export function skill(g,k){if(g.done)return;let a=g.actors[g.role];if(k==='left'||k==='right'){a.face+=(k==='left'?-1:1)*Math.PI/12;}else if(k==='arm')arm(a,g.total);else if(k==='sprint')sprint(a,g.total);else if(k==='lb'&&g.current==='finish'&&a.i<2&&g.t>=102.3&&g.lbAt==null){g.lbAt=g.t;note(g,a.role+' 坦克 LB3')}}
function facing(a,p){const v=unit(a.p,p);return Math.cos(a.face)*v[0]+Math.sin(a.face)*v[1]>Math.cos(Math.PI/3)}
function knock(g,a,from){if(a.armUntil>=g.total||facing(a,from))return;const v=unit(from,a.p);a.kb={v,left:16};fail(g,'未防擊退且未面向飛機，遭飛機擊退',a)}
const LC_CUTS=[13.2,14.7,17.5,19,21.8,23.1,25.9,27.4].map(t=>t+8.4);
export function lcFacing(g,a){if(g.current!=='wormhole'||!a.num)return null;const t=LC_CUTS[a.num-1];if(g.t<t-1.1||g.t>=t)return null;if(a.num%2)return Math.atan2(a.p[1]-50,a.p[0]-50);if(g.lcOrigin){return Math.atan2(g.lcOrigin[1]-a.p[1],g.lcOrigin[0]-a.p[0])}return null}
function autoArm(a,t){a.armAt=t}
function autoSprint(a,t){a.sprintAt=t}
function setup(g){
  g.current=phases[g.phaseIndex];g.t=0;g.events=[];g.hazards=[];g.bosses=[];g.orbs=[];g.crystals=[];g.heartObj=null;g.locked=false;g.special=null;g.ray=null;g.links=[];g.lbAt=null;g.padTurn=3;g.stackMark=null;g.raidwide=null;g.lcOrigin=null;
  for(const a of g.actors){a.route=[];a.cmd=-1;a.wp=0;a.armAt=null;a.sprintAt=null;a.kb=null;a.status='';a.num=0;a.dot=null;a.sawHit=false;a.lcVulnUntil=-1}
  if(g.current==='stasis')stasis(g);else if(g.current==='inception')inception(g);else if(g.current==='wormhole')wormhole(g);else finish(g);
  for(const a of g.actors)a.route.sort((x,y)=>x.t-y.t);g.events.sort((a,b)=>a.t-b.t);
  note(g,labels[g.current]);
}
function stasis(g){
  const left=g.pattern%2===0,k=Math.floor(g.pattern/2)%4;
  const bj=boss(g,[left?28:72,50],'正義號'),cc=boss(g,[left?72:28,50],'飛機');boss(g,[...C],'本體');
  const near=[],blue=[],light=[],plain=[];
  for(const a of g.actors){
    const b=perm([0,1,2,3],a.i>=4?Math.floor(g.seed/24)%24:g.seed%24)[a.i%4];a.status=['無標','綠線','藍線','雷'][b];
    const top=a.i<4,y=top?36:64;
    const p=b===0?[28,y]:b===1?[72,y]:b===2?[top?(left?10:16):(left?84:90),50]:[left?13:87,top?57:63];
    [plain,near,blue,light][b].push(a);waypoint(a,0,p);
    // Map north (A side) is the default MT bait; keep the other seven behind Prime.
    primeBaitRoute(a,13,0);
    waypoint(a,34.6,[50+(a.i-3.5)*1.3,53]);
  }
  g.links=[{a:near[0],b:near[1],color:'#7ee8a0'},{a:blue[0],b:blue[1],color:'#82c9ff'}];
  event(g,5,'時間停止：凍結',()=>{g.locked=true;});
  event(g,8.1,'接近強制／禁止',()=>{if(dist(near[0].p,near[1].p)>32)fail(g,'綠線拉太遠');if(dist(blue[0].p,blue[1].p)<49)fail(g,'藍線未拉遠');});
  const expectedCC=[...(left?near:plain),blue[left?1:0]],expectedBJ=left?plain:near;
  [10.1,11.1,12.2].forEach((t,i)=>event(g,t,'飛機扇形 '+(i+1),()=>{const a=rank(g,cc)[i];if(!expectedCC.includes(a))fail(g,'飛機最近三人誘導錯誤',a);aoe(g,cone(cc,a.p,22),'被飛機扇掃到',[a])}));
  [10.2,12.4].forEach((t,i)=>event(g,t,'正義號噴火 '+(i+1),()=>{const a=rank(g,bj)[i];if(!expectedBJ.includes(a))fail(g,"正義號最近兩人誘導錯誤",a);aoe(g,cone(bj,a.p,20),'被正義號扇掃到',[a])}));
  event(g,13,'時間恢復：加重罰解除',()=>{g.locked=false;g.links=[];for(const a of g.actors)a.status='';g.bosses=[{p:[...C],name:'本體'}]});
  // Lodestone MT POV: Prime returns in the middle; the tank turns it north.
  // Keep the central visual through the freeze. Post-resume facing activation
  // approximates the player's roughly one-second reappearance note, not targetability.
  event(g,14,'本體回到場中',()=>{g.bosses=[{p:[...C],name:'本體',face:Math.PI/2}]});
  primeTankbuster(g,0,26.5,[29.6,31.7,33.8]);
}
function inception(g){
  const k=2*(Math.floor(g.pattern/2)%2),left=g.pattern%2===0,base=p=>rot(p,k);
  const prime=boss(g,base([50,10]),'本體'),bj=boss(g,base([left?15:85,50]),'正義號'),cc=boss(g,base([left?85:15,50]),'飛機');
  const assign=perm(g.actors,g.seed%40320);
  const orbActors=assign.slice(0,4),crystalActors=assign.slice(4),crystalSpots=[[43,65],[57,65],[43,79],[57,79]];
  const orig=[[13,34],[17,24],[87,34],[83,24]],ends=[[70,16],[82,38],[30,16],[18,38]];
  for(let i=0;i<4;i++){
    const a=orbActors[i],b=crystalActors[i];a.status='綠球 '+(i+1);b.status='結晶 '+(i+1);
    const o={p:base(orig[i]),start:base(orig[i]),a,r:9,done:false};g.orbs.push(o);
    waypoint(a,0,base(ends[i]));waypoint(b,0,base(crystalSpots[i]));
    waypoint(a,15.2,base([50+(i-1.5)*2,23]));waypoint(b,15.2,base([50+(i-1.5)*2,28]));
  }
  event(g,14.5,'審判結晶放置',()=>{g.crystals=crystalActors.map(a=>({p:[...a.p],r:6.7,a}));for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)if(dist(g.crystals[i].p,g.crystals[j].p)<13.4)fail(g,'結晶重疊');for(const o of g.orbs)if(!o.done)fail(g,'綠球未及時相撞',o.a);g.heartObj={p:base([50,94]),target:base([50,10]),touched:new Set(),gold:false}});
  event(g,20.3,'結晶距離傷害／真心',()=>{for(const a of g.actors)if(g.crystals.some(c=>dist(c.p,a.p)<20))fail(g,'未遠離結晶爆破',a);g.heart=g.heartObj?.touched.size===4;if(!g.heart)fail(g,'真心未擦中四晶，P4 缺預告');if(g.heartObj)g.heartObj.gold=g.heart;g.crystals=[]});
  const bait=base([left?15:85,50]);
  for(const a of g.actors){const dest=a.i===0?[left?29:71,50]:a.i===1?[left?20:80,72]:[left?20:80,27];waypoint(a,22,base(dest));}
  [31.6,33.8,35.9].forEach((t,i)=>event(g,t,'大火炎放射 '+(i+1),()=>{let allowed=i===2?g.actors.slice(2):[g.actors[i]], target=rank(g,bait)[i];if(!allowed.includes(target))fail(g,'噴火最近三人誘導錯誤',target);aoe(g,cone(bait,target.p,20),'噴火扇形重疊／隊友誤掃',allowed);for(const a of allowed)if(!coneHit(a.p,bait,target.p,20))fail(g,'漏接噴火',a)}));
  const dps=perm(g.actors.slice(4),g.seed%24),shared=dps[0],blueD=dps[1],light=dps.slice(2),blueT=g.actors[Math.floor(g.seed/24)%2];
  const west=[g.actors[0],g.actors[1],shared],east=g.actors.filter(a=>!west.includes(a)),newBase=p=>rot(p,(k+2+(g.pattern%2))%4);
  g.heartDest=newBase([50,10]);
  for(const a of g.actors){
    waypoint(a,36.1,newBase(west.includes(a)?[15,50]:[85,50]));
    waypoint(a,52,newBase(west.includes(a)?[15,50]:[85,50]));
    const p=a.i===0?[90,50]:a.i===2?[39,50]:a.i===3?[50,61]:a===blueD?[50,39]:[70+(a.i%2)*3,46+(a.i%3)*3];waypoint(a,52.2,p);
    // In this rehearsal ST takes the second set, opposite the seven other players.
    primeBaitRoute(a,61,1);
    waypoint(a,83.2,[50+(a.i-3.5)*1.3,53]);
  }
  event(g,43.1,'金心指路：狀態點名',()=>{g.bosses=[{p:newBase([50,10]),name:'本體'},{p:newBase([50,10]),name:'金心',type:'heart'}];g.links=[{a:blueD,b:blueT,color:'#82c9ff'}];for(const a of g.actors)a.status=a===shared?'集團罰':a===blueD||a===blueT?'藍線':light.includes(a)?'雷':'無標'});
  event(g,51.2,'集團罰／接近禁止',()=>{stack(g,shared.p,3,8,'三人集團罰',west);if(dist(blueD.p,blueT.p)<49)fail(g,'藍線未拉遠');for(const a of light)if(dist(a.p,shared.p)<9)fail(g,'雷波及集團罰',a)});
  event(g,51.5,'聖禮光束',()=>{const from=newBase([50,10]),to=newBase([50,95]);aoe(g,line(from,to,11),'被聖禮光束擊中')});
  event(g,52,'飛機及正義號出現：加重罰解除',()=>{g.links=[];for(const a of g.actors)a.status='';g.bosses=[{p:C,name:'飛機'},{p:[15,50],name:'正義號'}]});
  const aim=[blueD,g.actors[2],g.actors[3]];
  [57.4,58.5,59.6].forEach((t,i)=>event(g,t,'飛機三扇 '+(i+1),()=>{const a=rank(g,C)[i];if(!aim.includes(a))fail(g,'錯誤引導飛機',a);aoe(g,cone(C,a.p,22),'飛機扇形誤掃',[a])}));
  event(g,60.4,'超級跳',()=>{const a=rank(g,[15,50],true)[0];if(a.i!==0)fail(g,'MT 並非離正義號最遠的人',a);aoe(g,circle(a.p,11),'超跳落點誤掃',[a]);g.bosses=[{p:[...C],name:'本體',face:Math.PI/2}]});
  // Same actions as post-Stasis; the hit spacing is unchanged.
  primeTankbuster(g,1,73,[78.1,80.2,82.3]);
}
function wormhole(g){
  const left=g.pattern%2===0,alt=Math.floor(g.pattern/2)%2;
  const bj=boss(g,[left?25:75,23],'正義號'),cc=boss(g,[left?75:25,23],'飛機');boss(g,[50,91],'本體');
  const nActors=Array(8),remaining=perm(g.actors.filter(a=>a.i!==g.role),g.seed%5040);nActors[g.number-1]=g.actors[g.role];for(let i=0;i<8;i++)if(!nActors[i])nActors[i]=remaining.shift();nActors.forEach((a,i)=>{a.num=i+1;a.status='骰號 '+a.num});
  const A=n=>nActors[n-1], p=(n,x,y)=>side([x,y],n%2===1), dot=n=>p(n,25,n===1||n===2||n===5||n===6?25:75);
  const pads=[ [12,alt?54:46],[88,alt?46:54] ];g.pads=pads;g.padTurn=3;
  const pad=(n,turn)=>add(pads[(n+1)%2],[(n%2===1?-1:1),0],turn===1?2:turn===2?1:0);
  for(let n=1;n<=8;n++){
    const a=A(n);waypoint(a,0,add(C,[Math.cos(n*Math.PI/4),Math.sin(n*Math.PI/4)],1));
    waypoint(a,7.7,n<=2?p(n,25,22):n<=4?p(n,31,65):p(n,17,n<=6?36:39));
    if(n<=2){
      autoArm(a,11.8);waypoint(a,13.25,p(n,30,14));autoSprint(a,14.3);waypoint(a,n===1?14.55:14.5,p(n,14,29));waypoint(a,18.8,p(n,14,29));waypoint(a,23.3,pad(n,3));waypoint(a,26.5,p(n,22,40),C);
    } else if(n<=4){
      waypoint(a,11.9,dot(n));autoArm(a,13.5);autoSprint(a,16);waypoint(a,13.4,p(n,20,76));waypoint(a,n===3?17.65:19.15,p(n,14,73),p(n,12,58),p(n,20,54));waypoint(a,26.6,C);
    } else if(n<=6){
      waypoint(a,14.3,pad(n,1));autoSprint(a,17.8);autoArm(a,20.7);waypoint(a,18.05,p(n,13,31));waypoint(a,19.65,dot(n));waypoint(a,n===5?22.0:23.25,p(n,20,37),p(n,26,38));waypoint(a,26.6,C);
    } else {
      waypoint(a,12,p(n,15,37));waypoint(a,18.15,pad(n,2));autoSprint(a,22);autoArm(a,24.8);waypoint(a,22.15,p(n,13,60),p(n,20,76));waypoint(a,n===7?26.1:27.5,p(n,14,63),p(n,24,54),C);
    }
  }
  let saws=[];
  event(g,7.7,'雙飛輪鎖定',()=>{const a=rank(g,[50,6],true)[0],b=rank(g,[94,50],true)[0]; // Actual bait sampled from the gathered party, no fixed line after early movement.
    const tgt1=dist(a.p,C)<3?C:a.p,tgt2=dist(b.p,C)<3?C:b.p;
    saws=[line([50,6],add([50,6],unit([50,6],tgt1),88),3.3),line([94,50],add([94,50],unit([94,50],tgt2),88),3.3)];if(g.actors.some(a=>dist(a.p,C)>5))fail(g,'飛輪誘導時未集中央');g.special={saws,start:17.5,end:20.2};
  });
  event(g,11.8,'飛輪通過',()=>{g.special=null});
  let jumpPos=null,rayEnd=null;
  event(g,13.2,'正義號超級跳',()=>{const a=rank(g,bj,true)[0];if(a!==A(left?4:3))fail(g,'超級跳引導錯誤',a);jumpPos=[...a.p];aoe(g,circle(jumpPos,9),'超跳誤掃',[a]);g.bosses[0].p=jumpPos});
  function resolveLC(shape,from,intended,n){hazard(g,shape);for(const a of g.actors){if(a!==intended&&!hit(shape,a.p))continue;if(a.lcVulnUntil>g.t)fail(g,'飛機易傷尚未解除，再次中招',a);if(a!==intended)fail(g,'被 '+n+' 號飛機攻擊誤掃',a);a.lcVulnUntil=g.t+12;knock(g,a,from)}}
  const cuts=LC_CUTS.map(t=>t-8.4);
  for(let i=0;i<8;i++){const n=i+1;event(g,cuts[i],n+' 號 '+(n%2?'扇形':'衝鋒'),()=>{
    const a=A(n),odd=n%2===1;
    if(odd){const dir=[Math.cos(a.face),Math.sin(a.face)],out=unit(C,a.p);if(dir[0]*out[0]+dir[1]*out[1]<Math.cos(Math.PI/3))fail(g,'奇數號須面向場外引導扇形',a);g.lcOrigin=add(a.p,dir,-5);resolveLC(cone(g.lcOrigin,a.p,40,31),g.lcOrigin,a,n);g.bosses[1].p=g.lcOrigin}
    else{const from=g.lcOrigin??cc;resolveLC(line(from,a.p,3.3),from,a,n);g.bosses[1].p=[...a.p]}
    // Training constraint: bait still belongs to the declared fixed quadrant.
    if(n<=6&&dist(a.p,dot(n))>13||n>=7&&dist(a.p,p(n,20,76))>11)fail(g,'飛機誘導偏離固定位置',a);
  })}
  // Approximate pre-hit lock; combat log anchors the five damage snapshots, not targeting frame.
  event(g,14.5,'末世宣言廣扇鎖定',()=>{const a=rank(g,jumpPos,true)[0];if(a!==A(left?1:2))fail(g,'末世宣言引導錯誤',a);rayEnd=[...a.p];g.ray={shape:cone(jumpPos,rayEnd,14),end:29,allowed:a};hazard(g,g.ray.shape,.2)});
  // First log hit 653.3−629.3 = 24.0s; intervening five-hit cadence approximated.
  [15.6,16.6,17.6,18.6,19.6].forEach(t=>event(g,t,'末世宣言連續判定',()=>aoe(g,cone(jumpPos,rayEnd,14),'末世宣言廣扇')));
  [17.9,22,26.3].forEach((t,i)=>event(g,t,'懺悔第 '+(i+1)+' 踩',()=>{const r=[7,5.5,4][i];for(let j=0;j<2;j++)stack(g,pads[j],1,r,'懺悔第 '+(i+1)+' 踩',[A([5,7,1][i]+j)]);g.padTurn=i+1}));
  event(g,20.2,'十字聖禮',()=>{aoe(g,line([50,6],[50,94],8),'十字直線命中');aoe(g,line([6,75],[94,75],6),'十字橫線命中')});
  event(g,28.7,'Missile Command：兩名 DPS 人數圈點名',()=>{g.enumMarks=pairs[g.seed%6].map(i=>g.actors[4+i]);});
  // Icy Veins §2.3: Missile Command marks two DPS, Incinerating Heat independently targets one player.
  // https://www.icy-veins.com/ffxiv/the-epic-of-alexander-ultimate-guides-alexander-prime
  // Its stack-marker lead is estimated.
  event(g,30.8,'浄化熱線：分攤標記',()=>{g.stackMark=g.actors[Math.floor(g.seed/6)%8];});
  event(g,32.3,'浄化熱線：全員分攤',()=>{stack(g,g.stackMark?.p??C,8,9,'八人分攤');g.stackMark=null;});
  // cactbot cast 629.3, dice 637.7; shift local events and waypoints 8.4 seconds.
  for(const e of g.events)e.t+=8.4;for(const a of g.actors){for(const r of a.route)r.t+=8.4;if(a.armAt!=null)a.armAt+=8.4;if(a.sprintAt!=null)a.sprintAt+=8.4;}
  event(g,0,'次元斷絕詠唱',()=>{});event(g,8.4,'骰號付與',()=>{});event(g,14.4,'懺悔圈出現',()=>{g.padTurn=0});
}
function finish(g){
  const marks=g.enumMarks??pairs[g.seed%6].map(i=>g.actors[4+i]);g.enumMarks=marks;
  const north=[g.actors[0],g.actors[1],marks[0]],south=[g.actors[2],g.actors[3],marks[1]];
  for(const a of g.actors){a.status=marks.includes(a)?'人數圈':'無標';waypoint(a,0,north.includes(a)?[50+(a.i%3-1)*2,20]:south.includes(a)?[50+(a.i%3-1)*2,80]:[72,50+(a.i%2)*5]);waypoint(a,5.1,C)}
  boss(g,[50,12],'本體');event(g,4.5,'兩個三人圈',()=>{stack(g,marks[0].p,3,9,'北側三人圈',north);stack(g,marks[1].p,3,9,'南側三人圈',south);g.enumMarks=[];for(const a of g.actors)a.status=''});
  [12.8,19.9,35.6].forEach((t,i)=>event(g,t,i===2?'三體登場團傷':'大聖光 '+(i+1),()=>raidwide(g,i===2?'召喚團傷':'大聖光',i===2?52:45)));
  event(g,36.7,'三體 DPS 檢定（示意）',()=>{g.bosses=[{p:[26,68],name:'正義號'},{p:[74,68],name:'飛機'},{p:[50,19],name:'本體'}];});
  event(g,58.8,'飛機狂暴前擊殺（隊伍輸出腳本）',()=>{g.bosses=g.bosses.filter(b=>b.name!=='飛機')});
  for(let i=1;i<=15;i++){const t=35.6+i*3.1;event(g,t,'J Wave '+i,()=>{if(g.bosses.some(b=>b.name==='正義號'))raidwide(g,'J Wave '+i,20+i*4);});}
  event(g,85,'正義號擊殺（隊伍輸出腳本）',()=>{g.bosses=g.bosses.filter(b=>b.name!=='正義號')});
  event(g,102.3,'本體擊殺／神聖審判倒數',()=>{g.bosses=[];});
  event(g,113.5,'神聖審判倒數約四秒',()=>{if(g.mode==='demo'||g.role>=2){g.lbAt=g.t;note(g,'虛擬坦克 LB3')}});
  event(g,117.2,'神聖審判',()=>{raidwide(g,'神聖審判',99);if(g.lbAt==null||117.2-g.lbAt>8)fail(g,'坦 LB3 未在神聖審判時生效')});
}
export function target(a){const c=a.route[a.cmd];return c?.ps[Math.min(a.wp,c.ps.length-1)]??a.p}
function moveTo(a,p,dt,speed){let d=dist(a.p,p),m=Math.min(d,dt*speed);if(d>.001){let u=unit(a.p,p);a.face=Math.atan2(u[1],u[0]);a.p=add(a.p,u,m)}return m===d}
export function tick(g,dt,input={}){
  if(g.done)return;g.t+=dt;g.total+=dt;
  // Resolve lock events before movement in the same simulation frame.
  for(const e of g.events)if(!e.done&&g.t>=e.t){e.done=true;if(!e.name.startsWith('J Wave'))note(g,e.name);e.fn();if(g.done)return}
  for(const a of g.actors){
    while(a.cmd+1<a.route.length&&g.t>=a.route[a.cmd+1].t){a.cmd++;a.wp=0}
    const auto=a.i!==g.role||g.mode==='demo';
    if(auto){if(a.armAt!=null&&g.t>=a.armAt){arm(a,g.total);a.armAt=null}if(a.sprintAt!=null&&g.t>=a.sprintAt){sprint(a,g.total);a.sprintAt=null}}
    if(g.locked)continue;
    if(a.kb){let m=Math.min(a.kb.left,dt*65);a.p=add(a.p,a.kb.v,m);a.kb.left-=m;if(a.kb.left<.01)a.kb=null;if(dist(a.p,C)>RAD){a.dead=true;fail(g,'被擊退出場',a)}continue}
    const slow=g.current==='inception'&&g.orbs.some(o=>o.done&&o.a!==a&&dist(o.p,a.p)<o.r)&&g.t<22;const sp=SPEED*(a.sprintUntil>g.total?1.3:1)*(slow?.55:1);
    if(auto){if(moveTo(a,target(a),dt,sp)&&a.wp<(a.route[a.cmd]?.ps.length??1)-1)a.wp++;}
    else if(input.vector&&Math.hypot(...input.vector)>.01){const u=unit([0,0],input.vector);moveTo(a,add(a.p,u,100),dt,sp)}
    else if(input.point)moveTo(a,input.point,dt,sp);
    if(auto){const f=lcFacing(g,a);if(f!==null)a.face=f;}else if(Number.isFinite(input.face)){a.face=input.face;}else if(input.turn){a.face+=input.turn*dt*3;}
    if(!auto&&dist(a.p,target(a))<.7&&a.wp<(a.route[a.cmd]?.ps.length??1)-1)a.wp++;
    if(dist(a.p,C)>RAD+.1){fail(g,'越出白線',a);a.p=clamp(a.p)}
  }
  if(((g.current==='stasis'&&g.t>=14)||(g.current==='inception'&&g.t>=60.4))&&g.bosses[0]?.face!==undefined){const b=g.bosses[0],a=g.actors[g.current==='stasis'?0:1];if(dist(b.p,a.p)>.001)b.face=Math.atan2(a.p[1]-b.p[1],a.p[0]-b.p[0]);}
  if(g.current==='inception'){
    for(const o of g.orbs)if(!o.done&&g.t>=3.6){let d=dist(o.p,o.a.p);o.p=add(o.p,unit(o.p,o.a.p),Math.min(d,dt*7.0));o.r=Math.max(4.5,9-dist(o.start,o.p)*.075);const contact=g.actors.find(a=>dist(a.p,o.p)<2.2);if(contact){o.done=true;if(contact!==o.a)fail(g,'綠球被非連線玩家提前碰撞',contact);if(dist(o.start,o.p)<45)fail(g,'綠球接得太早',o.a);if(g.orbs.some(x=>x!==o&&x.done&&dist(x.p,o.p)<x.r+o.r))fail(g,'綠球殘圈重疊');hazard(g,circle(o.p,o.r),7)}}
    if(g.heartObj&&g.t>=36&&g.t<43.1){const h=g.heartObj;h.p=add(h.p,unit(h.p,g.heartDest),Math.min(dist(h.p,g.heartDest),dt*15));}
    if(g.heartObj&&!g.heartObj.gold&&g.t<20.3){const h=g.heartObj;h.p=add(h.p,unit(h.p,h.target),Math.min(dist(h.p,h.target),dt*15));for(const c of g.crystals)if(dist(h.p,c.p)<c.r+1.5)h.touched.add(c);}
  }
  if(g.special?.saws&&g.t>=g.special.start){const f=(g.t-g.special.start)/(g.special.end-g.special.start);for(const s of g.special.saws){const p=add(s.a,unit(s.a,s.b),dist(s.a,s.b)*f);for(const a of g.actors)if(dist(a.p,p)<4.2&&!a.sawHit){a.sawHit=true;fail(g,'被移動飛輪命中',a)}}}
  g.hazards=g.hazards.filter(h=>h.end>g.t);
  if(g.t>=stages[g.current]){if(g.phase==='full'&&g.phaseIndex<3){g.phaseIndex++;setup(g)}else{g.done=true;g.passed=!g.failed;note(g,g.passed?'練習完成':'練習完成，有失誤',!g.passed)}}
}
export function duration(g){return stages[g.current]}

// Visual-only wheel positions. The two native outer-edge cues overhead are
// visible at the existing lock event, then move on the unchanged collision
// schedule. Prediction lanes are teaching/demo overlays, not game cues.
export function sawVisuals(g){
  if(!g.special?.saws)return [];
  const f=Math.min(1,Math.max(0,(g.t-g.special.start)/(g.special.end-g.special.start)));
  return g.special.saws.map(s=>({p:add(s.a,unit(s.a,s.b),dist(s.a,s.b)*f),prediction:g.mode==='challenge'?null:s}));
}

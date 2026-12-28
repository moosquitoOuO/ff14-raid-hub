/* Original practice scenarios derived from MMW author guides, actual action order and observed geometry.
 * No full raid clear is implied: each entry is an independently identified movement packet. */
export const roles=['MT','ST','H1','H2','D1','D2','D3','D4'];
const TN=roles.slice(0,4),DPS=roles.slice(4),LP1=['MT','H1','D1','D3'],LP2=['ST','H2','D2','D4'];
const TAU=2*Math.PI;
const point=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];
const add=(p,q)=>[p[0]+q[0],p[1]+q[1]];
const map=(fn)=>Object.fromEntries(roles.map((r,i)=>[r,fn(r,i)]));
const rnd=seed=>{let s=2166136261;for(const c of String(seed))s=Math.imul(s^c.charCodeAt(0),16777619);return n=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)%n}};
const shuffle=(a,r)=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=r(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const rotate=(p,a)=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a)];
const clock=(radius,base=0)=>map((r)=>point(radius,base+({MT: -90,ST:90,H1:180,H2:0,D1:-135,D2:-45,D3:135,D4:45})[r]*Math.PI/180));
const cluster=(p,rs)=>Object.fromEntries(rs.map((r,i)=>[r,add(p,point(.9,TAU*i/rs.length))]));
const mk=(a)=>['A','B','C','D','1','2','3','4'].map((m,i)=>[m,...a[i]]);
const marks={
 m9:mk([[0,-7],[7,0],[0,7],[-7,0],[-5,-5],[5,-5],[5,5],[-5,5]]),
 m10:mk([[-.124,-12.909],[12.856,-.067],[.063,12.974],[-12.643,.129],[-12.58,-12.865],[12.643,-13.188],[12.526,12.907],[-12.647,12.888]]),
 m11:mk([[-.016,-9.939],[10.015,.094],[.07,10.058],[-9.979,-.094],[-16.048,-11.208],[16.251,-11.28],[16.214,11.432],[-16.36,11.358]]),
 m12a:mk([[-.009,-8.901],[3.49,-6.998],[.026,10.717],[-3.594,-7.046],[-9.522,-6.305],[9.676,-6.227],[9.712,9.786],[-9.737,9.816]]),
 m12b:mk([[0,-11],[13.65,.007],[0,11],[-11,0],[8,-8],[8,8],[-8,8],[-8,-8]])
};
const prop=(kind,p,label,more={})=>({kind,x:p[0],y:p[1],label,...more});
const circle=(p,r,more={})=>({kind:'circle',x:p[0],y:p[1],r,...more});
const cone=(p,a,arc,r=60)=>({kind:'cone',x:p[0],y:p[1],a,arc,r});
const rect=(p,a,w,h)=>({kind:'rect',x:p[0],y:p[1],a,w,h});
const stack=(rs,center,r=6,target)=>({kind:'stack',roles:rs,center,r,target});
const phase=(id,title,brief,waymarks,start,steps,arena={})=>({id,title,brief,waymarks,start,checkpoints:[{index:0,name:title}],steps:steps.map(s=>({arenaShape:'square',arenaRadius:20,allowOutsideCueProps:true,...arena,...s}))});
const lesson=(body,why)=>({body,why});

// M9: MMW source says position is relative to boss's offset, not a fixed half.
// Timeline B377/B378 separation 3s; no pre-drawn danger in challenge.
function m9half(r){
 const side=r(2)?1:-1,a=side>0?0:Math.PI;
 const first=cluster([side*6,0],roles),second=cluster([-side*6,0],roles);
 const start=cluster([0,5],roles);
 return phase('m9-half','Half Moon','半場刀：觀察本體偏向，判定後對穿。',marks.m9,start,[
 {name:'Half Moon 1',sec:5,targets:first,boss:[side*5,0],bossHeading:a,props:[prop('boss',[side*5,0],'Vamp Fatale')],hazards:[rect([-side*10,0],0,20,40)],lesson:lesson('先找王在哪一半！王靠近的這一側是第一下安全區。大家往那側集中。','第一刀由另一半打過來，不用等地板出範圍。'),advisory:5},
 {name:'Half Moon 2',sec:3,targets:second,boss:[-side*5,0],bossHeading:a+Math.PI,hazards:[rect([side*10,0],0,20,40)],lesson:lesson('第一刀過去了！立刻穿到另一半。','第二刀正好補上上一輪的安全半場。'),advisory:5}
 ]);
}
// M9 cages: sample pattern visually documented by MMW (A/B/4/D), rotated.
 // Do not generate all permutations: author explicitly leaves full spawn set unconfirmed.
function m9cage(r){
 const steps=[];const center=[0,0],start=cluster(center,roles);
 let last;
 for(let wave=0;wave<2;wave++){
  const active=wave===0?LP1:LP2,idle=wave===0?LP2:LP1;
  const shift=r(8),towerIndexes=[0,2,5,6].map(x=>(x+shift)%8).sort((a,b)=>a-b);
  const ta=i=>-Math.PI/2+i*Math.PI/4;
  const towerPositions=towerIndexes.map(i=>point(12,ta(i)));
  const assigned=Object.fromEntries(active.map((k,i)=>[k,towerPositions[i]]));
  const empty=Array.from({length:8},(_,i)=>i).filter(i=>!towerIndexes.includes(i));
  const gap=empty.find(i=>empty.includes((i+1)%8));
  const tankAngle=ta(gap+.5);
  // Gaps other than the two adjacent blank marks; H to left as viewed facing outward.
  const other=empty.filter(i=>i!==gap&&i!==(gap+1)%8).sort((a,b)=>((a-gap+8)%8)-((b-gap+8)%8));
  const healAngle=ta(other[1]),dpsAngle=ta(other[0]);
  const tank=idle[0],heal=idle[1],ds=idle.slice(2);
  const towerProps=towerPositions.map(p=>prop('tower',p,'Tower',{r:4}));
  const cageProps=towerPositions.map(p=>prop('cage',p,'Cage',{r:4}));
  const towerTargets={...assigned,...cluster(center,idle)};
  const idleSpread={...assigned,[tank]:point(7,tankAngle),[heal]:point(7,healAngle),[ds[0]]:point(6.4,dpsAngle),[ds[1]]:point(7.6,dpsAngle)};
  const idleStack={...assigned,...cluster(point(6,tankAngle),idle)};
  steps.push({name:'Bloody Bondage '+(wave+1),sec:wave?7:5.6,targets:towerTargets,boss:center,props:towerProps,checks:active.map((k,i)=>({kind:'tower',center:towerPositions[i],r:4,roles:[k],poison:true})),lesson:lesson('這一輪由 '+active.join('、')+' 踩塔。從 A 的方向起順時針數現有的塔，坦、補、兩位輸出依序進去；沒有輪到的人在中間等。','每座塔只能有一個人；踩塔會獲得易傷，下一輪換另一組。'),advisory:3});
  const spreadFirst=r(2)===1;
  for(let n=0;n<2;n++){
   const spread=n===0?spreadFirst:!spreadFirst;
   const dTarget=ds[r(2)],checks=spread?[
    {kind:'coneGroup',target:tank,roles:[tank],origin:center,arc:100*Math.PI/180},
    {kind:'coneGroup',target:heal,roles:[heal],origin:center,arc:Math.PI/4},
    {kind:'coneGroup',target:dTarget,roles:ds,origin:center,arc:Math.PI/4}
   ]:[{kind:'coneGroup',target:idle[r(4)],roles:idle,origin:center,arc:100*Math.PI/180}];
   steps.push({name:spread?'Ultrasonic Spread':'Ultrasonic Amp',sec:n===0?7.9:7.1,targets:spread?idleSpread:idleStack,boss:center,props:cageProps,frozenRoles:active,status:Object.fromEntries(active.map(k=>[k,'Caged'])),checks,lesson:lesson(spread?'沒有被關的人，找兩個相鄰沒有籠的標點，中間就是新十二點！坦去最大的空隙，補去左小空隙，輸出去右小空隙。被關的人原地輸出。':'這次沒有被關的人到最大空隙集合分攤；被關的人不要提前出來！','扇形是朝沒有牢籠的人引導，利用籠與籠的空隙才不會打到被關隊友。'),advisory:3});
  }
 }
 return phase('m9-cage','Hell in a Cell','兩輪踩塔、牢籠內固定及閒人分散分攤。僅收錄 MMW 示範塔形旋轉，牢籠輸出抽象為固定時間。',marks.m9,start,steps,{arenaShape:'circle'});
}
// Saws: known stage geometry from Dead Wake arena shrinking by 10 yalms.
// Four moving saw lanes; two illuminated lanes then complementary two.
// A/B line and north/south cleaves are isolated as the live positional packet.
// Arena shrink is enacted as lethal floor at the impact, not silently removed beforehand.
function m9saws(r){
 const cols=[-7.5,-2.5,2.5,7.5],steps=[];
 const patterns=[[0,2],[0,3],[1,3],[1,2]];
 for(let wave=0;wave<3;wave++){
  const minY=-20+wave*10,newMin=minY+10,centerY=(minY+20)/2,half=(20-minY)/2,newCenter=(newMin+20)/2;
  const side=r(2)?1:-1,first=patterns[r(patterns.length)];
  const p=cluster([0,newMin+Math.min(3,(20-newMin)/2)],roles);
  steps.push({name:'Dead Wake '+(wave+1),sec:5,targets:p,boss:[0,minY],arenaCenter:[0,centerY],arenaHalfWidth:10,arenaHalfHeight:half,props:[prop('object',[0,minY],'Coffinmaker',{r:3})],hazards:[rect([0,minY+5],0,20,10)],lesson:lesson('電鋸要向南推進一格了！先離開現在的北側十米區域。','北側地板會被電鋸切掉，踩在機械底下會死亡。'),advisory:6});
  const h=(20-newMin)/2;
  for(let round=0;round<2;round++){
   const lit=round===0?first:[0,1,2,3].filter(i=>!first.includes(i));
   const safeSide=side*(round===0?1:-1);
   const safe=[0,1,2,3].filter(i=>!lit.includes(i)&&(wave!==2||Math.sign(cols[i])===safeSide)).sort((l,q)=>Math.abs(cols[l])-Math.abs(cols[q]))[0];
   const p=[cols[safe],newCenter+(wave===2?0:safeSide*h/2)];
   const props=cols.map((x,i)=>prop('object',[x,newMin],'Saw',{r:1.6,color:lit.includes(i)?'#ffd66b':'#aab0ba'}));
   const hazards=lit.map(i=>rect([cols[i],newCenter],0,5,h*2));
   hazards.push(wave===2?rect([-safeSide*5,newCenter],0,10,2*h):rect([0,newCenter-safeSide*h/2],0,20,h));
   steps.push({name:'Half Moon / Coffinfiller '+(wave+1)+'.'+(round+1),sec:round===0?7.2:3,targets:cluster(p,roles),boss:wave===2?[safeSide*5,newCenter]:[0,newCenter+safeSide*h/2],props,hazards,arenaCenter:[0,newCenter],arenaHalfWidth:10,arenaHalfHeight:h,lesson:lesson('看發光的鋸片與王在哪半場！同時避開亮起的直線與王不在的那半邊。第二次判定會切換。','兩種攻擊一起判定，只有王所在半場還沒被亮鋸覆蓋的格子安全。'),advisory:3});
  }
 }
 return phase('m9-saws','Coffinmaker','電鋸縮場：三次向南推進，兩組鋸道與半場刀。鋸片位置依場地縮小演算；DPS check 未模擬。',marks.m9,cluster([0,0],roles),steps,{arenaHalfWidth:10,arenaHalfHeight:20});
}
// Aetherletting: source shows cardinal/diagonal initial visible cones, rotating
// subsequent cone sets, marked TN+D pair drop spread; four lingering cross AoEs.
// Practice first four drops / future cross avoidance, without pretending this is full raid.
function m9aether(r){
 const a=r(2)*Math.PI/4,spin=r(2)?1:-1;
 const marked=[shuffle(TN,r),shuffle(DPS,r)];
 const steps=[],base=map(k=>({MT:-112.5,ST:-67.5,H1:157.5,H2:22.5,D1:112.5,D2:67.5,D3:-157.5,D4:-22.5})[k]*Math.PI/180);
 const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
 let old=map(k=>point(18,base[k]));
 for(let i=0;i<=4;i++){
   const ca=a+spin*i*Math.PI/4,coneAngles=i<4?[ca,ca+Math.PI]:[];
   const rs=i===0?[]:[marked[0][i-1],marked[1][i-1]];
   const next=i===4?[]:[marked[0][i],marked[1][i]];
   const targets=map(k=>{
    let v=base[k];
    for(const d of coneAngles)if(Math.abs(wrap(v-d))<24*Math.PI/180)v=d+(wrap(v-d)>0?1:-1)*25*Math.PI/180;
    return point(18,v);
   });
   const c=coneAngles.map(x=>({...cone([0,0],x,Math.PI/4),show:true}));
   steps.push({name:'Aetherletting '+(i+1),sec:i===0?6.3:2,targets,boss:[0,0],status:Object.fromEntries([...rs,...next].map(k=>[k,'Marked'])),hazards:c,checks:rs.length?[{kind:'spread',roles:rs,r:6}]:[],after:(pos,mem)=>{if(rs.length)mem.dropped.push(rs.map(k=>[...pos[k]]));},lesson:lesson(i===0?'先依 MMW 外圈八方站開，注意第一對相反扇形！看到亮起的範圍就往側邊微調。':'亮扇正在轉動！只需要在自己外圈扇邊左右微調。這輪有點名的人保持外圈，不要向中間跑。','分散會在腳下留下十字範圍。外圈斜角能讓中心在稍後的十字爆炸時安全。'),advisory:3});
   old=targets;
 }
 for(let i=0;i<4;i++){
  steps.push({name:'Aetherletting · Cross '+(i+1),sec:i===0?8.4:2,targets:cluster([0,0],roles),boss:[0,0],propsAt:(mem)=>mem.dropped.slice(i).flatMap(ps=>ps.flatMap(p=>[prop('rect',p,'',{w:80,h:10,a:0,color:'#9c6fc1'}),prop('rect',p,'',{w:80,h:10,a:Math.PI/2,color:'#9c6fc1'})])),checks:[{kind:'custom',resolve:(pos,mem,fail,flash)=>{for(const p of mem.dropped[i]||[]){for(const h of [rect(p,0,80,10),rect(p,Math.PI/2,80,10)]){flash.push(h);for(const k of roles){const c=Math.cos(h.a),s=Math.sin(h.a),dx=pos[k][0]-h.x,dy=pos[k][1]-h.y;if(Math.abs(dx*c+dy*s)<=40&&Math.abs(-dx*s+dy*c)<=5)fail(k,'被延遲十字命中');}}}}}],lesson:lesson('點名都放完了，回場中集合。','在斜向外圈正確放點名才可保留場中的安全區。'),advisory:5});
 }
 return phase('m9-aether','Aetherletting','連續可見扇形與點名引導、延遲十字留圈；外圈按 MMW 八方圖，旋轉方向與標記次序隨種子改變。',marks.m9,cluster([0,0],roles),steps,{arenaShape:'circle'});
}
// M9 P3 isolated first Flail/Doornail wave; MMW diagram 002 example.
// Arena width 20, height 40. BossMod Saws2.cs observed first outward sweeps;
// cast start/impacts from r9s.txt; exact tower/black circle position sampled,
// not measured from a raw matched pull. End before the vertical saw turns.
function m9deadly(r){
 const steps=[],start=cluster([0,0],roles),north=[5,-14],south=[5,14],black=[-5,0];
 const stage={...cluster([1.5,0],['H1','H2','D3','D4']),MT:[0,-14],ST:[0,14],D1:[1,-14.8],D2:[1,14.8]};
 const targets={...stage,MT:[3.8,-14],ST:[3.8,14],D1:[1,-14.8],D2:[1,14.8]};
 // The observed saw events are directional rectangles: 10×5 lateral,
 // 5×5 vertical. Origin offsets and action cadence are from Saws2.cs;
 // initial activation is relative to the transition (observer timing).
 const pulses=[];
 for(let i=0;i<12;i++){
  let x=-18+i*35.16/11,t=4.2+i*1.125;
  pulses.push({t,p:[x,-10],a:0,l:10},{t,p:[-x,10],a:Math.PI,l:10});
 }
 for(let i=0;i<14;i++){
  let y=-20+i*3.07,t=1.1*(i+1);
  pulses.push({t,p:[7.5,y],a:Math.PI/2,l:5},{t,p:[-7.5,-y],a:-Math.PI/2,l:5});
 }
 const sawRect=q=>rect(add(q.p,point(q.l/2,q.a)),q.a,q.l,5);
 const hit=(h,p)=>{const d=[p[0]-h.x,p[1]-h.y],v=rotate(d,-h.a);return Math.abs(v[0])<=h.w/2&&Math.abs(v[1])<=h.h/2};
 const sawsAt=t=>[0,Math.PI,Math.PI/2,-Math.PI/2].flatMap(a=>{
   const seq=pulses.filter(q=>q.a===a),next=seq.find(q=>q.t>=t),last=seq.filter(q=>q.t<=t).at(-1);
   if(!next&&!last)return [];
   const p=last&&next&&last!==next?add(last.p,[(next.p[0]-last.p[0])*(t-last.t)/(next.t-last.t),(next.p[1]-last.p[1])*(t-last.t)/(next.t-last.t)]):(next||last).p;
   // Native moving saw models; only just-resolved collision rectangles flash.
   const lastPulse=last&&t-last.t<.18?[{...sawRect(last),color:'#e8535370',label:''}]:[];
   return [...lastPulse,prop('saw',p,'Saw',{r:2.1,color:'#d27c63',spinAngle:t*9})];
 });
 const propsAt=t=>[
   ...sawsAt(t),
   ...(t>=5.2&&t<12.2?[prop('tower',north,'Tower',{r:3}),prop('tower',south,'Tower',{r:3})]:[]),
   ...(t>=12.2?[prop('object',north,'Fatal Flail',{r:1.5}),prop('object',south,'Fatal Flail',{r:1.5})]:[]),
   ...(t>=6.2&&t<13.2?[prop('circle',black,'',{r:3,color:'#251a2c'})]:[]),
   ...(t>=13.2?[prop('circle',black,'',{r:3+(t-13.2)/2,color:'#ad3c9a'}),prop('object',black,'Deadly Doornail',{r:1.5})]:[])
 ];
 const packet=(name,begin,end,targets,body,why,checks=[])=>({
  name,sec:end-begin,targets,boss:[0,0],hideBoss:true,propsAt:(m,s,t)=>propsAt(begin+t),
  update:(p,m,t,dt)=>{
   const now=begin+t,prior=now-dt;
   const active=pulses.filter(q=>q.t>prior+1e-6&&q.t<=now+1e-6);
   for(const k of roles){
    if(active.some(q=>hit(sawRect(q),p[k]))&&!m.tickFailures.some(e=>e.who===k&&e.msg==='被移動電鋸命中'))m.tickFailures.push({who:k,msg:'被移動電鋸命中'});
    if(now>=13.2&&Math.hypot(p[k][0]-black[0],p[k][1]-black[1])<=3+(now-13.2)/2&&!m.tickFailures.some(e=>e.who===k&&e.msg==='踏入擴大的電杖地面'))m.tickFailures.push({who:k,msg:'踏入擴大的電杖地面'});
   }
  },checks,lesson:lesson(body,why)
 });
 steps.push(packet('Gravegrazer',0,5.2,stage,'先看場地！MT 和 D1 去 A 側，ST 和 D2 去 C 側，遠程留中央。留意兩側正在移動的鋸。','外側電鋸按觀察事件移動；穿過橫向鋸道時要避開鋸片。'));
 steps.push(packet('Plummet',5.2,12.2,targets,'看到兩個死刑塔了！MT 去北塔，ST 去南塔，D1 和 D2 留在各自坦旁但別踩進塔。','每個半徑三米的塔只容許一名坦承受；其他人進塔也算失誤。', [{kind:'tower',center:north,r:3,roles:['MT']},{kind:'tower',center:south,r:3,roles:['ST']}]));
 steps.push(packet('Electrocution',12.2,13.2,targets,'踩完塔，坦留原地，D1 打北刺球，D2 打南刺球。遠程注意黑圈落下。','黑圈落地半徑三米；不要站在圈內。此段僅練習站位，不模擬輸出。',[{kind:'custom',resolve:(p,m,fail,flash)=>{flash.push(circle(black,3));for(const k of roles)if(Math.hypot(p[k][0]-black[0],p[k][1]-black[1])<=3)fail(k,'被電杖落地命中');}}]));
 steps.push(packet('Deadly Doornail',13.2,16.2,targets,'看看地面！電杖還在，紫色地面會慢慢擴大。H1、H2、D3、D4 優先打電杖，其他人照原分工。','未擊殺的電杖地面持續擴大；此練習保留該地面三秒，不模擬實際擊殺時間。'));
 return phase('m9-deadly','Deadly weapons','凶器第一輪樣本：實際移動鋸判定、雙坦塔、電杖落地與擴大地面。塔及黑圈位置為示意樣本；第二三輪、輸出及回復未模擬。',marks.m9,start,steps,{arenaHalfWidth:10,arenaHalfHeight:20});
}

// M10: eight protean cones and repeat/offset. Role clock diagram is boss-relative.
// Double-dip repeats the first angles; reverse(?) swaps angles by 22.5 degrees.
// We deliberately train both first and subsequent hits only, with the native cast name.
function m10protean(r){
 const a=r(4)*Math.PI/2,offset=r(2)===1;
 const first=map(k=>point(11,a+({MT:-90,ST:90,H1:180,H2:0,D3:-135,D4:-45,D1:135,D2:45})[k]*Math.PI/180)),second=map(k=>rotate(first[k],Math.PI/8));
 const angles=roles.map(k=>Math.atan2(first[k][1],first[k][0]));
 return phase('m10-water','Water proteans','深藍：第一次面基八方引導，再讀技能名走到扇形間隙。',marks.m10,cluster([0,3],roles),[
 {name:offset?'Reverse Alley-oop':'Alley-oop Double-dip',sec:5,targets:first,boss:[0,0],bossHeading:a-Math.PI/2,checks:[{kind:'coneSpread',arc:Math.PI/6}],after:(p,m)=>{m.data.cones=roles.map(k=>Math.atan2(p[k][1],p[k][0]));},lesson:lesson('看王的正面，再找你的八方站位！和其他人隔開一整個八分之一圓。','第一輪每個人都會向自己的方向引導窄扇，重疊就會害到隊友。'),advisory:4},
 {name:offset?'Reverse Alley-oop · 2':'Alley-oop Double-dip · 2',sec:2.6,targets:offset?first:second,boss:[0,0],bossHeading:a-Math.PI/2,checks:[{kind:'custom',resolve:(p,m,fail,flash)=>{for(const angle of m.data.cones||angles){for(const shift of offset?[-Math.PI/8,Math.PI/8]:[0]){const h=cone([0,0],angle+shift,offset?Math.PI/12:Math.PI/6);flash.push(h);for(const k of roles){const q=Math.atan2(p[k][1],p[k][0]);if(Math.abs(Math.atan2(Math.sin(q-h.a),Math.cos(q-h.a)))<=h.arc/2)fail(k,'第二輪水扇命中');}}}}}],lesson:lesson(offset?'下一輪會打兩個舊扇形的中間！先留在原本引導的方向。':'下一輪會重複先前扇形！現在往旁邊的空隙移動半格。','第二輪不會重新點名，而是依第一次方向重播或交錯。'),advisory:3}
 ]);
}
// M10 red tether charges. Exact source example parks the four numbered baits
// alternating left / right along the source-facing north strip. This packet
// is independent of later 330-degree / triple shared pools.
function m10fire(r){
 const a=r(4)*Math.PI/2,rot=p=>rotate(p,a);
 const startBoss=rot([0,-18]),marked=shuffle(roles,r).slice(0,4);
 const spots=[[-18,-18],[2,-18],[-18,-12],[2,-12]].map(rot);
 const idle=cluster(rot([0,6]),roles);
 const steps=spots.map((target,i)=>{
  const from=i===0?startBoss:spots[i-1],actor=marked[i];
  const targets={...idle,[actor]:target};
  // The following bait can stage near its own start safely below the active line.
  if(i<3)targets[marked[i+1]]=rot([i%2===0?2:-18,-5]);
  return {name:'Flame Floater '+(i+1),sec:i===0?9.6:[3.2,3.3,3.1][i-1],targets,boss:from,bossHeading:Math.atan2(target[1]-from[1],target[0]-from[0]),status:Object.fromEntries(marked.slice(i).map((k,j)=>[k,'Tether '+(i+j+1)])),linksAt:(m,s,t,p)=>marked.slice(i).map((k,j)=>{const prev=j===0?(m.data.fireOrigin||from):p[marked[i+j-1]];const d=Math.hypot(p[k][0]-prev[0],p[k][1]-prev[1]);return [prev,k,d>=16?'#d4d5d4':'#eb5f52'];}),propsAt:(m)=>m.dropped.map(h=>prop('rect',[h.x,h.y],'',{a:h.a,w:h.w,h:h.h,color:'#7f3029'})),checks:[{kind:'custom',resolve:(p,m,fail,flash)=>{const origin=m.data.fireOrigin||from,dist=Math.hypot(p[actor][0]-origin[0],p[actor][1]-origin[1]);if(dist<16)fail(actor,'連線未拉開十六米');const heading=Math.atan2(p[actor][1]-origin[1],p[actor][0]-origin[0]),h=rect(add(origin,point(30,heading)),heading,60,8);flash.push(h);for(const k of roles){if(k===actor)continue;const dx=p[k][0]-h.x,dy=p[k][1]-h.y,c=Math.cos(h.a),s=Math.sin(h.a);if(Math.abs(dx*c+dy*s)<=30&&Math.abs(-dx*s+dy*c)<=4)fail(k,'被衝鋒直線命中');}m.data.fireOrigin=[...p[actor]];m.dropped.push(h);}}],lesson:lesson('看你身上的連線號碼！'+actor+' 是這一輪。第一、三號往王基準左邊，第二、四號往右。不是這一輪的人先讓出衝鋒線。','王會依照四條連線逐步衝過去，連線至少拉開十六米，衝過的地方會留下火焰。'),advisory:4};
 });
 return phase('m10-fire','Flame Floater','熾紅四連衝鋒：隨機四人連線，奇數左偶數右。只演算衝鋒、實際連線長度與留火，不含後面的火扇與分攤。',marks.m10,cluster([0,0],roles),steps);
}
// M10 Deep Blue: line width 15 + forward directional knockback 10, then 2.5s stacks/spreads.
// MMW post-knockback positions relative to wave: D3/4 northmost, T, D1/2, H southmost.
function m10wave(r){
 const a=r(4)*Math.PI/2,stackMode=r(2)===1,source=rotate([0,-20],a),rot=p=>rotate(p,a);
 const pre=map(k=>{
  const left=LP1.includes(k),group=left?LP1:LP2;
  if(stackMode){const q=cluster([left?-12:12,-10],group)[k];return rot(q)}
  const y=({D3:-8.5,D4:-8.5,MT:-2,ST:-2,D1:4.5,D2:4.5,H1:11,H2:11})[k];
  return rot([left?-11:11,y-10])
 });
 const post=map(k=>add(pre[k],rot([0,10])));
 const orbs=Array.from({length:stackMode?2:8},(_,i)=>prop('orb',rot([stackMode?-3+i*6:-7+i*2,-19]),stackMode?'Large orb':'Small orb',{r:stackMode?1.8:.8,color:'#6ae1f4'}));
 const h=rect([0,0],a+Math.PI/2,50,15);
 const tank=rot([-16,15]),farthest={...cluster(rot([0,-3]),roles.filter(k=>k!=='MT')),MT:tank};
 return phase('m10-wave','Sickest Take-off / Sick Swell','深藍衝浪：直線衝鋒、實際十米擊退、隨機二球分攤或八球分散，接最遠坦克死刑。',marks.m10,cluster([0,0],roles),[
 {name:'Sickest Take-off / Sick Swell',sec:9,targets:pre,boss:source,bossHeading:a+Math.PI/2,props:orbs,action:{label:'Arm’s Length / Surecast',roles},hazards:[h],checks:[{kind:'custom',resolve:(p,m,fail)=>{for(const k of roles){if(!m.action[k]){const q=add(p[k],rot([0,10]));if(Math.abs(q[0])>20||Math.abs(q[1])>20)fail(k,'被擊退出場外');p[k]=q.map(x=>Math.max(-19.8,Math.min(19.8,x)));}}}}],lesson:lesson('看深藍去了哪一邊！那就是新的十二點。避開王前方的直線，MT 組在左，ST 組在右。兩顆大球是分攤，八顆小球是分散。','衝鋒後會沿著巨浪方向擊退十米；預先往擊退來源靠十米，或者在正確的落點開防擊退。'),advisory:3},
 {name:stackMode?'Awesome Slab':'Awesome Splash',sec:2.5,targets:post,boss:rot([0,0]),props:orbs,checks:stackMode?[stack(LP1,post.H1,6,'H1'),stack(LP2,post.H2,6,'H2')]:[{kind:'spread',r:5}],lesson:lesson(stackMode?'擊退後立刻和同組四人集合。左組和右組各自分攤。':'擊退後每人沿同側排開！由巨浪方向起，遠程輸出、坦、近戰、補師。','球預告的機制在擊退後才判定；分散圈不可相碰，分攤不可混組。'),advisory:3},
 {name:'Deep Impact',sec:8,targets:farthest,boss:rot([0,0]),checks:[{kind:'farthest',roles:['MT'],origin:rot([0,0]),r:6}],lesson:lesson('接下來是最遠死刑，只有 MT 拉開與王的距離；其他人靠王。','死刑以最遠的人為目標，範圍會把旁人一起炸到；本段只判定目標與範圍，未演算這一招的擊退。'),advisory:5}
 ]);
}
// Insane Air 1. Exact source mechanic icons: high=TB, middle=stack, low=spread.
// Each boss has one TB, one group line-cone stack and two four-cone spreads,
// with 7.3s between the four packet impacts. The first source is N/S
// (the preceding NW/SE positions are staging), then NE/SW, E/W, final center/corner.
function m10air(r){
 const blueTypes=shuffle(['TB','Stack','Spread','Spread'],r);
 const redTypes=shuffle(['TB','Stack','Spread','Spread'],r);
 const blueCorner=r(2)===1;
 const bluePos=[[0,-13],[13,-13],[13,0],blueCorner?[13,13]:[0,0]];
 const redPos=[[0,13],[-13,13],[-13,0],blueCorner?[0,0]:[-13,-13]];
 const icon={TB:'↑',Stack:'—',Spread:'↓'},col={red:'#da6c45',blue:'#54c9eb'};
 function plan(p,other,g,type){
  const toward=Math.atan2(-p[1],-p[0]);
  const a=Math.hypot(...p)>1?toward:Math.atan2(p[1]-other[1],p[0]-other[0])+Math.PI;
  const outward=a+Math.PI;
  // Group is fixed MMW TH left, D right while facing center. Tank and melee
  // take outer half, healer/ranged take the inner diagonal away from the other boss.
  if(type==='Spread')return Object.fromEntries(g.map((k,i)=>[k,add(p,point(4.4,a+([-135,-60,135,60][i])*Math.PI/180))]));
  if(type==='Stack')return cluster(add(p,point(Math.hypot(...p)>1?4.3:6,outward)),g);
  const tank=add(p,point(4,outward)),others=add(p,point(9,a));
  return {...cluster(others,g.slice(1)),[g[0]]:tank};
 }
 function resolve(origin,g,type,p,m,fail,flash){
  const nearest=[...roles].sort((a,b)=>Math.hypot(p[a][0]-origin[0],p[a][1]-origin[1])-Math.hypot(p[b][0]-origin[0],p[b][1]-origin[1]));
  const rs=type==='Spread'?nearest.slice(0,4):nearest.slice(0,1);
  if(type==='TB'){
   if(rs[0]!==g[0])fail(rs[0],'最近死刑引導錯誤');
   const h=circle(p[rs[0]],6);flash.push(h);for(const k of roles)if(k!==rs[0]&&Math.hypot(p[k][0]-h.x,p[k][1]-h.y)<=6)fail(k,'死刑波及');
  }else{
   if(type==='Spread')for(const k of rs)if(!g.includes(k))fail(k,'引導到另一組');
   for(const k of rs){
    const h=cone(origin,Math.atan2(p[k][1]-origin[1],p[k][0]-origin[0]),Math.PI/4);
    flash.push(h);
    const got=roles.filter(q=>Math.abs(Math.atan2(Math.sin(Math.atan2(p[q][1]-origin[1],p[q][0]-origin[0])-h.a),Math.cos(Math.atan2(p[q][1]-origin[1],p[q][0]-origin[0])-h.a)))<=h.arc/2);
    if(type==='Stack'){if(g.some(q=>!got.includes(q))||got.some(q=>!g.includes(q)))for(const q of [...new Set([...g,...got])])fail(q,'四人扇形分攤錯誤');}
    else for(const q of got)if(q!==k)fail(q,'扇形散開重疊');
   }
  }
 }
 const steps=bluePos.map((blue,i)=>{
  const red=redPos[i],bt=blueTypes[i],rt=redTypes[i];
  const targets={...plan(red,blue,LP1,rt),...plan(blue,red,LP2,bt)};
  const props=[prop('clone',red,'Red Hot',{r:2.3,color:col.red}),prop('clone',blue,'Deep Blue',{r:2.3,color:col.blue}),prop('object',add(red,[0,-2.7]),icon[rt],{r:1,color:col.red}),prop('object',add(blue,[0,-2.7]),icon[bt],{r:1,color:col.blue})];
  return {name:'Insane Air・同步樣本 '+(i+1),sec:i===0?9.6:7.3,targets,boss:red,hideBoss:true,props,checks:[{kind:'custom',resolve:(p,m,fail,flash)=>resolve(red,LP1,rt,p,m,fail,flash)},{kind:'custom',resolve:(p,m,fail,flash)=>resolve(blue,LP2,bt,p,m,fail,flash)}],lesson:lesson('跟著你自己那一組的王跑：MT 組熾紅、ST 組深藍。看王旁邊圖示，上是死刑，中是四人分攤，下是四人扇形分散！','兩邊都會選最近的玩家引導攻擊。死刑只有坦靠近；分攤同組靠一起；扇形分散要面向場外互相隔開。'),advisory:3};
 });
 return phase('m10-air','Insane Air・同步樣本','混合雙打四輪同步樣本：各組追同一個王，根據三種原生圖示選擇站位。兩王在本練習同步判定，未重現原場錯開跳躍、NW／SE 起始待機與持續火地板。',marks.m10,cluster([0,0],roles),steps);
}
// M10 jail MMW source diagram: initial fire straight across center; initial
// water from adjacent edge diagonally to the opposite lower edge, then parallel.
// All later pairs alternate direction on the two parallel lanes. 6 pairs.
function m10jail(r){
 const a=r(4)*Math.PI/2,mr=r(2)?1:-1,rot=p=>rotate(p,a);
 const cell=['D1','D2'],outside=roles.filter(k=>!cell.includes(k)),step=[];
 const jailCenter=[0,0],safe=rot([-mr*10,-2]);
 step.push({name:'Deep Aerial',sec:6,targets:{...cluster([0,0],cell),...cluster(rot([-mr*10,0]),outside)},boss:rot([0,-18]),props:[prop('tower',[0,0],'Tower',{r:6})],checks:[{kind:'tower',center:[0,0],r:6,roles:cell}],lesson:lesson('先確認分工！這裡選擇近戰牢，所以 D1、D2 進中央雙人塔，其餘人離開。','雙人塔會囚禁兩個人。牢內需要輸出破牢；外面要讓火線打到牢、水線避開牢。'),advisory:4});
 for(let i=0;i<6;i++){
  const sign=i%2===0?1:-1,redSource=rot([0,-sign*19]),blueSource=i===0?rot([-mr*19,0]):rot([mr*9.5,-sign*16.5]);
  const [red,blue]=shuffle(outside,r).slice(0,2),redTarget=rot([0,sign*19]),blueTarget=rot([mr*9.5,sign*16.5]);
  const rest=outside.filter(k=>k!==red&&k!==blue),p=rot([-mr*12,i===0?-5:0]);
  const targets={...cluster(p,rest),...cluster([0,0],cell),[red]:redTarget,[blue]:blueTarget};
  const props=[prop('cage',[0,0],'Watery Grave',{r:4}),prop('clone',redSource,'Red Hot',{r:2,color:'#da6c45'}),prop('clone',blueSource,'Deep Blue',{r:2,color:'#54c9eb'})];
  step.push({name:'Xtreme Wave '+(i+1),sec:i===0?10.9:6.3,targets,boss:redSource,hideBoss:true,props,frozenRoles:cell,status:{...Object.fromEntries(cell.map(k=>[k,'Watery Grave'])),[red]:'Fire tether',[blue]:'Water tether'},links:[[redSource,red,'#ff7951'],[blueSource,blue,'#72d9ff']],checks:[{kind:'custom',resolve:(p,m,fail,flash)=>{
   const create=(source,k)=>{const a=Math.atan2(p[k][1]-source[1],p[k][0]-source[0]);return rect(add(source,point(30,a)),a,60,8)};
   const redLine=create(redSource,red),blueLine=create(blueSource,blue);
   const inside=(h,p,extra=0)=>{const dx=p[0]-h.x,dy=p[1]-h.y,c=Math.cos(h.a),s=Math.sin(h.a);return Math.abs(dx*c+dy*s)<=30+extra&&Math.abs(-dx*s+dy*c)<=4+extra};
   flash.push(redLine,blueLine);
   if(Math.hypot(...p[red].map((v,j)=>v-redSource[j]))<28)fail(red,'火線距離不足');
   if(Math.hypot(...p[blue].map((v,j)=>v-blueSource[j]))<28)fail(blue,'水線距離不足');
   if(!inside(redLine,[0,0],4))fail(red,'火線沒有穿過水牢');
   if(inside(blueLine,[0,0],4))fail(blue,'水線穿到水牢');
   for(const k of rest)if(inside(redLine,p[k])||inside(blueLine,p[k]))fail(k,'被衝鋒直線命中');
   // Intersection of the live lines, where water plus fire forms a delayed burst.
   const u=point(1,redLine.a),v=point(1,blueLine.a),det=u[0]*v[1]-u[1]*v[0],w=[blueSource[0]-redSource[0],blueSource[1]-redSource[1]];
   m.data.steam=null;
   if(Math.abs(det)>1e-6){const ta=(w[0]*v[1]-w[1]*v[0])/det,tb=(w[0]*u[1]-w[1]*u[0])/det;if(ta>=0&&tb>=0&&ta<=60&&tb<=60){const q=add(redSource,point(ta,redLine.a));if(Math.hypot(...q)<20)m.data.steam=q;}}
  }}],lesson:lesson('看看你身上的拉線！火線 '+red+' 要直穿中央水牢，水線 '+blue+' 橫向與火線分開。'+(i===0?'第一輪水王在側面，所以水線走斜下方；之後兩條線平行。':'這一輪從另一側往回拉，維持兩條平行線。'),'火打中水牢有利破牢；水打到牢會強化它。兩條線若交叉還會留下蒸汽爆炸，沒被點的人先留在安全側。'),advisory:4});
  const exit={...cluster(safe,outside),...cluster([0,0],cell)};if(i===0){exit[red]=rot([-mr*11,14]);exit[blue]=rot([mr*16,9]);}
  step.push({name:'Scathing Steam '+(i+1),sec:2.1,targets:exit,boss:redSource,hideBoss:true,propsAt:m=>[prop('cage',[0,0],'Watery Grave',{r:4}),...(m.data.steam?[prop('orb',m.data.steam,'Steam',{r:1.2,color:'#60d9e7'})]:[])],status:Object.fromEntries(cell.map(k=>[k,'Watery Grave'])),frozenRoles:cell,checks:[{kind:'custom',resolve:(p,m,fail,flash)=>{if(!m.data.steam)return;const h=circle(m.data.steam,9);flash.push(h);for(const k of outside)if(Math.hypot(p[k][0]-h.x,p[k][1]-h.y)<=9)fail(k,'蒸汽爆炸命中');}}],lesson:lesson('直線判定完了，外面的人回到安全側。看到交叉點留下的水球就離開它。','水火相交留下的球，稍後會爆炸成九米範圍。牢內兩人此時還不能離開。'),advisory:5});
 }
 return phase('m10-jail','Deep Aerial / Xtreme Wave','近戰牢示例：雙人塔、六輪火水拉線與交叉爆炸。距離門檻以觀測模組估算，破牢輸出與回復未模擬；其他牢分工請在招募註明。',marks.m10,cluster([0,8],roles),step,{arenaShape:'circle'});
}
// M10 P4 source image geometry: 8y fire lane centered, outside circles,
// near-side compass and far-side T/melee align at red boss's hitbox ends.
function m10split(r){
 const mirror=r(2)?1:-1,reverse=r(2)===1,blue=[10*mirror,0],red=[0,0];
 const firePos={MT:[-17,-8],ST:[17,-8],H1:[-17,18],H2:[17,18],D1:[-17,8],D2:[17,8],D3:[-17,-18],D4:[17,-18]};
 const local={MT:[-4.8,-2.8],ST:[12.8,-1.8],H1:[-4.8,15],H2:[10,3.6],D1:[-4.8,2.8],D2:[12.8,1.8],D3:[-4.8,-15],D4:[10,-3.6]};
 const partner={MT:'ST',ST:'MT',H1:'H2',H2:'H1',D1:'D2',D2:'D1',D3:'D4',D4:'D3'};
 const first=mirror===1?local:map(k=>[-local[partner[k]][0],local[partner[k]][1]]);
 const angles=roles.map(k=>Math.atan2(first[k][1]-blue[1],first[k][0]-blue[0]));
 const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
 const after=map(k=>{
  const p=first[k],direction=Math.atan2(p[1]-blue[1],p[0]-blue[0]);
  const candidates=Array.from({length:121},(_,i)=>i-60).map(n=>[p[0],p[1]+n*.18]).filter(q=>Math.abs(q[1])<19);
  // For near group also rotate about Blue; far group stays outside the fire lane.
  for(let i=0;i<16;i++)for(const d of [2.9,3.5,5,6.5])candidates.push(add(blue,point(d,direction+i*Math.PI/8)));
  const viable=candidates.filter(q=>Math.abs(q[0])>4.2&&Math.sign(q[0])===Math.sign(p[0])&&Math.abs(q[0])<19&&Math.abs(q[1])<19&&Math.hypot(q[0]-p[0],q[1]-p[1])<13&&
   angles.every(a=>(reverse?[-Math.PI/8,Math.PI/8]:[0]).every(sh=>Math.abs(wrap(Math.atan2(q[1]-blue[1],q[0]-blue[0])-a-sh))>(reverse?Math.PI/24:Math.PI/12)+.01)));
  viable.sort((a,b)=>Math.hypot(p[0]-a[0],p[1]-a[1])-Math.hypot(p[0]-b[0],p[1]-b[1]));
  return viable[0]||p;
 });
 const pairGroups=[['MT','D3'],['ST','D4'],['H1','D1'],['H2','D2']];
 const positions=[[ -8,-18],[8,-18],[-8,18],[8,18]];
 const pairs=Object.assign({},...pairGroups.map((g,i)=>cluster(positions[i],g)));
 const bossProps=[prop('clone',red,'Red Hot',{r:2.2,color:'#ea6e58'}),prop('clone',blue,'Deep Blue',{r:2.2,color:'#7ac7fc'}),prop('rect',[0,0],'',{w:8,h:40,a:0,color:'#ba432e'})];
 const puddles=m=>m.dropped.map(p=>prop('circle',p,'',{r:5,color:'#b75c3a'}));
 const lane=rect([0,0],0,8,40);
 const propsAt=m=>[...bossProps,...puddles(m)];
 const busters=r(2)===1?TN:DPS;
 const steps=[
 {name:'Alley-oop Inferno',sec:9.3,targets:firePos,boss:red,hideBoss:true,props:bossProps,hazards:[lane],checks:[{kind:'spread',r:5}],after:(p,m)=>m.dropped.push(...roles.map(k=>[...p[k]])),lesson:lesson('現在是切場！MT 組永遠西、ST 組永遠東。由北到南沿外側排遠程、坦、近戰、補師。','八個火圈放到最外側，可以保留中間靠近紅王的走位區。'),advisory:3},
 {name:reverse?'Reverse Alley-oop':'Alley-oop Double-dip',sec:5.6,targets:first,boss:red,hideBoss:true,propsAt,hazards:[lane],checks:[{kind:'coneSpread',origin:blue,arc:Math.PI/6}],after:(p,m)=>m.data.splitCones=roles.map(k=>Math.atan2(p[k][1]-blue[1],p[k][0]-blue[0])),lesson:lesson('看深藍在左邊還是右邊！靠深藍那組在王旁排扇，另外一組沿中央火線的內側排開。遠側的坦和近戰要對準紅王目標圈兩端。','八個水扇從深藍實際位置朝向八人；遠側站位需要更準確，避免引導重疊。'),advisory:2},
 {name:reverse?'Reverse Alley-oop · 2':'Alley-oop Double-dip · 2',sec:2.6,targets:after,boss:red,hideBoss:true,propsAt,hazards:[lane],checks:[{kind:'custom',resolve:(p,m,fail,flash)=>{for(const a of m.data.splitCones||angles)for(const sh of reverse?[-Math.PI/8,Math.PI/8]:[0]){const h=cone(blue,a+sh,reverse?Math.PI/12:Math.PI/6);flash.push(h);for(const k of roles)if(Math.abs(wrap(Math.atan2(p[k][1]-blue[1],p[k][0]-blue[0])-h.a))<=h.arc/2)fail(k,'第二輪水扇命中')}}}],lesson:lesson(reverse?'交錯旋水！留意兩個舊扇的夾角，遠側坦和近戰向場地中線移一小步，其他位置依安全空隙調整。':'雙重旋水！第二輪回到先前扇形方向，從各自位置移入空隙。','第二輪以先前的角度產生，不會重新跟著玩家。'),advisory:3},
 {name:'Freaky Pyrotation',sec:4.9,targets:pairs,boss:red,hideBoss:true,propsAt,hazards:[lane],status:Object.fromEntries(busters.map(k=>[k,'Pair stack'])),checks:pairGroups.map((g,i)=>stack(g,positions[i],6,g.find(k=>busters.includes(k)))),lesson:lesson('四個雙人火分攤！各半場北側由坦跟遠程，南側由補跟近戰，同組靠一起。','每個點名需要兩人分攤，不能跨中央火線或串到其他對。'),advisory:3}
 ];
 return phase('m10-split','Split arena','切場：外圈火分散、依水王側鏡像雙重／交錯扇以及四個雙人火分攤。此段未模擬火水反應與最後巨浪，屬分段練習。',marks.m10,cluster([0,8],roles),steps);
}
// Final double Alley-oop and three Pyrotation stacks. Source times 542.1,
// 544.3/544.7, 552.3, 553.4 (farthest buster) and two further stack hits.
function m10finale(r){
 const reverse=r(2)===1;
 const compass=map(k=>point(17,({MT:-90,ST:90,H1:180,H2:0,D3:-135,D4:-45,D1:135,D2:45})[k]*Math.PI/180));
 const spread=map(k=>reverse?compass[k]:rotate(compass[k],-Math.PI/8));
 const rTank=LP1[0],others=roles.filter(k=>k!==rTank),tag=['H1','H2'][r(2)];
 const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
 const initialProps=[prop('clone',[0,0],'Deep Blue',{r:2.1,color:'#6ec3f4'}),prop('clone',[0,1.8],'Red Hot',{r:2.1,color:'#e16b55'})];
 const propsAt=m=>[...initialProps,...m.dropped.map(q=>prop('circle',q.p,'',{r:q.r,color:'#ad4e34'}))];
 const step=[
 {name:reverse?'Reverse Alley-oop':'Alley-oop Double-dip',sec:7.8,targets:compass,boss:[0,0],hideBoss:true,props:initialProps,checks:[{kind:'coneSpread',arc:Math.PI/6}],after:(p,m)=>m.data.finalCones=roles.map(k=>Math.atan2(p[k][1],p[k][0])),lesson:lesson('先用場地八方站到外側，水王朝北，引導第一輪水扇。','最後火分散與第二輪水扇接得很近，所以八人都先離王，不要留在近戰圈內。'),advisory:3},
 {name:'Alley-oop Inferno / water replay',sec:2.6,targets:spread,boss:[0,0],hideBoss:true,props:initialProps,checks:[{kind:'spread',r:5},{kind:'custom',resolve:(p,m,fail,flash)=>{for(const a of m.data.finalCones)for(const sh of reverse?[-Math.PI/8,Math.PI/8]:[0]){const h=cone([0,0],a+sh,reverse?Math.PI/12:Math.PI/6);flash.push(h);for(const k of roles)if(Math.abs(wrap(Math.atan2(p[k][1],p[k][0])-h.a))<=h.arc/2)fail(k,'第二輪水扇命中');}}}],after:(p,m)=>m.dropped.push(...roles.map(k=>({p:[...p[k]],r:5}))),lesson:lesson(reverse?'交錯旋水，留在自己的八方位置放火圈。':'雙重旋水，大家逆時針移半格放火圈！避開原本的水扇。','火圈半徑五米，不能互炸。水扇第二輪用舊方向，不會重新瞄準。'),advisory:3},
 {name:'Pyrotation 1 / Deep Impact',sec:8.7,targets:{...cluster([0,0],others),[rTank]:[0,16.7]},boss:[0,0],hideBoss:true,propsAt,checks:[stack(others,[0,0],6,tag),{kind:'farthest',roles:[rTank],origin:[0,0],r:6}],after:(p,m)=>m.dropped.push({p:[...p[tag]],r:6}),lesson:lesson('火牛分攤第一圈場中，只有拉熾紅的 MT 往南側拉遠，幫忙引最遠死刑。','分攤與最遠死刑時間接近，坦不能在人群裡引導；本段只判定死刑目標與範圍，未演算擊退。'),advisory:4},
 {name:'Pyrotation 2',sec:2.4,targets:cluster([7.5,8],roles),boss:[0,0],hideBoss:true,propsAt,checks:[stack(roles,[7.5,8],6,tag)],after:(p,m)=>m.dropped.push({p:[...p[tag]],r:6}),lesson:lesson('第一個分攤判定完！大家去東南角放第二圈，坦也回來。','第一圈留下火地板，這一輪的分攤不能還留在中央。'),advisory:3},
 {name:'Pyrotation 3',sec:2.5,targets:cluster([-7.5,8],roles),boss:[0,0],hideBoss:true,propsAt,checks:[stack(roles,[-7.5,8],6,tag)],lesson:lesson('最後一圈去西南集合！','下一次火圈不與前兩個重疊，然後準備全屏。'),advisory:3}
 ];
 return phase('m10-finale','Double Alley-oop / Pyrotation','收尾分段：八人水扇、同時火分散、三連分攤與最遠死刑。極限水火蛇換色及火水反應尚未包含。',marks.m10,cluster([0,0],roles),step);
}
// M11: axe/stack, scythe/donut and 8 proteans, sword/cross and two line stacks.
// Three weapon positions remain visible; actual sequence chooses one then clockwise.
// Actor-center facing follows incoming boss charge. Positions near edge are clipped only in authored plan.
function m11weapons(r){
 const a=r(4)*Math.PI/2-Math.PI/2,where=[0,1,2].map(i=>point(11,a+i*TAU/3));
 const weapons=shuffle(['Axe','Scythe','Sword'],r),startIndex=r(3);
 const ordered=[0,1,2].map(i=>(startIndex+i)%3);
 const markers=where.map((p,i)=>prop('object',p,weapons[i],{r:1.4}));
 let prev=[0,0];const steps=[];
 for(let i=0;i<3;i++){
  const ix=ordered[i],w=weapons[ix],p=where[ix],facing=Math.atan2(p[1]-prev[1],p[0]-prev[0]);
  const toward=Math.atan2(-p[1],-p[0]);
  let targets,hazards,checks,msg,why;
  if(w==='Axe'){const c=add(p,point(10,toward));targets=cluster(c,roles);hazards=[circle(p,8)];checks=[stack(roles,c,6,'H1')];msg='斧頭！離開武器周圍，回到靠場中的安全處集合。';why='王落地時有大圓形傷害，接著是全隊分攤。';}
  else if(w==='Scythe'){
   targets=map(k=>add(p,point(3.8,facing+({D3:0,MT:45,D4:90,H2:135,D2:180,ST:225,D1:270,H1:315})[k]*Math.PI/180)));hazards=[{kind:'donut',x:p[0],y:p[1],inner:5,r:60}];checks=[{kind:'coneSpread',origin:p,arc:Math.PI/6}];msg='鐮刀是月環！貼近武器，依王落地後的面向排八方。';why='內圈安全，但八個扇形需要互相分開。';
  }else{
   // Pick the two diagonal sectors closest to arena center, then assign boss-relative left/right.
   // The four diagonal axes are valid; actual LP source diagram controls left/right based on incoming facing.
   const f=facing, left=f-Math.PI*3/4,right=f+Math.PI*3/4;
   const worldSafe=(ang)=>Math.abs(add(p,point(9,ang))[0])<19&&Math.abs(add(p,point(9,ang))[1])<19;
   const la=worldSafe(left)?left:f-Math.PI/4,ra=worldSafe(right)?right:f+Math.PI/4;
   targets={...cluster(add(p,point(9,la)),LP1),...cluster(add(p,point(9,ra)),LP2)};
   hazards=[rect(p,f,80,10),rect(p,f+Math.PI/2,80,10)];checks=[{kind:'lineGroup',roles:LP1,target:'H1',origin:p,width:6},{kind:'lineGroup',roles:LP2,target:'H2',origin:p,width:6}];
   msg='大劍會沿著王落地的面向切十字，MT 組往左斜角，ST 組往右斜角集合。';why='十字的斜角才安全，兩個補師各自引導四人直線分攤。';
  }
  steps.push({name:w+' · '+(i+1),sec:i===0?11.9:5.1,targets,boss:i===0?[0,0]:prev,bossHeading:facing,props:markers.slice(),hazards,checks,lesson:lesson(msg,why),advisory:3});
  markers[ix]=prop('object',p,w,{r:.7,used:true});prev=p;
 }
 return phase('m11-weapons','Trophy Weapons・武器標籤樣本','三連兵武：按武器、王突進方向與順時針次序處理。以圓形標籤與王面向代替武器模型朝向。',marks.m11,cluster([0,0],roles),steps);
}
// M11 Orbital Omen: four simultaneous row/column pairs of width 10.
// MT holds boss facing A. The first pair overlaps the front/rear 90° attack.
// Only actual black holes are visible before an attack, not preview lines.
function m11orbital(r){
 const grid=[-15,-5,5,15],xs=shuffle(grid,r),ys=shuffle(grid,r),sideX=r(2)?1:-1,sideY=r(2)?1:-1;
 const candidates=Array.from({length:39},(_,i)=>i-19).flatMap(x=>Array.from({length:39},(_,j)=>[x,j-19]));
 const valid=(p,i)=>Math.abs(p[0]-xs[i])>5.2&&Math.abs(p[1]-ys[i])>5.2&&(i!==0||Math.abs(p[0])>Math.abs(p[1])+1);
 // Choose safe first point close to the first crossing with room to move into
 // the newly vacated bands. Then move at most 6.4*1.4 yalms per packet.
 const destinations=[];
 const firstCandidates=candidates.filter(p=>valid(p,0)).sort((p,q)=>Math.hypot(p[0]-xs[0],p[1]-ys[0])-Math.hypot(q[0]-xs[0],q[1]-ys[0]));
 let proof=null;
 for(const p of firstCandidates){
  let route=[p];let ok=true;
  for(let i=1;i<4;i++){
   const old=route[i-1],next=candidates.filter(q=>valid(q,i)&&Math.hypot(q[0]-old[0],q[1]-old[1])<=8.2).sort((q,z)=>Math.hypot(q[0]-xs[0],q[1]-ys[0])-Math.hypot(z[0]-xs[0],z[1]-ys[0]))[0];
   if(!next){ok=false;break;}route.push(next);
  }
  if(ok){proof=route;break;}
 }
 if(!proof)throw Error('No orbital sample path');
 const steps=xs.map((x,i)=>{
  const y=ys[i],rs=roles;
  const births=[0,4.7,6.3,7.9];
  const propsAt=(mem,step,t)=>xs.flatMap((col,j)=>j<i||i===0&&t<births[j]?[]:[prop('orb',[col,sideY*20],'Black hole',{r:1.2,color:'#9d63c6'}),prop('orb',[sideX*20,ys[j]],'Black hole',{r:1.2,color:'#9d63c6'})]);
  const hazards=[rect([x,0],Math.PI/2,40,10),rect([0,y],0,40,10)];
  if(i===0)hazards.push(cone([0,0],-Math.PI/2,Math.PI/2),cone([0,0],Math.PI/2,Math.PI/2));
  return {name:i===0?'Orbital Omen / Fire and Fury':'Orbital Omen '+(i+1),sec:[9.1,1.6,1.6,1.4][i],targets:map(()=>proof[i]),boss:[0,0],bossHeading:-Math.PI/2,propsAt,hazards,lesson:lesson(i===0?'看場外兩顆黑洞所在的列與行。第一輪十字會配合王朝 A 點的前後刀，先找王左右兩側、避開第一輪十字的安全格。':'上一輪的直線炸掉了！現在往已經打過的格子移動，再確認新的兩條黑洞線不會掃到這裡。','每一對黑洞形成十米寬的橫線與縱線；打過的行列不會再次出現。這是自己的走位機制，不需要跟其他人同一格。'),advisory:5};
 });
 return phase('m11-orbital','Orbital Omen / Fire and Fury','星軌鏈：MT 固定朝 A，依序觀察四對黑洞與前後刀。第二對在前後刀讀條時出現，後兩對出現間隔為近似。可在安全格間移動。',marks.m11,cluster([0,0],roles),steps);
}
// Ecliptic Stampede documented MMW example: proximity NE/SW, top and west
// red-marker paths rotate as a unit. Six 3-second puddle packets, four towers.
function m11stampede(r){
 const a=r(4)*Math.PI/2,rot=q=>rotate(q,a);
 const prey=shuffle(['H1','H2','D3','D4'],r).slice(0,2),idle=roles.filter(k=>!prey.includes(k));
 const pathN=[[-7.8,-19.4],[-2.2,-19.4],[3.4,-19.4],[9,-19.4],[13.4,-15.8],[18,-12.4]].map(rot);
 const pathW=[[-19.4,-7.8],[-19.4,-2.2],[-19.4,3.4],[-19.4,9],[-15.8,13.4],[-12.4,18]].map(rot);
 const centerPath=[[0,0],[0,-9],[9,-6],[9,3],[0,9],[-6.7,0]];
 const towers=[[6.5,-6.5],[6.5,6.5],[-6.5,6.5],[-6.5,-6.5]];
 const tankIx=shuffle([0,1,2,3],r).slice(0,2).sort((a,b)=>a-b),pairIx=[0,1,2,3].filter(i=>!tankIx.includes(i));
 const other=idle.filter(k=>!['MT','ST','D1','D2'].includes(k));
 const taw={MT:towers[tankIx[0]],ST:towers[tankIx[1]],...cluster(towers[pairIx[0]],['D1','D2']),...cluster(towers[pairIx[1]],other)};
 const status=Object.fromEntries(prey.map(k=>[k,'Atomic Impact']));
 const steps=[];
 // Initial proximity positions near NE/SW and six idle players gather center;
 // red-marked players pre-position at the first documented edge spot.
 const start={...cluster([0,0],idle),[prey[0]]:pathN[0],[prey[1]]:pathW[0]};
 for(let i=0;i<6;i++){
  const targets={...cluster(centerPath[i],idle),[prey[0]]:pathN[i],[prey[1]]:pathW[i]};
  const puddleProps=m=>m.dropped.map(p=>prop('circle',p,'',{r:5,color:'#b05b33'}));
  steps.push({name:'Atomic Impact '+(i+1),sec:i===0?7.1:3,targets,boss:[0,0],status,propsAt:puddleProps,enter:(p,m)=>{m.data.yellow=i===0?[]:idle.map(k=>[...p[k]])},checks:[{kind:'custom',resolve:(p,m,fail,flash)=>{
   for(const q of m.data.yellow||[]){const h=circle(q,6);flash.push(h);for(const k of roles)if(Math.hypot(p[k][0]-q[0],p[k][1]-q[1])<=6)fail(k,'腳下黃圈命中')}
   for(const q of m.dropped)for(const k of roles)if(Math.hypot(p[k][0]-q[0],p[k][1]-q[1])<5)fail(k,'踩到前一輪火圈');
   for(const k of prey){const h=circle(p[k],5);flash.push(h);for(const q of roles)if(k!==q&&Math.hypot(p[k][0]-p[q][0],p[k][1]-p[q][1])<=5)fail(q,'紅色點名火圈波及');m.dropped.push([...p[k]])}
  }}],lesson:lesson('紅色點名 '+prey.join('、')+' 往兩側外圈照路徑連續放火圈，別堵角。其餘六人一起從場中開始，第二圈到 A，再沿順時針放黃圈。','紅點名每輪留下五米火圈；黃圈則記錄腳下位置，像連續躲地板一樣。兩種隊伍要保持分開。'),advisory:4});
 }
 return phase('m11-stampede','Ecliptic Stampede','隕石狂奔：收錄 MMW 紅點名兩條外圈路徑與六人順時針六輪放圈。塔、拉線及最終分攤另外處理。',marks.m11,start,steps);
}
function m11towers(r){
 const prey=shuffle(['H1','H2','D3','D4'],r).slice(0,2),idle=roles.filter(k=>!prey.includes(k));
 const towers=[[6.5,-6.5],[6.5,6.5],[-6.5,6.5],[-6.5,-6.5]];
 const tankIx=shuffle([0,1,2,3],r).slice(0,2).sort((a,b)=>a-b),pairIx=[0,1,2,3].filter(i=>!tankIx.includes(i)),other=idle.filter(k=>!['MT','ST','D1','D2'].includes(k));
 const targets={MT:towers[tankIx[0]],ST:towers[tankIx[1]],...cluster(towers[pairIx[0]],['D1','D2']),...cluster(towers[pairIx[1]],other),[prey[0]]:[-15,0],[prey[1]]:[15,0]};
 const props=towers.map((p,i)=>prop('tower',p,tankIx.includes(i)?'1':'2',{r:4,color:tankIx.includes(i)?'#dbb46e':'#97d6df'}));
 return phase('m11-towers','Cosmic Kiss / Weighty Impact','隕石狂奔踩塔：兩死刑塔及兩雙人塔隨機。紅點名的兩人不可踩塔。獨立踩塔練習，不含拉線及後續擋槍。',marks.m11,cluster([0,0],roles),[
 {name:'Cosmic Kiss / Weighty Impact',sec:5,targets,boss:[0,0],status:Object.fromEntries(prey.map(k=>[k,'Atomic Impact'])),props,checks:[{kind:'tower',center:towers[tankIx[0]],r:4,roles:['MT']},{kind:'tower',center:towers[tankIx[1]],r:4,roles:['ST']},{kind:'tower',center:towers[pairIx[0]],r:4,roles:['D1','D2']},{kind:'tower',center:towers[pairIx[1]],r:4,roles:other}],lesson:lesson('找兩種塔的圖示！從 A 起順時針數，MT、ST 依序踩第一、第二死刑塔；雙近戰去第一雙人塔，沒有紅點名的兩位遠程／補去第二雙人塔。','死刑塔只能一坦；雙人塔只能兩人。兩個被紅點名的人要讓出所有塔。'),advisory:3}
 ]);
}
// M12P1 author strategy: all four TN on purple half, four DPS opposite.
// Generate six green + two purple. Order per half is visible before first hit; paired
// same-side spheres select nearest then second nearest. Actual B496/B498 radius 6.
function m12orbs(r){
 const purpleSide=r(2)?1:-1;
 // Preserve purple-only half and fixed role order.
 const tankOrbOrder=shuffle(['MT','ST','H1','H2'],r).map(k=>k);
 const seq=tankOrbOrder.map(k=>k==='MT'||k==='ST'?'P':'G');
 let t=0,g=0;const order=seq.map(s=>s==='P'?['MT','ST'][t++]:['H1','H2'][g++]);
 // A documented same-side pair variant: two balls on one wing select nearest and second-nearest.
 // Balance four per side over four waves; do not claim all legal spawn combinations.
 const sideSchedule=r(2)?[[purpleSide,-purpleSide],[purpleSide,-purpleSide],[purpleSide,-purpleSide],[purpleSide,-purpleSide]]:
 shuffle([[purpleSide,purpleSide],[-purpleSide,-purpleSide],[purpleSide,-purpleSide],[purpleSide,-purpleSide]],r);
 let ti=0,di=0;
 const batches=sideSchedule.map(bs=>bs.map(side=>{const k=side===purpleSide?order[ti++]:DPS[di++];return {side,purple:k==='MT'||k==='ST',expected:k};}));
 const origin=[0,-15],neutral=map((k,i)=>[(i%4-1.5)*1.7,4+Math.floor(i/4)*1.5]),wait=map((k,i)=>[TN.includes(k)?purpleSide*11:-purpleSide*11,0+(i%4)*1.4]);
 const wingCount={'-1':0,'1':0};const visible=batches.flatMap((bs,i)=>bs.map(o=>prop('orb',[o.side*(14-2.7*wingCount[o.side]++),-17],o.purple?'Purple':'Green',{r:1,color:o.purple?'#ac6eef':'#71ce8c',order:i+1})));
 const firstPurpleBirth=(visible.find(p=>p.label==='Purple').order-1)*2;
 const steps=batches.map((orbs,i)=>{
  const targets={...wait};for(const side of [-1,1])orbs.filter(o=>o.side===side).forEach((o,j)=>{targets[o.expected]=[o.side*(j?11:4),-12];});
  return {name:'Mortal Slayer '+(i+1),sec:i===0?10.7:3,targets,targetAt:i===0?((k,t)=>t<firstPurpleBirth?neutral[k]:targets[k]):undefined,boss:origin,bossHeading:Math.PI/2,propsAt:(mem,step,t)=>visible.filter(p=>p.order>=i+1&&(i>0||t>=(p.order-1)*2)),statusAt:m=>Object.fromEntries(m.poison.map(k=>[k,'Poison'])),checks:[{kind:'orbWave',origin,orbs}],lesson:lesson('先看紫球在哪一側！四位坦補站紫球側，四位輸出站另一側。這一輪輪到 '+orbs.map(o=>o.expected).join('、')+' 靠近王。'+(orbs[0].side===orbs[1].side?'同側兩球要拉開，外側球對應的人更靠近王。':'其他人留在外面。'),'球會打該半場最靠近王的人；紫球必須由坦處理，已接過球的人不能再接。兩側的爆炸半徑都很大。'),advisory:4};
 });
 return phase('m12a-orbs','Mortal Slayer','致命災變：按兩個紫球所在半場分組，依球出現順序引導。四輪練習重現逐對出球；首輪出球間隔為近似。',marks.m12a,neutral,steps,{arenaHalfWidth:20,arenaHalfHeight:15});
}
// M12P1 Act 1: four actual player-targeted puddle snapshots, side arm cone,
// 4 stack / four spreads plus individual directional cones. Source B49E 2s
// cadence and B49D/B4AF/B4AA/B4AE concurrent at 87.7–88.0.
function m12act1(r){
 const safeSide=r(2)?1:-1,spreadRs=r(2)?TN:DPS,stackRs=spreadRs===TN?DPS:TN;
 const offsets=map(()=>[0,Math.PI/2,Math.PI,-Math.PI/2][r(4)]);
 const statusName=off=>off===0?'Front':off===Math.PI?'Back':off>0?'Right':'Left';
 const status=Object.fromEntries(roles.map(k=>[k,statusName(offsets[k])+(spreadRs.includes(k)?' / Spread':' / Stack')]));
 const tight=p=>map((k,i)=>add(p,point(.28,i*TAU/8)));
 const initial=tight([-12,-13]);
 const path=[[-5.5,-13],[1,-13],[1,-6],[safeSide*11,-2]];
 const steps=path.map((p,i)=>{
  const tagged=roles[r(8)];
  return {name:'Phagocyte Spotlight '+(i+1),sec:i===0?3:2,targets:tight(p),boss:[0,-15],status,enter:(pos,mem)=>{mem.data.puddle=[...pos[tagged]]},propsAt:m=>[{...prop('circle',m.data.puddle,'',{r:5,color:'#c98b58'}),show:true}],checks:[{kind:'custom',resolve:(p,m,fail,flash)=>{const h=circle(m.data.puddle,5);flash.push(h);for(const k of roles)if(Math.hypot(p[k][0]-h.x,p[k][1]-h.y)<=5)fail(k,'腳下黃圈命中')}}],lesson:lesson(i===0?'所有人從王左上腳下集合，先把第一個黃圈放在一起，看到圈就往右一格走。':'黃圈亮了！下一格往'+(i===1?'右':i===2?'下':'王的安全半側')+'移動。','每個黃圈在放置後才炸，大家一起移動就不會把整張場地塞滿。'),advisory:3};
 });
 const left=safeSide===1?7:-17,right=safeSide===1?17:-7;
 const spreadP=[[left,-12],[right,-12],[left,12],[right,12]];
 const stackP=[safeSide*16,0],stackTargets=Object.fromEntries(stackRs.map((k,i)=>[k,[stackP[0]+(i%2?1.4:-1.4),stackP[1]+(i<2?-1.4:1.4)]]));
 const targets={...stackTargets,...Object.fromEntries(spreadRs.map((k,i)=>[k,spreadP[i]]))};
 const desired=map(k=>{
  if(stackRs.includes(k))return targets[k][0]<stackP[0]?Math.PI:0;
  const p=targets[k];return p[1]<0?-Math.PI/2:Math.PI/2;
 });
 const face=map(k=>desired[k]-offsets[k]);
 const arm=cone([safeSide*12,0],safeSide>0?Math.PI:0,2*Math.PI/3,35);
 steps.push({name:'Ravenous Reach / Directed Grotesquerie',sec:2.8,targets,boss:[0,-15],props:[prop('object',[safeSide*12,0],'Arm',{r:2.5,color:'#8a493f'})],status,hazards:[arm],facingTargets:face,checks:[{kind:'spread',roles:spreadRs,r:6},stack(stackRs,stackP,6,stackRs[0]),{kind:'custom',resolve:(p,m,fail,flash)=>{for(const k of roles){const h=cone(p[k],m.facing[k]+offsets[k],Math.PI/6);flash.push(h);for(const q of roles)if(k!==q){const a=Math.atan2(p[q][1]-p[k][1],p[q][0]-p[k][0]);if(Math.abs(Math.atan2(Math.sin(a-h.a),Math.cos(a-h.a)))<=h.arc/2)fail(q,'方向毒扇命中隊友')}}}}],lesson:lesson('先看你身上是分散還是分攤，跟同組到安全半場！分散站四角，分攤四人集合。再看身上的方向毒：把那個方向轉向外面，不要指著人。','手臂扇形、分散／分攤和個人方向毒扇幾乎同時判定。方向毒是相對角色面向，不是固定地圖方向。'),advisory:3});
 return phase('m12a-act1','Grotesquerie: Act 1','一運：四輪腳下放圈採每輪一個取樣目標，未完整演算玩家點名與重疊讀條；另練手臂扇形、分組分散／分攤及方向毒。手臂位置採示意近似；後續肉塊死刑另列攻略。',marks.m12a,initial,steps,{arenaHalfWidth:20,arenaHalfHeight:15});
}
// Act 2 coil exit/tether isolation. Exact observed ring boundaries 9–14,
// 45-degree exit, 5s 90-degree CCW rotation, 14y tether break. Flesh/player
// towers are not claimed in this drill because their live coordinates were not recovered.
function m12coil(r){
 const assignment=shuffle(roles,r),alpha=assignment.slice(0,4),beta=assignment.slice(4),base=r(4)*Math.PI/2;
 const initial=cluster([0,0],roles),outer={},steps=[];
 const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
 for(let turn=1;turn<=8;turn++){
  const opening=base-(turn-1)*Math.PI/2,exit=point(14.7,opening),opposite=point(6.4,opening+Math.PI);
  const active=turn>=2&&turn<=5,idx=turn-2,targets={...cluster([0,0],roles),...outer},status=Object.fromEntries(roles.map(k=>[k,(alpha.includes(k)?'α'+(alpha.indexOf(k)+1):'β'+(beta.indexOf(k)+1))]));
  if(active){targets[alpha[idx]]=exit;targets[beta[idx]]=opposite;outer[alpha[idx]]=exit;}
  if(turn===7){const exits=Object.fromEntries(beta.map((k,i)=>[k,add(exit,point((i-1.5)*.8,opening+Math.PI/2))]));Object.assign(targets,exits);Object.assign(outer,exits);}
  if(turn===8)Object.assign(targets,outer);
  const blocked=p=>{const rad=Math.hypot(...p);return rad>=9&&rad<=14&&Math.abs(wrap(Math.atan2(p[1],p[0])-opening))>Math.PI/8};
  const parts=Array.from({length:7},(_,j)=>prop('object',point(11.5,opening+(j+1)*Math.PI/4),'Coil',{r:3,color:'#855250'}));
  const checks=active?[{kind:'distance',a:alpha[idx],b:beta[idx],min:14},{kind:'spread',roles:[alpha[idx],beta[idx]],r:4},{kind:'custom',resolve:(p,m,fail)=>{if(Math.hypot(...p[alpha[idx]])<14.2)fail(alpha[idx],'α 尚未出蛇圈');if(Math.hypot(...p[beta[idx]])>8.8)fail(beta[idx],'β 提前出圈');}}]:turn===8?[{kind:'custom',resolve:(p,m,fail)=>{for(const k of roles)if(Math.hypot(...p[k])<14)fail(k,'第八圈仍留在蛇圈內')}}]:[];
  steps.push({name:'Skinsplitter '+turn,sec:turn===1?4.9:5,targets,boss:[0,0],hideBoss:true,props:parts,status,blocked,links:active?[[alpha[idx],beta[idx],'#bcdf7a']]:[],checks,lesson:lesson(active?'這是第 '+turn+' 圈！α'+(idx+1)+' 從蛇頭缺口走出去，β'+(idx+1)+' 留內圈往反方向拉線；其他人別擋出口。':turn===7?'第七圈到了，全部 β 現在一起從缺口離開。':turn===8?'最後確認自己已經在蛇圈外面！':'先在場中等自己的號碼，也看清目前缺口在哪裡。','缺口每五秒逆時針轉九十度。拉線需要十四米以上，錯過第八圈就不能再出去。'),advisory:4});
 }
 return phase('m12a-coil','Cruel Coil / Skinsplitter','二運轉圈與拉線分段：實際蛇身阻擋、出口與八圈時間。肉塔與人塔未演算，不代表完整二運。',marks.m12a,initial,steps,{arenaHalfWidth:20,arenaHalfHeight:15});
}
// Replication 1 documented sample: cardinal wings N/S, fire west, dark east;
// mirror E/W retains actual marker orientation and fixed MMW diagonal pairs.
// Second X pattern from the MMW sample diagram, near and far opposing-element sources.
function m12replication1(r){
 const mirror=r(2)?1:-1,rot=p=>[p[0]*mirror,p[1]];
 const fire=rot([-11.4,0]),dark=rot([11.4,0]),wings=[[0,-11.4],[0,11.4]];
 const status={};
 const firstBase={MT:[-5.1,-3.7],D3:[-5.8,-5.7],H2:[5.8,-5.7],D2:[5.4,-3.6],ST:[5.1,3.6],D4:[5.8,5.7],H1:[-5.8,5.7],D1:[-4.7,3.7]};
 // Keep MMW role quadrant assignments fixed, with one mirror of the elemental sources.
 const first=firstBase;
 const firePair=mirror===1?['MT','D3']:['D2','H2'],darkPairs=mirror===1?[['D2','H2'],['ST','D4']]:[['MT','D3'],['D1','H1']];
 const baseDark=darkPairs.flat(),baseFire=firePair;
 const initialProps=[prop('clone',fire,'Fire',{r:1.8,color:'#ec7162'}),prop('clone',dark,'Dark',{r:1.8,color:'#b17bc9'}),...wings.map(p=>prop('clone',p,'Wing · N/S',{r:1.8,color:'#72afd9'}))];
 const coneHazards=ws=>ws.flatMap(p=>[cone(p,-Math.PI/2,Math.PI/6,50),cone(p,Math.PI/2,Math.PI/6,50)]);
 const near=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
 const applyFirst=(p,m,fail,flash)=>{
  const nearest=(o,n)=>[...roles].sort((a,b)=>near(p[a],o)-near(p[b],o)).slice(0,n);
  const fs=nearest(fire,1),ds=nearest(dark,2),hit=[];
  const fh=circle(p[fs[0]],5);flash.push(fh);
  const fOcc=roles.filter(k=>near(p[k],p[fs[0]])<=5);
  if(fOcc.length!==2||fOcc.some(k=>!baseFire.includes(k)))for(const k of [...new Set([...fOcc,...baseFire])])fail(k,'火分攤搭檔錯誤');
  for(const k of fOcc)hit.push([k,'Fire']);
  for(const d of ds){
   const h=circle(p[d],5);flash.push(h);const occ=roles.filter(k=>near(p[k],p[d])<=5);
   if(occ.length!==2||occ.some(k=>!baseDark.includes(k)))for(const k of occ)fail(k,'暗圈搭檔錯誤');
   for(const k of occ){if(hit.some(q=>q[0]===k))fail(k,'屬性傷害重疊');hit.push([k,'Dark']);}
  }
  m.data.element=Object.fromEntries(hit);
 };
 const a=r(8)*Math.PI/4,safe=cluster(point(8,a+Math.PI),roles);
 // Source sample: outer NW fire, inner SE fire, inner NW dark, outer SE dark.
 const fireOuter=rot([-9.5,-9.5]),fireInner=rot([4,4]),darkInner=rot([-4,-4]),darkOuter=rot([9.5,9.5]);
 const splitWings=[[9.5,-9.5],[4,-4],[-4,4],[-9.5,9.5]].map(rot);
 const hazards=coneHazards(splitWings);
 const splitProps=[prop('clone',fireOuter,'Fire',{r:1.7,color:'#ec7162'}),prop('clone',fireInner,'Fire',{r:1.7,color:'#ec7162'}),prop('clone',darkOuter,'Dark',{r:1.7,color:'#b17bc9'}),prop('clone',darkInner,'Dark',{r:1.7,color:'#b17bc9'}),...splitWings.map(p=>prop('clone',p,'Wing · N/S',{r:1.7,color:'#72afd9'}))];
 const melee=['MT','ST','D1','D2'],ranged=['H1','H2','D3','D4'];
 const fireMe=baseDark.filter(k=>melee.includes(k)),fireRa=baseDark.filter(k=>ranged.includes(k)),darkMe=melee.filter(k=>!baseDark.includes(k)),darkRa=ranged.filter(k=>!baseDark.includes(k));
 // Explicit MMW axes: melee safe pockets along A/C, ranged outside near B/D.
 // The sample coordinates are chosen inside these exact cone-safe regions.
 const safeP=(p)=>Math.hypot(...p)<19.5&&!hazards.some(h=>Math.abs(Math.atan2(Math.sin(Math.atan2(p[1]-h.y,p[0]-h.x)-h.a),Math.cos(Math.atan2(p[1]-h.y,p[0]-h.x)-h.a)))<h.arc/2+.018);
 const grid=Array.from({length:37},(_,i)=>i-18).flatMap(x=>Array.from({length:37},(_,j)=>[x,j-18])).filter(safeP);
 const pick=(clone,area,others)=>grid.filter(area).sort((a,b)=>near(a,clone)-near(b,clone)).filter(p=>others.every(q=>near(p,q)>5.3));
 const fi=pick(fireInner,p=>p[1]>1&&Math.abs(p[0])<6&&near(p,fireInner)<near(p,fireOuter)&&Object.values(cluster(p,fireMe)).every(safeP),[])[0];
 const fo=pick(fireOuter,p=>p[0]*mirror<-8&&Object.values(cluster(p,fireRa)).every(safeP),[])[0];
 if(!fi||!fo)throw Error('No sample fire positions');
 const m1=pick(darkInner,p=>p[1]<0&&Math.abs(p[0])<6,[fi,fo])[0];
 const m2=pick(darkInner,p=>p[1]<0&&Math.abs(p[0])<6,[fi,fo,m1])[0];
 const r1=pick(darkOuter,p=>p[0]*mirror>8,[fi,fo,m1,m2])[0];
 const r2=pick(darkOuter,p=>p[0]*mirror>8,[fi,fo,m1,m2,r1])[0];
 if(!m1||!m2||!r1||!r2)throw Error('No sample dark positions');
 const targets={...cluster(fi,fireMe),...cluster(fo,fireRa),[darkMe[0]]:m1,[darkMe[1]]:m2,[darkRa[0]]:r1,[darkRa[1]]:r2};
 const resolveSplit=(p,m,fail,flash)=>{
  const nearest=(o,n)=>[...roles].sort((a,b)=>near(p[a],o)-near(p[b],o)).slice(0,n);
  const hit={};
  for(const [o,rs] of [[fireInner,fireMe],[fireOuter,fireRa]]){
   const k=nearest(o,1)[0],h=circle(p[k],5),occ=roles.filter(q=>near(p[q],p[k])<=5);flash.push(h);
   if(occ.length!==2||occ.some(q=>!rs.includes(q)))for(const q of [...new Set([...rs,...occ])])fail(q,'異屬性火分攤錯誤');
   for(const q of occ){if(m.data.element?.[q]!=='Dark')fail(q,'火命中非暗易傷玩家');hit[q]=(hit[q]||0)+1;}
  }
  for(const [o,rs] of [[darkInner,darkMe],[darkOuter,darkRa]])for(const k of nearest(o,2)){
   const h=circle(p[k],5);flash.push(h);
   if(!rs.includes(k))fail(k,'暗分身引導錯誤');
   for(const q of roles.filter(q=>near(p[q],p[k])<=5)){if(q!==k)fail(q,'暗分散重疊');if(m.data.element?.[q]==='Dark')fail(q,'暗易傷再次受到暗傷害');hit[q]=(hit[q]||0)+1;}
  }
  for(const k of roles)if(hit[k]!==1)fail(k,'屬性清除次數錯誤');
 };
 const elementStatus=Object.fromEntries(roles.map(k=>[k,baseDark.includes(k)?'Dark':baseFire.includes(k)?'Fire':'None']));
 return phase('m12b-replication1','Replication 1','本體一運：四分身、蛇踢、X 形分裂後異屬性引導。收錄 MMW 圖示的南北扇樣本與鏡射；完整隨機分裂方向未驗證。',marks.m12b,cluster([0,0],roles),[
  {name:'Top-tier Slam / Winged Scourge / Mighty Magic',sec:12.7,targets:first,boss:[0,0],props:initialProps,hazards:coneHazards(wings),checks:[{kind:'custom',resolve:applyFirst}],lesson:lesson('先到你對應的斜點搭檔身旁，注意兩個扇形分身！火分身找最近的一組兩人，暗分身點最近兩人，各自和搭檔一起吃圈。','兩組暗圈會給四人暗易傷；一組火分攤給兩人火易傷，剩餘兩人沒有狀態。分裂後要用相反元素處理。'),advisory:2},
  {name:'Snaking Kick',sec:4.6,targets:safe,boss:[0,0],bossHeading:a,statusAt:m=>Object.fromEntries(roles.map(k=>[k,m.data.element?.[k]||"None"])),props:initialProps,hazards:[cone([0,0],a,Math.PI,40)],lesson:lesson('先看王轉向哪邊，去王背後！趁現在看清你身上的火或暗易傷。','蛇踢是 180 度正面刀；接下來分身會分裂，不能忘記自己的屬性。'),advisory:4},
  {name:'Replication 1 · Split',sec:16.8,targets,boss:[0,0],props:splitProps,statusAt:m=>Object.fromEntries(roles.map(k=>[k,m.data.element?.[k]||"None"])),hazards,checks:[{kind:'custom',resolve:resolveSplit}],lesson:lesson('分身變成 X 字了！暗易傷找紅分身，火易傷或沒有狀態找紫分身。近戰找內的，遠程找外的，再從實際扇形間隙調整。','火需要兩人一起，暗這次各自保持至少五米分散。吃錯屬性或重疊都會出錯。'),advisory:3}
 ],{arenaShape:'circle'});
}
// Blood Wakening replay of the documented MMW water+thunder vs aero+fire
// absorption example. This packet starts after the beta contact mechanic;
// show the two shapes absorbed on each side, then resolve their real geometry.
function m12blood(r){
 const side=r(2)?1:-1,first=[side*10,0],second=[-side*10,0];
 const hole=(p)=>prop('orb',p,'Black hole',{r:1.8,color:'#7560a5'});
 const shapes=(p,wind)=>wind?[prop('donut',add(p,[0,-2.4]),'Aero',{inner:.6,r:1.2,color:'#75c98a'}),prop('object',add(p,[0,2.4]),'Fire',{r:1.2,color:'#e69a55'})]:[prop('orb',add(p,[0,-2.4]),'Water',{r:1.2,color:'#74acee'}),prop('object',add(p,[0,2.4]),'Thunder',{r:1.2,color:'#bd88d8'})];
 const allHazards=(w,other)=>[{kind:'donut',x:w[0],y:w[1],inner:5,r:60},cone(w,0,2*Math.PI/3,40),cone(w,Math.PI,2*Math.PI/3,40),circle(other,8),cone(other,-Math.PI/2,2*Math.PI/3,40),cone(other,Math.PI/2,2*Math.PI/3,40)];
 const posFor=p=>({...cluster(add(p,[0,-3.1]),LP1),...cluster(add(p,[0,3.1]),LP2)});
 const steps=[
 {name:'Blood Mana · absorption sample',sec:6,targets:posFor(first),boss:[0,0],props:[hole(first),hole(second),...shapes(first,true),...shapes(second,false)],lesson:lesson('看兩顆灰球吸收的圖案！這次一邊先吞風和火，另一邊先吞水和雷。先記風在哪邊。','風代表月環，火打東西兩扇；水是鋼鐵，雷打南北。先吸風的球旁邊，內圈的南北有安全區。'),advisory:3},
 {name:'Blood Wakening 1',sec:6.6,targets:posFor(first),boss:[0,0],props:[hole(first),hole(second)],hazards:allHazards(first,second),lesson:lesson('第一輪！去剛才先吸風的黑洞南北兩側、貼近中心，保持在月環內。','月環外面不安全，火打東西，另一邊同時炸鋼鐵和雷扇。'),advisory:3},
 {name:'Blood Wakening 2',sec:5,targets:posFor(second),boss:[0,0],props:[hole(first),hole(second)],hazards:allHazards(second,first),lesson:lesson('第一輪判定完了！現在換去另外一顆黑洞，同樣在南北側靠近。','第二輪交換風火與水雷的組合，所以安全區也交換。'),advisory:3}
 ];
 return phase('m12b-blood','Blood Wakening','三運後半：練習作者水雷／風火吸收樣本與兩輪實際黑洞範圍。不含前置撞球延遲、換坦和後續分攤。',marks.m12b,cluster([0,0],roles),steps,{arenaShape:'circle'});
}
// M12P2 Snaking Kick. It is a distinct real 180-degree frontal hit, not a
// stand-in for Replication 1. Start just before the boss turns.
function m12kick(r){
 const a=r(8)*Math.PI/4,p=[0,0],safe=cluster(point(8,a+Math.PI),roles);
 return phase('m12b-kick','Snaking Kick','蛇踢：讀王轉身，移動到背後。此段只練習半場刀，不含分裂。',marks.m12b,clock(10),
 [{name:'Snaking Kick',sec:4.8,targets:safe,boss:p,bossHeading:a,hazards:[cone(p,a,Math.PI)],lesson:lesson('看到王突然轉身了嗎？牠的正面就是危險方向！現在走到背後。','蛇踢會打前半場，不是固定東西或南北。'),advisory:5}],{arenaShape:'circle'});
}
// Act 3: MMW author's cardinal/intercardinal diagrams 047/048; BossMod
// GrotesquerieAct3 observation: 10x10 islands, projected distance is 30y
// horizontal /20y vertical, towers r3 and individual circles r9.
// Cactbot B4A4/A5 215.6, B4B0 218.0, B923 218.2; status expiration
// inferred 1.7s before spread from observed component. No fake clear.
function m12act3(r){
 const card=r(2)===1,center=[0,0],start=cluster([0,-3],roles);
 const islands=card?[[0,-10],[15,0],[0,10],[-15,0]]:[[-15,-10],[15,-10],[15,10],[-15,10]];
 const arenaRects=islands.map(([x,y])=>[x-5,y-5,10,10]);
 const direction=card?[[0,20],[-30,0],[0,-20],[30,0]]:[[30,0],[0,20],[-30,0],[0,-20]];
 const labels=card?['↓','←','↑','→']:['→','↓','←','↑'];
 // TN to left of each island; DPS to right. On the cardinal samples,
 // opposite horizontal islands have matching diagonals; on the north
 // and south islands TN and DPS use matching corners.
 const corners=card?[[[-4,-6],[4,-14]],[[11,-4],[19,4]],[[-4,14],[4,6]],[[-19,-4],[-11,4]]]:[
 [[-19,-14],[-11,-6]],[[11,-14],[19,-6]],[[11,6],[19,14]],[[-19,6],[-11,14]]
 ];
 const tn=shuffle(TN,r),ds=shuffle(DPS,r),targets={},arrows={},status={};
 for(let i=0;i<4;i++){for(const [k,p] of [[tn[i],corners[i][0]],[ds[i],corners[i][1]]]){targets[k]=p;arrows[k]=direction[i];status[k]='Mitotic Phase '+labels[i]}}
 // Native small yellow tell appears on the soon-to-disappear half;
 // the original only establishes the upper-left presence/absence rule,
 // so draw the single representative observed tell, not a made-up swarm.
 const cue=card?[-15,-10]:[0,-10];
 const inside=p=>arenaRects.some(([x,y,w,h])=>p[0]>=x&&p[0]<=x+w&&p[1]>=y&&p[1]<=y+h);
 const checkFloor={kind:'custom',resolve:(p,m,fail)=>{for(const k of roles)if(!inside(p[k]))fail(k,'地板崩塌時不在小島')}};
 const snapshot=(p,m)=>{m.data.act3Towers=roles.map(k=>({from:k,p:add(p[k],arrows[k])}));};
 const towerProps=m=>(m.data.act3Towers||[]).map(o=>prop('tower',o.p,'Tower',{r:3}));
 const towerCheck={kind:'custom',resolve:(p,m,fail,flash)=>{
   const received=Object.fromEntries(roles.map(k=>[k,0]));
   for(const o of m.data.act3Towers||[]){const occ=roles.filter(k=>Math.hypot(p[k][0]-o.p[0],p[k][1]-o.p[1])<=3);flash.push(circle(o.p,3,{positive:true}));
    if(occ.length!==1){fail(o.from,'投影塔需要一名玩家');for(const k of occ)fail(k,'踩塔人數錯誤')}
    for(const k of occ)received[k]++;
   }
   for(const k of roles)if(received[k]!==1)fail(k,'每人必須剛好接一座塔');
 }};
 const floorCueAt=(m,s,t)=>t>=5.1?[prop('object',cue,'Feral Fission',{r:2,color:'#f2d45e'})]:[];
 const hasArrowsAt=(m,s,t,p)=>roles.map(k=>prop('object',add(p[k],point(1.45,Math.atan2(arrows[k][1],arrows[k][0]))),status[k].slice(-1),{r:.55,color:'#f2b464'}));
 const propsAt=(m,s,t,p)=>[...floorCueAt(m,s,t),...hasArrowsAt(m,s,t,p)];
 return phase('m12a-act3','Grotesquerie Act 3','三運：拆地板、方向觸手投影塔與八人分散。兩種小島按作者圖；原場蛇頭座標與後續路線未取得同打法紀錄。',marks.m12a,start,[
  {name:'Bring Down the House',sec:9.7,targets,targetAt:(k,t)=>t>=5.1?targets[k]:start[k],hideBoss:true,status,propsAt,checks:[checkFloor],lesson:lesson('看自己身上的箭頭，不是角色的面向！左上出現黃圈代表十字安全，沒有就是斜角安全。坦補到相應小島左側，輸出右側。','塔會按箭頭方向投影，水平三十米、垂直二十米。把自己放在對面隊友能接塔的角落。'),advisory:3},
  {name:'Mitotic Phase',sec:.7,targets,hideBoss:true,status,arenaRects,propsAt:hasArrowsAt,checks:[checkFloor],after:snapshot,lesson:lesson('確認你已站在自己的小島角落。觸手即將投影。','小島外已經沒有地板，不要繼續移動。'),advisory:3},
  {name:'Dramatic Lysis',sec:1.7,targets,hideBoss:true,arenaRects,frozenRoles:roles,status:Object.fromEntries(roles.map(k=>[k,'Bind'])),propsAt:towerProps,checks:[checkFloor,{kind:'spread',roles,r:9}],lesson:lesson('現在被定身，八個人各自爆炸，不能移動。','兩個人若在同一小島的近角會互相炸到；前面必須站對斜角。')},
  {name:'Metamitosis',sec:.2,targets,hideBoss:true,arenaRects,frozenRoles:roles,status:Object.fromEntries(roles.map(k=>[k,'Bind'])),propsAt:towerProps,checks:[checkFloor,towerCheck],lesson:lesson('投影塔落下！每個人原地接一座。','塔的位置由觸手持有者實際站位決定，不是固定的一個答案點。')}
 ],{arenaHalfWidth:20,arenaHalfHeight:15});
}
// MMW Curtain Call author diagrams 054/058/059/060: cardinal restored
// floor sample, L puddle route, purple/yellow role split, TN-west/DPS-east
// chain break and diagonal safe pockets. Observed 5y puddles with 3s cast,
// cone 35y/120deg, spread6, chain20, chain splash4, flesh circle12.
// Actor placements (head, flesh and chain pairing) are diagram-derived
// samples, not a verified complete set of live permutations.
function m12act4(r){
 const purples=r(2)?TN:DPS,yellows=purples===TN?DPS:TN,side=r(2)?1:-1;
 const armP=[side*10.8,0],arm=cone(armP,side===1?Math.PI:0,2*Math.PI/3,35);
 const sideFor=k=>purples.includes(k)?-side:side;
 const floor=[[-10,-15,20,10],[-20,-5,40,10],[-10,5,20,10]];
 const start=cluster([-8,-12],roles),tight=p=>map((k,i)=>add(p,point(.28,i*TAU/8)));
 const path=[[-8,-6],[-8,0],[-1,0],[6,0]];
 const targets=map((k,i)=>[sideFor(k)*([8.4,9.5,9.5,8.4][i%4]),[-12.7,-4.3,4.3,12.7][i%4]]);
 const status=Object.fromEntries(roles.map(k=>[k,purples.includes(k)?'Rotting Flesh / α':'Bursting Grotesquerie / α']));
 const castTimes=[0,1.9,3.9,5.9,7.9],durations=[1.9,2,2,2,1];
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const hit=(h,p)=>dist([h.x,h.y],p)<=h.r&&Math.abs(Math.atan2(Math.sin(Math.atan2(p[1]-h.y,p[0]-h.x)-h.a),Math.cos(Math.atan2(p[1]-h.y,p[0]-h.x)-h.a)))<=h.arc/2;
 const actor=prop('object',armP,'Snake head',{r:2.5,color:'#8a493f'});
 function update(pos,mem,t,base){
  const time=t+base;
  for(const q of mem.data.ccPuddles||[])if(!q.done&&time>=q.due-1e-5){
   q.done=true;
   for(const k of roles)if(dist(pos[k],q.p)<=5)mem.tickFailures.push({who:k,msg:'腳下黃圈命中'});
  }
 }
 const propsAt=(m,s,t,base=0)=>[...((m.data.ccPuddles||[]).filter(q=>!q.done||base+t<q.due+.25).map(q=>prop('circle',q.p,'',{r:5,color:q.done?'#f25f507a':'#c98b58'}))),...(base+t>=3.1?[actor]:[])];
 const steps=castTimes.map((base,i)=>{
  const tagged=roles[r(8)];
  return {name:'Phagocyte Spotlight '+(i+1),sec:durations[i],arenaRects:floor,targets:i===4?tight([6,6]):tight(path[i]),boss:[0,-15],status,
  enter:(p,m)=>{m.data.ccPuddles??=[];m.data.ccPuddles.push({p:[...p[tagged]],due:base+3,done:false})},
  update:(p,m,t)=>update(p,m,t,base),propsAt:(m,s,t)=>propsAt(m,s,t,base),
  lesson:lesson(i===4?'第五個黃圈出來了！先往下躲，等上一個圈炸掉才穿回另一側。':'跟著大家放黃圈，前三個沿左側向南，再轉右走兩個。','黃圈有三秒讀條，每兩秒放一個，所以前後兩個可能同時在地板上。'),advisory:3};
 });
 steps.push({name:'Phagocyte Spotlight · last impact',sec:2,arenaRects:floor,targets,boss:[0,-15],status,propsAt:(m,s,t)=>propsAt(m,s,t,8.9),update:(p,m,t)=>update(p,m,t,8.9),lesson:lesson('前一個圈已炸！依紫、黃狀態找蛇頭兩側，從北至南散開。','最後一個黃圈還在讀條，往分散位置時不要站在裡面。')});
 steps.push({name:'Ravenous Reach',sec:2.9,arenaRects:floor,targets,boss:[0,-15],status,props:[actor],checks:[{kind:'custom',resolve:(p,m,fail,flash)=>{flash.push(arm);for(const k of roles)if(hit(arm,p[k])!==purples.includes(k))fail(k,'致死細胞或引爆細胞站錯半場')}}],lesson:lesson('紫色致死細胞必須吃蛇頭扇！黃色引爆細胞要去另一側。兩組都按從北到南分散。','紫色需要蛇頭攻擊解除，黃色不可吃。不要用平常躲扇形的直覺處理。'),advisory:3});
 steps.push({name:'Cell Shedding / Dramatic Lysis',sec:.3,arenaRects:floor,targets,boss:[0,-15],status,checks:[{kind:'spread',roles:yellows,r:6}],lesson:lesson('黃色還有分散！等爆炸發生再回中心。','引爆細胞會炸六米圓形，重疊就會炸到隊友。')});
 const flex=map((k,i)=>[(i<4?-1:1)*[5.7,13.4,13.4,5.7][i%4],[-13,-5,5,13][i%4]]);
 const pairs=TN.map((k,i)=>[k,DPS[3-i]]);
 const flip=r(2)?1:-1;
 const flesh=[[-9*flip,-13],[-15,0],[0,0],[15,0],[9*flip,13]];
 const safe=map((k,i)=>{const sx=i<4?-1:1,sy=-sx*flip;return [sx*(17.8+(i%2)*.4),sy*(12.4+Math.floor(i%4/2)*.4)]});
 const fleshProps=flesh.map(p=>prop('object',p,'Flesh',{r:2,color:'#b75761'}));
 steps.push({name:'Chain preparation',sec:4.8,targets:tight([0,0]),boss:[0,-15],status:Object.fromEntries(roles.map(k=>[k,'Bonds α'])),lesson:lesson('地板恢復長方形，大家回中央。記好：坦補往左，輸出往右。','先集合才不會在連線出現前提前拉開。'),advisory:3});
 const chainUpdate=(p,m,t=0)=>{for(const [a,b] of pairs){const key=a+b;if(m.data.ccBroken.includes(key)||dist(p[a],p[b])<20)continue;m.data.ccBroken.push(key);for(const k of [a,b]){memSplash(p,m,k,t);}}};
 function memSplash(p,m,k,t){m.data.ccSparks.push({p:[...p[k]],until:t+.3});for(const q of roles)if(q!==k&&dist(p[k],p[q])<=4)m.tickFailures.push({who:q,msg:'拉線爆炸波及隊友'})}
 steps.push({name:'Bonds α · tether break',sec:3.4,targets:flex,boss:[0,-15],propsAt:(m,s,t)=>[...fleshProps,...m.data.ccSparks.filter(x=>t<x.until).map(x=>prop('circle',x.p,'',{r:4,color:'#f25f507a'}))],enter:(p,m)=>{m.data.ccBroken=[];m.data.ccSparks=[]},linksAt:m=>pairs.filter(([a,b])=>!m.data.ccBroken.includes(a+b)).map(([a,b])=>[a,b,'#e87783']),
 update:chainUpdate,checks:[{kind:'custom',resolve:(p,m,fail)=>{for(const [a,b] of pairs)if(!m.data.ccBroken.includes(a+b)){fail(a,'連線未拉斷');fail(b,'連線未拉斷')}}}],lesson:lesson('線已經出現！坦補左、輸出右，按位置放射散開，確認線拉斷。','連線相距二十米才會斷，兩端各爆四米圓圈。不可以直接和同方向的隊友重疊。'),advisory:3});
 steps.push({name:'Burst',sec:4.4,targets:safe,boss:[0,-15],props:fleshProps,hazards:flesh.map(p=>circle(p,12)),lesson:lesson('線斷了快看五個肉塊的位置！在自己半場去沒有被肉塊圓形覆蓋的角落。','肉塊爆炸半徑十二米，只會留下兩個對角口袋。'),advisory:3});
 return phase('m12a-act4','Grotesquerie: Curtain Call','四運：十字地板 L 字五個黃圈、紫黃細胞、連線及肉塊對角爆炸。使用作者十字地板圖和拉線樣本；頭部、肉塊座標與配對為示意，未含後續致命災變及喋血三輪。',marks.m12a,start,steps,{arenaHalfWidth:20,arenaHalfHeight:15});
}
// Gray Nine fourth staging green replay. The original author gives the current
// B/D stack and A/C defam baits. Bossmod observes 10.5s first heavy slam,
// 5s pair spacing +1.2s defam impact, r5 stack (3 min), r20 defam.
// Training recap re-displays already acquired assignments, not native tethers.
// Eight assigned clones and two alternating orders; no unverified interception.
function m12grayGreen(r){
 const marksOrder=['A','1','B','2','C','3','D','4'];
 const slot=shuffle(roles,r),who=Object.fromEntries(marksOrder.map((mark,i)=>[mark,slot[i]]));
 const groupA=marksOrder.slice(0,4).map(k=>who[k]),groupC=marksOrder.slice(4).map(k=>who[k]);
 const aStack=[who.A,who['1']],cStack=[who.D,who['4']],aDef=[who.B,who['2']],cDef=[who.C,who['3']];
 const defFirst=r(2)===1,cardFirst=r(2)===1;
 const posFor=m=>{const p=marks.m12b.find(q=>q[0]===m);return [p[1],p[2]]};
 const initial=cluster([0,0],roles);
 const recapProps=marksOrder.map(k=>prop('clone',posFor(k),k+' · '+who[k],{r:1.35,color:groupA.includes(who[k])?'#75b6cd':'#bb8ed7'}));
 const steps=[{name:'Gray Nine · memory recap',sec:6,targets:initial,boss:[0,0],propsAt:(m,s,t)=>recapProps.filter(q=>t>=2.5||(/[ABCD]/.test(q.label.charAt(0))===cardFirst)).concat([prop('object',[0,-4],defFirst?'Defam first':'Stack first',{r:1.6,color:'#edc578'})]),lesson:lesson('先找自己名字在哪個投影。A1B2 是 A 組，C3D4 是 C 組。記住投影位置及第一波大圈／分攤，接下來不會再一直顯示。','這裡重播已接線的記憶資料，不是原場接線碰撞練習。第一與第二次大圈由投影分工決定。')}];
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 let last=0,defN=0,stackN=0;
 for(let i=0;i<4;i++){
  const def=defFirst?(i%2===0):(i%2!==0),n=def?defN++:stackN++;
  const aa=(def?aDef:aStack)[n],cc=(def?cDef:cStack)[n];
  const targets={...cluster([13.5,0],groupA),...cluster([-13.5,0],groupC)};
  if(def){targets[aa]=[0,-19.3];targets[cc]=[0,19.3]}
  const time=10.5+5*i+(def?1.2:0),sec=time-last;last=time;
  const resolve=(p,m,fail,flash)=>{
   if(def){for(const k of [aa,cc]){flash.push(circle(p[k],20));for(const q of roles)if(q!==k&&dist(p[k],p[q])<=20){fail(k,'灰九大圈命中隊友');fail(q,'灰九大圈命中隊友')}}}
   else {const all=[];for(const k of [aa,cc]){flash.push(circle(p[k],5,{positive:true}));const occ=roles.filter(q=>dist(p[k],p[q])<=5);if(occ.length<3)fail(k,'灰九分攤少於三人');all.push(...occ)}for(const k of roles)if(all.filter(q=>q===k).length>1)fail(k,'灰九分攤重疊')}
  };
  steps.push({name:'Gray Nine · green replay '+(i+1),sec,targets,boss:[0,0],checks:[{kind:'custom',resolve}],lesson:lesson(def?'輪到第 '+(n+1)+' 個大圈。A 組放 A 場邊，C 組放 C 場邊，其他人在 B／D 側躲。':'輪到第 '+(n+1)+' 次分攤。A 組去 B 王圈，C 組去 D 王圈，跟自己的投影組。',def?'大圈半徑二十米，必須離開人群且讓另一側也安全。':'分攤半徑五米，觀察模組至少需三人；MMW 分工四人一組。'),advisory:3});
 }
 return phase('m12b-gray-green','Gray Nine · green replay','灰九第四次心象投影：先回顧已取得的投影分組，依第一個分攤或大圈記憶處理四輪實際判定。未驗證接線碰撞、藍場與隕石塔；回顧不是原場時間軸。',marks.m12b,initial,steps,{arenaShape:'circle'});
}
// MMW P2 images 027–036 (4A1). Replay source BossMod Replication2.cs / cactbot 3092.5–3173.0.
// Clone coordinates, tether catch width and initial endpoint layout are schematic.
function m12replication2(r){
 const order=['A','1','B','2','C','3','D','4'],slot=shuffle(roles,r),who=Object.fromEntries(order.map((k,i)=>[k,slot[i]]));
 const byRole=Object.fromEntries(order.map(k=>[who[k],k])),left=['C','3','D','4'].map(k=>who[k]),right=['A','1','B','2'].map(k=>who[k]);
 const at=(radius,k)=>point(radius,-Math.PI/2+order.indexOf(k)*Math.PI/4),clone=k=>at(13,k),bossJump=[0,-12.5],origin=[0,0],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const fanMarks=['D','4','1','B'],fans=fanMarks.map(k=>who[k]),markStatus=Object.fromEntries(roles.map(k=>[k,byRole[k]]));
 const cloneFacing=k=>Math.atan2(-clone(k)[1],-clone(k)[0]);
 const cloneProps=order.map(k=>prop('clone',clone(k),who[k],{r:1.3,color:'#a4a5cc',modelCue:'clone'}));
 const types=shuffle(['stack','stack','cone','cone','defam','defam'],r),typeAssignments={stack:['B','D'],cone:['1','4'],defam:['2','3']},sideCounts={stack:0,cone:0,defam:0};
 const sources=[{p:origin,type:'boss',wanted:who.A},...types.map((type,i)=>({p:point(10,-Math.PI/2+i*Math.PI/3),type,wanted:who[typeAssignments[type][sideCounts[type]++]]}))];
 const colors={boss:'#ba8ddd',stack:'#f5c75c',cone:'#e57665',defam:'#70c0ec'},symbol={boss:'Boss',stack:'Stack',cone:'Cone',defam:'Defam'};
 let start=map((k,i)=>at(4,order[i]));
 const cloneCue={name:'Staging · Understudy',sec:21.3,targets:start,boss:origin,propsAt:(m,s,t)=>cloneProps.filter((p,i)=>Math.floor((i%4)/1)*1.5<=t),lesson:lesson('從 AC 起成對出現投影！看自己的名字在哪個位置，記好標點。','下一步接線按投影標點分工，而不是固定職能。')};
 const intended=Object.fromEntries(sources.map((s,i)=>[s.wanted, i===0?[0,-2]:[s.p[0]*.72,s.p[1]*.72]]));intended[who.C]=[0,17];
 // Schematic intercept: actual movement crosses the inner segment around each source;
 // no exact in-game tether collision radius or initial random tether owner claimed.
 const staging=map(k=>[...intended[k]]);
 const sourceProps=sources.slice(1).map(s=>prop('clone',s.p,symbol[s.type],{r:1.6,color:colors[s.type],modelCue:'clone'}));
 const lock=(p,m)=>{const assigned={};for(const [i,s] of sources.entries()){const near=roles.slice().sort((a,b)=>dist(p[a],staging[s.wanted])-dist(p[b],staging[s.wanted]));const k=near.find(k=>!Object.values(assigned).includes(k)&&dist(p[k],staging[s.wanted])<2.0);if(k)assigned[i]=k;}m.data.repOwners=assigned};
 const tether={name:'Replication · intercept / lock',sec:8,targets:staging,boss:origin,props:sourceProps,
 enter:(p,m)=>{m.data.repOwners={};m.data.repLock=false},update:(p,m,t)=>lock(p,m),linksAt:(m,s,t)=>sources.map((q,i)=>[q.p,m.data.repOwners[i]||roles[(i+2)%8],colors[q.type]]),
 checks:[{kind:'custom',resolve:(p,m,fail)=>{lock(p,m);for(const [i,s] of sources.entries())if(m.data.repOwners[i]!==s.wanted)fail(s.wanted,'接線分工錯誤')}}],after:(p,m)=>{m.data.repLock=true},lesson:lesson('A 接本體；1／4 扇形、B／D 分攤、2／3 大圈，C 不接。右側由 A 順時針找第一個同類，左側逆時針找另一個。','移到指定分身內側截取線；此處是示意接線區域，並非原場精確碰撞。')};
 const lockedLinks=m=>sources.map((q,i)=>[q.p,m.data.repOwners[i]||q.wanted,'#e2d4b3']);
 const baits={D:[-9,-16],4:[-3.6,-18.8],1:[3.6,-18.8],B:[9,-16]};
 const first=map(k=>{const mark=byRole[k];return baits[mark]||({A:bossJump,2:[18,5.5],3:[-18,5.5],C:[0,19]})[mark]});
 const hit=(h,p)=>dist([h.x,h.y],p)<=h.r&&(h.kind!=='cone'||Math.abs(Math.atan2(Math.sin(Math.atan2(p[1]-h.y,p[0]-h.x)-h.a),Math.cos(Math.atan2(p[1]-h.y,p[0]-h.x)-h.a)))<=h.arc/2);
 const failAOE=(p,fail,flash,h,exempt=[])=>{flash.push(h);for(const k of roles)if(!exempt.includes(k)&&hit(h,p[k]))fail(k,'被範圍攻擊命中')};
 const jump={name:'Firefall Splash',sec:6,targets:first,boss:origin,props:sourceProps,linksAt:lockedLinks,checks:[{kind:'custom',resolve:(p,m,fail,flash)=>{const k=who.A;m.data.repJump=[...p[k]];failAOE(p,fail,flash,circle(p[k],5),[k]);}}],lesson:lesson('A 到北側引本體跳；D、4、1、B 在北側外圍分開。2/3 在兩側偏南，C 南邊場邊。','先跳五米圓圈，再點最近四人細扇；不要急著移動。')};
 const landedBoss=m=>m.data.repJump||bossJump;
 const waves={name:'Scalding Waves',sec:.7,targets:first,boss:bossJump,bossAt:landedBoss,checks:[{kind:'custom',resolve:(p,m,fail,flash)=>{const o=m.data.repJump||bossJump,selected=roles.filter(k=>k!==who.A).sort((a,b)=>dist(p[a],o)-dist(p[b],o)).slice(0,4);m.data.repFans=selected;for(const k of selected)failAOE(p,fail,flash,cone(o,Math.atan2(p[k][1]-o[1],p[k][0]-o[0]),Math.PI/18,50),[k,who.A]);if(fans.some(k=>!selected.includes(k)))for(const k of selected)fail(k,'最近四扇引導錯誤')}}],lesson:lesson('先不要動！等四道細扇判定。','實際依本體跳點到玩家距離選最近四人。')};
 const defam={name:'Mana Burst',sec:1.4,targets:first,boss:bossJump,bossAt:landedBoss,checks:[{kind:'custom',resolve:(p,m,fail,flash)=>{const o=m.data.repJump||bossJump,far=roles.slice().sort((a,b)=>dist(p[b],o)-dist(p[a],o))[0];for(const k of [who['2'],who['3'],far])failAOE(p,fail,flash,circle(p[k],20),[k]);if(far!==who.C)fail(far,'本體最遠大圈引導錯誤')}}],lesson:lesson('大圈真的爆完才靠近人群！','兩條大圈線加本體最遠點名，半徑二十米。錯位會波及隊友；後續倒地／擊退不模擬。')};
 const groups={...cluster([-7,-8],left),...cluster([7,-8],right)},outward={[who['4']]:Math.PI,[who['1']]:0};
 const stackStep={name:'Heavy Slam',sec:5.6,targets:groups,boss:bossJump,bossAt:landedBoss,checks:[{kind:'custom',resolve:(p,m,fail,flash,guide)=>{const memberships={};for(const [k,expected] of [[who.D,left],[who.B,right]]){const h=circle(p[k],5,{positive:true});flash.push(h);const occ=roles.filter(q=>hit(h,p[q]));if(occ.length<3)for(const q of occ)fail(q,'分攤人數不足');for(const q of occ)memberships[q]=(memberships[q]||0)+1;for(const q of [...new Set([...occ.filter(q=>!expected.includes(q)),...expected.filter(q=>!occ.includes(q))])])guide.push({who:q,msg:'MMW 順位建議：四人分攤分工偏離（攻略提醒，不計機制失誤）'});}for(const q of roles)if(memberships[q]>1)fail(q,'同時承受兩個分攤');}}],lesson:lesson('現在左右各四人分攤：C3D4 左、A1B2 右。','兩個分攤分別以 B、D 線玩家為中心。')};
 const coneT={...groups,[who['4']]:[-9.5,-8],[who['1']]:[9.5,-8]};
 const coneStep={name:'Hemorrhagic Projection',sec:1.2,targets:coneT,boss:bossJump,bossAt:landedBoss,facingTargets:outward,checks:[{kind:'custom',resolve:(p,m,fail,flash)=>{for(const k of [who['4'],who['1']])failAOE(p,fail,flash,cone(p[k],m.facing[k],Math.PI/4,50),[k]);}}],lesson:lesson('1／4 面朝場外引扇，其他人不要站在他們前面。','這次扇形跟著玩家實際面向；用面向控制轉身。')};
 const heading=r(4)*Math.PI/2,kickTarget=cluster(add(bossJump,point(5,heading+Math.PI)),roles);for(const k of roles)if(dist(kickTarget[k],origin)>19)kickTarget[k]=point(19,Math.atan2(kickTarget[k][1],kickTarget[k][0]));
 const conePrep={name:'Hemorrhagic Projection',sec:.6,targets:coneT,boss:bossJump,bossAt:landedBoss,facingTargets:outward,lesson:lesson('1／4 現在準備朝場外轉身。','確認其他隊友不在扇形方向。')};
 coneStep.name='Hemorrhagic Projection · Snaking Kick cast';coneStep.bossHeading=heading;
 coneStep.lesson=lesson('蛇踢開始讀條了！先完成 1／4 外扇，再去王背後。','本次扇形依玩家面向，王的面向則是後續半場刀的讀條預兆。');
 const kick={name:'Snaking Kick',sec:3.8,targets:kickTarget,boss:bossJump,bossAt:landedBoss,bossHeading:heading,checks:[{kind:'custom',resolve:(p,m,fail,flash)=>failAOE(p,fail,flash,cone(m.data.repJump||bossJump,heading,Math.PI,40))}],lesson:lesson('王轉面向了！全員到背後。','前方一百八十度半場刀，分攤完不要愣住。')};
 // Replay fan targets are the actual first four selected. Position diagram 033:
 // A/C pair baits in two groups below north clone, and four north fans outside.
 const far=r(2)===1;
 const replayFirst=map(k=>{const mark=byRole[k];if(baits[mark])return baits[mark];const sx=['3','C'].includes(mark)?-1:1;const isBait=mark==='A'||mark==='C';return [sx*(far?(isBait?11.2:8.5):(isBait?5.4:7.6)),far?-7:-10];});
 const replayProps=cloneProps.map((p,i)=>({...p,facingCue:cloneFacing(order[i])}));
 const replayNeutral=map(k=>{const mark=byRole[k];if(baits[mark])return baits[mark];const sx=['3','C'].includes(mark)?-1:1;return [sx*8.3,-9];});
 const replayWait={name:'Recovery',sec:7.2,targets:replayNeutral,boss:bossJump,bossAt:landedBoss,lesson:lesson('蛇踢結束，先回準備位置。','等重現讀條和遠近提示；不要預判遠近。')};
 const replayStart={name:'Reenactment',sec:3,targets:replayNeutral,boss:bossJump,bossAt:landedBoss,props:replayProps,lesson:lesson('投影按 AC、13、BD、24 重現！B D 1 4 回北邊引原本的細扇；A／C 依讀條引導成對分攤。','北投影有小圈，南投影有大圈。原扇點名鎖定前四人，不是重新找最近。')};
 const replayAwait={name:'Reenactment · Await cast',sec:3.1,targets:replayNeutral,boss:bossJump,bossAt:landedBoss,props:replayProps,lesson:lesson('看著王的讀條，準備辨認遠近。','遠近提示尚未出現。')};
 const replayJump={name:far?'Netherwrath Far':'Netherwrath Near',sec:5,targets:replayFirst,boss:bossJump,bossAt:landedBoss,props:replayProps,checks:[{kind:'custom',resolve:(p,m,fail,flash)=>failAOE(p,fail,flash,circle(clone('A'),5))}],lesson:lesson(far?'遠界陰怒：A、C 稍離王，搭檔跟上！':'近界陰怒：A、C 靠近王，搭檔稍在外。','北投影的小圈要留空。先判小圈，再判成對分攤／大圈。')};
 const pair={name:'Timeless Spite / Mana Burst replay',sec:1.2,targets:replayFirst,boss:bossJump,bossAt:landedBoss,props:replayProps,checks:[{kind:'custom',resolve:(p,m,fail,flash,guide)=>{failAOE(p,fail,flash,circle(clone('C'),20));const o=m.data.repJump||bossJump,targets=roles.slice().sort((a,b)=>(dist(p[a],o)-dist(p[b],o))*(far?-1:1)).slice(0,2);const memberships={};for(const k of targets){const h=circle(p[k],6,{positive:true});flash.push(h);const occ=roles.filter(q=>hit(h,p[q]));if(occ.length!==2)for(const q of occ)fail(q,'雙人分攤人數錯誤');for(const q of occ)memberships[q]=(memberships[q]||0)+1;}for(const q of roles)if(memberships[q]>1)fail(q,'同時承受兩個分攤');// MMW allows the agreed ranged partner in either 3C or A2 to bait.
 if(!targets.some(q=>[who.C,who['3']].includes(q))||!targets.some(q=>[who.A,who['2']].includes(q)))for(const q of targets)guide.push({who:q,msg:'MMW 順位建議：遠近分攤應由兩組各一人引導（攻略提醒，不計機制失誤）'});}}],lesson:lesson(far?'遠界陰怒：A、C 稍離王，搭檔跟上！':'近界陰怒：A、C 靠近王，搭檔稍在外。','由實際距離選兩人，六米雙人分攤；不能重疊。A/C 為預設，亦可由同組遠程搭檔引導，開打前先約定。')};
 const replayFan={name:'Scalding Waves replay',sec:.4,targets:replayFirst,boss:bossJump,bossAt:landedBoss,props:replayProps,checks:[{kind:'custom',resolve:(p,m,fail,flash)=>{const o=clone('A');for(const k of m.data.repFans||fans)failAOE(p,fail,flash,cone(o,Math.atan2(p[k][1]-o[1],p[k][0]-o[0]),Math.PI/18,50),[k]);}}],lesson:lesson('原本四扇的點名玩家貼邊分開！','重播追蹤最初四個被點名的人。')};
 const dodgeNE=cluster([12,-13],roles),dodgeNW=cluster([-12,-13],roles),sideGroups={...cluster(clone('D'),['H1','H2','D3','D4']),...cluster(clone('B'),['MT','ST','D1','D2'])};
 const replayDodge=(mk,dm,targets)=>({name:'Reenactment · '+mk+'/'+dm,sec:4,targets,boss:bossJump,bossAt:landedBoss,props:replayProps,hazards:[cone(clone(mk),cloneFacing(mk),Math.PI/4,50),circle(clone(dm),20)],lesson:lesson('先躲 '+mk+' 投影面向的扇和 '+dm+' 投影大圈，等傷害判定後才能分攤。','留意投影面向箭頭：本練習採朝內的代表方向。安全區在扇形外、大圈對側。')});
 const replayStack={name:'Heavy Slam replay · B/D',sec:4,targets:sideGroups,boss:bossJump,bossAt:landedBoss,props:replayProps,checks:[{kind:'custom',resolve:(p,m,fail,flash,guide)=>{for(const [k,expected] of [['B',['MT','ST','D1','D2']],['D',['H1','H2','D3','D4']]]){const h=circle(clone(k),5,{positive:true});flash.push(h);const occ=roles.filter(q=>hit(h,p[q]));if(!occ.length)for(const q of roles)fail(q,'投影分攤無人承受');if(occ.length>4)for(const q of occ)fail(q,'投影分攤超過四人');for(const q of [...new Set([...occ.filter(q=>!expected.includes(q)),...expected.filter(q=>!occ.includes(q))])])guide.push({who:q,msg:'MMW 順位建議：四人分攤分工偏離（攻略提醒，不計機制失誤）'});}}}],lesson:lesson('近戰組去東側 B，遠程組去西側 D，與投影一起分攤。','觀察模組記錄每組一至四人；MMW 建議指定四人一組。空分攤會全屏及持續傷害。')};
 return phase('m12b-replication2','Replication 2','二運：隨機投影與示意截線、落火飛濺、分攤／外扇、蛇踢及四輪時空重現；場標依作者 4A1，接線碰撞寬度、投影座標、朝內的投影面向及 NPC 路徑為示意。截線失誤後按攻略分工繼續，未重現錯誤連線後果；未驗證同場原始戰鬥紀錄。',marks.m12b,start,[cloneCue,tether,jump,waves,defam,stackStep,conePrep,coneStep,kick,replayWait,replayStart,replayAwait,replayJump,pair,replayFan,replayDodge('1','3',dodgeNE),replayStack,replayDodge('4','2',dodgeNW)],{arenaShape:'circle'});
}

export function getPhases(seed='early8'){const r=rnd(seed);return [m9half(r),m9cage(r),m9saws(r),m9aether(r),m10protean(r),m10wave(r),m10fire(r),m10air(r),m10jail(r),m10split(r),m10finale(r),m11weapons(r),m11orbital(r),m11stampede(r),m11towers(r),m12orbs(r),m12act1(r),m12coil(r),m12replication1(r),m12blood(r),m12kick(r),m12act3(r),m12act4(r),m12grayGreen(r),m9deadly(r),m12replication2(r)]}

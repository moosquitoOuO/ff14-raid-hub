import {roles,DPS,groups,dist,shuffle,byRole,place,near,spread,stack,circle,donut,rect,cone,prop,rotate} from './helpers.mjs';
import {hit} from './rules.mjs';
const T=['MT','ST'], N=roles.filter(k=>!T.includes(k)), C=[0,0], dragon=[[-22,0],[22,0]];
const rand=(r,a)=>a[Math.floor(r()*a.length)], sign=r=>rand(r,[-1,1]);
const fail=(who,msg)=>({who,msg});
const point=(p,rs=roles,r=2.3)=>near(p,r,rs);
const roleChecks=(p,r=2)=>roles.map(k=>point(p[k],[k],r));
const occupied=(pos,who,p,r)=>who.filter(k=>dist(pos[k],p)<=r);
const group=(rs,p,r=2)=>({kind:'stack',roles:rs,r,target:rs[0],message:'分攤範圍內人數錯誤'});
// BossMod P6WyrmsbreathCone: separate forward breath from the sole glowing dragon; length 50, estimated half-angle 15°.
const mouthHazards=glow=>glow===2?[]:[cone(dragon[glow],glow===0?0:Math.PI,50,Math.PI/6,{message:'亮嘴龍正面吐息'})];
const dragons=[prop([-19,0],'邪龍','#d481bb',2),prop([19,0],'聖龍','#a9e4fa',2)];
const team=(p)=>place([[roles,p]]);
const west=roles.slice().sort((a,b)=>roles.indexOf(a)-roles.indexOf(b));
function motionStep(name,sec,targets,opts={}){return {name,sec,targets,...opts};}
function poisonPass(from,to,sec,at=C){
 const other=roles.filter(k=>k!==from&&k!==to);
 const targets=place([[[from,to],at],...other.map((k,i)=>[[k],[Math.cos(i*Math.PI/3)*7+at[0],Math.sin(i*Math.PI/3)*5.5+at[1]]])]);
 // The north edge checkpoint needs all nonparticipants on the arena side.
 if(at[1]<-10)other.forEach((k,i)=>targets[k]=[(i-2.5)*4,at[1]+6]);
 return motionStep('傳毒・'+from+' → '+to,sec,targets,{props:dragons,status:{[from]:'滅殺誓言（毒）',[to]:'接毒'},cue:'誓言即將到期・'+(at[1]<-10?'北側場邊':'場中央'),checks:[group([from,to],at,5),{kind:'near',x:at[0],y:at[1],r:at[1]<-10?4:3,roles:[from,to],message:at[1]<-10?'最後傳毒必須在北側集合區':'必須在場中央傳毒'}]});
}
function wb1(r,poison){
 const red=shuffle(N,r).slice(0,3), color=k=>red.includes(k)?'火':'冰';
 const pairs=[['H1','D1'],['D4','D3'],['H2','D2']];
 const a=pairs.findIndex(p=>p.every(k=>red.includes(k))),b=pairs.findIndex(p=>p.every(k=>!red.includes(k)));
 if(a>=0&&b>=0)[pairs[a][1],pairs[b][1]]=[pairs[b][1],pairs[a][1]];
 const spots=[[-6.5,19],[0,8.5],[6.5,19]];
 const glow=rand(r,[0,1,2]), single=glow===2?null:glow===0?'ST':'MT';
 const tanks=single?[[-12,-12],[12,-12]]:[[-.6,-9],[.6,-9]];
 const targets=place([...pairs.map((p,i)=>[p,spots[i]]),[['MT'],tanks[0]],[['ST'],tanks[1]]]);
 const status=Object.fromEntries(N.map(k=>[k,color(k)+'線']));
 const checkCones=(p)=>N.flatMap(k=>{const o=dragon[red.includes(k)?0:1],q=p[k],a=Math.atan2(q[1]-o[1],q[0]-o[0]),h=cone(o,a,100,Math.PI/9);const partner=pairs.find(pair=>pair.includes(k)).find(x=>x!==k);return roles.filter(j=>j!==k&&j!==partner&&hit(h,p[j])).map(j=>fail(j,'冰火吐息掃到別組'));});
 const checks=pairs.flatMap((p,i)=>[group(p,spots[i],2.5),point(spots[i],p,3)]);
 const initial=place([[['H1','D1'],spots[0]],[['D4','D3'],spots[1]],[['H2','D2'],spots[2]],[['MT'],[-13,-4]],[['ST'],[13,-4]]]);
 const props=[...dragons.map((d,i)=>({...d,label:`${i?'聖':'邪'}龍${glow===2||glow===i?'亮嘴':''}`}))];
 return motionStep('冰火線 1・南三角',18.5,targets,{initial,status,props,hazards:mouthHazards(glow),links:N.map(k=>[red.includes(k)?dragon[0]:dragon[1],k,red.includes(k)?'#f78b78':'#80c8ff']),cue:'六人線色：'+N.map(k=>k+color(k)).join(' / '),checks:[...checks,...(single?[{kind:'spread',roles:[single],r:15,message:'坦克爆炸波及隊友'}]:[group(T,C,6)])],custom:(pos)=>[...checkCones(pos),...T.filter(k=>dist(pos[k],targets[k])>3).map(k=>fail(k,'坦克嘴部判定站位錯誤'))]});
}
function hpStack(sec){const centers=[[0,-10],[0,10]],healers=['H1','H2'],targets=place(groups.map((g,i)=>[g,centers[i]]));return motionStep('雙龍均血・44 分攤',sec,targets,{props:dragons,cue:'無盡輪迴：北 H1 組、南 H2 組（龍血量檢查）',checks:groups.flatMap((g,i)=>[{kind:'stack',target:healers[i],roles:g,r:4,message:'無盡輪迴補師四人分攤錯誤'},point(centers[i],g,4)])});}
function wings(r,n,sec){
 const ns=sign(r), head=rand(r,['抬頭','低頭']), far=head==='抬頭', dive=sign(r), tail=!!rand(r,[0,1]);
 let targets;
 if(n===1){
  const sx=-dive*11,sy=ns*11,tankX=sx+(far?-9:9),partyX=sx+(far?9:-9);
  targets={...place([[N,[partyX,sy]]]),MT:[tankX,sy+ns*9],ST:[tankX,sy-ns*9]};
 }else{
  const y=ns*(tail?15.75:4),edge=far?-20:20;
  targets={...place([[N,[far?20:-20,y]]]),MT:[edge,y],ST:[0,y]};
 }
 const hazards=[rect([0,-ns*11],0,42,22,{message:'聖龍翼斬'})];
 if(n===1)hazards.push(rect([dive*11,0],0,22,42,{message:'邪龍半場俯衝'}));
 else if(tail)hazards.push(rect(C,0,50,16,{message:'Hot Tail 中線'}));
 else hazards.push(rect([0,20],0,50,21,{message:'Hot Wing 外側'}),rect([0,-20],0,50,21,{message:'Hot Wing 外側'}));
 const cue=`聖龍${head}、${ns>0?'北':'南'}翼亮${n===1?`；邪龍在${dive>0?'東':'西'}側俯衝`:`；邪龍 ${tail?'Hot Tail':'Hot Wing'}`}`;
 return motionStep('神聖之翼 '+n,sec,targets,{props:n===1?[dragons[1],prop([dive*11,-18],'邪龍','#a759a4',1.2)]:dragons,cue,hazards,custom:(pos)=>{
 const sorted=roles.slice().sort((a,b)=>(far?-1:1)*(dist(pos[a],dragon[1])-dist(pos[b],dragon[1])));const b=sorted.slice(0,2);
 const axis=n===1?1:0,side=n===1?ns:(far?-1:1),mt=side*pos.MT[axis],st=side*pos.ST[axis];
 const assignment=[...(mt<13?[fail('MT','TUUF MT 要靠場外側')]:[]),...(Math.abs(st)>10?[fail('ST','TUUF ST 要靠場中央')]:[]),...(mt-st<7?T.map(k=>fail(k,'TUUF MT 外側／ST 中央分配反了')):[])];
 return [...assignment,...T.filter(k=>!b.includes(k)).map(k=>fail(k,'沒有接到聖龍最'+(far?'遠':'近')+'兩人坦克攻擊')),...b.flatMap(t=>roles.filter(k=>k!==t&&dist(pos[t],pos[k])<10).map(k=>fail(k,'坦克翼斬範圍重疊')))];
 }});
}
function wroth(r,initial){
 const lane=rand(r,[-1,0,1]), wall=lane===-1?1:-1, side=sign(r), x=wall*20,y=side*12.5;
 const assigned=shuffle(roles,r), purple=west.filter(k=>assigned.slice(0,4).includes(k)),white=west.filter(k=>assigned.slice(4,6).includes(k)),none=west.filter(k=>assigned.slice(6).includes(k));
 const stackAnchor=rand(r,roles);
 const label=Object.fromEntries(roles.map(k=>[k,purple.includes(k)?'分散 '+(purple.indexOf(k)+1):white.includes(k)?'分攤 鎖'+(white.indexOf(k)+1):'無職 禁'+(none.indexOf(k)+1)]));
 // Tuufless examples show three non-collinear emitters in each cluster, same local motif.
 // Screenshot measurements: center group approx (-3,-3),(3,0),(-2,3); far groups translated ~12y.
 const eye2=[sign(r)*12,-side*12],eye3=eye2.map(x=>-x);
 const eyeGroups=[[0,0],eye2,eye3].map(([x,y])=>[[-3,-3],[3,0],[-2,3]].map(([dx,dy])=>[x+dx,y+dy]));
 const cross=(x,y)=>[rect([x,0],0,6,42,{message:'十字火縱向爆炸'}),rect([0,y],0,42,6,{message:'十字火橫向爆炸'})];
 const crossSet=i=>eyeGroups[i].flatMap(p=>cross(...p));
 const dragonProps=[dragons[0],prop([lane*11,-18],'聖龍','#a7deff',1.6)];
 const eyeProps=eyeGroups.map((g,i)=>g.map(p=>prop(p,String(i+1),'#e1ac77',.85)));
 const props=[...dragonProps,...eyeProps.flat()];
 // The training step starts with Hraesvelgr already visible. Preserve the observed
 // relative order: center eyes, second group +2s, third group +3s later. Visual only.
 // Sources: https://ffxiv.tuufless.com/elemental/dsr/06_double_dragons/#wroth-flames
 // https://github.com/awgil/ffxiv_bossmod/blob/master/BossMod.Ultimate/Endwalker/Ultimate/DSW2/DSW2States.cs#L573-L596
 const visibleEyes=t=>[...dragonProps,...eyeProps.slice(0,t>=5?3:t>=2?2:1).flat()];
 const dive=rect([lane*11,0],0,22,42,{message:'聖龍俯衝'});
 const positions=[[x,y],[x-wall*6.8,y],[x-wall*13.6,y],[-wall*.5,y-side*4.1]];
 const compact=q=>Object.fromEntries(roles.map((k,i)=>[k,[q[0]+(i%4-1.5)*.18,q[1]+Math.floor(i/4)*.2]]));
 const puddleHits=(pos,mem)=>roles.flatMap(k=>(mem.wrothPuddles||[]).filter(p=>dist(pos[k],p)<=6).map(()=>fail(k,'仍踏在既有死亡輪迴地火')));
 // Capture the actual bait target position at each completed hit (not prescribed bot coordinates).
 const record=(pos,mem)=>{mem.wrothPuddles??=[];mem.wrothPuddles.push([...pos[stackAnchor]]);};
 const puddleTick=(pos,mem,t)=>{const puddles=mem.wrothPuddles||[];const active=t>=1.3?puddles:puddles.slice(0,-1);return roles.filter(k=>active.some(p=>dist(pos[k],p)<=6)).map(k=>fail(k,'停留或穿過先前死亡輪迴地火'));};
 const steps=positions.map((p,i)=>motionStep('十字火・第 '+(i+1)+' 次分攤',i===0?16.2:i===1?1.7:1.6,compact(p),{...(i===0?{initial,props:visibleEyes(0),propsAt:(_mem,_step,t)=>visibleEyes(t)}:{props}),status:label,marks:[stackAnchor],cue:`${i===0?'聖龍與三組眼：等第一擊':'跟團避開火圈與十字線'}；${purple.map(k=>k+label[k]).join(' ')} ${white.map(k=>k+label[k]).join(' ')} ${none.map(k=>k+label[k]).join(' ')}`,hazards:[...(i===0?[dive]:[]),...(i===2?crossSet(0):i===3?crossSet(1):[])],checks:[{kind:'stack',roles,r:6,target:stackAnchor,message:'死亡輪迴需全隊分攤'}],custom:(pos,mem)=>i===0?[]:puddleHits(pos,mem),tickCheck:i===0?undefined:puddleTick,effects:(pos,mem)=>{if(i===0)mem.wrothPuddles=[];record(pos,mem);}}));
 // Third cross resolves after the last bait; move toward middle before final debuff split.
 steps.push(motionStep('十字火・第三組十字',3.5,compact(C),{props,status:label,cue:'第四次分攤後，躲第三組十字爆，再看燃燒之翼／尾',hazards:crossSet(2),checks:[{kind:'stack',roles,r:6,target:stackAnchor}],custom:puddleHits,tickCheck:puddleTick}));
 const tail=!!rand(r,[0,1]);
 const pS=tail?[[0,-side*10.5],[-6,-side*10.5],[-12,-side*10.5],[-18,-side*10.5]]:[[-2.5,0],[-8.5,-side*4],[-8.5,side*4],[-16.5,0]];
 const pT=tail?[[9,-side*10.5],[18,-side*10.5]]:[[5,0],[15,0]];
 const targets=place([...purple.map((k,i)=>[[k],pS[i]]),...white.map((k,i)=>[[k,none[i]],pT[i]])]);
 const hazards=tail?[rect(C,0,50,16,{message:'Hot Tail 中線'})]:[rect([0,20],0,50,21,{message:'Hot Wing 外側'}),rect([0,-20],0,50,21,{message:'Hot Wing 外側'})];
 steps.push(motionStep('十字火・四散兩分攤',5.6,targets,{props:dragons,status:label,cue:`邪龍 ${tail?'Hot Tail':'Hot Wing'}；${roles.map(k=>k+label[k]).join(' / ')}`,hazards,checks:[spread(purple,5),...white.map((k,i)=>group([k,none[i]],C,4)),...roles.map(k=>point(targets[k],[k],2.4))],custom:puddleHits,tickCheck:puddleTick}));
 return steps;
}
function wb2(r,variant){
 const red=shuffle(N,r).slice(0,3), blue=N.filter(k=>!red.includes(k));
 const fire=k=>red.includes(k), glow=rand(r,[0,1,2]);
 const d3fire=fire('D3'), lone=d3fire?0:1;
 const d3x=glow===2?0:glow===0?-6:6;
 const left=blue.filter(k=>k!=='D3'), right=red.filter(k=>k!=='D3');
 const leftSlots=left.length===3?[[-14.7,-12.7],[-8.1,-17.5],[0,-19.4]]:[[-14.7,-12.7],[-8.1,-17.5]];
 const rightSlots=right.length===3?[[14.7,-12.7],[8.1,-17.5],[0,-19.4]]:[[14.7,-12.7],[8.1,-17.5]];
 const set=(rs,ps)=>rs.map((k,i)=>[[k],ps[i]]);
 const sort=(a)=>a.sort((a,b)=>Number(!['H1','H2','D4'].includes(a))-Number(!['H1','H2','D4'].includes(b))).reverse();
 sort(left);sort(right);
 const northRole=(left.length===3?left:right).at(-1),inNorth=p=>Math.abs(p[0])<=5&&p[1]<=-14;
 const tanks=glow===2?[[-.7,2],[.7,2]]:[[-14.5,12.7],[14.5,12.7]];
 let targets=place([...set(left,leftSlots),...set(right,rightSlots),[['D3'],[d3x,glow===2?19.4:18.8]],[['MT'],tanks[0]],[['ST'],tanks[1]]]);
 const fixed=variant==='tw-pf';
 if(fixed){
  const slots={H1:[0,-20.8],H2:[0,20.8],D1:[-3.4,10.2],D2:[4,-10.8],D3:[-8.3,19.3],D4:[8,-19.4]};
  const beamSafe=q=>!mouthHazards(glow).some(h=>hit(h,q))&&N.every(k=>{const o=dragon[fire(k)?0:1],v=slots[k],a=Math.atan2(v[1]-o[1],v[0]-o[0]);return !hit(cone(o,a,100,Math.PI/9),q);});
  const candidates=(test,goal)=>{const picks=[];for(let x=-20;x<=20;x++)for(let y=-20;y<=20;y++){const q=[x,y];if(test(q)&&beamSafe(q))picks.push(q);}return picks.sort((a,b)=>dist(a,goal)-dist(b,goal));};
  if(glow===2){const c=candidates(q=>Math.abs(q[0])<=7&&Math.abs(q[1])<=7&&N.every(k=>dist(q,slots[k])>6.5),C).find(q=>beamSafe([q[0]+.2,q[1]])&&beamSafe([q[0]-.2,q[1]]));targets={...slots,MT:[c[0]-.2,c[1]],ST:[c[0]+.2,c[1]]};}
  else {const solo=glow===0?'ST':'MT',other=solo==='MT'?'ST':'MT',sgn=solo==='MT'?-1:1;const t=candidates(q=>q[0]*sgn>11&&q[1]*sgn>8&&N.every(k=>dist(q,slots[k])>15),[sgn*17,sgn*12])[0];const nt=candidates(q=>q[0]*sgn<0&&dist(q,t)>15,[sgn*-13,sgn*-10])[0];targets={...slots,[solo]:t,[other]:nt};}
 }
 if(!fixed){
  const slots=Object.fromEntries(N.map(k=>[k,targets[k]]));
  const safe=q=>!mouthHazards(glow).some(h=>hit(h,q))&&N.every(k=>{const o=dragon[fire(k)?0:1],v=slots[k],a=Math.atan2(v[1]-o[1],v[0]-o[0]);return !hit(cone(o,a,100,Math.PI/9),q);});
  const candidates=(test,goal)=>{const picks=[];for(let x=-20;x<=20;x++)for(let y=-20;y<=20;y++){const q=[x,y];if(test(q)&&safe(q))picks.push(q);}return picks.sort((a,b)=>dist(a,goal)-dist(b,goal));};
  if(glow===2){const c=candidates(q=>Math.abs(q[0])<=7&&Math.abs(q[1])<=7&&N.every(k=>dist(q,slots[k])>6.5),[0,2]).find(q=>safe([q[0]+.2,q[1]])&&safe([q[0]-.2,q[1]]));targets={...slots,MT:[c[0]-.2,c[1]],ST:[c[0]+.2,c[1]]};}
  else {const solo=glow===0?'ST':'MT',other=solo==='MT'?'ST':'MT',sgn=solo==='MT'?-1:1;const t=candidates(q=>q[0]*sgn>10&&q[1]>8&&N.every(k=>dist(q,slots[k])>15),[sgn*14.5,12.7])[0];const nt=candidates(q=>q[0]*sgn<0&&q[1]>5&&dist(q,t)>15,[sgn*-14.5,12.7])[0];targets={...slots,[solo]:t,[other]:nt};}
 }
 const status=Object.fromEntries(N.map(k=>[k,(fire(k)?'火線':'冰線')+(!fixed&&k===northRole?'・正北（補／法）':'')]));
 const beamChecks=(p)=>N.flatMap(k=>{const o=dragon[fire(k)?0:1],a=Math.atan2(p[k][1]-o[1],p[k][0]-o[0]);const h=cone(o,a,100,Math.PI/9);return roles.filter(j=>j!==k&&hit(h,p[j])).map(j=>fail(j,'雙重吐息線重疊'));});
 const step=motionStep('冰火線 2・'+(fixed?'固定':'5-1'),10.8,targets,{initial:team([0,3]),props:dragons.map((d,i)=>({...d,label:`${i?'聖':'邪'}龍${glow===2||glow===i?'亮嘴':''}`})),status,hazards:mouthHazards(glow),links:N.map(k=>[fire(k)?dragon[0]:dragon[1],k,fire(k)?'#f78b78':'#80c8ff']),cue:N.map(k=>k+status[k]).join(' / '),checks:[...T.map(k=>point(targets[k],[k],3)),...(fixed?N.map(k=>point(targets[k],[k],2.1)):[]),spread(N,3),...(glow===2?[group(T,C,6)]:[{kind:'spread',roles:[glow===0?'ST':'MT'],r:15,message:'坦克爆炸波及隊友'}])],custom:(p)=>[...(fixed?[]:[...N.filter(k=>k==='D3'?p[k][1]<8:p[k][1]>-3).map(k=>fail(k,'5-1 南北分配錯誤')),...(!inNorth(p[northRole])?[fail(northRole,'5-1 三線組補師／法系負責正北')]:[]),...N.filter(k=>k!==northRole&&inNorth(p[k])).map(k=>fail(k,'5-1 正北由指派的補師／法系處理')),...N.filter(k=>dist(p[k],dragon[fire(k)?0:1])<(k==='D3'?15:25)).map(k=>fail(k,'5-1 吐息線過短（訓練拉線距離）')),...((glow!==2&&p.D3[0]*(glow===0?-1:1)<=0)?[fail('D3','5-1 D3 必須偏向亮嘴的龍')]:[])]),...beamChecks(p)]});
 if(fixed){step.action={roles:T,label:'30% 減傷（延續至龍衝）',key:'Q',require:true,window:2};step.status={...status,MT:'讀條末端 Q：30% 減傷延續至龍衝',ST:'讀條末端 Q：30% 減傷延續至龍衝'};}
 return {step,status,red};
}
function dive(r,red,variant){
 const white=sign(r), targets=place([[['MT'],[-9,-17]],[['ST'],[9,-17]],[red,[white*9,0]],[N.filter(k=>!red.includes(k)),[-white*9,0]]]);
 return motionStep('雙龍衝・反色消除',12.5,targets,{props:[prop([white*10,-18],'聖龍','#aaddff',2),prop([-white*10,-18],'邪龍','#de7aa7',2)],status:Object.fromEntries(N.map(k=>[k,red.includes(k)?'火 debuff：12 秒後停止移動／動作':'冰 debuff：12 秒後凍結'])),cue:'白龍冰俯衝、黑龍火俯衝；12 秒後冰凍／火焚',lockAt:Object.fromEntries(N.filter(k=>!red.includes(k)).map(k=>[k,12])),hazards:[rect([-white*10.5,0],0,21,42,{roles:red,message:'火 debuff 被火龍命中'}),rect([white*10.5,0],0,21,42,{roles:N.filter(k=>!red.includes(k)),message:'冰 debuff 被冰龍命中'})],checks:[point([-9,-17],['MT'],3),point([9,-17],['ST'],3)],custom:(pos)=>{const bad=N.filter(k=>pos[k][0]*white*(red.includes(k)?1:-1)<=0).map(k=>fail(k,'必須進入另一元素龍的完整半場'));for(const [k,s] of [['MT',-1],['ST',1]]){const others=roles.filter(j=>j!==k&&pos[j][0]*s>=0);if(pos[k][0]*s<=0||others.some(j=>pos[j][1]<=pos[k][1]))bad.push(fail(k,'坦克必須是該半場最靠北的首位'));for(const j of others.filter(j=>pos[j][1]<=pos[k][1]))bad.push(fail(j,'站在坦克前方，承受額外俯衝傷害'));}return bad;},action:{roles:T,label:variant==='tw-pf'?'全減（保留無敵）':'無敵',key:'Q',require:true,window:5},tickCheck:(pos,mem,t)=>{
 if(t<12)return [];if(!mem.freezeFire)mem.freezeFire=Object.fromEntries(red.map(k=>[k,[...pos[k]]]));return red.filter(k=>dist(pos[k],mem.freezeFire[k])>.25).map(k=>fail(k,'火 debuff 判定前移動'));
 }});
}
function p6(r,variant){
 const initialPoison=rand(r,DPS), third=initialPoison==='D1'?'D2':'D1';
 const first=wb1(r,initialPoison), spreadP=place(roles.map((k,i)=>[[k],[(i%4-1.5)*7,i<4?-7:7]]));
 const poison=motionStep('初始毒・DPS 分散',7.2,spreadP,{props:dragons,cue:'滅殺誓言點名隨機 DPS',status:{[initialPoison]:'滅殺誓言'},checks:[spread(DPS,5)]});
 const pass1=poisonPass(initialPoison,'MT',8.5),pass2=poisonPass('MT','ST',3.9),pass3=poisonPass('ST',third,9.7),pass4=poisonPass(third,'D3',3.7,[0,-18]);
 const a=hpStack(11.3),b=wings(r,1,14.2),w=wroth(r,pass1.targets),c=hpStack(12.3),d=wings(r,2,12.0),wb=wb2(r,variant);
 // The second pass is under four seconds: stay where legal, otherwise take the nearest outward movement.
 for(const k of roles.filter(k=>!T.includes(k))){const p=w.at(-1).targets[k],d=dist(p,C);pass2.targets[k]=d>6.3?[...p]:d>0?p.map(v=>v*6.3/d):[6.3,0];}
 pass2.initial=w.at(-1).targets;const assumedPuddles=w.slice(0,4).map(s=>[...s.targets[s.checks[0].target]]);
 pass2.propsAt=mem=>[...dragons,...(mem.wrothPuddles?[]:assumedPuddles.map(p=>prop(p,'地火','#cf633f80',6)))];
 pass2.custom=(pos,mem)=>roles.flatMap(k=>(mem.wrothPuddles??assumedPuddles).filter(p=>dist(pos[k],p)<=6).map(()=>fail(k,'傳毒時仍踩在死亡輪迴地火')));pass2.tickCheck=pass2.custom;pass2.effects=(pos,mem)=>{delete mem.wrothPuddles;};
 const touchdown=motionStep('龍落地・北側集合',7,team([0,-18]),{props:dragons,cue:'Touchdown',checks:[point([0,-18],roles,4)]});
 return {id:'p6',title:'P6 · 雙龍',brief:(variant==='tw-pf'?'繁中 PF 預設：冰火一南三角、DTTMR、冰火二固定；雙龍衝全減保留無敵。':'TUUF Elemental：冰火一南三角、DTTMR、冰火二 5-1。')+'HP 均衡和輸出非此站位練習之判定；部分圖形尺寸為近似。',sections:[['冰火線一、均血及翼斬',first,poison,a,b,pass1],['十字火',...w],['十字火後・傳毒／均血及翼斬二',pass2,c,d,pass3],['冰火線二、雙龍衝',wb.step,dive(r,wb.red,variant),touchdown,pass4],['轉場',{...motionStep('雙龍狂暴・重傷轉場',22.7,team([0,0]),{cue:'復仇之龍吼；轉場流血、最後全體傷害',props:dragons,checks:[point(C,roles,4)]}),initial:pass4.targets}]]};
}
const p7group=[['H1','D1','D3'],['H2','D2','D4'],T];
const trinityRoles=[['D1','D2'],['D3','D4'],['H1','H2']];
function trinity(who,face,sec,order,frontTank=null){
 const non=N.filter(k=>k!==who);const p={...place([[non,[0,8]]]),[who]:[0,.1],MT:[-7,0],ST:[7,0]};
 // Post-Exaflare: retain the locked north/south facing while rotating the non-T baits.
 // First closest bait stands just behind center to leave the approaching active tank clearance.
 // Second auto both tanks are on the front axis, separated by >3y for cleaves and ready for swap.
 if(frontTank){const other=frontTank==='MT'?'ST':'MT';p[frontTank]=[0,order===1?-2.4:-10];if(order===1)p[who]=[0,1.3];else p[other]=[0,-5.5];}
 const targets=byRole(k=>rotate(p[k],face));
 const nearest=(pos)=>N.slice().sort((a,b)=>dist(pos[a],C)-dist(pos[b],C))[0];
 return motionStep('三劍一體・'+who,sec,targets,{challengeName:'三劍一體',cue:`第 ${order} 次 Trinity`,status:{[who]:'本次最近接刀'},challengeStatus:{[who]:'—'},props:[prop(rotate([0,-4],face),'面向','#bed6fa')],custom:(pos)=>{
 const n=nearest(pos);let result=n===who?[]:[fail(n,'最近接刀者錯誤'),fail(who,'未接到指定普攻')];
 if(frontTank){const frontRoles=order===1?[frontTank]:T;for(const k of frontRoles){const [x,y]=rotate(pos[k],-face),depth=-y;if(depth<(order===1?1.6:4.2)||Math.abs(x)>depth*Math.tan(Math.PI/15))result.push(fail(k,'地火後接刀須維持王朝正北／正南，準備下一輪三塔'));}}
 for(const k of [...T,n])for(const j of roles)if(j!==k&&dist(pos[j],pos[k])<3)result.push(fail(j,'三重普攻範圍重疊'));
 return result;
 }});
}
function swordHazard(fire){return fire?circle(C,8,{message:'火刀近身爆炸'}):donut(C,30,8,{message:'冰刀外側爆炸'});}
function exa(r,face,sec,initial){
 const fire=rand(r,[true,false]), f=face;const fronts=[[-7,-4],[7,-4],[0,8]];
 const p=x=>rotate(x,f), origins=fronts.map(p), unit=7, rad=6;
 const compact=q=>Object.fromEntries(roles.map((k,i)=>[k,[q[0]+(i%4-1.5)*.22,q[1]+Math.floor(i/4)*.24]]));
 const start=compact(p([0,fire?16:0])), into=compact(p([0,8])), back=compact(p([0,16.5]));
 // Each emitter advances along the arrow and both perpendicular directions (BossMod observation).
 // The back arrow points inward; choose valid observed-style cardinal/diagonal configurations
 // for the conservative rear route. Emitter origin coordinates are training estimates.
 const getWave=(dirs,i)=>origins.flatMap((o,j)=>i===0?[circle(o,rad,{message:'地火首炸'})]:[dirs[j],dirs[j]+90,dirs[j]-90].map(a=>{const t=(a+f)*Math.PI/180;return circle([o[0]+Math.cos(t)*unit*i,o[1]+Math.sin(t)*unit*i],rad,{message:'地火連續爆炸'});}));
 let dirs,attempts=0;
 do {dirs=[rand(r,[0,45,90,135,180,225,270,315]),rand(r,[0,45,90,135,180,225,270,315]),270];attempts++;}while(attempts<1000&&[1,2,3,4,5].some(i=>getWave(dirs,i).some(h=>Object.values(i===1?into:back).some(q=>hit(h,q)))));
 const props=origins.flatMap((o,i)=>{const a=(dirs[i]+f)*Math.PI/180,v=[Math.cos(a),Math.sin(a)],lab=['→','↘','↓','↙','←','↖','↑','↗'][Math.round(((dirs[i]+f)%360)/45)%8];return [{...prop(o,lab,'#f68393',1),kind:'fire'},prop([o[0]+v[0]*1.6,o[1]+v[1]*1.6],lab,'#f68393',.4)];});
 const steps=[motionStep('百京火光劍・火冰刀與首炸',sec,start,{...(initial?{initial}:{}),props,cue:`${fire?'紅刀':'藍刀'}；三把刀的地火方向`,hazards:[...getWave(dirs,0),swordHazard(fire)]}),motionStep('地火・進後方剛炸點',1.9,into,{props,cue:'首炸已過，後方起點可進',hazards:getWave(dirs,1),checks:[point(p([0,8]),roles,3)]}),motionStep('地火・背後退安全點',1.9,back,{props,cue:'下一輪地火',hazards:getWave(dirs,2),checks:[point(p([0,16.5]),roles,3)]}),motionStep('地火・尾段',1.9,back,{props,cue:'地火仍在向外推進',hazards:getWave(dirs,3)})];
 steps.tailWaves=[getWave(dirs,4),getWave(dirs,5)];
 return steps;
}
const p7TowerPoints=[[-7,-4],[7,-4],[0,8]];
const compactGroup=(rs,p)=>Object.fromEntries(rs.map((k,i)=>[k,[p[0]+(i%3-1)*.25,p[1]+Math.floor(i/3)*.25]]));
function towers(r,face,n,sec,variant){
 const fire=rand(r,[true,false]), p=x=>rotate(x,face), small=p7TowerPoints.map(p), atRadius=(q,r)=>q.map(v=>v*r/Math.hypot(...q));
 const draw=small.map((x,i)=>({...prop(x,i===2?'藍塔':'紅塔',i===2?'#7fbeff':'#ff8d94',1.6)}));
 const config=variant==='tw-pf'&&n>1?[N,[n===2?'ST':'MT'],[n===2?'MT':'ST']]:p7group;
 const placeT=r=>Object.assign({},...config.map((g,i)=>compactGroup(g,atRadius(small[i],r))));
 const first=placeT(fire?9.6:6.3),target=placeT(6.3);
 const towerChecks=()=>config.map((g,j)=>point(small[j],g,4));
 const towerOutsiders=(pos)=>config.flatMap((g,j)=>roles.filter(k=>!g.includes(k)&&dist(pos[k],small[j])<=4).map(k=>fail(k,'踏入別組的塔')));
 const steps=[motionStep('死亡輪迴劍 '+n+'・準備',sec-1.2,first,{props:draw,cue:`${fire?'紅刀':'藍刀'}；${variant==='tw-pf'&&n>1?'116':'332'} 三座塔`}),motionStep('死亡輪迴劍 '+n+'・第 1 擊與火冰刀',1.2,first,{props:draw,cue:'首擊與火冰刀幾乎同時',hazards:[swordHazard(fire)],checks:towerChecks(),custom:towerOutsiders})];
 for(let i=2;i<=4+n;i++)steps.push(motionStep('死亡輪迴劍 '+n+'・第 '+i+' 擊',i===2?2.2:1.1,target,{props:draw,cue:'三塔持續傷害',checks:towerChecks(),custom:towerOutsiders}));
 if(variant==='tw-pf'&&n>1){steps[1].action={roles:T,label:'藍塔無敵／紅塔全減',key:'Q',require:true,window:1.2};steps[1].status={[n===2?'MT':'ST']:'藍塔單吃，按 Q 無敵',[n===2?'ST':'MT']:'前右紅塔單吃，按 Q 全減'};}
 return steps;
}
function giga(r,face,sec){
 const fire=rand(r,[true,false]),start=rand(r,[0,1,2]),direction=sign(r);
 const loc=[[-12.2,-7.1],[12.2,-7.1],[0,14.1]].map(p=>rotate(p,face));
 const order=[0,1,2].map(i=>(start+i*direction+3)%3),props=order.map((j,i)=>prop(loc[j],String(i+1),'#ffbf77',1.3));
 const opposite=(p,r)=>p.map(v=>-v*r/Math.hypot(...p));
 const first=compactGroup(roles,opposite(loc[order[0]],fire?10:7));
 // The first meteor and sword are only about 0.1–0.2 s apart, resolve together.
 const st=[motionStep('十億火光劍・第 1 炸與火冰刀',sec,first,{props,cue:`${fire?'紅刀':'藍刀'}；隕石順序 1 → 2 → 3`,hazards:[swordHazard(fire),circle(loc[order[0]],20,{message:'首顆隕石距離不足'})]})];
 for(let i=1;i<3;i++)st.push(motionStep('隕石・第 '+(i+1)+' 炸',i===1?4:4.0,compactGroup(roles,opposite(loc[order[i]],9)),{props,cue:'距離衰減傷害',hazards:[circle(loc[order[i]],20,{message:'隕石距離不足'})]}));
 return st;
}
function p7(r,variant){
 let sections=[],face=rand(r,[0,180]);
 const provoke=(s,k)=>{s.action={roles:[k],label:'挑釁換坦',key:'Q',require:true,window:s.sec};s.status={...(s.status||{}),[k]:'換坦：身為下一位主仇恨，讀條前按 Q 挑釁'};};
 const castSetup=(name,sec,start,k,heading,reason,swap=true)=>{const axis=rotate([0,-1],heading),label=['北','東','南','西'][Math.round(((heading%360)+360)%360/90)%4];
 const setup=motionStep(name,sec,start,{initial:start,props:[prop(axis.map(v=>v*4),label+' 面向','#bed6fa',1)],cueTeachOnly:true,cue:`讀條前：${k} 保持王朝正${label}，${reason}`,challengeStatus:{[k]:'—'},status:{[k]:'保持面向直到讀條開始'},custom:(pos)=>{const [x,y]=rotate(pos[k],-heading),depth=-y;return depth<4.2||depth>16||Math.abs(x)>depth*Math.tan(Math.PI/15)?[fail(k,'讀條開始前須保持王正'+label+'面向')]:[];}});
 if(swap){provoke(setup,k);setup.status[k]='保持正'+label+'面向；讀條前按 Q 換坦';}return setup;};
 const headingFrom=q=>(Math.round((Math.atan2(q[1],q[0])*180/Math.PI+90)/90)*90+360)%360;

 for(let n=1;n<=3;n++){
  const active=n%2?'MT':'ST',north=face===0,dir=north?'北':'南',faceSide=north?-1:1;
  // Source state sequence: Exaflare 6s cast, first hit +0.9s. Reserve the original
  // pre-cast interval as an explicit facing setup gate; the active tank positions at
  // the assigned cardinal before cast locks. The selected direction is a training
  // convention so all subsequent telegraphs and bots remain consistent.
  const total=n===1?11.2:8.8,castToHit=6.9;
  const prepTargets={...team(rotate([0,8],face)),[active]:[0,8.5*faceSide]};
  const prep=motionStep('地火前・面向準備 '+n,total-castToHit,prepTargets,{initial:n===1?team([0,9]):sections.at(-1).at(-1).targets,props:[prop([0,4*faceSide],dir+' 面向','#bed6fa',1)],cueTeachOnly:true,cue:`讀條前：${active} 使王朝正${dir}，之後再跟隊躲地火`,challengeStatus:{[active]:'—'},status:{[active]:'主仇恨：先站正'+dir+'，王依你的位置轉向'},custom:(pos)=>{const [x,y]=pos[active],depth=y*faceSide;return depth<5.5||depth>16||Math.abs(x)>depth*Math.tan(Math.PI/15)?[fail(active,'讀條開始前須從王正'+dir+'方向引導面向')]:[];}});
  if(n>1){provoke(prep,active);prep.status[active]='先站正'+dir+'拉王；讀條前按 Q 換坦';}
  const e=exa(r,face,castToHit);
  e.unshift(prep);
  const lateExas=e.tailWaves;const auto1=trinity('D1',face,3,1,active),auto2=trinity('D2',face,4.1,2,active);
  const waveCheck=(wave,when)=>(pos,mem,t)=>Math.abs(t-when)<.08?roles.filter(k=>wave.some(h=>hit(h,pos[k]))).map(k=>fail(k,'地火尾段仍在爆炸')):[];
  auto1.tickCheck=waveCheck(lateExas[0],1.9);auto2.tickCheck=waveCheck(lateExas[1],.8);
  e.push(auto1,auto2);
  const akhActive=n%2?'ST':'MT',akhPre=8.6-6.7;
  const a=towers(r,face,n,6.7,variant);a.unshift(castSetup('死亡輪迴劍 '+n+'・換坦面向準備',akhPre,e.at(-1).targets,akhActive,face,'確定三塔方向後再進塔'));a.push(trinity('D3',face,5,1),trinity('D4',face,4.1,2));
  sections.push(['第 '+n+' 輪・地火',...e],['第 '+n+' 輪・死亡輪迴',...a]);
  if(n<3){const next=n%2?'MT':'ST',last=a.at(-1).targets,gface=headingFrom(last[next]);const g=giga(r,gface,9);g.unshift(castSetup('隕石前・換坦面向準備',1.9,last,next,gface,'確定鎖定方向後再處理隕石'));g.push(trinity('H1',face,9,1),trinity('H2',face,4,2));sections.push(['第 '+n+' 輪・隕石',...g]);face=(face+180)%360;}
  else {const last=a.at(-1).targets,endActive=n%2?'ST':'MT',endFace=headingFrom(last[endActive]),towerLoc=p7TowerPoints.map(p=>rotate(p,endFace));const enrage=(n,rs,sec)=>{const dead=n===2?['H1','H2','MT']:[];const p=place([[roles.filter(k=>!rs.includes(k)),rotate([0,17],endFace)],...rs.map((k,i)=>[[k],towerLoc[i]])]);return motionStep('無盡頓悟劍・獻祭 '+n,sec,p,{props:towerLoc.map((x,i)=>prop(x,'塔'+(i+1),'#f3c1d6',1)),cue:'時間切獻祭站位練習（不模擬死亡）',status:Object.fromEntries(rs.map(k=>[k,'本輪踩塔'])),checks:rs.map((k,i)=>point(towerLoc[i],[k],4)),custom:(pos)=>rs.flatMap((want,i)=>roles.filter(k=>k!==want&&dist(pos[k],towerLoc[i])<=4).map(k=>fail(k,'時間切塔只能由指定獻祭者進入')))});};const x=enrage(1,['H1','H2','MT'],10.7);sections.push(['時間切',castSetup('時間切前・面向準備',1.9,last,endActive,endFace,'確定時間切塔方向',false),x,enrage(2,['D3','D4','ST'],3.2)]);}
 }
 return {id:'p7',title:'P7 · 龍威騎神托爾丹',brief:(variant==='tw-pf'?'繁中 PF 預設 332 → 116 → 116（第 2 輪 MT 無敵、第 3 輪 ST 無敵；本站約定）；':'TUUF 332；')+'火冰刀、地火前主坦面向、最近接刀、死亡輪迴、隕石。練習以本站指定北／南面向為固定情境，檢查主坦站位；不模擬實時仇恨驅動的王轉向。練習的是移動與站位，傷害與減傷非完整職業模擬；視覺尺寸、部分事件間隔近似。',sections};
}
export default function(random,variant='elemental'){return [p6(random,variant),p7(random,variant)];}

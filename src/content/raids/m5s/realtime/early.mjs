import {roles,rng,angle,delta} from './rules.mjs';
const TH=roles.slice(0,4), DPS=roles.slice(4);
const west=['MT','H1','D1','D3'],east=['ST','H2','D2','D4'];
const m=(fn)=>Object.fromEntries(roles.map((k,i)=>[k,fn(k,i)]));
const rect=(x,y,w,h,a=0)=>({kind:'rect',x,y,w,h,a});
const half=(s)=>rect(s*10,0,20,40);
// A753 packet timestamps relative to Disco Infernal at 77.2 in cactbot's R5S timeline.
export const P1_FLOOR_PULSES=[5.3,9.3,13.3,17.4,21.4,25.5,29.5,33.5,37.5,41.5];
export const floorParity=(initial,t)=>initial^(P1_FLOOR_PULSES.filter(hit=>hit<=t+1e-8).length%2);
const radial=(out)=>out?{kind:'circle',x:0,y:0,r:7}:{kind:'donut',x:0,y:0,inner:5,r:32};
const polar=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r];
const angles={MT:-5*Math.PI/8,ST:-3*Math.PI/8,H1:-7*Math.PI/8,H2:-Math.PI/8,D1:5*Math.PI/8,D2:3*Math.PI/8,D3:7*Math.PI/8,D4:Math.PI/8};
const oct=(r)=>m(k=>polar(angles[k],r));
const spread4=(groups,pick)=>groups.map((g,i)=>({kind:'cleave',role:g[pick[i]],arc:Math.PI/4,allow:g,message:'A 面：職能扇形重疊'}));
export function early(seed){
 const r=rng(seed+'p1'), pick=(n)=>Math.floor(r()*n);
 const steps=[];
 const push=(name,sec,targets,hazards=[],checks=[],extras={})=>steps.push({name,sec,targets,hazards,checks,...extras});
 const tanks=m(k=>k==='MT'?[-5,-4]:k==='ST'?[5,-4]:[k.startsWith('D')?(+k[1]-2.5)*2:k==='H1'?-5:5,9]);
 const tank=()=>push('雙坦扇形',5,tanks,[],['MT','ST'].map(role=>({kind:'cleave',role,y:2,arc:Math.PI/4,message:'雙坦扇形波及隊友'})),{boss:[0,2],marks:['MT','ST']});
 tank();
 const first=pick(2), firstN=pick(3);
 function discs(n,side,record){
   push('放入 '+(record?'B':'A')+' 面｜'+n+'連指向',5,oct(7),[],[],{cue:side<0?'←':'→'});
   for(let i=0;i<=n;i++){
     const danger=i===n?-side:side;
     push('左右刀 '+(i+1)+'／'+(n+1),i===0?1.9:1.3,m((k,j)=>[-danger*2.5,(j-3.5)*1.25]),[half(danger)],[],{cue:danger<0?'←':'→'});
   }
   playback(record,3.5);
 }
 function playback(record,sec){
   const t={H1:[0,-8],H2:[0,8],MT:[-3,-3],ST:[-3,3],D3:[3,-3],D4:[3.45,-3.45],D1:[3,3],D2:[3.45,3.45]};
   if(!record){
     const gs=[['H1','H2'],['MT','ST'],['D1','D2','D3','D4']];
     const checks=spread4(gs,gs.map(g=>pick(g.length))).map(c=>({...c,allow:c.role[0]==='D'?(+c.role[1]<3?['D1','D2']:['D3','D4']):[c.role]}));
     push('播放 A 面｜職能散開',sec,t,[],checks,{marks:checks.map(c=>c.role)});
   } else {
     const groups=[['H1','MT','D3','D4'],['H2','ST','D1','D2']],marks=['H1','H2'];
     push('播放 B 面｜兩組直線分攤',sec,t,[],marks.map((target,i)=>({kind:'line',target,roles:groups[i],width:8,min:4,message:'B 面：直線分攤人數不足或串組'})),{marks});
   }
 }
 discs(firstN+2,pick(2)?1:-1,first);
 discs((firstN+1+pick(2))%3+2,pick(2)?1:-1,1-first);
 push('全體攻擊｜準備熱舞場地',5,oct(6));
 const startFloor=steps.length, pattern=pick(4), shortTH=pick(2);
 const parity=pattern%2;
 const tile=(x,y)=>[x*5-17.5,y*5-17.5];
 const cells=(bit)=>Array.from({length:64},(_,i)=>[i%8,Math.floor(i/8)]).filter(([x,y])=>(x+y)%2===bit).map(([x,y])=>tile(x,y));
 const corners=[[1,1],[6,1],[1,6],[6,6]];
 const outerOther=[[1,0],[6,0],[1,7],[6,7]];
 const innerA=[[3,2],[5,3],[2,4],[4,5]],innerB=[[4,2],[5,4],[2,3],[3,5]];
 const firstInner=(pattern===0||pattern===3)?innerA:innerB;
 const otherInner=firstInner===innerA?innerB:innerA;
 const layout=(state)=>state.map(([x,y])=>tile(x,y));
 const isHot=(p,bit)=>(Math.round((p[0]+17.5)/5)+Math.round((p[1]+17.5)/5))%2===bit;
 const ground=(bit)=>cells(bit).map(([x,y])=>({...rect(x,y,5,5),show:true}));
 const shorts=shortTH?TH:DPS;
 const outside=pick(2);
 const chosenN=pick(3)+2, chosenSide=pick(2)?1:-1, chosenRecord=pick(2);
 const firstOut=Boolean(outside), insideOut=outside?'內翻外轉':'外翻內轉';
 const near=(origin,arr)=>arr.reduce((a,b)=>Math.hypot(a[0]-origin[0],a[1]-origin[1])<=Math.hypot(b[0]-origin[0],b[1]-origin[1])?a:b);
 const radialTargets=(out,bit)=>m(k=>{
   const rad=out?8.3:3.2, origin=polar(angles[k],rad);
   const options=Array.from({length:64},(_,i)=>polar(i*Math.PI/32,rad)).filter(p=>!isHot(p,bit)&&p.every(v=>Math.abs(v-5*Math.round(v/5))>.3));
   return near(origin,options);
 });
 const radius1=radialTargets(firstOut,parity);
 const radius2=radialTargets(!firstOut,1-parity);
 const floorPatterns=[ground(0),ground(1)];
 const floorEnd=P1_FLOOR_PULSES.at(-1);
 const anchors=oct(7);
 const lateAim=Object.fromEntries(roles.map((k,j)=>[k,[-chosenSide*2.5,(j-3.5)*1.25]]));
 const spotChecks=(short)=>{
   const exp=short?shorts:roles.filter(k=>!shorts.includes(k));
   const lit=layout([...corners,...(short?otherInner:firstInner)]);
   const viable=lit.filter(p=>!isHot(p,1-parity));
   return [exp,viable,m(k=>{
     if(!exp.includes(k))return near(anchors[k],cells(parity));
     const side=west.includes(k)?-1:1;
     const melee=k==='MT'||k==='ST'||k==='D1'||k==='D2';
     const lamp=viable.find(([x])=>Math.sign(x)===side&&(Math.abs(x)<10)===melee);
     if(!lamp)throw new Error('Missing MMW spotlight for '+k);
     return lamp;
   })];
 };
 const preferredAt=(index)=>{
   const time=P1_FLOOR_PULSES[index], bit=parity^(index%2);
   if(index===2)return radius1; // The two events are 40 ms apart: already be safe for both.
   if(index===5||index===7)return spotChecks(index===5)[2]; // The same four safe lights remain valid during the next pulse.
   if(time>=37)return m(k=>near(lateAim[k],cells(1-bit).filter(([x])=>Math.sign(x)===-chosenSide)));
   return m(k=>near(anchors[k],cells(1-bit)));
 };
 const propsAt=(t)=>{
   const phase=Math.max(0,t-4), j=Math.floor(phase/4), f=(phase%4)/4;
   const before=(j%4===0||j%4===3)?firstInner:otherInner;
   const after=j%4<2?otherInner:firstInner;
   return layout([...corners,...before]).map(([x,y],i)=>{
     const [u,v]=i<4?tile(...outerOther[i]):tile(...after[i-4]);
     const uMove=i<4?(j%2===0?1-Math.abs(1-2*f):0):f;
     return [x+(u-x)*uMove,y+(v-y)*uMove];
   });
 };
 const events=P1_FLOOR_PULSES.map((at,i)=>({at,i,type:'floor',name:'熱舞地板｜第 '+(i+1)+'／10 次地火',targets:preferredAt(i),hazards:floorPatterns[parity^(i%2)]}));
 events.push(
   {at:13.259,type:'radial',name:insideOut+'｜'+(firstOut?'鋼鐵':'月環'),targets:radius1,hazards:[radial(firstOut)]},
   {at:15.7,type:'radial',name:insideOut+'｜'+(firstOut?'月環':'鋼鐵'),targets:radius2,hazards:[radial(!firstOut)]},
 );
 for(const [at,short] of [[24,true],[32,false]]){
   const [exp,lights,targets]=spotChecks(short);
   events.push({at,type:'spotlight',name:'熱舞地板｜舞姿判定',targets,hazards:[],exp,checks:[{kind:'light',roles:exp,lights,r:2.05,message:'舞姿必須獨佔安全聚光燈'}]});
 }
 const repeatedTimes=chosenN===4?[39.6,40.25,40.95,42]:chosenN===3?[39.6,40.5,42]:[39.6,42];
 [...repeatedTimes,43.2].forEach((at,i)=>{
   const danger=i===chosenN?-chosenSide:chosenSide;
   // The last floor pulse has the same prepared spots as its adjacent cleaves.
   const targets=i===chosenN?m((k,j)=>[-danger*2.5,(j-3.5)*1.25]):preferredAt(9);
   events.push({at,type:'cleave',name:'左右刀 '+(i+1)+'／'+(chosenN+1),targets,hazards:[half(danger)],cue:danger<0?'←':'→'});
 });
 events.sort((a,b)=>a.at-b.at);
 push('熱舞邀請｜辨認 24 秒／32 秒',4,oct(6),[],[],{status:m(k=>shorts.includes(k)?'24 秒':'32 秒')});
 let from=0;
 for(const e of events){
   const status=m(k=>{const n=(shorts.includes(k)?24:32)-from;return n>0?Math.ceil(n)+' 秒':null;});
   const props=e.at<=34?propsAt(from).map(([x,y],i)=>({kind:'spotlight',x,y,to:propsAt(e.at)[i],r:2.05})):undefined;
   const cue=e.cue||(from>=33.5?chosenSide<0?'←':'→':undefined);
   const read=from>=33.5&&e.type==='floor'?'｜準備 '+(chosenRecord?'B':'A')+' 面 '+chosenN+' 連指向':from>=9.3&&e.at<=13.259?'｜讀條 '+insideOut:'';
   push(e.name+read,e.at-from,e.targets,e.hazards,e.checks||[],{
     cue,status,props,freeze:e.exp,mechanic:e.type,floorPulse:e.i===undefined?undefined:e.i+1,
     ...from<floorEnd?{floorFrom:from,floorTime:e.at,floorEnd,floorInitial:parity,floorPatterns}:{},
   });
   from=e.at;
 }
 playback(chosenRecord,1.8);
 push('全體攻擊｜準備下一組雙坦扇形',5,oct(6));
 tank();
 const startDisco=steps.length;
 const shuffle=(src)=>{const a=[...src];for(let i=a.length-1;i>0;i--){const j=pick(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;};
 const th=shuffle(TH),dps=shuffle(DPS), firstTH=pick(2);
 let previous=null;
 for(let i=0;i<=8;i++){
   const a=(i%2===0)===Boolean(firstTH)?th:dps;
   const role=i<8?a[i>>1]:null,out=(i%2===0);
   const rr=i===8?8:out?9:3.6;
   const targets=oct(rr);
   if(previous){
     const couple=roles.filter(k=>k!==previous&&(TH.includes(k)===TH.includes(previous))).sort((u,v)=>Math.abs(delta(angles[u],angles[previous]))-Math.abs(delta(angles[v],angles[previous])))[0];
     targets[previous]=[...targets[couple]];
   }
   push(i===8?'第九拍｜最後一發重播':(out?'鋼鐵':'月環')+'＋扇形｜第 '+(i+1)+' 拍',i===0?5.474:i===8?2.45:2.452,targets,i<8?[radial(out)]:[],role?[{kind:'cleave',role,replay:true,message:'點名扇形波及其他人'}]:[],{repeat:!!previous,marks:role?[role]:[],memoryRole:previous,showHazards:i===0});
   previous=role;
 }
 const frogSeq=Array.from({length:8},()=>pick(2)?1:-1);
 // Pair the matching expiration ranks, not the order in which cones were assigned.
 const longRanks=[2,1,3,0],shortRanks=[1,2,0,3];
 const tn=(firstTH?longRanks:shortRanks).map(i=>th[i]),dn=(firstTH?shortRanks:longRanks).map(i=>dps[i]);
 for(let i=0;i<8;i++){
   const d=frogSeq[i];
   const q=m(k=>[-d*(TH.includes(k)?0.8:1.7),(TH.includes(k)?tn:dn).indexOf(k)*6-10]);
   const j=i>>1;
   push('青蛙 '+(i+1)+'／8'+(i%2?'｜音頻炸彈配對':''),i===0?5.8:i===1?3.474:2.5,q,[half(d)],i%2?[{kind:'pair',roles:[dn[j]],target:tn[j],r:2,message:'α／β 需在 2 格內配到同秒數且不串組'}]:[],{props:frogSeq.map((s,t)=>({kind:'frog',x:t*4.8-16.8,y:-18.7,label:s<0?'←':'→',active:t===i})),status:m(k=>{const j=(TH.includes(k)?tn:dn).indexOf(k);return j>=i>>1?(TH.includes(k)?'α ':'β ')+[8,13,18,23][j]+' 秒':null;})});
 }
 push('停頓｜P1 結算',3.5,oct(6));
 return [{id:'p1',title:'P1 · 阿卡狄亞夜狂熱',brief:'讀王頭唱片和指向、觀察地板與聚光燈，接著練八方向扇形重播和青蛙配對。',checkpoints:[{id:'opener',name:'開場：雙坦／唱片',index:0},{id:'floor',name:'第一次熱舞地板',index:startFloor},{id:'disco',name:'鋼鐵月環＋青蛙配對',index:startDisco}],steps}];
}

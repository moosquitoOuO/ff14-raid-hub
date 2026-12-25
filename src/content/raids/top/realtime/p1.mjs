import {roles,dist,polar,shuffle,byRole,prop,circle,cone,near,stack} from './helpers.mjs';
import {hit,angle} from './rules.mjs';
export const priority=['H1','MT','ST','D1','D2','D3','D4','H2'];
const C=[0,90,180,270], sort=rs=>[...rs].sort((a,b)=>priority.indexOf(a)-priority.indexOf(b));
const err=(who,msg)=>({who,msg}), at=(d,r)=>polar(d,r), nums=rng=>Object.fromEntries(shuffle(roles,rng).map((k,i)=>[k,i%4+1]));
const boss=prop([0,0],'Ω','#a4b9c6',2), deg=d=>(d-90)*Math.PI/180;
const center=byRole(k=>at(priority.indexOf(k)*45,2.5));
// Training capture tolerance is approximate; segment acquisition itself is live and independent of intended assignments.
const captureRadius=.8;
const nearSegment=(p,end,r=captureRadius)=>{const d2=end[0]**2+end[1]**2;if(d2<.01)return false;const u=(p[0]*end[0]+p[1]*end[1])/d2;return u>=0&&u<.98&&Math.hypot(p[0]-u*end[0],p[1]-u*end[1])<=r;};
export function transferLoopTethers(p,m,initial){
 if(!m.loopOwners?.length)m.loopOwners=[...initial];
 for(let j=0;j<2;j++){
  const holder=m.loopOwners[j],end=p[holder];if(!end)continue;
  const candidates=roles.filter(k=>!m.loopOwners.includes(k)&&nearSegment(p[k],end)).sort((a,b)=>dist(p[a],[0,0])-dist(p[b],[0,0]));
  if(candidates.length)m.loopOwners[j]=candidates[0];
 }
 return [];
}
// NPCs avoid actual currently held segments rather than ignoring them, except a receiver approaching a selected tether.
function routeClear(from,to,ends){
 const n=Math.max(1,Math.ceil(dist(from,to)/.6));
 for(let i=1;i<=n;i++){const pt=from.map((v,j)=>v+(to[j]-v)*i/n);if(ends.some(e=>nearSegment(pt,e,1.25)))return false;}
 return true;
}
function avoidTethers(k,p,m,desired,allow){
 const holders=m.loopOwners||[];
 if(holders.includes(k))return desired;
 const ends=holders.filter(x=>x!==allow).map(x=>p[x]);
 if(!ends.length||routeClear(p[k],desired,ends))return desired;
 // Go around the end of a held line instead of crossing through the boss.
 const candidates=Array.from({length:48},(_,i)=>at(i*7.5,Math.min(19.6,Math.max(10,...ends.map(e=>dist(e,[0,0])+2)))));
 const good=candidates.filter(q=>routeClear(p[k],q,ends)&&routeClear(q,desired,ends));
 good.sort((q,r)=>dist(p[k],q)+dist(q,desired)-dist(p[k],r)-dist(r,desired));
 if(good[0])return good[0];
 return p[k];
}
const standby=byRole(k=>at(45+90*(priority.indexOf(k)%4),4));
// Eight legal locations: two distinct offsets per cardinal, each used once.
// Exact offset is not documented; 10° at R14 is a disclosed practice estimate.
export function loopTowerSchedule(rng){
 const slots=C.flatMap(cardinal=>[-10,10].map(offset=>({cardinal,offset,position:at(cardinal+offset,14)})));
 function pair(remaining){
  if(!remaining.length)return [];
  const pairs=[];for(let a=0;a<remaining.length;a++)for(let b=a+1;b<remaining.length;b++)if(remaining[a].cardinal!==remaining[b].cardinal)pairs.push([a,b]);
  for(const [a,b] of shuffle(pairs,rng)){
   const rest=pair(remaining.filter((_,i)=>i!==a&&i!==b));
   if(rest)return [[remaining[a],remaining[b]].sort((x,y)=>x.cardinal-y.cardinal),...rest];
  }
  return null;
 }
 const result=pair(slots);if(!result)throw new Error('no legal tower schedule');return result;
}
function loop(rng){
 const num=nums(rng), pair=n=>sort(roles.filter(k=>num[k]===n)), status=byRole(k=>num[k]+'號'), steps=[];
 const schedule=loopTowerSchedule(rng);
 let previous,oldDirections;
 for(let i=0;i<4;i++){
  const slots=schedule[i],tower=slots.map(q=>q.cardinal),empty=C.filter(d=>!tower.includes(d));
  const ts=pair(i+1), bs=pair((i+2)%4+1);
  const tp=slots.map(q=>q.position),bp=bs.map((k,j)=>at(empty[j],19.4));
  const targets=byRole(k=>ts.includes(k)?tp[ts.indexOf(k)]:bs.includes(k)?bp[bs.indexOf(k)]:standby[k]);
  const orig=i===0?shuffle(roles,rng).slice(0,2):pair((i+1)%4+1);
  if(i===0&&(orig[0]===bs[1]||orig[1]===bs[0]))orig.reverse();
  const old=oldDirections||empty;
  const initial=i===0?byRole(k=>orig.includes(k)?at(old[orig.indexOf(k)],8):standby[k]):previous;
  const grab=byRole(k=>bs.includes(k)?at(old[bs.indexOf(k)],3.5):targets[k]);
  const statusNow=byRole(k=>status[k]+(ts.includes(k)?' · 踩塔':bs.includes(k)?' · 接線':''));
  const props=[boss,...tp.map(p=>prop(p,'塔','#6abbfb',3))];
  const nextProps=(schedule[i+1]||[]).map(q=>prop(q.position,'下輪塔','#6abbfb55',3));
  const tickCheck=(p,m)=>transferLoopTethers(p,m,orig);
  const lines=m=>(m.loopOwners||orig).map(k=>[[0,0],k,'#fc6267']);
  const nativeStatus=(m,k)=>status[k]+((m.loopOwners||orig).includes(k)?' · 持線':'')+(m.loopCleared?.has(k)?' · 塔狀態已解除':'');
  const actualStatus=(m,k)=>nativeStatus(m,k).replace(status[k],statusNow[k]);
  const verifyOwners=(p,m)=>bs.filter(k=>!m.loopOwners?.includes(k)).map(k=>err(k,'未從王與原持線者之間接到指定線'));
  steps.push({name:'循環程式 '+(i+1)+'：接線',sec:i===0?8:6.5,initial:i===0?initial:undefined,targets:grab,status:statusNow,statusAt:actualStatus,challengeStatusAt:nativeStatus,props,cue:'先確認紅線；穿過實際連線接取，看到持線後再離開。不可穿越王中心搶另一條線。',
    linksAt:lines,tickCheck,
    targetAt(k,t,p,m){
     const owners=m.loopOwners||orig, isOwner=owners.includes(k), ownIndex=owners.indexOf(k), intended=bs.indexOf(k);
     if(isOwner){
      if(intended>=0)return at(old[ownIndex],3.5); // current holder pauses inside after taking the line
      return at(old[ownIndex],8); // old holder holds still until actual receiver takes it
     }
     if(intended>=0){
      if(t<1.8)return initial[k];
      const available=owners.filter(x=>!bs.includes(x));const origin=available.find(x=>x===orig[intended])||available[0];
      if(!origin)return grab[k];
      return avoidTethers(k,p,m,at((Math.atan2(p[origin][1],p[origin][0])*180/Math.PI+90),3.5),origin);
     }
     if(t<4.6&&!orig.includes(k))return initial[k];
     return avoidTethers(k,p,m,targets[k]);
    },
    advice:verifyOwners});
  steps.push({name:'清除記憶污染S／衝擊波 '+(i+1),sec:4.7,targets,status:statusNow,statusAt:actualStatus,challengeStatusAt:nativeStatus,props,cue:'確認持線才拉到無塔方位；塔與線爆炸即將同時判定。',
    linksAt:lines,tickCheck,propsAt:(m,s,t)=>t>=s.sec-1.5?[...props,...nextProps]:props,
    targetAt(k,t,p,m){if((m.loopOwners||orig).includes(k)&&bs.includes(k))return t<.9?at(empty[bs.indexOf(k)],1.2):targets[k];return avoidTethers(k,p,m,targets[k]);},
    custom(p,m){const errors=verifyOwners(p,m);for(let j=0;j<2;j++){const occ=roles.filter(k=>!m.loopCleared?.has(k)&&dist(p[k],tp[j])<=3);if(occ.length!==1||occ[0]!==ts[j]){for(const k of new Set([ts[j],...occ]))errors.push(err(k,'塔必須由本輪未解除狀態者單人踩入'));}const holder=m.loopOwners?.[j];if(holder){m.resolvedShapes.push(circle(p[holder],15));for(const k of roles)if(k!==holder&&dist(p[k],p[holder])<=15)errors.push(err(k,'被接線爆炸波及'));}else errors.push(err(bs[j],'線未接成功'));}return errors;},
    effects(p,m){m.loopCleared??=new Set();for(const k of roles)if(tp.some(q=>dist(p[k],q)<=3)&&!m.loopCleared.has(k))m.loopCleared.add(k);if(i===3){delete m.loopOwners;delete m.loopCleared;}}});
  previous=targets;oldDirections=empty;
 }
 return ['循環程式（四輪）',...steps];
}
function panto(rng){
 const num=nums(rng), pairs=[1,2,3,4].map(n=>sort(roles.filter(k=>num[k]===n)));
 const gi=k=>pairs[num[k]-1].indexOf(k), axis=Math.floor(rng()*6)*30, spin=rng()<.5?1:-1;
 const safe=[axis+90,axis+270].sort((a,b)=>{const score=d=>{const p=at(d,1);return p[1]+p[0]*.01};return score(a)-score(b)});
 const start=byRole(k=>at(safe[gi(k)],12));
 const capture=(p,m)=>{m.pantoPuddles=Object.fromEntries(roles.map(k=>[k,[...p[k]]]));};
 const puddles=m=>Object.values(m.pantoPuddles||{}).map(q=>circle(q,5,{show:true,message:'被上一拍飛彈命中P（腳下地火）擊中'}));
 const steps=[{name:'全能之主 · 飛彈命中P 首次放置',sec:5,initial:start,targets:start,status:byRole(k=>num[k]+'號'),props:[boss],persistentAt:()=>[axis,axis+180].map(d=>cone([0,0],deg(d),65,Math.PI/3,{show:true})),cue:'八位玩家腳下都會放置地火；確認第一個火扇，地火出現才移動。',effects:capture}];
 // Flame tick advances by 30 degrees; groups run in the open 120-degree lane. Missile baits leave the stack.
 for(let t=0;t<14;t++){
  const round=Math.floor((t-2)/3), active=round>=0&&round<=3?round+1:0, sub=active?(t-2)%3:-1;
  const bait=active?pairs[active-1]:[], line=active?pairs[(active+1)%4]:[];
  const dir=k=>safe[gi(k)]+spin*30*t;
  const p=byRole(k=>{const b=bait.includes(k);return at(dir(k)+(b?spin*30:0),b?11:18);});
  const flames=[axis+spin*30*t,axis+spin*30*t+180].map(d=>cone([0,0],deg(d),65,Math.PI/3,{show:t===0,message:'被火炎放射掃到'}));
  const status=byRole(k=>num[k]+'號'+(bait.includes(k)?' · 飛彈':line.includes(k)?' · 波動砲':''));
  // Flames resolve first, then previously telegraphed Ballistic Impact circles ~0.5s later.
  steps.push({name:'全能之主 · 火炎放射 '+(t+1)+(active?'／第'+active+'輪':''),sec:2.05,targets:p,status,props:[boss],cue:(spin===1?'順時針':'逆時針')+'火焰；地火稍後爆炸，繼續走。',hazards:flames,persistentAt:m=>puddles(m)});
  steps.push({name:'全能之主 · 飛彈命中P '+(t+1)+(active?'／第'+active+'輪':''),sec:.5,targets:p,status,props:[boss],cue:'避開八人先前放下的腳下地火；依自己的號碼處理獨立追蹤飛彈／分攤。',
   hazardsAt:(p,m)=>puddles(m),
   persistentAt:m=>puddles(m),
   custom(p,m){const errors=[];if(active&&sub===2){for(const k of bait){m.resolvedShapes.push(circle(p[k],5));for(const j of roles)if(j!==k&&dist(p[k],p[j])<=5)errors.push(err(j,'飛彈範圍重疊'));}for(const k of line){const group=roles.filter(j=>gi(j)===gi(k)&&!bait.includes(j));const a=angle(p[k]);const shape={kind:'rect',x:20*Math.cos(a),y:20*Math.sin(a),a,w:40,h:6};m.resolvedShapes.push({...shape,positive:true});for(const j of roles){if(hit(shape,p[j])!==group.includes(j))errors.push(err(j,'大功率波動砲分攤人數或路線不符'));}}}return errors;},
   effects:t===13?undefined:capture});
 }
 return ['全能之主：火追分攤（內出外回）',...steps];
}
function ending(rng){
 const non=['D3','H1','D1','D2','H2','D4'];const sig=shuffle(non,rng).slice(0,3);
 const targets={MT:at(0,18),ST:at(0,17.6),D3:at(270,8),H1:at(238,9),D1:at(202,10),D2:at(158,10),H2:at(122,9),D4:at(90,8)};
 return ['擴散波動砲P／波動砲P',...Array.from({length:5},(_,i)=>({name:'擴散波動砲P '+(i+1)+(i===0?'＋第一組波動砲':i===4?'＋第二組波動砲':''),initial:i===0?center:undefined,sec:i===0?6:2.2,targets,status:byRole(k=>k==='MT'||k==='ST'?'坦克無敵':sig.includes(k)?'第一組雷射':'第二組雷射'),props:[boss],cue:'雙坦北邊一起承受擴散波動砲；其他成員按固定方向散開。',...(i===0?{action:{roles:['MT','ST'],label:'坦克無敵',key:'Q',require:true,window:2}}:{}),
 custom(p,m){const errors=[],far=[...roles].sort((a,b)=>dist(p[b],[0,0])-dist(p[a],[0,0])).slice(0,2);for(const tank of far){const h=cone([0,0],angle(p[tank]),60,2*Math.PI/3);m.resolvedShapes.push(h);if(!['MT','ST'].includes(tank))errors.push(err(tank,'最遠兩人應為坦克'));for(const k of non)if(hit(h,p[k]))errors.push(err(k,'被坦克擴散波動砲波及'));}if(i===0||i===4){const rs=i===0?sig:non.filter(k=>!sig.includes(k));for(const k of rs){const a=angle(p[k]),shape={kind:'rect',x:20*Math.cos(a),y:20*Math.sin(a),a,w:40,h:6};m.resolvedShapes.push(shape);for(const j of roles)if(j!==k&&hit(shape,p[j]))errors.push(err(j,'被其他人的波動砲波及'));}}return errors;}}))];
}
export default rng=>[{id:'p1',title:'P1 · 歐米茄',brief:'莫古力優先級；循環程式、全能之主（火追分攤）與擴散波動砲。',sections:[loop(rng),panto(rng),ending(rng)]}];

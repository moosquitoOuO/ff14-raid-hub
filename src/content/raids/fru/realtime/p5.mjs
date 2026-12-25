// Phase 5 / Hino (Nukemaru). All geometry is modeled in yalms about arena center.
// Sources and any inferred calibration: guide/p5.md and docs/fru-p5-source.md.
import {roles,groups,rotate,rect,cone,circle,prop,dist,place} from './helpers.mjs';
import {hit,angle,delta} from './rules.mjs';
const T=['MT','ST'], H=['H1','H2'], D12=['D1','D2'],D34=['D3','D4'],N=roles.filter(k=>!T.includes(k));
const C=[0,0], unit=a=>[Math.cos(a),Math.sin(a)], add=(a,b)=>[a[0]+b[0],a[1]+b[1]], mul=(a,x)=>a.map(v=>v*x);
const side=(a,p)=>Math.sin(delta(angle(p),a))*Math.hypot(...p);
const randomPick=(r,a)=>a[Math.floor(r()*a.length)], fail=(who,msg)=>({who,msg}), norm=(p)=>Math.hypot(...p);
const compact=(rs,c)=>Object.fromEntries(rs.map((k,i)=>[k,[c[0]+(i%4-1.5)*.17,c[1]+Math.floor(i/4)*.19]]));
const all=c=>compact(roles,c), merge=(...ps)=>Object.assign({},...ps);
const step=(name,sec,targets,opts={})=>({name,sec,targets,bossRadius:6.7,...opts});
const line=(p,a,w=6)=>rect(add(p,mul(unit(a),50)),a,100,w);
const beam=(p,normal,w=5,extra={})=>rect(p,normal,w,80,extra);
const grid=(center,r,step=.5)=>{const pts=[];for(let x=-r;x<=r+.01;x+=step)for(let y=-r;y<=r+.01;y+=step){const q=add(center,[x,y]);if(norm(q)<19.5&&Math.hypot(x,y)<=r+.01)pts.push(q);}return pts;};
const safe=(hs,p,margin=.4)=>!hs.some(h=>hit({...h,w:h.w===undefined?undefined:h.w+2*margin,h:h.h===undefined?undefined:h.h+2*margin,r:h.r===undefined?undefined:h.r+margin},p));

// Six ground telegraph axes, reconstructed from XIVJP Steps 1–12.
// Each axis creates two independently emitted strips, one light and one dark,
// in opposite directions. Each emitted strip is unilateral: it advances 5y
// per 2s from its own first origin, not a strip that splits on every pulse.
// BossMod's six _lines are the visual actors; its inherited Lines records
// PathOfLightFirst and PathOfDarknessFirst casts individually.
export function exaPattern(anchor,rotation,first){
 const off=10*(Math.SQRT2-1), a=rotation*Math.PI/2;
 const tr=q=>add(anchor,rotate(q,rotation*90));
 const E=[{p:tr([10,-off]),a:a},{p:tr([10,-off]),a:a-Math.PI/4}];
 const W=[{p:tr([-10,off]),a:a},{p:tr([-10,off]),a:a-Math.PI/4}];
 const M=[{p:tr([-off,-10]),a:a+Math.PI/2},{p:tr([-off,-10]),a:a+Math.PI/4}];
 const pairs=first===1?[E,M,W]:[W,M,E];
 const emissions=pairs.flatMap((pair,j)=>pair.flatMap(({p,a},axis)=>[-1,1].map((sign)=>({
    pair:j,axis,origin:p,heading:sign===1?a:a+Math.PI,start:j*2,element:sign===1?'光':'暗'
 }))));
 return {anchor,rotation,first,pairs,emissions};
}
export function exaHazards(pat,i){
 return pat.emissions.flatMap(({origin,heading,start,element,pair,axis})=>{
   const n=i-start;
   if(n<0)return [];
   const p=add(origin,mul(unit(heading),5*n+2.5));
   // Only strips whose nearest edge intersects the playable arena matter.
   if(Math.abs(p[0]*Math.cos(heading)+p[1]*Math.sin(heading))>=22.5)return [];
   return [beam(p,heading,5,{message:'光塵之劍・波動命中',origin:n===0,element,pair,axis})];
 });
}
// First origin casts start 4s apart and last 7s. An origin's line
// therefore starts glowing well BEFORE the previous bundle's next pulse(s).
// i=0 is the 7s first cast; later steps are 2s between damage snapshots.
export function exaProps(pat,i,t=0){
 const castTime=i<0?-1:i===0?t:7+(i-1)*2+t;
 const lines=pat.pairs.flatMap((lines,j)=>lines.map(({p,a})=>{
  const glow=castTime>=4*j&&castTime<4*j+7;
  return {...beam(p,a,glow?.5:.12),color:glow?'#ffd477a0':'#dad8e865'};
 }));
 // Actual ground arrows in each pair's origin cast indicate the two
 // opposing directions, not safe-zone hints. Show only during its last
 // ~2s; continuing waves do not receive new origin telegraphs. Neutral
 // gold avoids asserting unverified light/dark orientation on each axis.
 const arrows=pat.emissions.flatMap(({pair,axis,origin,heading})=>{
  const impact=4*pair+7;
  if(castTime<impact-2||castTime>=impact)return [];
  return [-10,0,10].flatMap(offset=>{
   const p=add(add(origin,mul(unit(heading),2.5)),mul(unit(heading+Math.PI/2),offset));
   return norm(p)<18.7?[{kind:'directionArrow',x:p[0],y:p[1],a:heading,color:'#ffd477d0',directionCue:true,pair,axis,heading}]:[];
  });
 });
 return [...lines,...arrows];
}
const PGRID=grid(C,19,.5);
// Choose waypoints inside genuine safe geometry. No waypoint is a success
// criterion. Each compact cluster has margin inside the strips' boundaries.
const groupCandidates=(hs,heading,sgn,ref)=>PGRID.filter(p=>safe(hs,p,.5)&&side(heading,p)*sgn>1.6&&norm(p)<15.5)
 .sort((a,b)=>dist(a,ref)-dist(b,ref)||norm(a)-norm(b));
const stackCenters=(hs,heading,from)=>{
 const L=groupCandidates(hs,heading,1,from),R=groupCandidates(hs,heading,-1,from);
 let best=null, score=Infinity;
 for(const a of L.slice(0,180))for(const b of R.slice(0,180)){
  const da=dist(a,from),db=dist(b,from);
  if(dist(a,b)<7.8||da>11.5||db>11.5)continue;
  const s=da+db+.15*(norm(a)+norm(b));
  if(s<score) {score=s;best=[a,b];}
 }
 return best;
};
// Hino/Nukemaru sample route traced from XIVJP's twelve illustrations
// (radius20; example crown west and east end lights first). Source waypoints
// are approximate positions of the illustrated party; train this route by
// transforming the entire crown, not by searching for nearly stationary gaps.
const SAMPLE=[[-9.8,2.4],[-9.8,1.4],[-4.7,-1.5],[-4,2.45],[-8.3,-2],[-2.4,-2.9],[-9.8,.12],[-9.8,.12]];
function referencePath(pat){
 return SAMPLE.map(q=>{
  const d=add(q,[7,0]);
  // Reflection across the crown's middle axis exchanges the outer pairs.
  const reflected=pat.first===1?d:rotate([d[0],-d[1]],135);
  return add(pat.anchor,rotate(reflected,pat.rotation*90));
 });
}
export function safePath(pat){
 const ref=referencePath(pat);
 const choices=Array.from({length:8},(_,i)=>grid(ref[i],1.5,.25).filter(p=>safe(exaHazards(pat,i),p,.4)));
 let records=choices[0].map(p=>({p,path:[p],cost:dist(p,ref[0])}));
 for(let i=1;i<8;i++){
  records=choices[i].map(p=>{
   let best=null,cost=Infinity;
   for(const rec of records){const d=dist(rec.p,p);if(d>10.8)continue;
    const c=rec.cost+.15*d+2*dist(p,ref[i]);
    if(c<cost){best=rec;cost=c;}
   }
   return best?{p,path:[...best.path,p],cost}:null;
  }).filter(Boolean);
 }
 // Final two waves resolve during the split. Each light party must be on
 // its actual side and survive both pulses, without relying on exact slots.
 records.sort((a,b)=>a.cost-b.cost);
 for(const rec of records.slice(0,100)){
  const facing=angle(rec.path[4]);const centers=stackCenters([...exaHazards(pat,7),...exaHazards(pat,8)],facing,rec.path[6]);
  if(centers)return {path:rec.path,heading:facing,centers};
 }
 throw new Error('P5 exaline pattern has no safe training path');
}
function exa(r,n){
 const anchor=mul(unit(randomPick(r,[0,Math.PI/2,Math.PI,-Math.PI/2])),7);
 const pat=exaPattern(anchor,randomPick(r,[0,1,2,3]),randomPick(r,[-1,1]));
 const {path,heading,centers}=safePath(pat);
 const prefix='光塵之劍 '+n, lockKey='p5ExaHeading'+n;
 const lock=(pos,mem)=>{if(!Number.isFinite(mem[lockKey]))mem[lockKey]=angle(pos.MT);};
 const getHeading=(pos,mem)=>mem[lockKey]??angle(pos.MT);
 const statuses=Object.fromEntries(roles.map(k=>[k,k==='MT'?'地火內角，死亡輪迴讀條鎖王頭':k==='ST'?'維持二仇':'光／暗波動均不可吃']));
 const priorities=groups.map(()=>roles.map(k=>({k,v:r()})).sort((a,b)=>a.v-b.v).map(x=>x.k));
 const steps=[step(prefix+'・全體傷害',6,all([0,4]),{initial:all([0,4]),cueTeachOnly:true,cueLive:'物理全體傷害',cue:'物理全體傷害，準備辨識六條地火（減傷與血量不在此模擬）'})];
 steps.push(step(prefix+'・六線現形',4.1,all(pat.anchor),{props:exaProps(pat,-1),cue:'先辨識三個相交形狀，在皇冠側集合；等第一對線亮起再依方向預備。'}));
 for(let i=0;i<7;i++){
  const sec=i===0?7:2,hs=exaHazards(pat,i);
  steps.push(step(prefix+'・波動 '+(i+1),sec,all(path[i]),{
   propsAt:(_mem,_s,t)=>exaProps(pat,i,t),status:statuses,headingAt:(pos,mem)=>getHeading(pos,mem),
   cue:i===0?'六線先定位；先亮外側的一對決定輪流發動方向':i===4?'死亡輪迴開始詠唱，王頭鎖定；仍有地火':i===6?'等此波通過後，依王面向分成左右 44':'地火每一色沿自身方向推進，踩回已炸過的區域',
   hazardsAt:(_pos,_mem,_s,t)=>hs.map(h=>({...h,show:h.origin&&t>=sec-1})),
   ...(i===4?{tickCheck:(pos,mem,t)=>{if(t>=1.8)lock(pos,mem);return[];},effects:lock}:{}),
  }));
 }
 const hs=exaHazards(pat,8), splitHs=exaHazards(pat,7), nominal=merge(compact(groups[0],centers[0]),compact(groups[1],centers[1]));
 let cacheKey='',cacheCenters=centers;
 const targetsFor=(pos,mem)=>{
  const a=mem[lockKey]??heading, key=String(a);
  if(cacheKey!==key){cacheKey=key;cacheCenters=stackCenters([...splitHs,...hs],a,path[6])||centers;}
  return merge(compact(groups[0],cacheCenters[0]),compact(groups[1],cacheCenters[1]));
 };
 steps.push(step(prefix+'・波動 8／左右分組',2,nominal,{
  props:exaProps(pat,7),status:statuses,headingAt:getHeading,
  targetAt:(k,t,pos,mem)=>targetsFor(pos,mem)[k],
  hazardsAt:()=>splitHs.map(h=>({...h,show:false})),
  cue:'第三次進菱形後等地火過去；現在依已鎖定王頭分開，仍須避開波動。'
 }));
 steps.push(step('死亡輪迴 '+n+'・左右四人分攤',2,nominal,{
  props:exaProps(pat,8),hazards:hs.map(h=>({...h,show:false})),bossHeading:heading,headingAt:getHeading,
  targetAt:(k,t,pos,mem)=>targetsFor(pos,mem)[k],
  cue:'王頭已鎖！MT 組朝王的左側，ST 組右側；注意最後地火同期判定。',
  // The game chooses one actual target per side; each actual 4y AoE
  // needs four occupants and no player may receive both. Group IDs are
  // coordinated Hino instructions, not a role-specific resistance effect.
  custom:(pos,mem)=>{
   const a=mem[lockKey]??heading, err=[], count=Object.fromEntries(roles.map(k=>[k,0]));
   const sides=[roles.filter(k=>side(a,pos[k])>0),roles.filter(k=>side(a,pos[k])<=0)];
   for(let i=0;i<2;i++){
    const occ=sides[i],anchor=priorities[i].find(k=>occ.includes(k));
    if(!anchor){for(const k of roles)err.push(fail(k,'死亡輪迴：王的一側無分攤目標'));continue;}
    const aoe=circle(pos[anchor],4),inside=roles.filter(k=>dist(pos[k],pos[anchor])<=4);
    mem.resolvedShapes.push({...aoe,positive:true});
    for(const k of inside)count[k]++;
    if(inside.length!==4)for(const k of inside)err.push(fail(k,'死亡輪迴：實際分攤必須四人'));
   }
   for(const k of roles){
    if(count[k]===0)err.push(fail(k,'死亡輪迴分攤未進圈'));
    if(count[k]>1)err.push(fail(k,'光暗分攤重疊'));
   }
   return err;
  },
  advice:(pos,mem)=>{
   const a=mem[lockKey]??heading;
   return roles.filter(k=>groups[0].includes(k)?side(a,pos[k])<=0:side(a,pos[k])>=0)
    .map(k=>fail(k,groups[0].includes(k)?'日野死亡輪迴：MT 組應在面向王的左側':'日野死亡輪迴：ST 組應在面向王的右側'));
  }
 }));
 return steps;
}

const towerOccupants=(p,pos)=>roles.filter(k=>dist(pos[k],p)<=3);
const towerAdvice=(p,rs,pos)=>roles.filter(k=>rs.includes(k)!==towerOccupants(p,pos).includes(k))
 .map(k=>fail(k,'日野覆樂園：此塔由 '+rs.join('／')+' 負責'));
const towerCheck=(p,pos,mem,key,last=false)=>{
 const occupants=towerOccupants(p,pos),err=[],prior=mem[key]??[];
 mem.resolvedShapes.push({...circle(p,3),positive:true});
 // A cleared-party account reports that the third tower accepts surplus
 // occupants, including the cleave tank ST; the second tether MT cannot.
 if(last?occupants.length<2:occupants.length!==2)for(const k of (occupants.length?occupants:roles))err.push(fail(k,last?'覆樂園第三塔需要至少兩人':'覆樂園塔需要實際兩人'));
 for(const k of occupants){
  if(T.includes(k)&&!(last&&k==='ST'))err.push(fail(k,last?'覆樂園：MT 已接第二次死刑線，不可代踩第三塔':'覆樂園：坦克不可代踩塔'));
  if(prior.includes(k))err.push(fail(k,'覆樂園：已有踩塔易傷，不可再次踩塔'));
 }
 mem[key]=[...new Set([...prior,...occupants])];
 return err;
};
const cleave=(pos,tank,light)=>cone(C,angle(pos[tank])+(light?-1:1)*3*Math.PI/8,40,5*Math.PI/4,{roles:roles.filter(k=>k!==tank),message:'光與暗的孤翼半場斬'});
function tetherCheck(pos,tank,expected,light,mem){
 const targets=roles.filter(k=>k!==tank).sort((a,b)=>(light?-1:1)*(norm(pos[a])-norm(pos[b])));
 const who=targets[0],err=[];
 if(who!==expected){err.push(fail(expected,light?'遠距線應由另一坦克最遠引導':'近距線應由另一坦克最近引導'));err.push(fail(who,'錯接光暗死刑線'));}
 if(targets.length>1&&Math.abs(norm(pos[targets[0]])-norm(pos[targets[1]]))<.05)err.push(fail(expected,'死刑距離排序不明確'));
 mem.resolvedShapes.push(circle(pos[who],4));
 for(const k of roles.filter(k=>k!==who))if(dist(pos[k],pos[who])<=4)err.push(fail(k,'死刑線圓形 AoE 波及隊友'));
 return err;
}
const towerProp=(p,i)=>prop(p,'塔','#ddbd5288',3);
function paradise(r,n){
 // World tower points are fixed 120° apart; random first -> relative south.
 const rot=randomPick(r,[0,120,240]), light=r()<.5, secondWest=r()<.5;
 const rr=p=>rotate(p,rot);
 const s=rr([0,7]), west=rr([-Math.sqrt(3)*3.5,-3.5]),east=rr([Math.sqrt(3)*3.5,-3.5]);
 const sideSafe=light?1:-1, nearTower=light?east:west,farTower=light?west:east;
 const sequence=[s,secondWest?west:east,secondWest?east:west], towerRoles=p=>dist(p,nearTower)<.01?D34:D12;
 const p2=sequence[1],p3=sequence[2], towerKey='p5TowerHits'+n;
 const q=Object.fromEntries([...H.map((k,i)=>[k,rr([sideSafe*(1.05+i*.35),7.0+i*.2])]),
   ...D12.map((k,i)=>[k,rr([sideSafe*(6+i*.35),-3.7])]),
   ...D34.map((k,i)=>[k,rr([sideSafe*(6+i*.35),-4.45])]),
   ['MT',rr([0,-7])],['ST',rr(light?[13.3,7.68]:[-1.72,.99])]]);
 // Second cleave: if light first then dark second, ST's actual heading SE.
 // If dark first then light second, ST's heading SW. MT takes opposite tether
 // radius close or far; DPS stand within the north edges of the two towers.
 const dpsAt=(rs,p)=>compact(rs,add(p,rr([0,-.95])));
 const t2=merge(dpsAt(D12,farTower),dpsAt(D34,nearTower),
   compact(H,rr([0,-9.4])),{MT:rr(light?[0,-1.7]:[0,-16]),ST:rr(light?[8.7,5.02]:[-1.72,.99])});
 const pre=merge(all(rr([0,1.4])),compact(H,s),{MT:rr([0,-7])});
 const stName=light?'光先・遠線':'暗先・近線', label=light?'光':'暗',other=light?'暗':'光';
 const status1={MT:'12點引第一翼（物理易傷）',ST:light?'4點・最遠線，先換坦':'8點偏中央・最近線，先換坦',H1:'第一塔',H2:'第一塔',D1:'安區待機',D2:'安區待機',D3:'安區待機',D4:'安區待機'};
 const status2={MT:light?'第二翼・最近線':'第二翼・最遠線',ST:'引第二翼（物理易傷）',H1:'踩完往北',H2:'踩完往北',D1:'去剛被第一刀掃過的塔',D2:'去剛被第一刀掃過的塔',D3:'留待機側塔',D4:'留待機側塔'};
 const seqProps=sequence.map((p,i)=>towerProp(p,i+1));
 // Source: https://tuufless.github.io/xivjp/ultimates/fru/05_pandora/
 // https://naurffxiv.com/ultimate/fru/guide/p5 — tower 2 + first wing,
 // tower 3 + opposite wing about 2/3 into the Wings cast. Trainer time is approximate.
 const firstWings=t=>({light:light||t>=7.2*2/3,dark:!light||t>=7.2*2/3});
 const secondWings=()=>({light:!light,dark:light});
 const heading1=(pos)=>angle(pos.MT),heading2=(pos)=>angle(pos.ST);
 const tetherPreview=(pos,light,tank)=>roles.filter(k=>k!==tank).sort((a,b)=>(light?-1:1)*(norm(pos[a])-norm(pos[b])))[0];
 const link1='p5Tether'+n+'a', link2='p5Tether'+n+'b';
 const final=merge(t2,compact(towerRoles(p2),add(p2,rr([0,-5]))));
 // After tower 2 and second wing, its occupants may leave. Tower 3 still
 // requires at least two eligible players; the specified DPS pair is Hino advice.
 return [
  step('覆樂園 '+n+'・讀條',n===1?8.2:12.4,all([0,3]),{initial:all([0,3]),bossHeading:-Math.PI/2,cueTeachOnly:true,cue:'準備等第一座塔出現；先回中，不憑猜測定北。'}),
  step('覆樂園 '+n+'・第一塔辨位',2.3,pre,{props:[seqProps[0]],cueTeachOnly:true,cue:'以第一座塔當6點，MT往對面，雙補進第一塔；其他人先集合',headingAt:heading1}),
  step('光與暗的孤翼・'+stName+'／第一塔',7.2,q,{
   props:seqProps,propsAt:(mem,s,t)=>seqProps.slice(0,t>=s.sec*2/3?3:2),wingCueAt:firstWings,nameLive:'光與暗的孤翼',cueTeachOnly:true,cue:label+'翼先亮；ST 在詠唱中挑釁（Q），MT 引第一刀；雙補在第一塔未被劈到的一半。',
   teachStatus:status1,headingAt:heading1,action:{roles:['ST'],label:'挑釁換坦',key:'Q',require:true,window:6.9},
   hazardsAt:(pos)=>[cleave(pos,'MT',light)],
   tickCheck:(pos,mem)=>{mem[link1]=tetherPreview(pos,light,'MT');return[];},
   linksAt:(mem)=>[[C,mem[link1]||'ST',light?'#eed28a':'#d286e5']],
   custom:(pos,mem)=>[...towerCheck(s,pos,mem,towerKey),...tetherCheck(pos,'MT','ST',light,mem)],
   advice:pos=>towerAdvice(s,H,pos)
  }),
  step('光與暗的孤翼・'+other+'翼／第二塔',3.7,t2,{
   props:seqProps.slice(1),wingCueAt:secondWings,nameLive:'光與暗的孤翼',teachStatus:status2,statusAt:(mem,k)=>mem[towerKey]?.includes(k)?'踩塔易傷・不可再踩':undefined,headingAt:heading2,
   cueTeachOnly:true,cue:'第一刀與第一塔已結算；D12穿到剛被掃過的塔，D34留；MT 接第二條線，ST 引第二刀。第二塔同時爆。',
   hazardsAt:(pos)=>[cleave(pos,'ST',!light)],tickCheck:(pos,mem)=>{mem[link2]=tetherPreview(pos,!light,'ST');return[];},
   linksAt:(mem)=>[[C,mem[link2]||'MT',!light?'#eed28a':'#d286e5']],
   custom:(pos,mem)=>[...towerCheck(p2,pos,mem,towerKey),...tetherCheck(pos,'ST','MT',!light,mem)],
   advice:pos=>towerAdvice(p2,towerRoles(p2),pos)
  }),
  step('覆樂園・第三塔',3.4,final,{props:[seqProps[2]],teachStatus:Object.fromEntries(towerRoles(p3).map(k=>[k,'第三塔不能提前離開'])),
   statusAt:(mem,k)=>mem[towerKey]?.includes(k)?'踩塔易傷・不可再踩':undefined,
   cueTeachOnly:true,cue:'第二塔處理完的人讓開；第三塔尚未爆，兩人留下。已踩塔的人不可再踩。',headingAt:heading2,
   custom:(pos,mem)=>towerCheck(p3,pos,mem,towerKey,true),
   advice:pos=>towerAdvice(p3,towerRoles(p3),pos)
  }),
  step('覆樂園・MT接回仇恨',4,all(rr([0,-7])),{cueTeachOnly:true,cue:'MT挑釁接回（Q），全隊準備星靈之劍；本段忽略實際仇恨與減傷數值。',
   action:{roles:['MT'],label:'挑釁接王',key:'Q',require:true,window:4},headingAt:heading1})
 ];
}
function polarizing(r,n){
 const heading=randomPick(r,[0,45,90,135,180,225,270,315])*Math.PI/180, key='p5Strikes'+n;
 const orders=[['MT','D1','D3','H1'],['ST','D2','D4','H2']];
 const posFor=(heading,round)=>{
  const p={};
  for(let i=0;i<2;i++)for(let j=0;j<4;j++){
   const k=orders[i][j],g=j<round?1-i:i,theta=heading+(g===0?-1:1)*3*Math.PI/4;
   // all behind baiters with spacing but within true line width.
   const distance=j===round?5.3:8.5+j*.25;
   p[k]=mul(unit(theta),distance);
  }
  return p;
 };
 const initial=all(mul(unit(heading+Math.PI),9)), out=[];
 // Stable independent per-shot/per-side random priority; select the first
 // ranked player actually on that side at the snapshot, not the nearest.
 const aimRanks=Array.from({length:4},()=>[0,1].map(()=>roles.map(k=>({k,v:r()})).sort((a,b)=>a.v-b.v).map(x=>x.k)));
 const dynamic=(pos,mem,i)=>{
  const err=[], fronts=[],aims=[],shapes=[],rays=[null,null];
  mem[key]??={debuff:{},shapes:[]};
  const saved=mem[key];
  for(let g=0;g<2;g++){
   // Back-left/player's left = negative cross from current boss gaze.
   const eligible=roles.filter(k=>g===0?side(heading,pos[k])<0:side(heading,pos[k])>=0);
   const aim=aimRanks[i][g].find(k=>eligible.includes(k));aims[g]=aim;
   if(!aim){for(const k of roles)err.push(fail(k,'星靈之劍：一側無擋槍目標'));continue;}
   const ray=line(C,angle(pos[aim]),6);rays[g]=ray;shapes.push({...ray,color:g===0?'#ffd98290':'#cb78d890'});
   const occ=roles.filter(k=>hit(ray,pos[k]));
   // Vulnerability is awarded to the closest occupant of the actual ray.
   const nearest=occ.sort((a,b)=>norm(pos[a])-norm(pos[b]))[0];fronts[g]=nearest;
   if(occ.length!==4)for(const k of occ)err.push(fail(k,'星靈之劍：每條實際直線需四人'));
   for(const k of occ)if(saved.debuff[k]===g)err.push(fail(k,'同色耐性下降未消：擋槍後必須留在對面組'));
   // A repeat front with opposite resistance would acquire both colors,
   // leaving no safe color for a subsequent stack. The last shot has no
   // following stack, so only the same-color vulnerability rule applies.
   if(i<3&&saved.debuff[nearest]!==undefined)err.push(fail(nearest,'已有耐性下降，不可重複站首位'));
   mem.resolvedShapes.push({...ray,positive:true});
  }
  for(const k of roles){
   const count=shapes.filter(h=>hit(h,pos[k])).length;
   if(count>1)err.push(fail(k,'同時被兩條星靈之劍打中'));
   if(count===0)err.push(fail(k,'星靈之劍：沒有進入直線分攤'));
  }
  saved.shapes=shapes;saved.rays=rays;saved.fronts=fronts;saved.aims=aims;
  fronts.forEach((k,g)=>{if(k&&saved.debuff[k]===undefined)saved.debuff[k]=g;});
  return err;
 };
 for(let i=0;i<4;i++){
  const targets=posFor(heading,i);
  const statuses=Object.fromEntries(roles.map(k=>{
   const g=orders.findIndex(rs=>rs.includes(k)),j=orders[g].indexOf(k);
   return [k,j<i?(g===0?'光耐性下降・轉右組':'暗耐性下降・轉左組'):j===i?'本輪擋槍':'後列分攤'];
  }));
  const statusAt=(mem,k)=>{
   const element=mem[key]?.debuff?.[k];
   if(element===0)return '光耐性下降・只能在暗線';
   if(element===1)return '暗耐性下降・只能在光線';
   return Object.values(orders).some(rs=>rs[i]===k)?'日野本輪擋槍（無耐性下降）':'無耐性下降・依日野分組';
  };
  out.push(step('星靈之劍 '+n+'・'+(i+1)+' 次直線分攤',i===0?7.1:2.6,targets,{
   ...(i===0?{initial}:{}),bossHeading:heading,status:statuses,statusAt,
   cue:(i===0?'以王頭為北，左下／右下兩列；':'依上次首位交換後的分組重新排隊；')+'王會隨機瞄準當側一人，全員務必排成直線；擋槍順序：坦→近→遠→補。'+(i===3?'末輪相反色耐性下降者可代首位，仍建議按日野排法。':''),
   custom:(pos,mem)=>dynamic(pos,mem,i),
   advice:(pos,mem)=>{
    const data=mem[key];if(!data?.rays)return [];
    const notes=[];
    for(let g=0;g<2;g++){
     const assigned=orders.flatMap((rs,index)=>rs.filter((_,j)=>(j<i?1-index:index)===g));
     if(data.fronts[g]&&data.fronts[g]!==orders[g][i])
      notes.push(fail(data.fronts[g],'日野星靈之劍：坦→近→遠→補，本側指定首位為 '+orders[g][i]));
     const ray=data.rays[g];if(!ray)continue;
     for(const k of assigned)if(!hit(ray,pos[k]))notes.push(fail(k,'日野星靈之劍：依固定組別與已擋槍次序排隊'));
    }
    return notes;
   }
  }));
  // Consecutive 2-second aftershocks are the exact previously aimed strips.
  // Behind boss midway between the two rays is safe. Frontline swap occurs
  // only after the lingering AoE, not by teleport.
  const dodge=all(mul(unit(heading+Math.PI),10));
  out.push(step('星靈之劍・'+(i+1)+' 次殘留光暗波動',2,dodge,{
   status:statuses,statusAt,bossHeading:heading,cue:i===3?'最後殘留直線再躲一次':'兩條原方向再炸；先躲開，再按下一列站（上一輪首位換組）',
   hazardsAt:(_pos,mem)=>mem[key]?.shapes||[],
   persistentAt:(mem)=>mem[key]?.shapes||[]
  }));
 }
 return out;
}
function box(r){
 // Random assignment only picks the practice tank to press one shared LB.
 const tank=randomPick(r,T),label='坦克 LB3';
 return [step('潘朵拉魔盒・坦 LB3',6.5,all([0,5]),{initial:all([0,5]),cue:'讀條中段練習坦克 LB3（Q）。此按鍵窗是教學近似，實戰以詠唱條與隊伍約定為準。',status:{[tank]:'本次負責坦 LB3'},action:{roles:[tank],label,key:'Q',require:true,window:2.8}}),step('潘朵拉魔盒・全體傷害',5.5,all([0,5]),{cue:'LB涵蓋全體傷害；本練習不計盾與血量。'})];
}
function enrage(r){
 const melee=randomPick(r,D12);
 return [
  step('失樂園・最終詠唱',12,all([0,5]),{initial:all([0,5]),cue:'等琳與蓋亞補充 LB，預備近戰 LB3；本模擬不計輸出或血量'}),
  step('失樂園・LB3 爆發',2,all([0,5]),{cue:'LB充滿立刻由指定近戰使用；其他人持續輸出。',status:{[melee]:'近戰 LB3'},action:{roles:[melee],label:'近戰 LB3',key:'Q',require:true,window:2}}),
  step('失樂園・狂暴',7.5,all([0,5]),{cue:'這是操作檢查，不模擬火力，不代表實戰通關。'})
 ];
}
export default function p5(random){
 return [{id:'p5',title:'P5 · 潘朵拉・米特隆',brief:'光塵之劍 ×3、覆樂園 ×2、星靈之劍 ×2、潘朵拉魔盒及失樂園。日野ぬけまる式；位置與技能時機練習，不模擬傷害與輸出。',
  sections:[['光塵之劍／死亡輪迴 1',...exa(random,1)],['覆樂園 1',...paradise(random,1)],['星靈之劍 1',...polarizing(random,1)],['潘朵拉魔盒',...box(random)],['光塵之劍／死亡輪迴 2',...exa(random,2)],['覆樂園 2',...paradise(random,2)],['星靈之劍 2',...polarizing(random,2)],['光塵之劍／死亡輪迴 3',...exa(random,3)],['失樂園',...enrage(random)]]}];
}

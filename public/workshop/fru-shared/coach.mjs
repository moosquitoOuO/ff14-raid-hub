// Teaching is a read-only projection of the existing 日野 strategy engine.
// Never call resolve/effects/tickCheck or drive a player from this module.
// Engine functions may write internal planning/status caches, so only call
// those functions with copies of the live state. The CT planner is expensive:
// cache the suggested waypoint until its discrete white-bed state changes.
const roleIds=['MT','ST','H1','H2','D1','D2','D3','D4'];
const compass=['東','東南','南','西南','西','西北','北','東北'];
const direction=a=>compass[((Math.round(a/(Math.PI/4))%8)+8)%8];
const xy=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const stepPoint=p=>{
 const radius=Math.hypot(...p);
 return radius<2?'場中央附近':direction(Math.atan2(p[1],p[0]))+'側（距中心約 '+radius.toFixed(1)+'y）';
};
const planCache=new WeakMap();
const dynamicSnapshot=(mem,pos)=>{
 // All FRU battle memory is serializable structured data (incl. Sets/Maps).
 // Cloning protects both generated planning data and real snapshot state.
 return {mem:structuredClone(mem??{}),pos:structuredClone(pos)};
};
function ctSignature(mem,hero){
 // Only replan when a consumed/expired bed or assignment changes, not each
 // frame. A fresh step always gets a new cache entry; actual location is the
 // start for that step. If the player strays, never silently move the player.
 return JSON.stringify([mem.ctPuddle??{},mem.ctConsumed??{},mem.ctExpired??{},mem.ctBedAssigned?.[hero]??null,mem.ctClean?.includes(hero)??false]);
}
function markerFor(phase,step,index,t,pos,mem,hero,copy){
 if(!step.targetAt)return xy(step.targets?.[hero])?[...step.targets[hero]]:null;
 if(phase.id==='p4'&&Number.isFinite(step.ctWaveTime)){
  let one=planCache.get(mem);
  if(!one||one.phase!==phase){one={phase,entries:new Map()};planCache.set(mem,one);}
  const signature=ctSignature(mem,hero),key=index+':'+hero,old=one.entries.get(key);
  if(old&&old.signature===signature)return old.target&&[...old.target];
  // The canonical bot planner is computed from actual current positions, not
  // rewind's static fallback. Do not present an unverified fallback as safe
  // if no path exists because of earlier movement/debuff errors.
  if(copy.mem.ctConcurrentPlans)delete copy.mem.ctConcurrentPlans[hero];
  if(copy.mem.ctPlanAttempts)delete copy.mem.ctPlanAttempts[hero];
  const p=step.targetAt(hero,t,copy.pos,copy.mem);
  const target=copy.mem.ctConcurrentPlans?.[hero]&&xy(p)?[...p]:null;
  one.entries.set(key,{signature,target});
  return target;
 }
 const p=step.targetAt(hero,t,copy.pos,copy.mem);
 return xy(p)?[...p]:null;
}
const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
function hitShape(h,p){
 if(!h||!xy(p)||!Number.isFinite(h.x)||!Number.isFinite(h.y))return false;
 const x=p[0]-h.x,y=p[1]-h.y,d=Math.hypot(x,y);
 if(h.kind==='circle')return d<=h.r;
 if(h.kind==='donut')return d>=h.inner&&d<=h.r;
 if(h.kind==='cone')return d<=h.r&&Math.abs(angleDiff(Math.atan2(y,x),h.a))<h.arc/2;
 if(h.kind==='rect'){const c=Math.cos(h.a||0),s=Math.sin(h.a||0);return Math.abs(x*c+y*s)<=h.w/2&&Math.abs(-x*s+y*c)<=h.h/2;}
 return false;
}
function badWaypoint(step,target,hero,t,copy){
 if(!target)return false;
 // Do not assume an authored solution is safe after a bad bait. Compare the
 // actual visible collision shapes, excluding positive stack/soak regions.
 const dynamic=step.hazardsAt?.(copy.pos,copy.mem,step,t)||[];
 return [...(step.hazards||[]),...dynamic,...(step.repeat&&copy.mem.cone?[copy.mem.cone]:[])]
  .some(h=>!h.positive&&(!h.roles||h.roles.includes(hero))&&hitShape(h,target));
}
function p1Reason(i,step,hero){
 if(i===0||i===8)return '八方分散引導第一輪扇形。後續重播及旋轉都依這次實際引導方向。';
 if(i===1||i===9)return step.checks?.length?'雷：順時針半格，個人圓不可重疊；遠程與副坦再向外。':'火：坦補逆時針半格，輸出順時針半格，與指定搭檔兩人分攤。';
 if(i===2||i===10)return '回基本方向，避開依第一次引導順時針轉半格的扇形。';
 if(i===3||i===11)return '踩回上一輪已打過的方向，不要追著王重新引導。';
 if(i===5)return '樂園八方確認分身；ST 和 D4 對調。兩坦互為最近但爆印圈不能互相碰到，其他人別靠近。';
 if(i===6)return '自己分身舉刀或對面隊友向內即代表危險；安全方留外，訊號完才去唯一安全方向。';
 if(i===7)return step.checks?.length?'雷：各組在安全缺口排 T 字，坦外、補內、輸出分左右，個人圓勿重疊。':'火：兩組到相對的安全缺口，各四人分攤。';
 if(i===12)return '東西窄直線先打，北南兩組留在直線外。';
 if(i===13)return '直線由 10y 加寬至 20y；等加寬判定完才向中央靠近。';
 if(i===14)return '往小光輪的一側，保持北南分組；等南北窄直線打完才進線。';
 if(i===15)return '窄線已落地，再踏入原線靠中軸的安全側。強制擊退 15y，站太外會出場。';
 if(i===16)return '同屬性光輪大圈、異屬性小圈都會爆；擊退後沿小圈間隙往內調整，等圈炸完。';
 if(i===17)return '光輪炸完才回場中偏安全側；坦補北／輸出南，按點名交換規則各四人。點名者要在拘束前到位。';
 if(i>=19&&i<=22)return '只看已出現的連線。奇數去西、偶數去東，四線全出後無線依優先度補兩側。';
 if(i>=23&&i<=26)return '奇數西、偶數東輪流承傷避免易傷。火線三人同側朝外分攤，雷線三人各引外、北、南扇；同側先後者在判定後換位。';
 if(i===29)return '先躲南北窄直線，在塔側／對側外等元素判定。';
 if(i===30&&!step.effects)return '雷燃爆會把直線加寬至 20y。踩塔者留塔側、兩坦去對側，往外躲開。';
 if(i===30&&step.effects)return '窄直線先落地再進原線，到正確側靠中心；火燃爆向外強制擊退 15y，不是防擊退處理。';
 if(i===31)return ['MT','ST'].includes(hero)?'兩坦去塔的對面，MT 北、ST 南，爆印不可碰到踩塔者。':'北 H1、中 H2、南 D4 固定，D1–D3 依塔需要人數由北到南補空位。';
 if(i===32)return '爆印點名與最近的另一人都爆 10y 圓；兩坦互為最近，但不能碰到其他人或彼此。';
 return null;
}
function explanation(phase,step,index,hero){
 if(phase.id==='p1'){
  const why=p1Reason(index,step,hero);
  // Element cue and visible actual status are still needed; never deduce
  // upcoming tether colours/assignments from future snapshots.
  return why?[step.cue,why].filter(Boolean).join(' '):step.cue;
 }
 if(phase.id==='p2'&&index===15)return step.cue+' 王側近戰組與藍鏡側遠程組各引四扇，避免兩側扇形交叉。';
 return step.cue||'依目前標記、分工和實際範圍處理，不要提前進下一個危險區。';
}
function movementInstruction(target,{phase,step,index,t,pos,hero,mem,slide,frozen,elapsed,copy}){
 const actor=slide?.[hero];
 const active=actor&&actor.remaining>1e-8;
 const frozenNow=!active&&((frozen?.[hero]??0)>elapsed||(step.lockAt?.[hero]??Infinity)<=t);
 const slideDistance=typeof step.slideDistance==='number'?step.slideDistance:step.slideDistance?.[hero];
 const hasSlide=Number.isFinite(slideDistance)&&slideDistance>0&&(!step.slideRoles||step.slideRoles.includes(hero));
 if(active)return {target:null,text:'冰滑方向已鎖定。放開移動鍵，等待剩餘 '+actor.remaining.toFixed(1)+'y 自動滑完；不要嘗試轉彎。',locked:true};
 if(frozenNow)return {target:null,text:'目前被拘束／暈眩，不能調整位置。等待這次判定；記錄的回返位置不會靠按移動鍵改變。',locked:true};
 if(hasSlide){
  if((actor&&!actor.carried&&actor.remaining<=1e-8)||step.slideNeeded?.(hero,copy.pos[hero],step)===false)
   return {target:null,text:'現在不需再滑冰。放開移動鍵等當次刀技判定，下一次提示出現再輸入方向。',locked:false};
  if(!target)return {target:null,text:'先觀察安區及殘留地板，選好方向才起滑。滑行 '+slideDistance+'y 後才會停下。',locked:false};
  const from=pos[hero],dx=target[0]-from[0],dy=target[1]-from[1],d=Math.hypot(dx,dy);
  const projected=d>.01?[from[0]+dx/d*slideDistance,from[1]+dy/d*slideDistance]:null;
  // Marker is the direction reference; the exact 32y endpoint depends on
  // the player's actual starting position, so never imply exact fit.
  const out=projected&&Math.hypot(...projected)>(step.arenaRadius??20)+.001;
  return {target,text:'朝'+direction(Math.atan2(dy,dx))+'方提示點起滑 '+slideDistance+'y，起步就放開鍵。'+(out?'此起點沿提示方向可能出界，先確認實際動線。':'滑行途中不能轉向，避開殘留地板。'),locked:false};
 }
 if(!target)return {target:null,text:'沒有可驗證的下一個路線點。依實際波動、解除狀態與可用白床尋找安全路線。',locked:false};
 const near=distance(pos[hero],target)<.65;
 if(phase.id==='p1'&&index===6)
   return {target,text:Math.hypot(...target)<13?'自己舉刀訊號／對面向內訊號已出，往內側提示點傳遞。':'留在外側觀察自己分身及對面；不要在訊號前預跑。',locked:false};
 if(phase.id==='p2'&&index===26&&phase.steps[index-1]?.marks?.includes(hero)&&t<1.3)
   return {target,text:'仍有光流侵蝕地板：先留外圈提示位置，稍候再合流。',locked:false};
 if(phase.id==='p4'&&step.headSpecs?.length){
  const clean=mem.ctClean?.includes(hero);
  const assigned=step.headSpecs.some(h=>h.role===hero&&!mem.ctPops?.[h.id]);
  if(assigned&&!clean)return {target,text:'到提示點迎向指定龍頭。實際接觸龍鼻才能解除，避免把龍頭 12y 爆炸帶向隊友或碎片。',locked:false};
  if(clean)return {target,text:'已解除，不再撞龍。保持提示位置，避開其他龍頭的爆炸。',locked:false};
 }
 if(phase.id==='p4'&&Number.isFinite(step.ctWaveTime))
   return {target,text:'走向本波提示點（'+stepPoint(target)+'）。避開未分配的白床與同時出現的光浪。',locked:false};
 if(step.targetAt&&phase.id==='p2'&&index>=21&&index<=28)
   return {target,text:'沿場上的移動提示點連續走位，不走直線穿過持續地板；本刻提示位置：'+stepPoint(target)+'。',locked:false};
 return {target,text:near?'已在建議點附近；留意實際判定，不要提前離開。':'移到'+stepPoint(target)+'的日野提示點，等本次判定。',locked:false};
}
function faceFor(phase,step,index,target,pos,mem,hero){
 if(!Number.isFinite(step.facing?.[hero]))return null;
 if(phase.id==='p2'&&index===10){
  const src=step.props?.[0],p=target||pos[hero];
  if(src&&Number.isFinite(src.x)&&Number.isFinite(src.y))
   return Math.round(Math.atan2(p[1]-src.y,p[0]-src.x)/(Math.PI/4))*Math.PI/4;
 }
 if(phase.id==='p3'&&index===23){
  // The actual saved position, not the nominal return slot, controls the
  // upcoming three gaze cones. The eye name uses the same English mapping
  // as the canonical FRU statuses ('Gaze').
  const actual=k=>mem.p3Returns?.[k]||phase.steps[index+1]?.targets?.[k];
  const here=actual(hero);
  const eyes=roleIds.filter(k=>k!==hero&&String(step.status?.[k]||'').includes('視線')).map(actual).filter(xy);
  if(xy(here)&&eyes.length){
   let best=null,margin=-Infinity;
   for(let i=0;i<8;i++){
    const face=i*Math.PI/4;
    const m=Math.min(...eyes.map(p=>distance(here,p)<.01?-Infinity:Math.abs(angleDiff(Math.atan2(p[1]-here[1],p[0]-here[0]),face))));
    if(m>margin){best=face;margin=m;}
   }
   return margin>=Math.PI/4?best:null;
  }
 }
 return step.facing[hero];
}
function decisionKey(phase,step,index,t,target,mem,hero){
 const base=phase.id+':'+index;
 if(phase.id==='p5'&&step.wingCueAt){const w=step.wingCueAt(t);return base+':'+(w.light&&w.dark?'both':'one');}
 // Only discrete, visible/canonical timing decisions, not analog movement.
 // The opposite clone recipient receives their delayed signal at 1.25 s.
 if(phase.id==='p1'&&index===6)return base+':'+(target&&Math.hypot(...target)<13?'in':'out');
 if(phase.id==='p2'&&index===26&&phase.steps[index-1]?.marks?.includes(hero))return base+':'+(t<1.3?'wait':'join');
 if(phase.id==='p4'&&index===18&&step.headSpecs?.some(h=>h.role===hero))return base+':'+(mem.ctClean?.includes(hero)?'clean':'head');
 return base;
}
export function lessonFor({phase,step,index=0,t=0,pos,mem={},hero,slide={},frozen={},elapsed=0}={}){
 if(!phase||!step||!roleIds.includes(hero)||!xy(pos?.[hero]))return null;
 // Derive only current lesson/checkpoint information. Functions may write
 // planning caches to these copies, never to the authoritative run.
 const copy=dynamicSnapshot(mem,pos);
 const target=markerFor(phase,step,index,t,pos,mem,hero,copy);
 const mark=[step.statusAt?.(copy.mem,hero,step,t,copy.pos)??step.status?.[hero]??(step.marks?.includes(hero)?'點名':''),step.teachStatus?.[hero]].filter(Boolean).join(' · ');
 const m=movementInstruction(target,{phase,step,index,t,pos,hero,mem,slide,frozen,elapsed,copy});
 const warning=!m.locked&&m.target&&badWaypoint(step,m.target,hero,t,copy);
 const lines=[m.text];
 if(mark&&mark!=='—')lines.unshift('你的狀態：'+mark);
 if(warning)lines.push('實際判定可能受先前引導影響；提示點有危險時，以場上範圍調整。');
 const facing=m.locked?null:faceFor(phase,step,index,m.target,pos,mem,hero);
 if(facing!==null)lines.push('面向'+direction(facing)+'；可用原地轉向按鍵，不要改變站位。');
 else if(!m.locked&&phase.id==='p3'&&index===23&&Number.isFinite(step.facing?.[hero]))lines.push('先前回返位置偏差，未找到可驗證的八方安全面向；避開所有實際暗影之眼。');
 let action=null;
 const ownAction=step.action?.roles?.includes(hero)&&!Number.isFinite(mem.action?.[hero]);
 // P4 first Midnight Dance: either tank can volunteer; only the actual
 // currently assigned bait should be coached to use invuln, never both.
 const assigned=phase.id==='p4'&&index===6?(copy.mem.p4DanceVolunteer||mem.p4DanceVolunteer||'MT'):null;
 if(ownAction&&(!assigned||hero===assigned)){
  const a=step.action;action=a.label||'機制技能';
  const when=Number.isFinite(a.window)?'距判定 '+a.window+' 秒內使用':'依讀條時機使用';
  lines.push(when+' Q：'+action+'。');
 }
 return {
  title:hero+' · '+step.name,body:lines.join('\n'),
  why:phase.id==='p5'&&step.wingCueAt&&step.wingCueAt(t).light&&step.wingCueAt(t).dark?'第三塔與另一翼現在已出現；保持記住第一翼的顏色，等第一刀與第一塔判定後再調整。':explanation(phase,step,index,hero),
  target:m.target,facing,action,pause:true,
  key:decisionKey(phase,step,index,t,target,mem,hero)
 };
}

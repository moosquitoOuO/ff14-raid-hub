// Read-only teaching projection for the DSR/TOP authored real-time stages.
// Targets are existing seeded strategy waypoints, not newly invented solutions.
// Dynamic planners may cache to mem, so they receive isolated state.
const directionNames=['東','東南','南','西南','西','西北','北','東北'];
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const names=['MT','ST','H1','H2','D1','D2','D3','D4'];
const direction=a=>directionNames[((Math.round(a/(Math.PI/4))%8)+8)%8];
const at=p=>Math.hypot(...p)<2?'場中央附近':direction(Math.atan2(p[1],p[0]))+'側（距中心約 '+Math.hypot(...p).toFixed(1)+'y）';
// The actual DSR P1 marks are offset 30° from the common layout.
// Express the authored practice target relative to the nearest actual marker,
// not a guessed native raid solution; oblique targets keep the compass cue.
function markerReference(raid,phase,p){
 const markers=raid==='dsr'&&phase.id==='p1'?[['A',-5,-8.5],['B',8.5,-5],['C',5,8.5],['D',-8.5,5],['1',5,-8.5],['2',8.5,5],['3',-5,8.5],['4',-8.5,-5]]:
  phase.waymarks||[['A',0,-13],['B',13,0],['C',0,13],['D',-13,0],['1',9.192,-9.192],['2',9.192,9.192],['3',-9.192,9.192],['4',-9.192,-9.192]];
 if(Math.hypot(...p)<3)return '';
 const close=markers.map(([name,x,y])=>({name,x,y,d:Math.hypot(p[0]-x,p[1]-y)})).sort((a,b)=>a.d-b.d)[0];
 if(close.d<2)return '練習提示點靠近 '+close.name+' 標。';
 const alignment=(p[0]*close.x+p[1]*close.y)/(Math.hypot(...p)*Math.hypot(close.x,close.y));
 if(alignment<Math.cos(Math.PI/12))return '';
 return '練習提示點在 '+close.name+(Math.hypot(...p)<Math.hypot(close.x,close.y)?' 標朝場中央的一側。':' 標朝場邊的一側。');
}
function checkReason(check,role){
 const rs=check.roles||names,selected=rs.includes(role);
 if(check.kind==='near'&&selected)return '指定站位會在結算時判定，請留在目標範圍內。';
 if(check.kind==='spread'&&selected)return '個人範圍不能重疊，與隊友保持 '+check.r+'y 以上間距。';
 if(check.kind==='stack'&&selected)return '與指定組員分攤，避免少人或其他組混入。';
 if(check.kind==='pair'&&(selected||check.target===role))return '和指定搭檔會合，其他組的爆炸不能碰到你。';
 if(check.kind==='light'&&selected)return '各自佔一處光點，不要和別人重複。';
 if((check.kind==='bait'||check.kind==='cleave')&&check.role===role)return '由你引導攻擊，實際引導方向不能掃到隊友。';
 if((check.kind==='line'||check.kind==='lineStack')&&selected)return '在指定直線上分攤，不要和另一組混合。';
 return null;
}
function decisionKey(raid,phase,index,t,step,mem,hero,pos){
 let k=phase.id+':'+index;
 if(raid==='dsr'&&Number.isFinite(step.orbReadyAt))k+=':'+(t+1e-6>=step.orbReadyAt?'orb':'wait');
 if(raid==='dsr'&&phase.id==='p5'&&index===9)k+=':'+(t>1.45?'move':'wait');
 if(raid==='top'&&phase.id==='p1'&&index<=7){
  if(index%2===0){
   // The first original holder exists in the source's dynamic links even
   // before tickCheck has initialized loopOwners.
   const owners=mem.loopOwners||step.linksAt?.(mem,step,t,pos)?.map(x=>x[1])||[];
   k+=':'+(owners.includes(hero)?'owner':t+1e-6<1.8?'wait':t+1e-6<4.6?'transfer':'clear');
  }
  else k+=':'+(t+1e-6>=.9?'move':'wait');
 }
 if(raid==='top'&&phase.id==='p5'&&(index===2||index===13))k+=':'+(t+1e-6>=2?'move':'wait');
 if(raid==='top'&&phase.id==='p5'&&index===49)k+=':'+(mem.omegaTethers?.includes(hero)?'owner':'not-owner');
 // Wave-placement/impact pairs are continuous rapid movements. Pause before
 // placement begins; later subframes follow the actual moving waypoint, not
 // a quiz at 0.1-second impacts.
 if(raid==='top'&&phase.id==='p6'&&((index>=18&&index<=39)||(index>=59&&index<=80)))k=phase.id+':'+(index<=39?'exo1':'exo2');
 return k;
}
export function realtimeLesson({raid,phase,step,index=0,t=0,elapsed=0,pos,mem={},hero,slide={},frozen={}}){
 if(!step||!phase||!names.includes(hero)||!valid(pos?.[hero]))return null;
 const copyPos=structuredClone(pos),copyMem=structuredClone(mem);
 const actor=slide?.[hero],sliding=!!actor&&actor.remaining>1e-8;
 const locked=(frozen?.[hero]??0)>elapsed||(step.lockAt?.[hero]??Infinity)<=t;
 const raw=step.targetAt?.(hero,t,copyPos,copyMem)??step.targets?.[hero];
 let target=valid(raw)?[...raw]:null;
 const status=step.statusAt?.(copyMem,hero,step,t,copyPos)??step.status?.[hero]??(step.marks?.includes(hero)?'點名':'');
 const lines=[];
 if(status&&status!=='—')lines.push('你的狀態：'+status);
 const distance=typeof step.slideDistance==='number'?step.slideDistance:step.slideDistance?.[hero];
 const slideRequired=Number.isFinite(distance)&&distance>0&&(!step.slideRoles||step.slideRoles.includes(hero));
 if(sliding){
  target=null;lines.push('滑行已鎖定方向，放開移動鍵，等待剩餘 '+actor.remaining.toFixed(1)+'y 自動滑完。');
 }else if(locked){
  target=null;lines.push('目前不能移動，等待拘束結束；按鍵不會改變強制位移。');
 }else if(slideRequired){
  if((actor&&!actor.carried&&actor.remaining<=1e-8)||step.slideNeeded?.(hero,copyPos[hero],step)===false){
   target=null;lines.push('這次不需再滑行，等待下一次判定。');
  }else if(target)lines.push('朝提示點起滑 '+distance+'y；首次輸入鎖定方向，起步後放開按鍵。');
 }else if(target){
  if(step.targetAt)lines.push('跟隨'+at(target)+'的青色移動提示點。它會按實際時間／狀態更新；避開已出現的危險區域。');
  else if(Math.hypot(target[0]-pos[hero][0],target[1]-pos[hero][1])<.4)lines.push('你已在青色提示點附近，不用為了跟提示而移動；等實際攻擊判定。');
  else lines.push('前往'+at(target)+'的青色提示點，留意實際範圍與判定時機。');
  const reference=markerReference(raid,phase,target);
  if(reference)lines.push(reference);
 }
 if(!target&&!locked&&!sliding&&!slideRequired)lines.push('先觀察場上標記與攻擊範圍，再按分工處理。');
 if(!sliding&&!locked&&Number.isFinite(step.facing?.[hero]))lines.push('面向'+direction(step.facing[hero])+'，用原地轉向按鍵調整。');
 if(step.action?.roles?.includes(hero)&&!Number.isFinite(mem.action?.[hero])){
  const a=step.action;
  lines.push((Number.isFinite(a.window)?'距判定 '+Number(a.window.toFixed(2))+' 秒內':'依當次讀條時機')+'使用 Q：'+(a.label||'機制技能')+'。');
 }
 if(step.cue)lines.push(step.cue);
 else{
  const reasons=[...new Set((step.checks||[]).map(c=>checkReason(c,hero)).filter(Boolean))];
  if(reasons.length)lines.push(...reasons.slice(0,2));
  else if(step.hazards?.length||step.hazardsAt||step.persistentAt)lines.push('避開攻擊範圍及之前留下的地面判定。');
 }
 return {key:decisionKey(raid,phase,index,t,step,copyMem,hero,copyPos),title:hero+' · '+step.name,body:lines.join('\n'),target};
}

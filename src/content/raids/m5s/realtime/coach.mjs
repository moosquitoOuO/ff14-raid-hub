// Common read-only lesson wording for MMW; only original hints, role data and
// canonical targets are read. This never calls resolve or modifies game state.
export const pointOK=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
export function direction(v){
 if(!pointOK(v)||Math.hypot(...v)<.01)return '';
 return ['東','東南','南','西南','西','西北','北','東北'][((Math.round(Math.atan2(v[1],v[0])/(Math.PI/4))%8)+8)%8];
}
const english=()=>globalThis.location?.pathname?.split('/').includes('en')===true;
export function travelHint(pos,target,route=false){
 if(!pointOK(target)||!pointOK(pos))return '';
 const delta=[target[0]-pos[0],target[1]-pos[1]],distance=Math.hypot(...delta);
 // The target is the exact live simulation marker (or next traversable
 // waypoint), not a prediction of the next mechanic. Keep EN as before.
 if(english())return route?'':distance<.35?'你已接近建議站位。':'往青色標記移動，抵達後確認分工。';
 if(distance<.35)return '你已接近建議站位。';
 const where=direction(delta),meters=Number(distance.toFixed(1));
 return '青色提示點在你現在位置的'+where+'方，約 '+meters+' 碼。'+(route?'沿可走的路線到提示點，不可抄近路。':'先看沿途有沒有已出現的攻擊，再往該處移動；到位後確認分工。');
}
export function roleReason(s,hero){
 const notes=[],groupNotes=[];
 let ownPair=false,ownStack=false,otherPair=false,otherStack=false;
 for(const check of s.checks||[]){
  const rs=check.roles, applies=!rs||rs.includes(hero)||check.target===hero||check.role===hero;
  if(check.kind==='pair'){
   const partners=[check.target,...(rs||[])].filter(k=>k!==hero&&k);
   if(applies&&partners.length){ownPair=true;groupNotes.push('與 '+[...new Set(partners)].join(' / ')+' 合併，別波及其他組。');}
   else if(!applies)otherPair=true;
  }else if(check.kind==='stack'||check.kind==='lineStack'||check.kind==='islandStack'){
   if(applies&&rs?.length){ownStack=true;groupNotes.push('你的分組：'+rs.join(' / ')+'。'+(check.kind==='lineStack'?'站入指定直線，讓正確人數分攤。':'留在指定區域，讓正確人數分攤。'));}
   else if(!applies)otherStack=true;
  }else if(check.kind==='spread'&&applies)notes.push('分散圈以玩家實際位置結算，別讓圈互相重疊。');
  else if(check.kind==='light'&&applies)notes.push('每個燈光只能由一名指定玩家占用，別搶別人的燈。');
  else if((check.kind==='bait'||check.kind==='cleave')&&check.role===hero)notes.push(check.allow?.length?'你負責引導扇形，你的分組是 '+check.allow.join(' / ')+'；避免掃到其他組。':'你負責引導扇形，避免掃到隊友。');
  else if((check.kind==='bait'||check.kind==='cleave')&&check.role)notes.push(check.allow?.includes(hero)?'留在 '+check.role+' 的指定扇形分組，不要被其他扇形掃到。':'讓 '+check.role+' 引導扇形，自己避開扇形。');
  else if(check.kind==='line'&&applies)notes.push('按指定人員承受直線判定，別讓其他角色誤入。');
  else if(check.kind==='links'){
   const link=check.links?.find(([a,b])=>a===hero||b===hero);
   if(link)notes.push('與 '+(link[0]===hero?link[1]:link[0])+(link[2]?' 保持近線，不要拉得太遠。':' 保持遠線，不要靠得太近。'));
  }
 }
 // Describe the player's actual group first. Another group's check does
 // not mean the whole mechanic is someone else's assignment.
 if(ownPair||ownStack){
  if((otherPair||otherStack)&&!ownPair)groupNotes.push('只跟自己的組分攤，不要混入其他組。');
 }else{
  if(otherPair)groupNotes.push('這組配對不是你；不要靠近正在結算的配對。');
  if(otherStack)groupNotes.push('這次分攤不是你的組別；不要混入其他組。');
 }
 notes.unshift(...groupNotes);
 if(!notes.length&&(s.hazards?.length||s.repeat))notes.push('避開攻擊範圍；安全區以本次配置及實際走位判定。');
 return [...new Set(notes)].join('\n');
}
export function lessonBody({step,hero,at,target,status='',extra=[],held=false,route=false}){
 const notes=[hero,status,step.cue,step.name,...extra];
 if(held)notes.push('目前不能自由移動，先確認下一次判定。');
 else if(pointOK(target))notes.push(travelHint(at,target,route));
 const reason=roleReason(step,hero);
 if(reason)notes.push(reason);
 else if(pointOK(target)&&!held&&!route)notes.push('這是 MMW 策略的建議站位，實際判定仍取決於走位與隊伍配置。');
 return [...new Set(notes.filter(Boolean))].join('\n');
}

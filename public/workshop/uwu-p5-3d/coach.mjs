// Read-only companion to the canonical New Minto later-half trial.
// Coordinates and chapter seconds are the canonical training scale, not game yalms/seconds.
// A lesson ID belongs to a single decision window. Dynamic orb markers reflect current unit coordinates.
const ROLES = ['MT','ST','H1','H2','D1','D2','D3','D4'];
const group1 = new Set(['MT','ST','D1']);
const WEST=[-28,-46], EAST=[27,-46], CENTER=[0,0], NORTH=[0,-90], SOUTH=[0,68], GREEN1=[25,-37], GREEN2=[31,-40], GREEN1_AFTER=[0,-58], D3_ISOLATE=[-10,3];
const WEST_WAIT=[-58,-36], D3_ARC1=[63,17], D3_ARC2=[64,-67];
const A=[-14,-56], AN=[-14,-83], TWO=[26,-58], THREE=[60,-39], BETWEEN=[43,-48.5];
const lesson=(id,title,text,pos,r=7)=>({id,title,text,...(pos?{marker:{x:pos[0],y:pos[1],r}}:{})});
const orb=(s,id)=>{const u=s.units.find(x=>x.id===id);return u?[u.x,u.y]:null};
const orbs=(s,prefix)=>s.units.filter(x=>x.id.startsWith(prefix));
export function chapterAt(s){
 if(s.chapter!=='all')return [s.chapter,s.time];
 return s.time<45?['ann',s.time]:s.time<79?['sup',s.time-45]:s.time<105?['boom',s.time-79]:['final',s.time-105];
}
export default function coach(s){
 if(s.status!=='running')return null;
 const [phase,t]=chapterAt(s), r=s.role, seed=s.seed>>>0;
 const hot=r===((seed>>>2)&1?'H1':'H2'),side=((seed>>>1)&1)===0?1:-1;
 if(phase==='ann'){
  if(t<1.9)return lesson('ann-start','二運：貼王集合','先站在 A 點西邊、王的判定圈附近。重量落在腳下，先跟大家站一起，才不會把地板鋪滿。',WEST);
  if(t<4.25)return lesson('ann-east','第一輪重量','你看腳下的重量圈！落點鎖在西邊了，現在全隊一起往東走，別急著分開。',EAST);
  if(t<6.15||(t<6.16&&!s.activeDangers.some(h=>Math.abs(h.start-6.15)<.0001)))return lesson('ann-west','第二輪重量與火球分攤','東邊又被重量點到了，跟大家回西側、貼著王的判定圈走。火球分攤會在這時結算，八個人都要一起接，風神外圈也別踩到。',WEST);
  if(t<7.9||(t<7.91&&!s.units.some(u=>u.id==='line1'))){
   if(r==='D3')return lesson('ann-d3-retreat','D3：第三輪重量後退','分攤接住了，第三輪重量鎖在原地！你是 D3，從左邊往場中偏南退開，準備獨自接風神的中高壓。',D3_ISOLATE);
   if(group1.has(r))return lesson('ann-green-prepare','第三輪重量後：綠球組','分攤接住了，第三輪重量鎖在原地！與 MT、ST、D1 一起往東南側散開，先等綠球出現。',GREEN1);
   return lesson('ann-west-turn','第三輪重量後：西側集合','分攤接住了！你不是第一顆綠球的接球者。離開西側原落點、往王前西側稍外集合。',WEST_WAIT);
  }
  if(t<13.4){
   if(r==='D3'&&t>=9.05&&!s.units.some(u=>u.id==='line1'))return t<11.4?lesson('ann-d3-return','D3：繞東側回團','第一條線處理好了！按 Shift 疾跑，先往東外側大繞一圈，避開第一、二顆綠球及熱風補。',D3_ARC1):lesson('ann-d3-outer','D3：沿東外側往北','沿東側外圈繼續向北，別抄捷徑穿過王前的綠球。',D3_ARC2);
   if(r==='D3')return lesson('ann-d3','第一條中高壓','火球分攤後才離隊。你是 D3，去場中偏南獨自拉線；不要讓綠球組或隊友被中高壓打到。',D3_ISOLATE);
   if(group1.has(r))return s.units.some(u=>u.id==='green1')?lesson('ann-green1','綠球①：三人接','火球分攤已經結算！MT、ST、D1 往王的東南側一起接綠球，其他人別碰；3111 為紫球爭取時間。',GREEN1):lesson('ann-green1-done','綠球①已結算','第一顆綠球已爆，先移到王身旁，等羽雨叫聲後再依分工走。',GREEN1_AFTER);
   return lesson('ann-wait-west','等待羽雨','往王前西側稍外集合，避開仍未結算的第三輪重量，聽到羽雨叫聲才去北 2；熱風補例外。',WEST_WAIT);
  }
  if(t<15.9&&hot)return lesson('ann-hot-bait','灼熱：先離開羽雨','你中了熱風，按 Shift 疾跑往場地南端去，別穿過北團。羽雨已鎖，現在離開原地。',SOUTH);
  if(t<18.3){
   if(hot)return lesson('ann-hot-south','熱風補留南','移到南側，持續與北團分離；熱風消失前不得合流。',SOUTH);
   if(r==='MT'&&(t<14.4||s.units.some(u=>u.id==='green2')))return lesson('ann-green2','綠球②：主坦單接','等其他隊友離開綠球爆炸範圍，按 2 減傷在王東南側接球，接完才往北 2。',orb(s,'green2')||GREEN2);
   return lesson('ann-feather-north','羽雨鎖定：前往北 2','聽到叫聲就離開舊位置往北，不碰 MT 的綠球。',NORTH);
  }
  if(t<23.1)return hot?lesson('ann-hot-axis','火土連擊：南組','辨認火神直衝、泰坦可見第一段及不可見追加；到火神那側南方，等兩段過去。',[side*31,71]):lesson('ann-north-axis','火土連擊：北組','依火土的隨機邊站北方安全區，先避兩段沖拳與追加十字，不要立即折返。',[-side*28,-77]);
  if(t<26.5){
   if(r==='MT')return lesson('ann-green3','綠球③：讀移動軌跡','球正在移動，按 2 減傷，沿安全路線攔球並內收躲下一個風神外圈。',orb(s,'green3')||[-side*27,-48]);
   return lesson('ann-inner','風神外圈','兩組各自向內收，北團離開綠球路徑，南補仍保持分離。',hot?[side*29,47]:[-side*27,-48]);
  }
  if(t<32.4){
   if(r==='MT'&&t<29.6)return lesson('ann-green4','綠球④：主坦單接','開減傷，接第四顆綠球後回北，避開熱風補的中高壓。',orb(s,'green4')||[-side*27,-48]);
   if(t<29.6&&hot)return lesson('ann-line2','第二條中高壓：熱風補','留南獨接線；按 2 及 3 保護自己，準備全體傷。',[side*26,47]);
   if(t<29.6)return lesson('ann-line2-north','北團等第二線','只有熱風補在南取線，其餘人保持北側距離。',[-side*27,-48]);
  }
  if(t<32.4)return lesson('ann-flare','魔導核爆','按 2 減傷、補師可按 3 補盾；等羽雨叫聲，南補仍不得進大隊。',r==='MT'?(orb(s,'green4')||[-side*27,-48]):hot?[side*26,47]:[-side*27,-48]);
  if(t<34.5)return lesson('ann-feather2','羽雨：熱風還在','落點鎖定後立刻移位；熱風未消仍維持南北分組。',hot?[side*26,67]:[-side*31,-67]);
  if(t<38.4)return lesson('ann-return','灼熱消失：回中','確認熱風消失再合流，到王內圈躲間場風神外環。',CENTER);
  if(t<41.8)return r==='ST'?lesson('ann-laser-st','誘導雷射：副坦','依分工獨自離團到東，按 2 個人減傷，別炸到隊友。',[49,0]):lesson('ann-laser-party','誘導雷射：大隊','維持中央集合，避開 ST 的誘導雷射。',CENTER);
  return lesson('ann-finish','回中準備三運','回中集合補血；雙坦核對接下來的 LB 分工。',CENTER);
 }
 if(phase==='sup'){
  const start=r==='MT'?[17,26]:r==='ST'?[-28,-25]:CENTER;
  const jail=ROLES[2+((seed>>>4)%6)]===r;
  if(t<4)return lesson('sup-start','三運：三組站位','MT 偏南、ST 偏西北，補師及 DPS 在中央 ★；讓雙坦擋在風槍前方。',start);
  if(t<8.9){
   if(r==='MT')return lesson('sup-lb1','第一次坦 LB3','第一輪地火已出，繼續後立即按 3 開第一次坦 LB3。',start);
   return lesson('sup-guard','第一輪地火與風槍','留在指定位置；按 2 減傷，補師及 DPS 配合 3 補盾或團減。若被石牢困住先等待。',start);
  }
  if(t<13.9)return r==='MT'?lesson('sup-lb2','第二次坦 LB3','前次 LB 剩約兩秒，繼續後按 3 接第二次坦 LB3；不要留出減傷空窗。',start):lesson('sup-lb2-party','雙 LB3 交接','先不要跑；減傷有空窗，補師持續回復、其餘人預先開 2／3。',start);
  if(t<15.1)return jail&&s.player.locked?lesson('sup-jail','石牢拘束','你被關，等隊友破牢；無法移動時不要嘗試硬走。'):lesson('sup-feather','羽雨叫聲：先往 A','沿 ★→A→D 內側前進，先脫離鎖定地板，再路過石牢。',[-2,-36]);
  if(t<19){
   if(jail&&s.player.locked)return lesson('sup-await','石牢已可攻擊','你仍被困，等待 AI 隊友破牢。解除拘束後立即往 D 內側集合。');
   return lesson('sup-rock','沿路破石牢','石牢可打，往 D 內側路過時按 1 攻擊；隊友也會打，但仍須親自轉火。',[-19,-20]);
  }
  if(t<24.6)return r==='ST'?lesson('sup-line','副坦 AD 拉線','等土神兩段沖拳，ST 在 AD 獨接中高壓並減傷，避開分攤隊伍。',[-52,-47]):lesson('sup-stack','D 內側分攤','等兩段沖拳後與大隊在 D 內側分攤，別追 ST 到 AD。',[-41,-22]);
  if(t<26.3)return lesson('sup-return-feather','最後羽雨','叫聲後避開鎖定地板往中央回，別急著站到雷射路徑。',[12,-19]);
  if(t<27.6)return lesson('sup-return','回中補滿','回中央補血與上盾，等神兵究極讀條。',CENTER);
  return r==='ST'?lesson('sup-ultima','究極：副坦 LB3','讀條前半繼續後按 3 開坦 LB3；過晚會失敗。',CENTER):lesson('sup-ultima-party','究極：集合','靠中央吃團減、盾與群補；別離隊太遠。',CENTER);
 }
 if(phase==='boom'){
  const assigned=r==='MT'?'AB':r==='ST'?'BC':'CD';
  const pos=r==='MT'?[17,-17]:r==='ST'?[16,17]:[-16,17];
  if(t<4)return r==='ST'?lesson('boom-lb1','乙太波動：副坦 LB1','先去 BC 內側；擊退前按 3 開坦 LB1。',pos):lesson('boom-start','乙太波動：準備擊退','先往自己分組的內側靠近中央，勿站死牆附近。',pos);
  const waiting=()=>lesson('boom-kb','擊退結算','擊退後等待紫球出現，按 2 減傷再往指定分區。');
  if(t<4.8)return waiting();
  // Unit absence alone is ambiguous: the 4.8s spawn event can be
  // pending even when the rounded snapshot clock reads 4.800.
  // The engine records damage for each actual player collision. Its sector
  // token (e.g. BC・1) is identical in TC and official EN display strings.
  const collectedSector=name=>[1,2].every(n=>s.logs.some(log=>
   log.type==='damage'&&log.time>=s.time-t+4.8&&
   log.text.includes(name+'・'+n+' · ')));
  let units=orbs(s,'purple'+assigned), sector=assigned;
  if(!units.length&&r==='MT'){
   if(!collectedSector('AB'))return waiting();
   units=orbs(s,'purpleAD');sector='AD';
  }
  if(units.length){
   if(r==='MT'&&sector==='AD'&&t<12)return lesson('boom-ad-wait','MT：AB 後先補血','AB 兩顆已拆。留在安全位置等補血，再開減傷去 AD，避免提早連吃四球。');
   const u=units[0], p=[u.x,u.y], id='boom-'+u.id;
   if(sector==='AD')return lesson(id,'MT：接完 AB 再 AD','AB 已拆兩顆，接補血與減傷後往 AD 撞剩下兩顆；兩球匯合會滅團。',p);
   if(r==='MT')return lesson(id,'MT：AB 紫球','先撞完 AB 的兩顆球，再走 AD；記得按 2 減傷及補血。',p);
   if(r==='ST')return lesson(id,'ST：BC 紫球','親自撞掉 BC 兩顆；上個減傷，避免碰其他分組。',p);
   return lesson(id,'大隊：CD 紫球','跟隊伍實際撞掉 CD 兩顆，避免錯組；球互撞就是滅團。',p);
  }
  // Require both collision records for every assigned sector; absent
  // units cannot imply the player successfully collected them.
  const sectors=r==='MT'?['AB','AD']:[assigned];
  if(!sectors.every(collectedSector))return waiting();
  return lesson('boom-done','紫球完成','與隊友集合準備三蠻神，不再觸碰其他分組的紫球。',TWO);
 }
 if(phase==='final'){
  const order=[['g','f','t'],['f','g','t'],['t','f','g']][(seed>>>8)%3];
  if(t>=46.3)return lesson('final-dps','狂暴前輸出','神兵回北，移至攻擊距離內，反覆按 1；狂暴前未打足會失敗。',[0,-39]);
  const i=Math.min(2,Math.max(0,Math.floor((t-1)/15))),local=t-(1+15*i),what=order[i], id='final-'+i+'-', start=order[0]==='g'?THREE:TWO;
  if(local>=10.8){
   const pos=what==='g'?TWO:what==='f'?THREE:BETWEEN;
   return lesson(id+'stack','乙太炸彈分攤','無論炸彈標記誰，全隊都要一起分攤；按 2 減傷，補師可按 3 團體回復。',pos);
  }
  if(what==='g'){
   if(local<4.8)return lesson(id+'wheel','風神：A 北','在 A 北等貼身鋼鐵判定，不要提前進圈。',AN);
   if(local<7.4)return lesson(id+'donut','風神：進 A','鋼鐵已判定，進 A 躲緊接的不可見外圈。',A);
   return lesson(id+'feather','羽雨：往 2','聽到羽雨叫聲，跟大隊前往 2 準備分攤。',TWO);
  }
  if(what==='f'){
   if(local<3.5)return lesson(id+'bait','火神：2 引導','全隊留在 2 把地火集中，預兆鎖定時才跑。',TWO);
   return lesson(id+'dash','火神：疾跑至 3','按 Shift 疾跑前往 3，避開地火與連續衝鋒、追加線，跟團分攤。',THREE);
  }
  if(local<3)return lesson(id+'titan-start','土神：集合起點','第一隻風神時從 3 起步，其他順序從 2 起步。重量等鎖定再移。',start);
  if(local<5.55)return lesson(id+'titan1','第一輪重量','往 2、3 之間，與大隊同步躲第一輪腳底地板。',BETWEEN);
  if(local<8.3)return lesson(id+'titan2','第二輪重量','回起步點，避開第二組已鎖定的重量。',start);
  return lesson(id+'titan3','第三輪重量','往 2、3 之間避腳下第三輪，與隊伍準備炸彈分攤。',BETWEEN);
 }
 return null;
}

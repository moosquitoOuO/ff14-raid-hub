// Read-only decision hints for the canonical P4 simulator. The addresses below
// are in the authoritative arena coordinates, NOT screen coordinates. Markers
// are shown only in Teaching, and disappear on the next decision. No state or
// actor is changed by this adapter. The player must move/activate skills.
const offsets={lb:0,opening:30,predation:52,post:73};
const spans={lb:30,opening:22,predation:21,post:46};
const roles=['MT','ST','H1','H2','D1','D2','D3','D4'];
const track={D3:[[-38,59],[-57,44],[-72,24],[-79,2]],D4:[[38,59],[57,44],[72,24],[79,2]]};
const rotate=([x,y],seed)=>{for(let i=0;i<(seed&3);i++)[x,y]=[-y,x];return [x,y]};
const lesson=(id,title,text,point,r=4)=>({id,title,text,...(point?{marker:{x:point[0],y:point[1],r}}:{})});
export default function coach(s){
 if(!s||s.status!=='running'||!roles.includes(s.role))return null;
 const chapter=s.chapter==='all'?Object.keys(offsets).find(k=>s.time<offsets[k]+spans[k]):s.chapter;
 if(!chapter||!Object.hasOwn(spans,chapter))return null;
 const t=s.time-(s.chapter==='all'?offsets[chapter]:0),r=s.role,tank=r==='MT'||r==='ST',heal=r[0]==='H';
 if(chapter==='lb'){
  if(t<4.91)return lesson('lb-proximity','距離衰減：回中央','四角落地會按距離造成傷害。全隊回中央，離最外側的標記越遠越好。',[0,5]);
  if(t<10.1)return lesson('lb-caster','浮游砲：法系 LB3',r==='D4'?'站中央附近，按 E 放法系 LB3 覆蓋六座浮游砲；覺醒效果會補滿極限槽。':'D4 負責中央法系 LB3。你留中央安全區，避免搶極限槽；隊友會補刀。',[0,5]);
  if(t<12.41)return lesson('lb-down','1 HP、等待起身','全隊倒地且即死倒數開始。等待行動恢復，補師 LB3 才能解除危機。');
  if(t<16.51)return lesson('lb-heal','恢復行動：補師 LB3',r==='H2'?'現在按 E 使用補師 LB3，解除即死；不要先讀別的技能。':'H2 負責補師 LB3，這時不要搶極限槽。',[0,5]);
  if(t<22.91)return lesson('lb-melee','拉哈布雷亞：近戰 LB3',r==='D1'?'靠近中央的拉哈布雷亞，按 E 使用近戰 LB3；隊友會補完血量。':'D1 負責近戰 LB3。其他人靠近，協助補刀。',[0,5]);
  if(t<30)return lesson('lb-tank','究極：坦克 LB3',r==='MT'?'按 E 使用坦克 LB3，使效果覆蓋第一次究極。':'MT 負責坦克 LB3。留中央，等待第一次究極結算。',[0,5]);
 }
 if(chapter==='opening'){
  const spot=r==='MT'?[-38,-15]:r==='ST'?[37,-13]:[0,16];
  if(t<4.4)return lesson('opening-aggro','開場魔導火光',tank?'按 3 建立自己的一仇或二仇。接下來爆彈與雷射會分別指定兩個順位。':heal?'先回團，按 2 上盾或團減，魔導火光打下來後用 3 回血。':'回團，魔導火光是全體傷害，接著不要靠近兩名坦克。',[0,15]);
  if(t<5.6)return heal?lesson('opening-heal','魔導火光結算','現在按 3 回血。接著兩名坦克離隊處理死刑，團員不要跟過去。',[0,15]):null;
  if(t<9.9)return lesson('opening-bomb','爆彈掛在一仇',r==='MT'?'離開隊伍至左側，掛彈時不讓其他人一起被點。':r==='ST'?'去右側單吃位置，二仇射線稍後判定。':'留中央稍南，別靠近 MT；掛彈附近的人也會被掛上。',spot);
  if(t<15.4)return lesson('opening-laser','二仇誘導射線',r==='ST'?'留在右側，按 2 開減傷；射線命中二仇周圍，不能波及隊伍。':r==='MT'?'保持左側分離，等 ST 射線打完才開自己爆彈用的減傷。':'保持與兩位坦克距離。射線先打 ST，並不是 MT 的爆彈。',spot);
  if(t<17.66)return lesson('opening-explode','吸附式爆彈引爆',r==='MT'?'按 2 開重減傷，保持左側單吃。掛彈與引爆是不同時點。':'保持分散，直到原 MT 的爆彈完全結算。',spot);
  return lesson('opening-regroup','回中央準備一運','兩名坦克傷害已結算，全隊回場中。追擊時先找風神，再決定正點。',[0,6]);
 }
 if(chapter==='predation'){
  const p=(s.seed>>>2)&1;
  const first=rotate(p?[-91,-4]:[11,-91],s.seed), second=rotate(p?[-91,8]:[-9,-91],s.seed),inner=rotate(p?[-51,6]:[-6,-51],s.seed);
  if(t<2.01)return lesson('predation-center','一運：先回中央','找靠中央的風神。四個敵人現身後選對角且沒有泰坦的正點；不要背固定北方。',[0,1]);
  if(t<7.14)return lesson('predation-first','第一拍：完全閃避','沿風神對角、避開泰坦的正點向外走。躲開第一次地裂和火神的直衝；第一拍不能硬吃。',first);
  if(t<10.4)return lesson('predation-cross','第二拍：十字無視',['MT','H2','D3'].includes(r)?'第一拍結束才切回正點外圈。偏離神兵，躲地裂補刀和風神月環；按 2 上自己的預排盾／團減，與隊伍一起只吃火神十字。':'第一拍結束才切回正點外圈；偏離神兵，躲地裂補刀和風神月環。跟隊一起在預排盾與團減下只吃十字，為末段蓄 LB。',second,3);
  if(t<13.04)return lesson('predation-wait','先等羽雨鎖定','敵人消失後仍然不要離團。先讓羽雨集中在原位置，聽到鳥叫再離開。',second,4);
  if(t<16.4)return lesson('predation-rain','鳥叫：現在離開','羽雨已鎖定剛才的位置，與團一起向內側跑開；不要停在原點。',inner);
  return lesson('predation-return','回場中','羽雨結束，回場中。D3、D4 準備下一段南側地火誘導。',r==='D3'?[-24,45]:r==='D4'?[24,45]:[0,8]);
 }
 if(chapter==='post'){
  if(t<12.6){
   if(track[r]){
    const i=t<4.91?0:t<7.39?1:t<9.87?2:t<12.35?3:4;
    if(i===0)return lesson('post-bait0','四輪地火：先到南側','你是誘導者。先站南邊外側，成為離北面火神最遠的兩人之一。',track[r][0]);
    if(i<4)return lesson('post-bait'+i,'地火已鎖定：連續向北','地火已記住當前站位。沿外側前進，不要回頭、不停留在剛才的火圈，也不要靠近團隊。',track[r][i]);
    return lesson('post-bait-return','第四輪地火已鎖定','繼續離開最後的火圈；等四輪落地，回到中央偏北與團集合。',[16,-24]);
   }
   return lesson('post-bait-party','四輪地火：其他人留中偏北','D3、D4 負責最遠兩人。你不要跟去外圈，以免搶到地火誘導；四輪之後再往東北靠。',[0,-9],6);
  }
  if(t<17.5)return lesson('post-mt','神兵引至東北',r==='MT'?'移至中心稍偏東北，牽引神兵。泰坦會在神兵對側登場，因此固定到西南。':'與團集合到東北附近；不要搶走神兵引導，下一拍需要先進凹位。',r==='MT'?[22,-26]:[17,-18]);
  if(t<24.22)return lesson('post-ne','雙地裂前的東北凹位','內側避開外環火圈和落石。第一拍神兵與泰坦同時打，站在共同空隙；不要提前切入。',[34,-34],3);
  if(t<26)return lesson('post-cut','第一拍結束：切入左側','只剩泰坦覺醒補刀會打第二拍；向場地內的左側切入已結算的跡地。這個左側不是鏡頭固定左鍵。',[24,-47],3);
  if(t<29.11)return lesson('post-bomb-wait','多段團傷、先確認掛彈',r==='MT'?'到東側離隊，等爆彈掛穩後才進行換坦。':r==='ST'?'留中央，不要先按 3 挑釁；要等原 MT 確認已掛彈。':heal?'回中團補與護盾；先不要靠近東側 MT。':'回中央團，不要靠近東側 MT。',r==='MT'?[40,18]:[0,-6]);
  if(r==='MT'&&t>=31.7&&t<33.05)return lesson('post-guard','原 MT：雷射前重減傷','現在按 2 開重減傷，覆蓋二仇雷射與稍後的爆彈。繼續離隊。',[40,18]);
  if(t<33.05)return lesson('post-swap','掛彈確認：ST 接一仇',r==='ST'?'現在按 3 交換仇恨；原 MT 變成二仇，將單吃接續雷射與爆彈。':r==='MT'?'保持東側離團，等下一個雷射前的重減傷提示。':'保持團內、補血與減傷，不要貼原 MT。',r==='MT'?[40,18]:[0,-6]);
  if(t<35.73)return lesson('post-bomb-explode','雷射過了，爆彈未炸','不要提早換回仇恨。原 MT 繼續離團，保留重減傷直到自己的爆彈炸完。',r==='MT'?[40,18]:[0,-6]);
  if(t<39.11)return lesson('post-restore','兩道結算：恢復一、二仇',r==='MT'?'現在按 3 接回一仇，再回隊。':'等待 MT 接回一仇，與隊伍準備兩次羽雨。',[3,-2]);
  if(t<41.61)return lesson('post-feather0','第一聲鳥叫：移動','羽雨已鎖定，離開當前落點；不要把下一次羽雨帶到團員身上。',[24,-2]);
  if(t<44.5)return lesson('post-feather1','第二聲鳥叫：再移動','第二次羽雨鎖定後再跑回來。兩次都躲完，準備二運。',[4,-2]);
  return lesson('post-finish','一運及過門已完成','二運開始前恢復 MT 一仇、ST 二仇，等隊友集合。',[3,-2]);
 }
 return null;
}

// Traditional-Chinese decision copy only; the host's existing read-only route
// provides the position. No changes to encounter timings, geometry or AI.
// Strategy: https://www.youtube.com/watch?v=3wtfeXognIY
// https://neko14.com/?p=7895
// https://jp.finalfantasyxiv.com/lodestone/character/29855765/blog/5384593/
// Local engine approximate positions/timings remain authoritative for rehearsal.
const names=['A 北','A 與 B 之間（東北）','B 東','B 與 C 之間（東南）','C 南','C 與 D 之間（西南）','D 西','D 與 A 之間（西北）'];
export function describeTarget(p){
 const x=p[0]-50,y=p[1]-50,r=Math.hypot(x,y);
 if(r<5)return '場中央';
 const angle=(Math.atan2(x,-y)+Math.PI*2)%(Math.PI*2),dir=names[Math.round(angle/(Math.PI/4))%8];
 const radius=r<=16?'靠場中':r<=28?'中圈':r<=35?'外圈':'靠白線內側';
 return dir+'，'+radius;
}
const boss=(g,name)=>g.bosses.find(b=>b.name===name);
const side=p=>p?.[0]<50?'D 西':'B 東';
const dice=(a)=>'看頭上！你是 '+a.num+' 號欸。';
const role=(a)=>a.role+'，';
const cue=(recordId,observe,why,action,diagram=false)=>({kind:'tea-p3-coaching',recordId,observe,why,action,diagram});
const move=(p,extra='')=>'去 '+describeTarget(p)+' 的提示圈。'+extra;
const hold=(p,extra='')=>'留在 '+describeTarget(p)+' 的提示圈。'+extra;
function stasis(g,a,p){
 if(a.cmd===0){
  const robot=side(boss(g,'正義號')?.p);
  const th=a.i<4,split=th?'北側（坦補）':'南側（DPS）',which=th?'D 西':'B 東';
  if(a.status==='綠線')return cue('tea-p3-tether',role(a)+'你身上有綠線，看看另一端的隊友。','綠線需要兩人靠近，右側機體選你們在上下兩個方向引扇形，別互相掃到。時停一到就走不了。',move(p,'你在右側機體的'+split+'，先站好。'));
  if(a.status==='藍線'){
   const isCC=side(boss(g,'飛機')?.p)===which;
   return cue('tea-p3-tether',role(a)+'你有藍線，這次要與線另一端分遠。','藍線太短就會失敗。'+(isCC?'你這側是飛機，要比其他人稍近，讓它抓你當第三個扇形目標。':'你這側是正義號，站外側，讓機體旁另外兩人引噴火。')+'時停後不能移動。',move(p,'你要去 '+which+'。'+(isCC?'比另一側藍線更靠近自己的機體一點。':'不要靠近正義號上下兩人的扇形。')));
  }
  if(a.status==='雷')return cue('tea-p3-tether',role(a)+'你看，你身上的雷是加重罰。正義號這次在 '+robot+'。','這個標記的人不能再吃額外扇形傷害；站在正義號外側，讓其他人上下引火。',move(p,'跟同樣加重罰的人靠正義號外側站，別站進面向上下的攻擊。'));
  return cue('tea-p3-tether',role(a)+'你沒有需要接近或拉遠的線，是無標。','你要替左側機體引扇形。坦補往北、DPS 往南是為了別互相掃到，時停前要站好。',move(p,'到左側機體的'+split+'。'));
 }
 if(a.cmd===1)return a.i===0?cue('tea-p3-resume','時間恢復了！你是 MT，本體回到場中央。','神罰熱線先打你，三連槍接著朝你所在方向打扇形。所以你要與其餘七人分開，讓本體朝北。',move(p,'你獨自到 A 北側接坦重擊，別把王轉向南側隊友。')):cue('tea-p3-resume','時間恢復了！現在看本體在場中央、MT 要去北側。','神罰熱線在 MT 身旁爆炸，三連槍往 MT 的方向打。你不是這一仇，不要跟 MT 去北側。',move(p,'你和其他隊友留在本體南側，避開坦克的重擊。'));
 return cue('tea-p3-resume-done','三連槍第三下已經結束了。','現在沒有接續的北向扇形，大家可以靠近一起補血和護盾。',move(p,'回中央附近集合。'));
}
function inception(g,a,p){
 const t=g.t,cmd=a.cmd;
 if(cmd===0){
  const orb=g.orbs.find(o=>o.a===a);
  if(orb)return cue('tea-p3-crystal',role(a)+'看綠球，連到你的那一顆會追著你走。','球要走得夠遠才能變小；太早接或與其他球殘圈重疊會失敗。從它所在一側跑去對岸，與同側的人交換高低。',move(p,'去對岸等自己的球追上你，不要撞其他綠球。'),true);
  return cue('tea-p3-crystal',role(a)+'你沒有被綠球連線，這次拿到審判結晶。','四顆結晶要在本體對面排成兩排兩列，中間留縫；稍後真心穿過中間，必須擦到四顆。太近會重疊、太遠會漏。',move(p,'站在你的四晶分配位置，別擠進其他人的結晶圈。'),true);
 }
 if(cmd===1)return cue('tea-p3-crystal','結晶已經放下，看場上的四顆結晶。','它們爆炸是距離傷害，站太近會死；真心需要穿過四顆才會變金心。',move(p,'遠離結晶，到本體所在側集合補盾。'));
 if(cmd===2){const r=a.i===0?'你是 MT，要站在正義號靠場中的方向。':a.i===1?'你是 ST，要站到正義號靠原真心的一側。':'你是其餘六人的一員，要一起站在正義號靠本體的一側。';return cue('tea-p3-flame','看正義號的位置！'+r,'它連續三次朝最近的三個方向噴火。兩坦各帶一扇，其餘六人一起接第三扇，三組不能重疊。',move(p,'留在自己的噴火組，不要跟另一組站成一條線。'));}
 if(cmd<=4){
  const heart=boss(g,'金心')?.p;
  if(t<43.1)return cue('tea-p3-heart','看金心，它正在往新的方向移動。','等它指向新的北方，就能依實際狀態分成兩邊。現在先辨認方向，不需要猜自己的點名。','先看金心，等狀態點名出現再依提示跑。');
  const s=a.status,group=a.i<2||s==='集團罰';
  const north=heart?describeTarget(heart):'外圈金心方向';
  return cue('tea-p3-heart','金心已到 '+north+'！把它當這一步的 12 點。你目前是 '+s+'。','兩坦和集團罰 DPS 到金心的左側，其他人到右側。藍線兩端需遠離；雷不能蹭到集團罰。中央還會出直線，所以不能留在中間。',move(p,'你是金心的'+(group?'左側 9 點組，要與三人組分攤。':'右側 3 點組，不要進集團罰。')));
 }
 if(cmd===5){
  // Old blue-tether DPS status is cleared at 52s. The visible role of the
  // player and already-shown current target identify their prior duty.
  const near=a.i===2||a.i===3||(p[0]===50&&p[1]===39);
  return a.i===0?cue('tea-p3-heart','飛機現在在場中，正義號在 D 西。你是 MT。','正義號跳向距離自己最遠的人。你獨自去東邊，才能讓超級跳落在安全的遠處。',move(p,'到 B 東外圈引超級跳；別讓其他人比你更遠。')):near?cue('tea-p3-heart','飛機現在在場中央，這次你負責引飛機扇形。','它挑最近的三個人朝三個方向打；H1 近西、H2 近南、前一輪藍線 DPS 近北。分開靠近，避免它轉向其他隊友。',move(p,'貼近飛機的指定方向，別與另外兩個引導者疊在一起。')):cue('tea-p3-heart','飛機在場中，正義號在 D 西。你不負責最近三扇，也不引跳。','要比飛機的三位引導者遠，但不能比 B 東的 MT 更遠，這樣不會搶到飛機扇或超級跳。',move(p,'到 B 東中圈，離 MT 遠點。'));
 }
 if(cmd>=7)return cue('tea-p3-inception-done','第二次三連槍第三下已經結束了。','現在可以回中集合補血與護盾，準備次元斷絕，不用繼續留在原本的南北兩側。',move(p,'回場中央集合補盾。'));
 return a.i===1?cue('tea-p3-inception-resume','飛機扇形與超級跳已處理完，本體回到場中央，你是 ST。','這輪換 ST 接神罰熱線與三連槍。第一下在你身旁爆炸，接著三下是王的正面扇形。獨自向北接王，讓其他七人在南側。',move(p,'到 A 北側接坦克重擊，讓王朝北。')):cue('tea-p3-inception-resume','飛機與超級跳結束，本體回到場中央。','接下來是 ST 的神罰熱線小圈與三道正面扇形。不要與接王坦克重疊，也不要站在王朝向 ST 的正面。',move(p,'與 ST 分開，到本體南側集合。'));
}
function wormhole(g,a,p){
 const c=a.cmd,n=a.num,w=a.wp,t=g.t;
 // Before Super Jump use the visible boss. Afterwards the engine's pattern
 // preserves the boss's previously visible original side (even if the jump
 // actually landed on the wrong person). This is not a future assignment.
 const initialWest=t<21.6?boss(g,'正義號')?.p[0]<50:g.pattern%2===0;
 const bjSide=initialWest?'西北（D 與 A 之間）':'東北（A 與 B 之間）';
 const jumpNumber=initialWest?4:3,rayNumber=initialWest?1:2;
 const isJump=n===jumpNumber,isRay=n===rayNumber;
 if(t<8.4)return cue('tea-p3-wormhole','次元斷絕開始了，先看地上的 A、B、C、D。A 就是北。','飛輪要從北和東穿過中央。大家先一起留在中間，才不會把飛輪引歪。','先在場中央等待頭上的骰號出現。');
 if(c===0)return cue('tea-p3-wormhole',dice(a)+'奇數在 D 西、偶數在 B 東。','現在仍要先留在中央，讓兩道飛輪鎖定。不要看到骰號就跑去紅點；讓飛輪成十字後才分散。','留在場中央，等飛輪鎖定。',true);
 if(c===1){
  const group=n<=2?'北側，是你的第一個飛機位置。':n<=4?'南側偏內的暫避點，不是最後的紅點。':'外側偏北等候區，讓過 1、2 的飛機。';
  const rayRole=n<=2?'你看，正義號這次在 '+bjSide+'。'+(isRay?'你是 '+rayNumber+' 號，要在北側留位，等它跳到對角後由你引廣扇。':'這次由 '+rayNumber+' 號引廣扇，不是你；你仍要在自己的北側紅點接飛機。'):'';
  return cue('tea-p3-wormhole',dice(a)+'飛輪已鎖定，現在可以照號碼分開。'+rayRole,'你在'+(n%2?'D 西':'B 東')+group+'先避開北東來的飛輪，再做下一步。'+(n<=2?'廣扇會找正義號跳躍後最遠的人。':'') ,move(p,n<=4&&n>=3?'先等飛輪真的通過，才到南邊的固定紅點。':'先別急著踩懺悔圈。'));
 }
 if(n<=2){
  if(c===2)return cue('tea-p3-face',dice(a)+'自己的飛機這一輪開始了。剛才正義號從 '+bjSide+' 起跳。','末世宣言廣扇會找落點最遠的人。'+(isRay?'按這次站位，你是負責引廣扇的 '+rayNumber+' 號。要多留北側一會，別提前跑掉。':'按這次站位，'+rayNumber+' 號負責引廣扇。你接自己的飛機並避開隊友，不要比他站得更遠。'),move(p,isRay?'北側稍微挪開，但要留位，等廣扇鎖定。':'北側稍微挪開，別搶廣扇，等鎖定。'));
  if(c===3||c===4)return cue('tea-p3-repent',dice(a)+'末世宣言廣扇已經鎖定或開始打了。'+(isRay?'你負責引廣扇，現在才可以離開原位。':'你不負責引廣扇，避開 '+rayNumber+' 號的引導方向。'),'廣扇鎖定後會反覆打同一方向。沿外圈避開它，不要穿過中間，也不要搶前兩次懺悔。',move(p,'沿同一側外圈等第三踩。'));
  if(c===5)return cue('tea-p3-repent',dice(a)+'前兩組踩圈已完成，現在輪到你準備第三次。','兩側懺悔每輪都要剛好一人踩，先 5/6、再 7/8，最後是 1/2。你要處理這一側最後的圈。',move(p,'踩同側的懺悔圈，等判定完成才離開。'));
  return cue('tea-p3-repent','第三踩完成了！你這輪的工作結束。','另外的骰號仍可能有飛機攻擊。先沿外圈躲過路線，再回中央接八人分攤。',move(p,w===0?'先離開懺悔圈向內側偏北移動。':'回場中央集合。'));
 }
 if(n<=4){
  if(c===2)return cue('tea-p3-repent',dice(a)+'飛輪通過了！正義號在 '+bjSide+'。',isJump?'這次你是負責引超級跳的 '+jumpNumber+' 號！它會跳向離自己最遠的人。你站在對角的南側紅點，才能把跳躍引到正確位置。':'這次對角最遠的 '+jumpNumber+' 號引超級跳，不是你。你留在自己的南側紅點接飛機，不要替他引跳。',move(p,'到'+(n===3?'西南':'東南')+'固定紅點，準備看起跳。3、4 固定，所以不因正義號換邊而互換。'));
  if(c===3)return cue('tea-p3-repent',dice(a)+'正義號已經起跳並落地，現在向外一步。'+(isJump?'你剛才負責引跳。':'剛才是 '+jumpNumber+' 號負責引跳，不是你。'),'現在不再引跳。廣扇會找最遠的 '+rayNumber+' 號，你從外圈避開它。防擊退要覆蓋自己的飛機判定。',move(p,'留在南側紅點外側，等你的飛機。'));
  if(c===4)return cue('tea-p3-face',dice(a)+'自己的飛機已經打過了。','十字聖禮會從中央及南側橫向穿場。先從南側紅點往外脫離，再沿同側外緣往北，不從內場抄近路。',move(p,w===0?'立即離開紅點：先向外。':w===1?'沿外圈往北，躲開南側橫線。':'沿圈邊稍向內，繼續等最後一踩。'));
  return cue('tea-p3-repent','最後一次懺悔完成，你 3/4 不需要踩圈。','現在回中等八人分攤，但要避開 7、8 最後的飛機路線。',move(p,'前往場中央。'));
 }
 if(n<=6){
  if(c===2)return cue('tea-p3-repent',dice(a)+'你負責這一側第一個懺悔圈。','每邊要一個人踩，第一組就是 5/6。先到圈的外側等判定，避開 1/2 的飛機及廣扇。',move(p,'去同側懺悔圈外側，直到第一踩判定。'));
  if(c===3)return cue('tea-p3-repent',dice(a)+'第一次懺悔已完成，該離開圈讓給下一組。','7/8 下一輪要踩，不能留下來搶判定。沿外周往北，避開十字聖禮。',move(p,'先往外側偏北移動。'));
  if(c===4)return cue('tea-p3-face',dice(a)+'現在輪到你自己的飛機了。','5/6 最終要回到北側接扇或直線。奇數面向場外；偶數面向飛機，或確認防擊退有效。',move(p,'到同側北方紅點接自己的飛機。'));
  if(c===5)return cue('tea-p3-face','自己的飛機已判定，繼續躲下一個方向的攻擊。','別回頭讓直線或扇形掃到自己；旁邊的懺悔要留給後面的人。',move(p,w===0?'先離開紅點到旁邊。':'向場中方向小幅移動，等待回中時機。'));
  return cue('tea-p3-repent','你的第一次懺悔和飛機都完成。','其他組還有懺悔與飛機，回中時不要踩圈，也不要站在他們的路線上。',move(p,'回中央準備分攤。'));
 }
 if(c===2)return cue('tea-p3-repent',dice(a)+'先等第一組 5/6 踩圈。','你們是第二組，去外側等；太早踏進圈會搶掉 5/6 的判定。',move(p,'靠同側外圈等待。'));
 if(c===3)return cue('tea-p3-repent',dice(a)+'第一踩已經完成！你現在負責第二踩。','兩側各一人踩。第二圈較小，要踩中，而且靠外側避免廣扇。',move(p,'踩同側第二個懺悔，等判定。'));
 if(c===4)return cue('tea-p3-face',dice(a)+'第二踩完成，準備接最後兩個飛機。','離開圈後沿外周走向南側。你接完飛機就要回中，別讓衝鋒經過中央的人群。',move(p,w===0?'沿外周向南，不穿中間。':'到南側紅點附近接你的飛機。'));
 return cue('tea-p3-face',dice(a)+'你的飛機已判定。','接著要全員回中分攤，先利用外圈躲剩下的衝鋒，再回中央；不要搶第三踩。',move(p,w===0?'先從南側向外離開。':w===1?'繞開懺悔圈，往場中靠。':'回場中央集合。'));
}
function finish(g,a,p){
 if(a.cmd===0){
  const marked=g.enumMarks?.includes(a),north=g.enumMarks?.[0]===a||a.i<2,south=g.enumMarks?.[1]===a||a.i===2||a.i===3;
  const assignment=north?'A 北組':south?'C 南組':'圈外';
  return cue('tea-p3-enum',role(a)+(marked?'你頭上有人數圈標記。':'你頭上沒有人數圈標記。')+'這次你是'+assignment+'。','每個圈要剛好三個人：北兩坦加優先較高的點名 DPS，南兩補加另一名點名 DPS。沒點名的 DPS 不要進圈。',move(p,north?'與北側兩坦及點名 DPS 站在一起。':south?'與南側兩補及點名 DPS 站在一起。':'你是未點名 DPS，留在兩圈外。'));
 }
 return cue('tea-p3-lb','兩個三人圈已結束，現在回中央。','兩次大聖光和三體轉場都會打全隊，集合才能吃到補血和護盾。三體輸出由模擬腳本示意。',move(p,'回中集合，等待神聖審判。'));
}
export function tcRouteCue(g,a,p){
 if(g.current==='stasis')return stasis(g,a,p);
 if(g.current==='inception')return inception(g,a,p);
 if(g.current==='wormhole')return wormhole(g,a,p);
 return finish(g,a,p);
}
export function tcSkillCue(g,a,p,kind){
 if(kind==='lb')return cue('tea-p3-lb','你是坦克，神聖審判剩下約四秒。','這是全場傷害，沒辦法靠走位躲掉。坦克三級極限技必須涵蓋最後一次判定；太早開會失效。','繼續後按 F 施放坦克 LB3。');
 if(kind==='arm')return cue('tea-p3-face',dice(a)+'現在準備自己的飛機攻擊。','防擊退能避免你被推離場地，但維持時間有限，太早開會過期。奇數仍要面向場外。','繼續後按 Q 開防擊退，保持在自己的提示圈或沿當前路線走。');
 if(kind==='sprint')return cue('tea-p3-face',dice(a)+'接下來要走一段較長的路。','用疾跑能加快外圈移動，避開其他飛機與十字；不要為省時間穿過場中。','繼續後按 E 疾跑，沿目前提示路線前進。');
 return cue('tea-p3-face',dice(a)+(a.num%2?'你是奇數，飛機會出現在你身後。':'你是偶數，飛機會從上一個奇數的位置衝向你。'),a.num%2?'面向決定扇形方向，把扇形朝白線外打，才不會掃進場中。':'面向飛機或開防擊退，才能避免被撞離。直線的方向也不要掃過隊友。',a.num%2?'用 J/L 轉身，面朝場外（綠色方向線），確認防擊退。':'用 J/L 轉身，面朝飛機（綠色方向線），或確認防擊退有效。');
}

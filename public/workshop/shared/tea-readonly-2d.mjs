import {teaP2OpeningMove} from './lina-lesson-pages.mjs';
// Shared read-only cues copied from the currently validated 3D tutorials.
  const bait=r=>['D3','D4','H2'].includes(r);
  function decisions(r){
    return [
      {at:0,goal:1,title:'第一次扇形死刑',move:r==='MT'?'留在本體外側，讀條前約 5–11 秒按 E 減傷。':'在本體背側等待，不要追到 MT 正面。',why:'扇形死刑朝仇恨目標；正面掃到隊友也算失誤。'},
      {at:19.50,goal:25,title:'瀑布 · 水柱及手分裂',move:r==='MT'?'三柱空缺是相對南，沿南側拉本體；分裂後 X 爆發。':r==='ST'?'按 Q 接手，留中央；分裂後 X 爆發。':bait(r)?'分裂後按 X 對本體爆發。以三柱空缺為相對南，D3 去北柱西側、D4 去西柱外側、H2 去東柱外側，等第一輪扇形預兆出現。':'分裂後 X 爆發，往相對南側本體背面集合。',why:'先拉開兩隻王，才能讓手張掌。這是小怪無視打法：只打人形本體，不打也不餵小怪（之後 H1 會單點引開一隻）。要在第二次苦痛之手前打倒本體。'},
      {at:30.5,goal:31,title:'手掌亮起',move:r==='MT'?'張掌後立即 Q 挑釁手，保持相對南。':r==='ST'?'等待 MT 接手後回到南側隊伍。':bait(r)?'站妥誘導位，等可見扇形真的亮起。':'留本體背面，近戰或法系準備 Q 手減傷。',why:'張掌距離判定要求本體與手集合，水扇尚未鎖定不能提早跑。'},
      {at:33.06,goal:34,title:'可見水扇已鎖定',move:r==='MT'?'兩王朝外，35 秒後、37.7 秒前按 Q 無敵。':r==='D3'?'沿相對南直下，避開可見扇，仍是北柱最近的人。':r==='D4'||r==='H2'?'貼自己的水柱南側離開可見扇，別提早回大隊。':'保持本體背面，DPS 在 30.5–42.8 秒按 Q 手減傷／團減。',why:'第一輪扇形必須躲掉；第二輪仍取最近者，只有一層水傷可承受。'},
      {at:38.72,goal:40,title:'不可見扇結算後集合',move:r==='MT'?'仍在空缺側等團隊治療；現在按 E 減傷。':r==='H1'?'按 E 將無敵後的坦克補滿；留南側。':r==='H2'?'回南側，按 Q 團盾，按 E 減傷。':'收南後按 E，仍未使用 Q 的 DPS 需及時交指定減傷。',why:'短盾在不可見扇結算之後才能完整保留；無敵不能扛苦痛之手。'},
      {at:41.62,goal:r==='H1'?42.2:43.5,title:'水球出現 · 苦痛之手',move:r==='H1'?'現在 Q 單點西南小怪，跟青色標記引離球線。':'留在南側吃完第一次苦痛之手；別提前移動王或穿過球線。',why:'水球已快照王的位置直線移動，高血量小怪、玩家或王碰球都會爆炸。'},
      ...(r==='H1'?[{at:43.02,goal:44,title:'小怪移出水球線',move:'確認小怪已跟隨，向南西再移一步；不要把小怪帶近本體或手。',why:'牠的蒸氣圓圈不可與另一輪重疊；保持安全距離並避球。'}]:[{at:45.31,goal:46,title:'苦痛之手後帶王避球',move:r==='MT'?'約一個 GCD 後沿南側外圈往相對西南拉王。':'沿外圈跟 MT 走，保持本體背面，不要直接切西南。',why:'水球沿原位置前進；移動太早或走直線可能撞球。'},{at:46.36,goal:47,title:'沿外圈前進',move:'保持外圈向西南走，避開水球路徑。',why:'不要從場中直接切西南；先確定已離開直線。'},{at:48.16,goal:49,title:'抵達西南側',move:'前往西南外側指定位置，保持王面向外緣。',why:'把王和隊伍移出水球路徑，避免後續蒸氣。'},{at:50.01,goal:50.8,title:'西南最後站位',move:'在西南指定點穩定站位，避開小怪蒸氣。',why:'下一輪蒸氣與雙死刑不能再累積失誤。'}]),
      {at:51,goal:54,title:'後續雙死刑',move:r==='MT'?'保持本體／手朝外，51–56.7 秒按 E。':'避開兩隻王的扇形正面，按 E 支援。',why:'第二輪死刑及蒸氣都已安排，仍需正常減傷；繼續只打本體。'},
    ];
  }
export {decisions};
const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?{x:p.x,y:p.y}:null;
const dist=(a,b)=>a&&b?Math.hypot(a.x-b.x,a.y-b.y):Infinity;
const colors={alpha:'藍毒 α',beta:'橙毒 β',delta:'綠毒 δ',gamma:'紫毒 γ'};
const color=c=>colors[c]||'無';
export function p2Lessons(bridge){
  function cueId(s,roles){const r=s.playerRole,n=s.stageIdx;
    if(n===1){if(s.chakramResolved)return 'return';if(s.stageElapsed>=6.1&&roles.some(r=>s.players[r].water||s.players[r].lightning))return 'water-mark';}
    if(n===2&&r==='ST'){if(s.passedThisStage.has(r))return 'retreat';if(s.spinLocked)return 'spin-locked';}
    if(n===4){if(s.stageElapsed>=9.1&&roles.some(r=>s.players[r].hasEnum))return 'enumeration';if(s.minesLocked)return 'mine-locked';if(s.missilesLocked)return 'missile-locked';}
    if(n===5&&r==='ST'){const n=s.mines.filter(m=>m.cleared).length;if(n>=2)return 'all-mines-cleared';if(n>=1)return 'next-mine';}
    if(n===10){if(s.windResolved)return 'wind-cleared';const c=bridge.coach(),pair=s.finalQueue.find(p=>p.receiver===r);if(pair?.donor&&pair.donor!=='ST'&&r!=='ST'){const slot=c.queueSlots[pair.color];if(dist(s.players[pair.donor],{x:slot.leftX,y:slot.y})<=c.queueTolerance)return 'donor-ready';}}
    if(n===12&&s.rayLocked)return 'ray-locked';return 'start';
  }
  function build(s,id,roles){const r=s.playerRole,p=s.players[r],n=s.stageIdx,c=bridge.coach(),t=c.targets[r],partner=c.partner,partnerTarget=partner?c.targets[partner]:null;let goal=t, title=c.stageTitle, move='', reason='', action='';
    const label=g=>g?c.compass(g.x,g.y):'依場地標記';const stack=(name,position)=>`${name}：前往${label(position)}，留在分攤圈內，和不同毒色隊友保持距離。`;
    switch(n){
      case 0:move=teaP2OpeningMove(r);reason='非最終審判稍後才發放四色毒；分開避免不同色或有毒／無毒玩家接觸。現在先站好就好，等毒真的發下來，再看看自己有沒有毒、是什麼顏色。';break;
      case 1:if(id==='return'){goal=t;move='飛輪及制導已鎖定：離開腳下圓圈，回安全扇區的場中八方位。';reason='制導已在實際腳下留下圓形攻擊，繼續留在場邊會被命中。';}else{goal=c.edge;const axes={0:'東西',45:'西北—東南',90:'南北',135:'東北—西南'};title=id==='water-mark'?'壓縮水／雷已點名，先完成飛輪引導':'飛輪／制導：先辨認軸線';move=`本輪飛輪軸為 ${axes[s.chakramAngleDeg]}，走到自己的安全扇區場邊；不要提前回中。`;reason=id==='water-mark'?'水雷點名已實際出現，但本段先處理飛輪與制導；先完成一傳，之後才進行第一次水雷分攤。':'兩輪沿同一條直線穿場，兩側 90° 扇區安全；必須在場邊引導制導，鎖定後才能返回。';}break;
      case 2:if(r==='ST'&&!s.spinLocked){goal=t;move='把飛機拉到 C 點，站在南側讓飛機朝場外，等迴旋碎踢鎖定再繞到背後。';reason='飛機會跟著 ST 移動並轉向，技能鎖定後才停下，正面扇形會擊退。';}else if(id==='retreat'){goal=t;move='已完成一傳，退回飛機側面西南。';reason='留在飛機正面會吃迴旋碎踢；傳完不可再碰其他毒。';}else{goal=c.active?partnerTarget:t;move=c.active?`主動找 ${partner} 交接毒；${r==='ST'?'沿飛機側面繞至背後，傳完退回側面。':'繞開其他隊友，只碰指定搭檔。'}`:`移至${label(t)}等待 ${partner} 來傳毒。`;reason='一傳固定 D1↔MT、D3↔H1、D4↔H2、ST↔D2。按固定搭檔交接，避免誤碰其他毒或提前接觸；避開飛機正面扇形。';}break;
      case 3:if(t.x<-.5)move=stack('第一次水分攤',t);else if(p.lightning||r.startsWith('H'))move=stack('第一次雷分攤',t);else move=`前往${label(t)}，避開水雷分攤。`;reason='水在 D 點，按實際水雷點名安排 3–4 人水及精準 2 人雷；其他人不能多吃雷，異色毒不可接觸。';break;
      case 4:if(id==='start'){if(c.earth){goal=c.earth;move='先跑到指定東南／南側外圍，引導第一波飛彈。';reason='第一波按距離選正義號最遠兩人；D3／D4 要站得比所有隊友更遠，先不急著北上。';}else{move=p.hasIce?'現在帶寒冰飛彈，去 D 點水龍捲旁邊但勿踏進龍捲。':`保持${label(t)}的指定站位，不要搶 D3／D4 的遠距引導。`;reason='冰圈先預備凍住 D 點水龍捲；其餘隊友固定中軸，避免搶到最遠飛彈。';}}else if(id==='missile-locked'){if(c.mine){goal=c.mine;move='飛彈已鎖腳下：與另一位遠程靠近，改去第二次地雷引導點。';reason='兩秒後再次取最遠兩人；地雷必須放在橙色即死區外，讓 ST 能安全踩除。';}else{move=`橙區已鎖定，保持${label(t)}；不要進入東南地雷區。`;reason='不要把兩次最遠點名搶走或留在即死橙區。';}}else if(id==='mine-locked'){if(c.mine){goal={x:.36,y:r==='D3'?-.12:.12};move='地雷已鎖定，先沿橙區外側繞離東南，往中軸東側靠北／靠南待機，等生命計算術點名出現。';reason='此時尚未顯示隨機生命計算術，不能提前假設分組；不要踩地雷或碰異色毒。';}else{move=p.hasIce?'保持冰圈在 D 點水龍捲旁。':`留在${label(t)}等待生命計算術點名。`;reason='地雷已落地；等實際圈出現再判斷，別進地雷或橙圈。';}}else{move= r.startsWith('D')?`生命計算術已顯示：${p.hasEnum?'你被點名。':'你未被點名。'} ${t.y<0?'前往北側 H1 組。':'前往南側 H2 組。'}`:p.hasIce?'維持冰圈在 D 點水龍捲旁凍住龍捲。':`留在${label(t)}，與對應組員完成三人圈。`;if(r==='MT'||r==='ST')move=p.hasIce?'冰圈點名：維持在 D 點水龍捲旁，遠離場中。':`留在${label(t)}，避開冰圈及計數圈。`;reason='每個生命計算術圈恰好三人。依可見兩個 DPS 點名調整 D3／D4 上下組；冰圈須凍住水龍捲且不波及大團。';}break;
      case 5:if(r==='ST'&&id!=='all-mines-cleared'){const m=s.mines.find(m=>!m.cleared);goal=m?c.mineApproach(m):t;move=id==='next-mine'?'第一顆已踩除，避開橙區去踩剩下的一顆。':'先按「開減傷與疾跑」，從橙圈外側接近第一顆地雷。';reason='只有 ST 可踩地雷，且須先開減傷；其他人要離開爆炸範圍，不能踩橙圈。';}else{goal=c.active&&r!=='MT'?partnerTarget:t;move=r==='ST'?'兩顆地雷已解除，現在找 D2 完成二傳。':r==='MT'?'回 A 點附近等待 D1，靠近完成二傳。':r==='D2'?'保持指定站位，等 ST 清完兩顆地雷再交換毒。':c.active?`去找 ${partner} 進行第二次傳毒。`:`等待 ${partner} 來做二傳。`;reason='D1 找 MT、D3／D4 找剛才同組補師，ST 清雷後才找 D2；接觸錯誤毒色會立即出事。';}break;
      case 6:move=t.x>.5?stack('第二次水分攤',t):r.startsWith('H')?stack('第二次雷分攤',t):`到${label(t)}，避開水雷分攤。`;reason='水轉到 DPS，雷轉到補；D1／D3／D4 赴 B 點水組，雙補場中精準兩人雷，避免水弱／雷弱錯吃。';break;
      case 7:move=r==='MT'?'進入正義號東側目標圈，讓最近玩家的火朝 B 點水龍捲。':['D2','D4','D3','ST'].includes(r)?'到飛機正面指定位置，有機會時按「轉火打破護盾」。':`停在${label(t)}，不可比 MT 更靠近正義號。`;reason='大火炎放射對最近玩家噴火，須消除 B 點水龍捲而保留 D 點冰塊；電漿護盾只在飛機正面可打破。';break;
      case 8:goal=c.active?partnerTarget:t;move=c.active?`你要主動找 ${partner}，身上${p.poison?'帶'+color(p.poison):'疫苗 '+color(p.vaccine)}，只接觸同色搭檔。`:`你是原地等待者，保持${label(t)}等 ${partner}；勿主動找其他人。`;reason=s.pass3Mode==='dps_to_tn'?'D找TH：DPS 主動找坦補。帶毒找同色疫苗，無毒看自己疫苗找同色毒。':'疫苗找毒：無毒者找同色毒，帶毒者原地等。四對必須按實際顏色交接，不按固定職能死背。';break;
      case 9:move=r==='ST'?'貼邊把飛機拉到 D 點冰塊正下方。':t.x<-.35&&p.waterVuln||p.lightning?stack('第三次雷分攤（冰塊右側）',t):t.x>.5?stack('第三次水分攤（B 點附近）',t):`前往${label(t)}，避開兩組分攤。`;reason='雷補與水弱 DPS 在冰塊右側兩人雷；雷弱補與其他兩名 DPS 在 B 點三人水，ST 拉飛機到冰下準備躲風。';break;
      case 10:{const pair=s.finalQueue.find(x=>x.donor===r||x.receiver===r),slot=pair&&c.queueSlots[pair.color];if(!pair||!slot){move='未找到合法同色隊列，檢查前面傳毒結果。';reason='終審需要每人毒和疫苗同色。';break;}const ownPair=pair.donor===r, waiting=!ownPair&&r!=='ST'&&pair.donor!=='ST'&&dist(s.players[pair.donor],{x:slot.leftX,y:slot.y})>c.queueTolerance;if(id==='wind-cleared'){move='螺旋槳強風已通過，保持同色搭檔貼近與冰塊背面。';reason='閉庭尚未結算；每人須持有毒與同色疫苗。';}else if(waiting){goal=c.escape()||point(p);move=`你的 ${color(pair.color)} 搭檔 ${pair.donor} 尚未站好，先留在安全側等候，不要提前貼錯人。`;reason='帶毒者先按四列站好，無毒者再靠近同色毒。所有人須在冰塊北側遮擋視線。';}else{move=ownPair?`帶 ${color(pair.color)}，到冰塊北側指定左欄等待 ${pair.receiver}。`:`找同色 ${color(pair.color)} 的 ${pair.donor}，到其右側貼緊。`;reason='由下往上藍 α、橙 β、綠 δ、紫 γ；同色成對，冰塊遮擋飛機螺旋槳強風。';}break;}
      case 11:move=r==='MT'||r==='ST'?'雙坦去 D 點偏下集合，按「開減傷分攤死刑」。':r==='D3'?'單獨跑到東南對面成為最遠者，引導超級跳躍。':`去西北正義號背後集合，留出 D3 引導區。`;reason='雙重火箭拳擊由雙坦減傷分攤；超級跳躍判定時取最遠者並波及周圍，因此 D3 在跳躍落地前須保持最遠且遠離隊友。';break;
      case 12:move=r==='D3'?'正義號已落在你附近，向北／外側走一步避開回頭扇形。':'在西北場邊緊靠集合，不進正義號末世宣言扇形。';reason=id==='ray-locked'?'末世宣言已鎖定實際方向，保持扇形外直到結算。':'末世宣言會鎖定最遠玩家方向；回頭掃射範圍有限，D3 側移、其餘留西北安全距離。';break;
    }
    goal=point(goal);const first=goal&&dist(p,goal)>.045?point(c.steer(goal)):null;const waypoint=first&&dist(first,goal)>.035?first:null;const marks=roles.filter(x=>s.players[x].water||s.players[x].lightning||s.players[x].hasEnum||s.players[x].hasIce).map(x=>`${x}${s.players[x].water?' 水':''}${s.players[x].lightning?' 雷':''}${s.players[x].hasEnum?' 計數':''}${s.players[x].hasIce?' 冰':''}`).join('／');const self=[`職能 ${r}`,`毒：${color(p.poison)}`,p.vaccine?`疫苗：${color(p.vaccine)}`:'',p.waterVuln?'水弱':'',p.lightVuln?'雷弱':'',marks?`已顯示點名：${marks}`:''].filter(Boolean).join(' · ');
    return {key:`${n}:${id}`,stage:n,role:r,title,move,reason,self,goal,waypoint,where:goal?(n===0?'中央小圓圈・'+label(goal):label(goal)):'查看場地',action};
  }
return {cueId,build};
}
  const info=(id,t,point,head,body)=>({id,t,point,head,body});
  function stageLessons(s,c,p){
    const sword=(id,t,kind)=>info(id,t,null,kind==='motion'?'行動命令：持續移動或連跳':'靜止命令：收刀停手',kind==='motion'?'讀條結束的瞬間必須有主動移動或跳躍。站位已就緒時連跳可避免離開安全區，不要只靠強制移動。':'讀條結束時不能移動、連跳或開啟自動攻擊。按 E / Esc 收刀並放開移動鍵；不要用右鍵轉角色面向，即使原地平A也會失敗。');
    if(s.moduleId==='finalWord')return [
      info('fw-position',4.08,c.fw,'終審判決：依光暗身分就位','先看自己的光暗狀態：大光去北方 A 貼邊，大暗去南方 C 場標中心，小光、小暗都先去 C 上方。小光離北邊大光遠一點才不會被拉到碰死；小暗靠近大暗才不會被推到死亡牆。青圈是你這輪的指定站位。'),
      sword('fw-sword1',8,s.fwSword1),
      info('fw-march',10.2,c.fw,'第一次動靜劍結算後：補到強移位置','距強制移動還有約三秒；先完成親斥站位。強制移動啟動後會鎖定角色，不可依賴點擊吸附。'),
      sword('fw-sword2',17.1,s.fwSword2),
      ...s.fwGuidanceOrder.map((k,i)=>info('fw-guidance'+i,i===0?20.1:23.6,k==='stack'?c.stack:c.spread,k==='stack'?'制導：4／4 分攤':'制導：八人分散',k==='stack'?'以實際兩個點名為圓心，每組四人；同組雙點名時依本站分工交換一人。站進青圈，避免兩圈重疊。':'H1 固定場中，TH 北、DPS 南，依職能分開，避免個人範圍重疊。'))];
    if(s.moduleId==='alpha')return [
      info('alpha-position',15.52,c.alpha,'未來觀測 α：前往安全區','先找北邊兩個分身哪一個亮金光，再回想自己影子的罪罰特效。大圈獨自去金光分身前的小安全區，不貼場邊；其他七人去斜對角五邊形，面向場中央時，加重罪（電點名）站左側互相分散，集團罪（分攤）和三名無點名一起站右側。青圈是你這輪的位置。'),
      sword('alpha-sword1',19.55,s.alphaSword1),
      info('alpha-sentence',23.6,c.alpha,'罪罰：保持各自位置','大範圍必須與隊友隔離；集團罪需要四人，切勿把電點名包括進分攤。'),
      sword('alpha-sword2',26.05,s.alphaSword2)];
    if(s.moduleId==='beta')return [
      info('beta-start',12.55,c.beta,'未來觀測 β：依光暗與連線定位','先認光暗身分（小暗還要認綠色近線、藍白遠線或無線）。大光去 A 貼邊，大暗去 B；小光和近線小暗去大暗左上 2 點附近，遠線小暗去大暗左下 3 點附近，無線小暗去大暗正左。這樣四秒強制移動才會把你送往要解線或誘導的位置。'),
      info('beta-bait',23.05,c.bait,'強移後立即修位：五人分攤或誘導跳','大光、三名小光與近線小暗在 A 集合；大暗 B、遠線小暗 C、無線小暗 D 分別貼外周。近線要靠攏，遠線要拉遠；三個分身跳向最遠的人。'),
      info('beta-optical',28.25,s.betaIsShare?c.betaStack:c.spread,s.betaIsShare?'大綠球：光暗分攤':'小綠球：八人分散',s.betaIsShare?'光組往 A 偏場中、暗組往 C 偏場中，各以光暗親為分攤圓心，兩組不可重疊。':'依職能散開，H1 場中。分攤與誘導後不是立刻直衝月環，先處理本次綠球。'),
      info('beta-donut',32.45,c.donut,'鋼鐵／月環：衝進月環分身腳下','月環判定圓心跟隨剛才實際超級跳落點；只有月環內圈安全，避開其他兩個鋼鐵圓。')];
    if(s.moduleId==='exatrines')return [
      info('exa'+s.exaRound+'-start',s.exaRoundStart+3.26,c.exaFrom,'神聖大審判：站第三波起點','三組固定圓心、順序隨機。先找第一波與第三波相鄰位置，站第三波，第一波炸完才穿入。'),
      info('exa'+s.exaRound+'-cross',s.exaRoundStart+5.24,c.exaTo,'第一波炸完：直線穿進第一波','剛爆炸過的區域安全。不要對角或繞路，等第二、三波都炸完才能離開。'),
      info('exa'+s.exaRound+'-stack',s.exaRoundStart+9.24,{x:0,y:0},'第三波炸完：回中央分攤株連','八人分攤，走位驗收只判定是否進入集合範圍，不模擬傷害或減傷。')];
    if(s.moduleId==='prison')return [
      info('prison',Math.max(.2,(c.prison.spawnTime??3)-1.15),c.prison,p.prisonOrder===8?'時間牢獄：第八人留在中央偏北':'時間牢獄：依順位進入你的牢籠',p.prisonOrder===8?'你是第八順位，不用進牢籠。在場內中央偏北繼續輸出，別踏出場邊，也別搶前七人的牢籠。此練習不判定狂暴前輸出。':'牢籠從東北開始，順時針約每五秒落下一座。依自己的順位數籠，看到自己的黃色圓形預兆後就站進去，等牢籠落下鎖定。每座正好一人，鎖定後不能移動。青圈指出你的籠子。')];
    return [];
  }

export {stageLessons};
// Keep one visible mode selector. Its extra choices use the exact existing
// translated option labels and dispatch the original control events.
export function integrateMode(legacy){
 const mode=document.querySelector('#mentor2d-mode');
 for(const option of legacy.options){
  if(option.value!=='challenge'&&!Array.from(mode.options).some(x=>x.value===option.value))mode.add(new Option(option.textContent,option.value));
 }
 legacy.closest('label').style.setProperty('display','none','important');
 mode.value='challenge';legacy.value='challenge';legacy.dispatchEvent(new Event('change',{bubbles:true}));
}
export function selectLegacy(legacy,teaching,teachMode){
 legacy.value=teaching?teachMode:document.querySelector('#mentor2d-mode').value;
 legacy.dispatchEvent(new Event('change',{bubbles:true}));
}

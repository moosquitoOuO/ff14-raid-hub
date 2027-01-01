import {mountLinaMentor,showLinaLesson,resetLinaLesson,watchLinaOutcome} from '../shared/lina-mentor.mjs';
import {friendlyInstruction} from '../shared/lina-mentor-tone.mjs';
import {teaP2OpeningMove,teaP2VoiceContext} from '../shared/lina-lesson-pages.mjs';
// Optional continuous coaching UI. All movement, clock, collision, RNG and resolution
// remain the existing P2 engine. Pauses use its ordinary Pause button, not a new timer.
const $=id=>document.getElementById(id);
const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?{x:p.x,y:p.y}:null;
const dist=(a,b)=>a&&b?Math.hypot(a.x-b.x,a.y-b.y):Infinity;
const colors={alpha:'藍毒 α',beta:'橙毒 β',delta:'綠毒 δ',gamma:'紫毒 γ'};
const color=c=>colors[c]||'無';
export function createTutorial(bridge){
  const card=document.createElement('section');card.id='p2-tutorial-card';card.className='p2-tutorial';card.hidden=true;card.setAttribute('aria-live','polite');card.setAttribute('aria-labelledby','p2-tutorial-heading');card.dataset.edge='top';card.dataset.side='left';
  const badge=document.createElement('strong');badge.className='p2-tutorial-badge';badge.textContent='教學暫停 · 倒數已凍結';
  const heading=document.createElement('h2');heading.id='p2-tutorial-heading';
  const status=document.createElement('p');status.id='p2-tutorial-status';const where=document.createElement('p');where.id='p2-tutorial-where';const why=document.createElement('p');why.id='p2-tutorial-why';
  const main=document.createElement('div');main.className='p2-tutorial-copy';main.tabIndex=0;main.setAttribute('aria-label','完整走位與原因，可使用方向鍵捲動');main.append(where,why,status);
  const controls=document.createElement('div');controls.className='p2-tutorial-controls';const resume=document.createElement('button');resume.type='button';resume.id='p2-tutorial-continue';resume.textContent='繼續演練';const exit=document.createElement('button');exit.type='button';exit.id='p2-tutorial-exit';exit.textContent='關閉教學';
  const scrollControls=document.createElement('span');scrollControls.className='p2-tutorial-scroll';scrollControls.hidden=true;const up=document.createElement('button'),down=document.createElement('button');for(const [b,t,l] of [[up,'↑','向上閱讀提示'],[down,'↓','向下閱讀提示']]){b.type='button';b.textContent=t;b.setAttribute('aria-label',l);b.title=l;}up.addEventListener('click',()=>main.scrollBy({top:-main.clientHeight*.75,behavior:'smooth'}));down.addEventListener('click',()=>main.scrollBy({top:main.clientHeight*.75,behavior:'smooth'}));scrollControls.append(up,down);controls.append(resume,exit,scrollControls);card.append(badge,heading,main,controls);document.querySelector('.arena-box').append(card);mountLinaMentor(card);
  function updateScroll(){const overflow=main.scrollHeight>main.clientHeight+2;scrollControls.hidden=!overflow;up.setAttribute('aria-disabled',String(main.scrollTop<2));down.setAttribute('aria-disabled',String(main.scrollTop+main.clientHeight>=main.scrollHeight-2));main.tabIndex=overflow?0:-1;}
  main.addEventListener('scroll',updateScroll);main.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End','Space'].includes(e.code)){e.stopPropagation();e.preventDefault();const d={ArrowUp:-24,ArrowDown:24,PageUp:-main.clientHeight,PageDown:main.clientHeight,Home:-main.scrollHeight,End:main.scrollHeight,Space:main.clientHeight}[e.code];main.scrollBy({top:d,behavior:'auto'});}});new ResizeObserver(updateScroll).observe(main);
  // Overlay focus is a UI context, not gameplay input. Preserve the browser's native
  // Space/Enter button activation and Tab navigation, and legacy keyup clearance.
  card.addEventListener('keydown',e=>e.stopPropagation());
  // Prevent the inherited P2 global button-click blur from stealing scroll focus.
  // Continue still explicitly focuses the arena after resuming the simulation.
  card.addEventListener('click',e=>e.stopPropagation());
  function place(projected){if(card.hidden||!projected||!Number.isFinite(projected.x)||!Number.isFinite(projected.y))return;const {x,y}=projected;
    // A small dead band avoids jumping between edges during a stationary view.
    // Compute a quantized safe panel height from the target's screen Y with a
    // 12% board-height gap, including panel margin and the cyan ring footprint.
    const edge=y>.035?'bottom':y<-.035?'top':card.dataset.edge;const side=x<-.25?'right':x>.25?'left':card.dataset.side;
    const available=edge==='top'?(1-y)/2:(1+y)/2;const cap=Math.max(34,Math.min(60,Math.floor((available-.12)*50)*2));
    if(card.dataset.edge!==edge)card.dataset.edge=edge;if(card.dataset.side!==side)card.dataset.side=side;
    const value=cap+'%';if(card.style.getPropertyValue('--coach-cap')!==value)card.style.setProperty('--coach-cap',value);
    const mx=x.toFixed(3),my=y.toFixed(3);if(card.dataset.guideX!==mx)card.dataset.guideX=mx;if(card.dataset.guideY!==my)card.dataset.guideY=my;
  }
  let enabled=false, seen=new Set(),lastStage=-1,lastTime=-1,lastSeed=null,lastRole=null,lastSnapshot=null,lastRetries=-1,active=null,blocked=false;
  watchLinaOutcome(()=>$('modalReasons'),()=>{const {state:s}=bridge.read();return !enabled||!s.ended||s.demoMode?null:s.players[s.playerRole]?.alive===false?'fail':'pass';});
  function clear(){seen.clear();active=null;blocked=false;card.hidden=true;lastStage=-1;lastTime=-1;lastSnapshot=null;lastRetries=-1;resetLinaLesson(card);}
  function setEnabled(on){if(!on)resetLinaLesson(card);if(!on&&enabled&&blocked&&bridge.read().state.paused&&!bridge.read().state.ended)$('pauseBtn').click();enabled=!!on;clear();if(on){const {state}=bridge.read();if(!state.waitingStart&&(state.stageIdx!==0||state.stageElapsed>0||state.ended)){const seed=$('seedInput');seed.dispatchEvent(new Event('change',{bubbles:true}));}}}
  function resumeCoach(){if(!enabled)return;const {state}=bridge.read();if(state.paused&&!state.ended)$('pauseBtn').click();blocked=false;card.hidden=true;$('p2-3d-canvas')?.focus({preventScroll:true});}
  resume.addEventListener('click',resumeCoach);exit.addEventListener('click',()=>{setEnabled(false);const mode=$('tea-mode');if(mode){mode.value='challenge';mode.dispatchEvent(new Event('change',{bubbles:true}));}$('p2-3d-canvas')?.focus({preventScroll:true});});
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
  function beforeTick(){if(!enabled)return;const {state:s,roles}=bridge.read();if(s.mode!=='challenge'||s.demoMode||s.ended||!s.running){card.hidden=true;active=null;return;}
    if(s.waitingStart){clear();return;}
    if(lastStage>=0&&(s.seed!==lastSeed||s.playerRole!==lastRole||s.stageIdx<lastStage||s.runRetries!==lastRetries||s.stageIdx===lastStage&&s.stageElapsed+.001<lastTime))clear();
    if(s.seed!==lastSeed||s.playerRole!==lastRole||s.stageIdx!==lastStage||s.stageElapsed+.001<lastTime||s.stageSnapshot!==lastSnapshot)seen.clear();lastSeed=s.seed;lastRole=s.playerRole;lastStage=s.stageIdx;lastTime=s.stageElapsed;lastSnapshot=s.stageSnapshot;lastRetries=s.runRetries;
    if(blocked){if(s.paused)return;blocked=false;card.hidden=true;}
    const id=cueId(s,roles),key=`${s.stageIdx}:${id}`;if(seen.has(key)||s.paused)return;seen.add(key);active=build(s,id,roles);heading.textContent=friendlyInstruction(`第 ${s.stageIdx+1}/13 段｜${active.title}`);status.textContent=friendlyInstruction(active.self);where.textContent=friendlyInstruction(`去哪：${active.move} 建議位置：${active.where}${$('p2-3d-canvas')?'（青色標記，V 俯視可查看）':'（青色標記）'}${active.waypoint?'。先沿障礙外側繞往 '+bridge.coach().compass(active.waypoint.x,active.waypoint.y)+'，勿直穿隊友或危險區':''}`);why.textContent=friendlyInstruction(`原因：${active.reason}`);card.dataset.edge='top';card.dataset.side='left';card.style.removeProperty('--coach-cap');delete card.dataset.guideX;delete card.dataset.guideY;main.scrollTop=0;card.hidden=false;requestAnimationFrame(updateScroll);blocked=true;$('pauseBtn').click();if(!s.paused){blocked=false;card.hidden=true;return;}showLinaLesson(card,key,teaP2VoiceContext(s));
  }
  // Retry must re-arm even when no simulated time has elapsed at the first pause.
  document.addEventListener('click',e=>{if(e.target.closest('#retryStageBtn,#modalRetryStageBtn,#modalRestartBtn,#startBtn,#tea-retry'))clear();});
  const api={get enabled(){return enabled},setEnabled,beforeTick,place,guide:()=>enabled&&active&&(active.stage!==1||(blocked&&!card.hidden&&bridge.read().state.paused))?active.goal:null,snapshot:()=>({enabled,blocked,cue:active?{...active}:null,seen:[...seen]})};window.__P2_TEACHING__=api;if(new URLSearchParams(location.search).get('mode')==='tutorial')setEnabled(true);return api;
}

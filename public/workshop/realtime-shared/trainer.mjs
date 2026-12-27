import {bindTouchFullscreenPlay} from '../shared/touch-fullscreen-play.mjs';
import {bindCenteredFullscreen} from '../shared/centered-fullscreen.mjs';
import {mountLinaMentor,showLinaLesson,resetLinaLesson,lessonCanResume,watchLinaOutcome} from '../shared/lina-mentor.mjs';
import {friendlyInstruction} from '../shared/lina-mentor-tone.mjs';
import {Arena3D,Arena2D} from './arena.mjs';
import {bindRightOrbit} from '../shared/right-orbit.mjs';

const $=id=>document.getElementById(id);
const L={
 variant:'打法',role:'職能',checkpoint:'段落',mode:'模式',challenge:'全程挑戰（無提示）',teach:'全程教學（暫停提示）',
 seed:'隨機種子',start:'開始',random:'新配置',retry:'同配置重練（R）',ready:'準備',running:'進行中',paused:'已暫停',done:'完成',
 pause:'暫停／繼續（P）',continue:'繼續演練',mechanic:'目前機制',actions:'角色操作',status:'八人狀態',event:'判定紀錄',notes:'操作說明',
 fallback:'此瀏覽器無法初始化 WebGL 2，已切換為同一機制引擎的 2D 俯視圖。',
 view3d:'第三人稱 3D',view2d:'2D 俯視',top:'戰術俯視（V）',full:'全螢幕',closeFull:'退出全螢幕',reset:'重置視角',zoomIn:'拉近',zoomOut:'拉遠',
 up:'前',left:'左',down:'後',right:'右',seconds:'秒',you:'你',team:'隊友',north:'北',south:'南',east:'東',west:'西',ne:'東北',nw:'西北',se:'東南',sw:'西南',
 facing:'面向',frozen:'凍結・無法移動',marked:'點名',skill:'機制技能',strategyOrderTag:'MMW 順位建議',judgment:'判定',used:'已使用 ',failure:'本次判定失敗，可繼續練後續。',
 teamFailure:'隊伍判定失敗，可繼續練後續。',passed:'判定通過',advice:'攻略站位提醒（非滅團判定） ',warn:'實戰判定通過，攻略站位有偏差。',
 complete:'練習完成，本段實戰判定全部通過。',errors:'隊伍失誤',yourErrors:'涉及你',deviations:'攻略站位提醒（不計滅團）',
 arena:'戰鬥場地，按 WASD 或方向鍵走位。',readyCue:'選擇職能與段落，按開始後所有機制將即時結算。',
 liveCue:'留意場上的預兆、角色狀態與時序。',marker:'青色標記是教學建議站位，仍需親自走到。',
 controls:'WASD／方向鍵依鏡頭走位。左鍵點擊地面移動，拖曳只轉鏡頭；按住右鍵轉面向並相對鏡頭移動，鬆開解鎖。滾輪縮放，V 固定北向俯視。IJKL 原地轉向，Q 使用機制技能，R 同配置重練。手機可拖曳場地走位或按方向鍵。',
 intro:'沿用本站 2D 規則的單人 3D 走位練習，時間、場標及部分幾何仍是攻略練習近似；非完整副本或職業輸出演算。',
 error:'無法繼續本次練習，請重新開始。',ice:'冰面：首次移動決定滑行方向',roleFace:'原地轉向',practiceTime:'練習事件時間 '
};
const moveKeys={KeyW:[0,-1],ArrowUp:[0,-1],KeyA:[-1,0],ArrowLeft:[-1,0],KeyS:[0,1],ArrowDown:[0,1],KeyD:[1,0],ArrowRight:[1,0]};
const faceKeys={KeyI:-Math.PI/2,KeyL:0,KeyK:Math.PI/2,KeyJ:Math.PI};
const directions=[L.east,L.se,L.south,L.sw,L.west,L.nw,L.north,L.ne];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const randomSeed=()=>String(globalThis.crypto?.getRandomValues?crypto.getRandomValues(new Uint32Array(1))[0]:Math.floor(Math.random()*999999999));
const opt=(v,label)=>new Option(label,v);
export function mountRealtime({raid,phaseId,engineModule,config={}}){
 const {createEngine,DT,getPhases,roles}=engineModule;
 const {variants=[],defaultVariant=raid,lessonFor,frameAdapter=d=>d,extraNote='',challengeName,challengeStatus,challengeCue,hideChallengeAction=false,alwaysChallengeAction=false,hideChallengeClock=false,challengeActionClock=()=>false,hideChallengeDetails=false,showPostHitGuidance=false}=config;
 if(typeof lessonFor!=='function')throw Error('Missing lesson adapter');
 const root=$('fru-root'),q=new URLSearchParams(location.search);
 if(!root)throw Error('Missing realtime workshop mount');
 root.innerHTML=`<header><h1 id="title"></h1><p>${L.intro}</p><p id="extraNote"></p></header>
 <div class="controls">
 <label id="variantLabel" hidden>${L.variant}<select id="variant"></select></label><label>${L.role}<select id="role"></select></label><label class="chapter">${L.checkpoint}<select id="checkpoint"></select></label>
 <label>${L.mode}<select id="mode"><option value="challenge">${L.challenge}</option><option value="teach">${L.teach}</option></select></label>
 <label>${L.seed}<input id="seed" maxlength="24" autocomplete="off" spellcheck="false"></label>
 <button class="primary" id="start">${L.start}</button><button id="new">${L.random}</button><button id="retry">${L.retry}</button></div>
 <main><div class="arena-col" id="arenaCol"><div class="stage-head"><span id="status"></span><span id="clock"></span></div>
 <progress id="progress" max="1" value="0" aria-label="${L.mechanic}"></progress>
 <div class="arena-box" id="arenaBox">
   <div id="renderMount"></div><div class="view-label" id="viewLabel"></div>
   <div class="cover" id="readyOverlay"><strong>${L.ready}</strong><p>${L.readyCue}</p><button type="button" class="primary" id="overlayStart">${L.start}</button></div>
   <div class="coach" id="lessonCard" hidden><strong id="lessonTitle"></strong><div id="coachText"></div><button id="continue" type="button" class="primary">${L.continue}</button></div>
 </div>
 <div class="camera"><button id="top">${L.top}</button><button id="zoomIn">${L.zoomIn}</button><button id="zoomOut">${L.zoomOut}</button><button id="reset">${L.reset}</button><button id="fullscreen">${L.full}</button><button id="pause">${L.pause}</button></div>
 <div class="touch" aria-label="${L.arena}"><button data-move="KeyW">↑ ${L.up}</button><button data-move="KeyA">← ${L.left}</button><button data-move="KeyS">↓ ${L.down}</button><button data-move="KeyD">→ ${L.right}</button></div>
 <small id="fallbackNote" hidden>${L.fallback}</small><small id="controlNote">${L.controls}</small></div>
 <aside><div class="card"><h2>${L.mechanic}</h2><p id="mechanic"></p><p id="cue"></p><p id="result" role="status" hidden></p></div>
 <div class="card"><h2>${L.actions}</h2><button id="action" type="button" hidden>Q</button><p id="facing"></p>
 <div class="face-controls" aria-label="${L.roleFace}"></div></div><div class="card"><h2>${L.status}</h2><div class="party" id="partyStatus"></div></div>
 <div class="card"><h2>${L.event}</h2><ol id="log"></ol></div><div class="card notes"><h2>${L.notes}</h2><p>${L.intro}</p><p id="brief"></p></div></aside></main>`;
 mountLinaMentor($('lessonCard'));
 const variant=$('variant'),role=$('role'),chapter=$('checkpoint'),mode=$('mode'),seedField=$('seed'),box=$('arenaBox'),mount=$('renderMount');
 variant.replaceChildren(...variants.map(([v,label])=>opt(v,label)));$('variantLabel').hidden=!variants.length;variant.value=variants.some(([v])=>v===q.get('variant'))?q.get('variant'):defaultVariant;
 $('extraNote').textContent=extraNote; $('extraNote').hidden=!extraNote;
 const activeVariant=()=>variant.value||defaultVariant;
 role.replaceChildren(...roles.map(r=>opt(r,r)));role.value=roles.includes(q.get('role'))?q.get('role'):'MT';
 mode.value=q.get('mode')==='teach'?'teach':'challenge';seedField.value=q.get('seed')?.slice(0,24)||randomSeed();
 for(const [a,name] of [[-Math.PI/2,L.north+' I'],[0,L.east+' L'],[Math.PI/2,L.south+' K'],[Math.PI,L.west+' J'],[-Math.PI*3/4,L.nw],[-Math.PI/4,L.ne],[Math.PI/4,L.se],[Math.PI*3/4,L.sw]]){
  const b=document.createElement('button');b.type='button';b.dataset.face=String(a);b.textContent=name;b.onclick=()=>{engine?.face(a);focus();paint(true)};root.querySelector('.face-controls').append(b);
 }
 let engine=null,renderer=null,orbit=null,arena=null,webgl=true,modeRun='challenge',loadedSeed='',coachPaused=false,lesson=null,lastLessonTime=-Infinity,lastLessonIndex=-1,seen=new Set(),target=null,pointer=null,prev=null,acc=0,lastDraw=-Infinity,partySig='',broken=false,idleSignature='';
 const keys=new Set(),touchKeys=new Map();
 const current=()=>engine?.view();
 const focus=()=>arena?.focus({preventScroll:true});
 const clearMotion=()=>{keys.clear();touchKeys.clear();target=null;pointer=null;};
 function resetInput(){clearMotion();orbit?.release();prev=null;acc=0;}
 function setRenderer(use3d){
  orbit?.release();renderer?.destroy();mount.replaceChildren();webgl=use3d;
  try{renderer=use3d?new Arena3D(mount,roles):new Arena2D(mount,roles);}catch(err){
   if(!use3d)throw err;console.warn('Realtime WebGL fallback',err.message);mount.replaceChildren();webgl=false;renderer=new Arena2D(mount,roles);
  }
  arena=renderer.canvas;arena.id='arena3d';arena.classList.add('fru-3d-canvas');arena.tabIndex=0;arena.setAttribute('aria-label',L.arena);$('fallbackNote').hidden=webgl;
  orbit=null;bindArena(arena);renderer.fit();
 }
 function setChapters(seed,want){
  const p=getPhases(seed,activeVariant()).find(x=>x.id===phaseId);
  if(!p)throw Error('Invalid realtime workshop phase');
  chapter.replaceChildren(...p.checkpoints.map(c=>opt(String(c.index),c.name)));
  if(p.checkpoints.some(c=>String(c.index)===String(want)))chapter.value=String(want);
 }
 function initialize(run,seed,keepChapter=true){
  $('lessonCard').hidden=true;resetLinaLesson($('lessonCard'));resetInput();loadedSeed=String(seed).slice(0,24)||'1';seedField.value=loadedSeed;
  const desired=keepChapter?chapter.value:0;setChapters(loadedSeed,desired);
  modeRun=mode.value;coachPaused=false;lesson=null;lastLessonTime=-Infinity;lastLessonIndex=-1;seen=new Set();broken=false;partySig='';
  engine=createEngine({seed:loadedSeed,phaseId,role:role.value,checkpoint:Number(chapter.value),variant:activeVariant()});
  $('title').textContent=current().phase.title;document.title=current().phase.title;
  $('log').replaceChildren();$('result').hidden=true;delete $('result').dataset.result;
  $('brief').textContent=modeRun==='teach'?(current().phase.brief||''):'';
  renderer?.reset();if(run){engine.start();refreshLesson(true);focus();}paint(true);
 }
 function refreshLesson(force=false){
  const d=current();if(!d||modeRun!=='teach'||d.state!=='running'){if(modeRun!=='teach'||d?.state==='done')lesson=null;return;}
  if(!force&&lastLessonIndex===d.index&&d.t-lastLessonTime<.05-1e-6)return;
  lastLessonIndex=d.index;lastLessonTime=d.t;
  const next=lessonFor(d);lesson=next;
  if(next?.pause!==false&&next&& !seen.has(next.key??d.index)){
   seen.add(next.key??d.index);coachPaused=true;engine.pause();resetInput();
  }
 }
 function resume(){if(!lessonCanResume($('lessonCard'))||current()?.state!=='paused')return;coachPaused=false;resetInput();engine.resume();focus();paint(true);}
 function togglePause(){const s=current()?.state;if(s==='paused'){resume();return}if(s==='running'){coachPaused=false;engine.pause();resetInput();paint(true)}}
 function start(){initialize(true,seedField.value.trim()||'1');}
 function fire(){
  if(engine?.action()){const d=current();$('result').hidden=false;$('result').textContent=L.used+(modeRun==='challenge'&&hideChallengeAction?L.skill:d.step.action.label);delete $('result').dataset.result;paint(true);}
 }
 function logResult(r,d){
  const li=(text,cls)=>{const item=document.createElement('li');item.textContent=text;if(cls)item.className=cls;$('log').prepend(item);while($('log').childElementCount>80)$('log').lastElementChild.remove();};
  const result=$('result');result.hidden=false;
  const nativeOnly=hideChallengeDetails&&modeRun==='challenge',name=nativeOnly?L.judgment+' '+(r.index+1):r.name;
  if(r.result.length){result.dataset.result='fail';result.textContent=r.involved.length?L.failure:L.teamFailure;li(name+'：'+(nativeOnly?L.failure:[...new Set((r.involved.length?r.involved:r.result).map(f=>f.msg))].join('、'))+'（'+(r.involved.length?L.you:L.team)+'）');}
  else{result.dataset.result='pass';result.textContent=name+'：'+L.passed;}
  const feedbackGuidance=nativeOnly&&showPostHitGuidance?r.guidance.filter(g=>g.msg.includes(L.strategyOrderTag)):r.guidance;
  if((!nativeOnly||showPostHitGuidance)&&feedbackGuidance.length){const mine=feedbackGuidance.filter(g=>g.who===d.hero);li(r.name+'：'+L.advice+[...new Set((mine.length?mine:feedbackGuidance).map(g=>g.msg))].join('、')+'（'+(mine.length?L.you:L.team)+'）','strategy-advice');
   if(!r.result.length){result.dataset.result='warn';result.textContent=r.name+'：'+L.warn;}}
  if(d.state==='done'){
   result.dataset.result=d.fails?'fail':d.deviations?'warn':'pass';
   result.textContent=d.fails?L.errors+' '+d.fails+' · '+L.yourErrors+' '+d.mistakes:L.complete;
   if(d.deviations)result.textContent+=' · '+L.deviations+' '+d.deviations+' · '+L.yourErrors+' '+d.myDeviations;
  }
 }
 watchLinaOutcome(()=>$('result'),()=>{const result=$('result');return modeRun!=='teach'||broken||result.hidden?null:result.dataset.result==='fail'?'fail':result.dataset.result==='pass'?'pass':null;});
 function syncUI(d){
  const running=d.state==='running',active=running||d.state==='paused';
  // Changing role, checkpoint, seed or mode intentionally returns to Ready.
  role.disabled=chapter.disabled=mode.disabled=seedField.disabled=variant.disabled=false;
  $('start').disabled=active;$('retry').disabled=d.state==='ready';$('pause').disabled=!active;
  $('status').textContent=L[d.state]??d.state;$('clock').textContent=d.state==='ready'?'0.0 / '+d.step.sec.toFixed(1)+' '+L.seconds:Math.min(d.t,d.step.sec).toFixed(1)+' / '+d.step.sec.toFixed(1)+' '+L.seconds;
  const actionTiming=modeRun==='challenge'&&challengeActionClock(d);
  $('clock').hidden=$('progress').hidden=hideChallengeClock&&modeRun==='challenge'&&!actionTiming;
  if(actionTiming){$('clock').textContent=L.practiceTime+$('clock').textContent;$('progress').setAttribute('aria-label',L.practiceTime);}
  else $('progress').setAttribute('aria-label',L.mechanic);$('progress').value=Math.min(1,d.t/d.step.sec);$('mechanic').textContent=modeRun==='teach'?d.step.name:(challengeName?challengeName(d,L):d.step.nameLive??d.step.name);
  $('cue').textContent=d.state==='ready'?L.readyCue:(modeRun==='teach'?[d.step.cue,d.step.slideDistance&&(!d.step.slideRoles||d.step.slideRoles.includes(d.hero))?L.ice:null].filter(Boolean).join(' · '):(challengeCue?.(d)||L.liveCue));
  const a=d.step.action,enabled=a?.roles?.includes(d.hero),neutral=alwaysChallengeAction&&modeRun==='challenge';
  $('action').hidden=!(enabled||neutral);$('action').disabled=!running||(Number.isFinite(d.mem.action[d.hero])||d.mem.action[d.hero]===true);if(enabled||neutral)$('action').textContent='Q '+(neutral||modeRun==='challenge'&&hideChallengeAction?L.skill:a.label||L.skill);
  $('facing').textContent=L.facing+'：'+directions[((Math.round((d.mem.facing[d.hero]??0)/(Math.PI/4))%8)+8)%8];
  root.querySelectorAll('[data-face]').forEach(b=>b.disabled=!running);
  const values=engine.status(modeRun==='teach').map((v,i)=>modeRun==='teach'&&d.step.teachStatus?.[roles[i]]?[v==='—'?'':v,d.step.teachStatus[roles[i]]].filter(Boolean).join(' · '):v);
  if(modeRun==='challenge'&&challengeStatus)for(let i=0;i<values.length;i++)values[i]=challengeStatus(values[i],d,roles[i]);
  const sig=JSON.stringify([d.hero,...values]);
  if(sig!==partySig){partySig=sig;$('partyStatus').replaceChildren(...roles.map((k,i)=>{const chip=document.createElement('span');chip.className=k===d.hero?'me':'';const b=document.createElement('b');b.textContent=k+(k===d.hero?' · '+L.you:'');chip.append(b,document.createTextNode(' '+String(values[i])));return chip;}));}
  $('viewLabel').textContent=webgl?(renderer.overhead?L.top:L.view3d):L.view2d;$('top').disabled=$('zoomIn').disabled=$('zoomOut').disabled=$('reset').disabled=!webgl;
  $('readyOverlay').hidden=d.state!=='ready';const lessonWasHidden=$('lessonCard').hidden;$('lessonCard').hidden=!(coachPaused&&d.state==='paused'&&lesson);
  if(!$('lessonCard').hidden){$('lessonTitle').textContent=friendlyInstruction(lesson.title);const body=[lesson.body,lesson.why].filter(Boolean).join('\n');$('coachText').textContent=friendlyInstruction(body);if(lessonWasHidden)showLinaLesson($('lessonCard'),lesson.key??lesson.id);}
  Object.assign(document.documentElement.dataset,{running:String(running),elapsed:d.elapsed.toFixed(3),phase:d.phase.id,variant:activeVariant(),step:String(d.index),x:d.pos[d.hero][0].toFixed(3),y:d.pos[d.hero][1].toFixed(3)});
 }
 function paint(force=false){
  if(!engine||!renderer)return;
  const now=performance.now();if(!force&&now-lastDraw<1000/60)return;lastDraw=now;
  const d=current();
  // Paused and ready scenes are static. Avoid burning GPU time while reading
  // or waiting; camera/layout/theme changes still repaint immediately.
  const sig=JSON.stringify([d.state,d.index,d.t,renderer.overhead,renderer.orbit,renderer.pitch,renderer.distance,mount.clientWidth,mount.clientHeight,document.documentElement.dataset.theme,target,lesson?.key]);
  if(!force&&d.state!=='running'&&sig===idleSignature)return;
  idleSignature=sig;
  renderer.render(frameAdapter({...d,hints:modeRun==='teach',lesson:modeRun==='teach'?lesson:null,target}));syncUI(d);
 }
 function movement(){
  if(pointer?.kind==='touch')return renderer.movement(pointer.x,pointer.y);
  const v=[0,0];for(const k of new Set([...keys,...touchKeys.values()])){v[0]+=moveKeys[k][0];v[1]+=moveKeys[k][1];}
  if(v[0]||v[1])return renderer.movement(Math.sign(v[0]),Math.sign(v[1]));
  if(target){const p=current().pos[current().hero],dx=target[0]-p[0],dy=target[1]-p[1],n=Math.hypot(dx,dy);if(n<1e-4){target=null;return [0,0];}const speed=Math.min(1,n/(6.4*DT));return [dx/n*speed,dy/n*speed];}
  return [0,0];
 }
 function frame(now){
  try{
   if(engine&&!broken&&current().state==='running'){
    if(prev!==null)acc+=Math.min(.05,Math.max(0,(now-prev)/1000));prev=now;
    while(acc>=DT&&current().state==='running'){
     refreshLesson();if(current().state!=='running')break;
     const r=engine.tick(movement(),orbit?.isHeld()?renderer.facing():null);acc-=DT;
     if(r){const d=current();logResult(r,d);if(d.state==='done'){resetInput();lesson=null;break;}refreshLesson(true);}
    }
   }else{prev=now;acc=0;}
   paint();
  }catch(err){if(!broken){broken=true;console.error(err);engine?.pause();coachPaused=false;resetInput();$('result').hidden=false;$('result').textContent=L.error;$('result').dataset.result='fail';$('lessonCard').hidden=true;}}
  requestAnimationFrame(frame);
 }
 function destination(e){
  if(current()?.state!=='running')return;
  const p=renderer.point(e);if(!p||p.some(x=>!Number.isFinite(x)))return;
  // Do not silently clamp to safe arena: walking outside must be judged by canonical motion.
  target=p;keys.clear();touchKeys.clear();
 }
 function bindArena(c){
  c.addEventListener('pointerdown',e=>{if(e.button!==0||orbit?.isHeld()||pointer)return;focus();pointer={id:e.pointerId,kind:e.pointerType==='mouse'?'left':'touch',startX:e.clientX,startY:e.clientY,lastX:e.clientX,lastY:e.clientY,x:0,y:0,drag:false};if(pointer.kind==='touch'){target=null;keys.clear();touchKeys.clear();}try{c.setPointerCapture(e.pointerId)}catch{}e.preventDefault();});
  c.addEventListener('pointermove',e=>{if(pointer?.id!==e.pointerId)return;const dx=e.clientX-pointer.lastX,dy=e.clientY-pointer.lastY;pointer.lastX=e.clientX;pointer.lastY=e.clientY;const ox=e.clientX-pointer.startX,oy=e.clientY-pointer.startY;if(pointer.kind==='touch'){if(current()?.state==='running'){pointer.x=clamp(ox/35,-1,1);pointer.y=clamp(oy/35,-1,1);}if(Math.hypot(ox,oy)>5)pointer.drag=true;}else if(webgl&&(pointer.drag||Math.hypot(ox,oy)>5)){pointer.drag=true;renderer.drag(dx,dy);}e.preventDefault();});
  c.addEventListener('pointerup',e=>{if(pointer?.id!==e.pointerId)return;if(!pointer.drag)destination(e);pointer=null;});
  for(const event of ['pointercancel','lostpointercapture'])c.addEventListener(event,e=>{if(pointer?.id===e.pointerId)pointer=null;});
  if(webgl){orbit=bindRightOrbit(c,{focus,drag:(dx,dy)=>{renderer.drag(dx,dy);engine?.face(renderer.facing());},onStart:()=>{pointer=null;target=null;engine?.face(renderer.facing());}});c.addEventListener('wheel',e=>{e.preventDefault();renderer.zoom(Math.sign(e.deltaY)*2.5);},{passive:false});
   c.addEventListener('webglcontextlost',e=>{e.preventDefault();resetInput();setRenderer(false);paint(true);},{once:true});
  }
 }
 addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('input,select'))return;
  const k=e.code;
  if(k==='KeyR'&&!e.repeat){e.preventDefault();initialize(true,loadedSeed);return;}
  if(k==='KeyV'&&!e.repeat){e.preventDefault();if(webgl){renderer.overhead=!renderer.overhead;paint(true);}return;}
  if((k==='Space'||k==='KeyP')&&!e.repeat){e.preventDefault();if(current()?.state==='ready')start();else togglePause();return;}
  if(k==='Escape'){clearMotion();return;}
  if(e.target.closest?.('button')&&k==='Space')return;
  if(current()?.state!=='running')return;
  if(moveKeys[k]){e.preventDefault();target=null;keys.add(k);}
  if(k==='KeyQ'&&!e.repeat){e.preventDefault();fire();}
  if(k in faceKeys){e.preventDefault();engine.face(faceKeys[k]);paint(true);}
 });
 addEventListener('keyup',e=>{if(keys.delete(e.code))e.preventDefault();});
 const onBlur=()=>{resetInput();if(current()?.state==='running'){engine.pause();coachPaused=false;paint(true);}};
 addEventListener('blur',onBlur);document.addEventListener('visibilitychange',()=>{if(document.hidden)onBlur();});
 for(const b of root.querySelectorAll('[data-move]')){b.addEventListener('pointerdown',e=>{if(current()?.state!=='running')return;try{b.setPointerCapture(e.pointerId)}catch{}target=null;touchKeys.set(e.pointerId,b.dataset.move);e.preventDefault();});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,e=>touchKeys.delete(e.pointerId));}
 $('start').onclick=$('overlayStart').onclick=start;$('retry').onclick=()=>initialize(true,loadedSeed);$('new').onclick=()=>initialize(true,randomSeed());$('continue').onclick=resume;$('pause').onclick=togglePause;
 $('action').onclick=()=>{fire();focus();};variant.onchange=role.onchange=chapter.onchange=mode.onchange=()=>initialize(false,loadedSeed);seedField.onchange=()=>initialize(false,seedField.value.trim()||'1');
 $('top').onclick=()=>{if(webgl)renderer.overhead=!renderer.overhead;focus();paint(true);};$('zoomIn').onclick=()=>{renderer.zoom(-4);focus();};$('zoomOut').onclick=()=>{renderer.zoom(4);focus();};$('reset').onclick=()=>{renderer.reset();focus();paint(true);};
 bindTouchFullscreenPlay({active:()=>$('readyOverlay').hidden,watch:$('readyOverlay'),attributes:['hidden']});
 const layout=bindCenteredFullscreen({layout:root.querySelector('main'),board:$('arenaBox'),topControls:root.querySelector('.controls'),extras:[...root.querySelectorAll('.arena-col > .camera,.arena-col > .touch,.arena-col > small')],onChange:full=>{$('fullscreen').textContent=full?L.closeFull:L.full;renderer?.fit();paint(true)}});
 const resize=layout.schedule;
 $('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(layout.full()&&parent!==window)await parent.document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}resize();focus()};
 new MutationObserver(()=>paint(true)).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 setRenderer(true);setChapters(seedField.value,q.get('checkpoint')??0);initialize(false,seedField.value);resize();requestAnimationFrame(frame);
 Object.defineProperty(window,'__REALTIME_3D__',{value:Object.freeze({snapshot:()=>{const d=current();if(!d)return null;const {phase,step,...plain}=d;return structuredClone({...plain,phase:phase.id,stepName:step.name,variant:activeVariant(),seed:loadedSeed,mode:modeRun,paused:d.state==='paused',lesson:modeRun==='teach'?lesson:null,target,view:{...renderer.snapshot(),mouseOrbit:orbit?.snapshot()??null,webgl}});},project:(x,y)=>renderer.project(x,y)}),writable:false,configurable:false});
}

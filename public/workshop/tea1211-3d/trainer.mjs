import {bindTouchFullscreenPlay} from '../shared/touch-fullscreen-play.mjs';
import { Arena3D } from './scene.mjs';
import {bindRightOrbit} from '../shared/right-orbit.mjs';
import { makeGame, step, note, END_T, TELE, hitT, cueFor } from './rules.mjs';

const $=id=>document.getElementById(id);
const controls=['role','pattern','mode','speed','start','retry','theme','full','begin','view','zoomOut','zoomIn','resetCamera','arm','sprint','again'];
const params=new URLSearchParams(location.search), TEST=params.get('test')==='1';
const focusArena=()=>$('canvasWrap').focus({preventScroll:true});
const localKey='tea1211-3d-theme';
// The early head script has already synchronized the current portal theme.
let theme=document.documentElement.dataset.theme==='light'?'light':'dark';
function applyTheme(value){theme=value==='light'?'light':'dark';document.documentElement.dataset.theme=theme;$('theme').textContent=theme==='light'?'深色':'淺色';arena?.setTheme(theme)}
let arena;
try{arena=new Arena3D($('arena'))}
catch(error){
  const msg=document.createElement('div');msg.className='error-view';
  const heading=document.createElement('b');heading.textContent='無法初始化 WebGL 2';
  const p=document.createElement('p');p.textContent='請使用支援 WebGL 2 的瀏覽器並開啟硬體加速，或改用攻略站中的 2D 模擬器。';
  msg.append(heading,p);$('canvasWrap').append(msg);for(const id of controls)$(id).disabled=true;
  console.warn('1211 3D renderer unavailable',error);
}
applyTheme(theme);
if(arena){
  let g,role=1,pattern=2,mode='practice',running=false,started=false,acc=0,last=performance.now(),lastHud=0;
  let rightFacePending=null;
  const keys=new Set(), getMe=()=>g.actors.find(a=>a.human);
  const selectNumber=(id,max)=>Number($(id).value)||1+Math.floor(Math.random()*max);
  const speed=()=>Number($('speed').value)||1;
  const demo=()=>mode==='demo';
  const practice=()=>mode==='practice';
  const setModeLabel=()=>({practice:'練習',challenge:'挑戰',demo:'示範'}[mode]);
  const clearKeys=()=>{keys.clear();document.querySelectorAll('.held').forEach(b=>b.classList.remove('held'))};
  function reset(same=false){
    running=false;started=false;acc=0;rightFacePending=null;clearKeys();mode=$('mode').value;
    if(!same||!g){role=selectNumber('role',8);pattern=selectNumber('pattern',4)}
    g=makeGame(pattern,role,mode!=='challenge');
    $('splash').hidden=false; $('state').textContent='準備中';$('resultCard').hidden=true;
    $('begin').textContent=demo()?'開始示範':'開始練習';$('start').textContent='開始';
    updateHud();arena.update(g,practice(),demo());
  }
  function toggleRun(){
    if(g.over) reset(true);
    running=!running;started=true;acc=0;rightFacePending=null;clearKeys();
    $('splash').hidden=true;$('state').textContent=running?'演算中':'已暫停';
    $('start').textContent=running?'暫停':'繼續';
    focusArena();updateHud();
  }
  function useSkill(key){
    if(g.over||demo())return false;const a=getMe();
    if(key==='q'&&a.armCd<=g.t){a.armUntil=g.t+6;a.armCd=g.t+60;note(g,'你開啟了防擊退（6秒）',false);updateHud();return true}
    if(key==='e'&&a.sprintCd<=g.t){a.sprintUntil=g.t+10;a.sprintCd=g.t+30;note(g,'你開啟了疾跑（10秒）',false);updateHud();return true}
    return false;
  }
  function turnView(){
    arena.overhead=!arena.overhead;rightFacePending=null;
    $('view').textContent=arena.overhead?'V 第三人稱':'V 戰術俯視';
    focusArena();updateHud();
  }
  function updateHud(){
    const a=getMe(),t=g.t;const nb=g.booms.find(b=>!b.done),nl=g.lcs.find(l=>!l.doneD);
    $('dice').textContent=String(role);$('modeBadge').textContent=setModeLabel();$('patternLabel').textContent='首炸：模式 '+pattern;
    $('roleType').textContent=role%2?'奇數・外側扇形':'偶數・面向追擊者';
    $('time').textContent=t.toFixed(1);$('faults').textContent='失誤 '+a.mistakes.length+(a.dead?'・陣亡':'');$('progress').style.width=(Math.min(t/END_T,1)*100)+'%';
    $('boomText').textContent=nb?(t<nb.det-TELE?'第 '+nb.idx+' 次爆炸・等待預兆':'第 '+nb.idx+' 次'+(nb.centers.length===1?'（中央）':'')+'爆炸・'+Math.max(0,nb.det-t).toFixed(1)+' 秒'):'10 次爆炸已結束';
    $('hitText').textContent=nl?(!nl.doneC?'扇形斬 → '+nl.odd+' 號（'+Math.max(0,nl.cleave-t).toFixed(1)+' 秒）':'突進 → '+nl.even+' 號（'+Math.max(0,nl.dash-t).toFixed(1)+' 秒）'):'8 次追擊判定已結束';
    $('sceneHint').textContent=t<3.2?'全員中央集合':t<5?(practice()?'看首炸：北側／正東西取東側':'觀察首炸'):g.over?'演算結束':'';
    let cue=practice()?cueFor(role,t):demo()?'示範模式：AI 按 1211 路線完成全程。':'挑戰模式：依場地預兆自行判斷走位。';
    if(practice()&&t>=hitT(role)-1.5&&t<=hitT(role)+.05&&!g.over){
      const s=Math.max(0,hitT(role)-t).toFixed(1), armed=a.armUntil>t;
      cue=role%2?'⚠ 扇形斬 '+s+' 秒後命中你：面向場外'+(armed?'，防擊退已開 ✓':'，並立刻按 Q 防擊退！'):'⚠ 突進 '+s+' 秒後：面向追擊者'+(armed?'，防擊退已開 ✓':'；保險可按 Q 防擊退');
    }
    $('cue').textContent=cue;
    const fmt=(until,cd)=>demo()?'自動':until>t?'生效 '+(until-t).toFixed(1)+' 秒':cd>t?'冷卻 '+Math.ceil(cd-t)+' 秒':'就緒';
    $('armTime').textContent=fmt(a.armUntil,a.armCd);$('sprintTime').textContent=fmt(a.sprintUntil,a.sprintCd);
    $('arm').classList.toggle('active',a.armUntil>t&&!demo());$('sprint').classList.toggle('active',a.sprintUntil>t&&!demo());
    $('arm').disabled=demo()||a.armCd>t||g.over;$('sprint').disabled=demo()||a.sprintCd>t||g.over;
    $('vuln').hidden=!(a.vulnUntil>t&&!a.dead);
    $('cameraHeading').textContent=arena.cameraHeading();
    $('log').replaceChildren(...(g.log.length?g.log.slice(0,8).map(l=>{const li=document.createElement('li');li.textContent=l.t.toFixed(1)+'s '+l.text;li.className=l.bad?'bad':'';return li}):[Object.assign(document.createElement('li'),{textContent:'開始後記錄即時判定。'})]));
    if(g.over){running=false;$('state').textContent=demo()?'示範完成':'演算結束';$('start').textContent='再跑一次';$('resultCard').hidden=false;$('resultCard').classList.toggle('pass',g.result.startsWith('成功'));$('resultCard').classList.toggle('fail',!g.result.startsWith('成功'));$('result').textContent=(demo()?'示範完成・':'')+g.result;clearKeys()}
  }
  function controlsInput(){
    const has=(...args)=>args.some(k=>keys.has(k));let mx=(has('KeyD','ArrowRight')?1:0)-(has('KeyA','ArrowLeft')?1:0),my=(has('KeyW','ArrowUp')?1:0)-(has('KeyS','ArrowDown')?1:0);
    if(!$('worldMove').checked) ({mx,my}=arena.direction(mx,my));
    const turn=(has('KeyL')?2.6:0)-(has('KeyJ')?2.6:0);
    const face=!demo()&&!arena.overhead?(mouseOrbit.isHeld()?cameraForwardFace():rightFacePending):null;
    return {mx,my,turn,face,demo:demo()};
  }
  // Fixed 120Hz simulation from the reviewed prototype. Camera frame rate is independent.
  const STEP=1/120;
  function tick(now){
    const elapsed=Math.max(0,Math.min(.10,(now-last)/1000));last=now;
    if(running&&!g.over){
      acc+=elapsed*speed();const input=controlsInput();
      let stepped=false;while(acc>=STEP&&!g.over){step(g,STEP,input);acc-=STEP;stepped=true}if(stepped)rightFacePending=null;
      if(g.over)updateHud();
    }
    arena.update(g,practice(),demo());
    if(now-lastHud>=100){lastHud=now;updateHud()}
    requestAnimationFrame(tick);
  }
  const handled=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyJ','KeyL','KeyQ','KeyE','KeyV','KeyR','Space','Enter','Escape']);
  window.addEventListener('keydown',e=>{
    if(!handled.has(e.code)||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.target instanceof HTMLElement&&e.target.matches('select,input,button,textarea')&&e.target!==$('canvasWrap'))return;
    e.preventDefault();keys.add(e.code);if(e.repeat)return;
    if(e.code==='KeyQ')useSkill('q');if(e.code==='KeyE')useSkill('e');if(e.code==='KeyV')turnView();
    if(e.code==='Space'||e.code==='Enter')toggleRun();
    if(e.code==='KeyR'){reset(true);focusArena()}
    if(e.code==='Escape'&&running){toggleRun()}
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',clearKeys);
  document.addEventListener('visibilitychange',()=>{clearKeys();if(document.hidden&&running){running=false;$('state').textContent='已暫停';$('start').textContent='繼續';acc=0}});
  for(const id of ['role','pattern','mode'])$(id).addEventListener('change',()=>reset(false));
  $('start').addEventListener('click',toggleRun);$('begin').addEventListener('click',toggleRun);
  for(const id of ['retry','again'])$(id).addEventListener('click',()=>{reset(true);focusArena()});
  $('arm').addEventListener('click',()=>{useSkill('q');focusArena()});$('sprint').addEventListener('click',()=>{useSkill('e');focusArena()});
  $('view').addEventListener('click',turnView);$('zoomOut').addEventListener('click',()=>{arena.zoom(3);focusArena()});$('zoomIn').addEventListener('click',()=>{arena.zoom(-3);focusArena()});
  $('resetCamera').addEventListener('click',()=>{arena.resetCamera();$('view').textContent='V 戰術俯視';focusArena()});
  $('theme').addEventListener('click',()=>{applyTheme(theme==='light'?'dark':'light');try{localStorage.setItem(localKey,theme)}catch{}});
  // Watch the resolved theme, including same-origin parent changes without storage.
  const themeObserver=new MutationObserver(()=>{const t=document.documentElement.dataset.theme;if(t!==theme&&(t==='light'||t==='dark'))applyTheme(t);});
  themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  $('full').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{ /* parent frame may disallow; existing view remains usable */ }});
  const pan={id:null,x:0,y:0};const cv=arena.renderer.domElement;
  const cameraForwardFace=()=>Math.atan2(-Math.sin(arena.orbit),Math.cos(arena.orbit));
  const requestCameraFace=()=>{if(running&&!g.over&&!demo()&&!arena.overhead)rightFacePending=cameraForwardFace()};
  const mouseOrbit=bindRightOrbit(cv,{drag:(dx,dy)=>{arena.drag(dx,dy);requestCameraFace()},focus:focusArena,onStart:()=>{pan.id=null;requestCameraFace()}});
  cv.addEventListener('pointerdown',e=>{focusArena();if((e.pointerType==='touch'||e.button===0||e.button===1)&&!mouseOrbit.isHeld()){if(e.pointerType==='touch')e.preventDefault();pan.id=e.pointerId;pan.x=e.clientX;pan.y=e.clientY;cv.setPointerCapture(e.pointerId)}})
  cv.addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault()});
  cv.addEventListener('pointermove',e=>{if(e.pointerId!==pan.id||mouseOrbit.isHeld())return;arena.drag(e.clientX-pan.x,e.clientY-pan.y);pan.x=e.clientX;pan.y=e.clientY});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(event,e=>{if(e.pointerId===pan.id)pan.id=null});
  cv.addEventListener('wheel',e=>{e.preventDefault();arena.zoom(Math.sign(e.deltaY)*2)}, {passive:false});
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();mouseOrbit.release();running=false;clearKeys();$('state').textContent='WebGL 已中斷';$('cue').textContent='WebGL context 已遺失，請重新載入頁面。';});
  const touch=$('touchToggle');touch.checked=matchMedia('(pointer: coarse)').matches;
  function showTouch(){document.querySelector('.touch-panel').classList.toggle('show',touch.checked)}touch.addEventListener('change',showTouch);showTouch();
  for(const b of document.querySelectorAll('[data-hold]')){
    const k=b.dataset.hold;
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(k);b.classList.add('held')});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>{keys.delete(k);b.classList.remove('held')});
  }
  for(const b of document.querySelectorAll('[data-skill]')) b.addEventListener('click',()=>useSkill(b.dataset.skill));
  $('role').value='0';$('pattern').value='0';
  reset(false);
  bindTouchFullscreenPlay({active:()=>$('splash').hidden,watch:$('splash'),attributes:['hidden'],landscapeOnly:true});
  // Browser smoke tests may inspect a read-only snapshot without touching runtime state.
  if(TEST)window.__tea1211={snapshot:()=>({t:g.t,pattern:g.pattern,mode,role,running,started,over:g.over,result:g.result,actors:g.actors.map(a=>({n:a.n,x:a.x,y:a.y,face:a.face,mistakes:[...a.mistakes],armUntil:a.armUntil,armCd:a.armCd,sprintUntil:a.sprintUntil,sprintCd:a.sprintCd,dead:a.dead})),booms:g.booms.filter(b=>b.done).length,cones:g.lcs.filter(l=>l.doneC).length,dashes:g.lcs.filter(l=>l.doneD).length,view:arena.overhead?'overhead':'third-person',orbit:arena.orbit,mouseOrbit:mouseOrbit.snapshot(),camera:arena.perspective.position.toArray(),renderCalls:arena.renderer.info.render.calls,triangles:arena.renderer.info.render.triangles})};
  requestAnimationFrame(tick);
}

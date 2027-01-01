import {bindTouchFullscreenPlay} from '../shared/touch-fullscreen-play.mjs';
import {mountLinaMentor,showLinaLesson,resetLinaLesson,lessonCanResume,watchLinaOutcome} from '../shared/lina-mentor.mjs';
import {teaP3VoiceContext} from '../shared/lina-lesson-pages.mjs';
import {friendlyInstruction} from '../shared/lina-mentor-tone.mjs';
import {makeGame,tick,skill,duration,target,labels,roles,dist,lcFacing} from '../../sims/tea/p3-inception/engine.mjs';
import {Arena3D,drawFallback} from './arena.mjs';
import {createCoach} from './coach.mjs';
import {bindRightOrbit} from '../shared/right-orbit.mjs';
const $=id=>document.getElementById(id),board=$('board'),fallback=$('fallback'),coach=createCoach();
mountLinaMentor($('coach'));
const options=(el,rows)=>el.replaceChildren(...rows.map(([value,text])=>Object.assign(document.createElement('option'),{value,textContent:text})));
options($('phase'),[['full',labels.full],...['stasis','inception','wormhole','finish'].map(x=>[x,labels[x]])]);options($('role'),roles.map((r,i)=>[i,r]));options($('number'),[['auto','隨機'],...roles.map((_,i)=>[i+1,(i+1)+' 號'])]);
const search=new URLSearchParams(location.search);const random=()=>crypto.getRandomValues(new Uint32Array(1))[0];const seedValue=()=>Math.max(0,Math.min(4294967295,Math.floor(Number($('seed').value)||0)))>>>0;
$('seed').value=search.get('seed')!==null?Math.max(0,Math.min(4294967295,Number(search.get('seed'))||0)):random();for(const [id,vals] of [['phase',['full','stasis','inception','wormhole','finish']],['mode',['challenge','teaching','demo']],['role',roles.map((_,i)=>String(i))],['number',['auto',...roles.map((_,i)=>String(i+1))]]])if(vals.includes(search.get(id)))$(id).value=search.get(id);
function mix(v){v=Math.imul(v^(v>>>16),0x21f0aaad);v=Math.imul(v^(v>>>15),0x735a2d97);return (v^(v>>>15))>>>0}
let g,arena=null,playing=false,lesson=null,keys=new Set(),point=null,last=0,acc=0,active=null,mouseOrbit=null,screen=null,frameCount=0,renderStamp=-1,lastDraw=-1;
function cfg(){const seed=seedValue();return {phase:$('phase').value,role:Number($('role').value),number:$('number').value==='auto'?mix(seed^0x3f31)%8+1:Number($('number').value),pattern:mix(seed^0xf31a)%8,seed:seed%40320,mode:$('mode').value==='teaching'?'guided':$('mode').value}}
function clear(){keys.clear();point=null;acc=0;active=null;}
function reset(start=false){g=makeGame(cfg());playing=start;lesson=null;coach.reset();clear();mouseOrbit?.release();$('ready').hidden=start;$('coach').hidden=true;resetLinaLesson($('coach'));$('result').hidden=true;if(arena)arena.reset();$('seed').value=seedValue();$('clock').textContent='';render(true);if(start)screen?.focus({preventScroll:true});}
function start(){reset(true)}function resume(){if(!lesson||!lessonCanResume($('coach')))return;lesson=null;clear();$('coach').hidden=true;screen.focus({preventScroll:true})}
function paused(){return !!lesson}function allowed(){return playing&&!paused()&&!g.done}
function use(k){if(allowed()){skill(g,k);render(true)}}
for(const id of ['phase','role','mode','number','seed'])$(id).addEventListener('change',()=>reset());$('reroll').onclick=()=>{$('seed').value=random();reset()};$('start').onclick=start;$('retry').onclick=start;$('restart').onclick=start;$('continue').onclick=resume;$('arm').onclick=()=>use('arm');$('sprint').onclick=()=>use('sprint');$('lb').onclick=()=>use('lb');$('turnLeft').onclick=()=>use('left');$('turnRight').onclick=()=>use('right');
function toggle(){if(arena){arena.overhead=!arena.overhead;render(true)}}$('toggleView').onclick=()=>{toggle();screen.focus({preventScroll:true})};$('zoomOut').onclick=()=>arena?.zoom(3);$('zoomIn').onclick=()=>arena?.zoom(-3);$('orbitLeft').onclick=()=>arena?.drag(34,0);$('orbitRight').onclick=()=>arena?.drag(-34,0);$('resetCam').onclick=()=>arena?.reset();
// The inner fullscreen control can be below the board on short windows.
// Remember its own entry scroll (not the portal toolbar's scroll).
let ownFullScroll=null,ownFullAdjustment=0;
$('full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else{ownFullScroll=scrollY;await document.documentElement.requestFullscreen()}
    screen.focus({preventScroll:true});
  }catch{
    ownFullScroll=null;
    window.scrollTo({top:board.getBoundingClientRect().top+scrollY,behavior:'smooth'});
  }
};
// Match P2's bounded, centered two-column fullscreen group. The parent
// toolbar fullscreens the iframe shell, not necessarily this document.
const fullRoot=document.documentElement,fullMain=document.querySelector('main');
let fullParent=null,fullFrame=0;
try{if(window.parent!==window)fullParent=window.parent.document}catch{}
function setFullVar(name,value){if(fullRoot.style.getPropertyValue(name)!==value)fullRoot.style.setProperty(name,value)}
function fitFull(){
  fullFrame=0;
  let outer=false;
  try{outer=!!fullParent?.fullscreenElement?.contains(window.frameElement)}catch{}
  const full=outer||!!document.fullscreenElement;
  if(fullRoot.dataset.full!==String(full))fullRoot.dataset.full=String(full);
  if(full&&innerWidth>=880&&innerHeight>=520){
    const bodyStyle=getComputedStyle(document.body);
    const padding=(side)=>parseFloat(bodyStyle[side])||0;
    const gap=parseFloat(getComputedStyle(fullMain).columnGap)||16;
    const sidebar=Math.round(Math.min(600,Math.max(310,innerWidth*.28)));
    // Use the document's natural top, not viewport-relative top after a
    // player scrolls. Reserve every visible control row and the fallback note.
    const top=board.getBoundingClientRect().top+scrollY;
    const extra=[...document.querySelectorAll('.arena-col > .camera,.arena-col > .touch,.arena-col > small,#fallbackNote')]
      .filter(el=>getComputedStyle(el).display!=='none')
      .reduce((height,el)=>{const style=getComputedStyle(el);return height+el.getBoundingClientRect().height+(parseFloat(style.marginTop)||0)+(parseFloat(style.marginBottom)||0)},0);
    const width=innerWidth-padding('paddingLeft')-padding('paddingRight')-sidebar-gap;
    const height=innerHeight-top-extra-padding('paddingBottom')-8;
    const size=Math.floor(Math.max(280,Math.min(width,height)));
    setFullVar('--board-side',size+'px');
    setFullVar('--sidebar-size',sidebar+'px');
  }else{
    fullRoot.style.removeProperty('--board-side');
    fullRoot.style.removeProperty('--sidebar-size');
  }
  $('full').textContent=document.fullscreenElement?'退出全螢幕':'全螢幕';
}
function scheduleFull(){if(!fullFrame)fullFrame=requestAnimationFrame(fitFull)}
function ownFullscreenChanged(){
  scheduleFull();
  // The portal toolbar is a parent fullscreen event, so do not move its frame.
  // On our own fullscreen entry wait for the grid and resize to settle, then
  // bring the actual arena into view once (the old scroll may put it offscreen).
  if(ownFullScroll===null)return;
  const token=++ownFullAdjustment,entered=!!document.fullscreenElement;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(token!==ownFullAdjustment||entered!==!!document.fullscreenElement)return;
    if(!entered){
      const previous=ownFullScroll;ownFullScroll=null;
      window.scrollTo({top:previous,behavior:'instant'});
      return;
    }
    const rect=board.getBoundingClientRect(),stacked=innerWidth<880||innerHeight<520;
    if(rect.bottom<=0||rect.top>=innerHeight||(stacked&&(rect.top<0||rect.bottom>innerHeight))){
      window.scrollTo({top:rect.top+scrollY,behavior:'instant'});
    }
  }));
}
const fullResize=new ResizeObserver(scheduleFull);
for(const el of [fullMain,document.querySelector('.controls'),document.querySelector('.stage-head'),board,...document.querySelectorAll('.arena-col > .camera,.arena-col > .touch,.arena-col > small,#fallbackNote')])if(el)fullResize.observe(el);
window.addEventListener('resize',scheduleFull);
document.addEventListener('fullscreenchange',ownFullscreenChanged);
fullParent?.addEventListener('fullscreenchange',scheduleFull);
window.addEventListener('pagehide',()=>{
  fullResize.disconnect();
  if(fullFrame)cancelAnimationFrame(fullFrame);
  window.removeEventListener('resize',scheduleFull);
  document.removeEventListener('fullscreenchange',ownFullscreenChanged);
  ownFullAdjustment++;
  fullParent?.removeEventListener('fullscreenchange',scheduleFull);
},{once:true});
// Theme lifecycle is bound synchronously in index.html, before WebGL boot.
const movement=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'];
window.addEventListener('keydown',e=>{if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;const k=e.key.toLowerCase();if(movement.includes(k)||['j','l'].includes(k)){e.preventDefault();if(allowed()){keys.add(k);if(movement.includes(k))point=null}return}if(e.repeat)return;if(k==='v'){e.preventDefault();toggle()}else if(k==='r'){e.preventDefault();start()}else if(k==='q'||k==='e'||k==='f'){e.preventDefault();use({q:'arm',e:'sprint',f:'lb'}[k])}else if((k===' '||k==='enter')&&e.target===screen){e.preventDefault();if(lesson)resume();else if(!playing)start()}});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
for(const b of document.querySelectorAll('[data-move]')){const k=b.dataset.move;b.addEventListener('pointerdown',e=>{e.preventDefault();if(allowed()){b.setPointerCapture(e.pointerId);keys.add(k);point=null}});for(const evt of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(evt,()=>keys.delete(k))}
function pointAt(e){if(!allowed())return;const r=screen.getBoundingClientRect(),p=arena?arena.point(e):[(e.clientX-r.left)*100/r.width,(e.clientY-r.top)*100/r.height];if(p&&p.every(Number.isFinite))point=p;}
function bindInput(){screen=arena?.canvas??fallback;screen.addEventListener('contextmenu',e=>e.preventDefault());if(arena)mouseOrbit=bindRightOrbit(screen,{drag:(dx,dy)=>arena.drag(dx,dy),focus:()=>screen.focus({preventScroll:true}),onStart:()=>{active=null;point=null},onEnd:()=>{active=null}});const margin=6;
 screen.addEventListener('pointerdown',e=>{if(active||mouseOrbit?.isHeld()||e.pointerType==='mouse'&&e.button!==0)return;screen.focus({preventScroll:true});const touch=e.pointerType!=='mouse';active={id:e.pointerId,touch,x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY,orbit:false};screen.setPointerCapture(e.pointerId);if(touch){e.preventDefault();pointAt(e)}});
 screen.addEventListener('pointermove',e=>{if(active?.id!==e.pointerId||mouseOrbit?.isHeld())return;if(active.touch||!arena){if(allowed())pointAt(e);return}if(e.buttons!==1){active=null;return}if(!active.orbit&&Math.hypot(e.clientX-active.ox,e.clientY-active.oy)>margin){active.orbit=true;active.x=active.ox;active.y=active.oy;}if(active.orbit){arena.drag(e.clientX-active.x,e.clientY-active.y);active.x=e.clientX;active.y=e.clientY;}});
 screen.addEventListener('pointerup',e=>{if(active?.id!==e.pointerId)return;const click=!active.touch&&!active.orbit&&e.button===0&&!mouseOrbit?.isHeld();active=null;if(click)pointAt(e)});for(const event of ['pointercancel','lostpointercapture'])screen.addEventListener(event,e=>{if(active?.id===e.pointerId)active=null});screen.addEventListener('wheel',e=>{if(arena){e.preventDefault();arena.zoom(Math.sign(e.deltaY)*2)}},{passive:false});
}
function marker(){return playing&&g.mode==='guided'?coach.marker(g):null}
function showLesson(h){lesson=h;clear();$('coachTitle').textContent=friendlyInstruction(h.title);const [x,y]=h.p,dir=(Math.abs(x-50)<6&&Math.abs(y-50)<6)?'中央':(y<44?'北':y>56?'南':'')+(x<44?'西':x>56?'東':'');$('coachText').textContent=friendlyInstruction(h.voiceContext?h.reason:h.reason+' '+('目標：')+(dir||'內圈')+' · '+('青色標記；V 可切換北向俯視。'));$('coach').hidden=false;showLinaLesson($('coach'),h.key??h.id,h.voiceContext??teaP3VoiceContext(g));render(true);}
function slowUI(){const a=g.actors[g.role],events=g.events.filter(e=>!e.done);$('mechanic').textContent=labels[g.current]+(g.locked?' · 時間停止（無法移動）':'');$('clock').textContent=`${g.t.toFixed(1)} / ${duration(g).toFixed(1)} s`;const dice=g.current==='wormhole'&&g.t<8.4;$('status').textContent=a.role+' · '+(dice?'準備中':a.status||'準備中');$('next').textContent=events[0]?events[0].name+' · '+Math.max(0,events[0].t-g.t).toFixed(1)+' s':'準備下一段';$('progress').value=g.t/duration(g);$('party').replaceChildren(...g.actors.map(a=>{const e=document.createElement('span');e.className=a.i===g.role?'me':'';e.textContent=a.role+(dice?'':' · '+(a.status||'—'))+(g.enumMarks?.includes(a)?' ③':'');return e}));$('events').replaceChildren(...events.slice(0,4).map(e=>Object.assign(document.createElement('li'),{textContent:Math.max(0,e.t-g.t).toFixed(1)+'s · '+e.name})));$('log').replaceChildren(...g.logs.slice(0,12).map(l=>Object.assign(document.createElement('li'),{textContent:l.t.toFixed(1)+'s '+l.text,className:l.bad?'bad':''})));$('arm').textContent='防擊退 Q · '+(a.armUntil>=g.total?(a.armUntil-g.total).toFixed(1)+'s':a.armCd>g.total?'CD '+Math.ceil(a.armCd-g.total)+'s':'就緒');$('sprint').textContent='疾跑 E · '+(a.sprintUntil>=g.total?(a.sprintUntil-g.total).toFixed(1)+'s':a.sprintCd>g.total?'CD '+Math.ceil(a.sprintCd-g.total)+'s':'就緒');$('lb').hidden=g.current!=='finish'||a.i>=2;$('lb').disabled=g.t<102.3||g.lbAt!==null;if(g.done){playing=false;lesson=null;$('coach').hidden=true;$('result').hidden=false;$('resultTitle').textContent=g.passed?(g.phase==='full'?'全程通過':'分段通過'):(g.phase==='full'?'全程未通過':'分段未通過');$('resultText').textContent=g.passed?(g.phase==='full'?'已完成四段時序判定。':labels[g.phase]+' · 已完成選定段落。'):(g.logs.find(l=>l.bad)?.text||'請查看判定紀錄。')}}
function render(force=false){if(!g)return;const m=marker();if(arena)arena.render(g,m);else drawFallback(fallback,g,m);const now=performance.now();if(force||now-renderStamp>100){renderStamp=now;slowUI();$('view').textContent=arena?(arena.overhead?'北向俯視':`${['北','西北','西','西南','南','東南','東','東北'][((Math.round(arena.orbit/(Math.PI/4))%8)+8)%8]}向視角`):'北向俯視・2D';$('toggleView').textContent=arena?.overhead?'V 第三人稱':'V 戰術俯視';}}
function frame(t){requestAnimationFrame(frame);if(!last)last=t;const dt=Math.min(.25,(t-last)/1000);last=t;if(allowed()){acc+=dt*Number($('speed').value||1);while(acc>=1/60&&allowed()){
  const x=+(keys.has('d')||keys.has('arrowright'))-+(keys.has('a')||keys.has('arrowleft')),y=+(keys.has('s')||keys.has('arrowdown'))-+(keys.has('w')||keys.has('arrowup'));const vector=arena?.movement(x,y)??[x,y],face=arena&&!arena.overhead&&mouseOrbit?.isHeld()?arena.facing():undefined;tick(g,1/60,{vector,point,face,turn:+keys.has('l')-+keys.has('j')});acc-=1/60;const h=coach.update(g);if(h)showLesson(h);}}
  frameCount++;if(t-lastDraw>=30){lastDraw=t;render()}}
g=makeGame(cfg());watchLinaOutcome(()=>$('status'),()=>g.mode!=='guided'||!playing&&!g.done?null:g.failed?'fail':g.done&&g.passed?'pass':null);try{if(search.get('renderer')==='2d')throw Error('fallback requested');arena=new Arena3D(board,g);arena.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();mouseOrbit?.release();playing=false;arena.resize.disconnect();arena.canvas.remove();arena=null;board.classList.remove('webgl');$('fallbackNote').hidden=false;for(const id of ['toggleView','zoomOut','zoomIn','orbitLeft','orbitRight','resetCam'])$(id).disabled=true;bindInput();reset(false)},{once:true})}catch(e){arena=null;document.getElementById('arena3d')?.remove();board.classList.remove('webgl');$('fallbackNote').hidden=false;for(const id of ['toggleView','zoomOut','zoomIn','orbitLeft','orbitRight','resetCam'])$(id).disabled=true}
bindInput();scheduleFull();reset();bindTouchFullscreenPlay({active:()=>$('ready').hidden,watch:$('ready'),attributes:['hidden']});requestAnimationFrame(frame);
window.__TEA_P3_3D__={snapshot:()=>({phase:g.current,config:{...cfg(),seed:seedValue()},role:g.role,t:g.t,total:g.total,playing,paused:paused(),done:g.done,passed:g.passed,failed:g.failed,locked:g.locked,bosses:g.bosses.map(b=>({p:[...b.p],face:b.face??null})),actors:g.actors.map(a=>({role:a.role,p:[...a.p],face:a.face,n:a.num,status:a.status,issues:[...a.issues],armCd:a.armCd,sprintCd:a.sprintCd})),logs:g.logs.map(l=>({...l})),lesson:lesson?{...lesson}:null,marker:marker(),camera:arena?.snapshot()??null,mouseOrbit:mouseOrbit?.snapshot()??null,frameCount}),project:p=>arena?arena.project(p):(()=>{const r=fallback.getBoundingClientRect();return [r.left+p[0]*r.width/100,r.top+p[1]*r.height/100]})()};

// Presentation and decision gating only. The host is responsible for freezing
// and resuming its authoritative simulation, and reporting actual outcomes.
import {mountLinaMentor,showLinaLesson,resetLinaLesson} from './lina-mentor.mjs';
import {mentorName,mentorOutcome,friendlyInstruction} from './lina-mentor-tone.mjs';
const asset=(name)=>new URL(name,import.meta.url).href;
const labels={mode:'模式',challenge:'挑戰（原版）',teach:'教學',resume:'繼續演練',lesson:'走位教學',pause:'時間已暫停'};
function installStyle(name){
 const href=asset(name);
 if(![...document.querySelectorAll('link[rel=stylesheet]')].some(x=>x.href===href)){
  const link=document.createElement('link');link.rel='stylesheet';link.href=href;document.head.append(link);
 }
}
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)?[...p]:null;
export function create2DCoach({arena,controls,onResume=()=>{},onMode=()=>{},result=()=>null,outcome=()=>null}={}){
 if(!(arena instanceof Element)||!(controls instanceof Element))throw Error('2D mentor requires explicit arena and controls');
 installStyle('./teaching-overlay.css');installStyle('./mentor-2d.css');
 const label=document.createElement('label'),select=document.createElement('select');
 label.className='mentor-2d-selector';select.className='mentor-2d-mode';select.id='mentor2d-mode';select.setAttribute('aria-label',labels.mode);
 select.add(new Option(labels.challenge,'challenge'));select.add(new Option(labels.teach,'teach'));select.value='challenge';
 label.append(document.createTextNode(labels.mode+' '),select);controls.append(label);
 // Overlay is sized from the *actual* game surface, not the surrounding
 // controls. Existing canvas/SVG layout stays unchanged in Challenge.
 const host=/^(CANVAS|SVG)$/i.test(arena.tagName)?arena.parentElement:arena;
 const card=document.createElement('section');card.id='mentor2d-card';card.className='mentor-2d-card';card.hidden=true;
 card.setAttribute('role','dialog');card.setAttribute('aria-label',labels.lesson);card.setAttribute('aria-modal','false');
 const badge=document.createElement('span');badge.className='mentor-2d-badge';badge.textContent=labels.pause;
 const title=document.createElement('strong');title.id='mentor2d-title';card.setAttribute('aria-labelledby',title.id);
 const copy=document.createElement('div');copy.className='mentor-2d-copy';copy.id='mentor2d-copy';card.setAttribute('aria-describedby',copy.id);
 const resume=document.createElement('button');resume.id='mentor2d-continue';resume.type='button';resume.textContent=labels.resume;
 card.append(badge,title,copy,resume);host.append(card);mountLinaMentor(card);
 let enabled=false,paused=false,seen=new Set(),target=null,outNode=null,lastValue=null,lastAnchor=null,previousPosition='',setPosition=false;
 function fit(){
  if(!paused)return;
  // The parent's padding/border is part of its containing block. Compensate
  // for normal CSS zoom and scroll with measured layout scale.
  const a=arena.getBoundingClientRect(),h=host.getBoundingClientRect();
  const sx=h.width/(host.offsetWidth||h.width||1)||1,sy=h.height/(host.offsetHeight||h.height||1)||1;
  card.style.left=((a.left-h.left)/sx-host.clientLeft+host.scrollLeft)+'px';
  card.style.top=((a.top-h.top)/sy-host.clientTop+host.scrollTop)+'px';
  card.style.width=(a.width/sx)+'px';card.style.height=(a.height/sy)+'px';
 }
 const resize=new ResizeObserver(fit);resize.observe(arena);resize.observe(host);
 addEventListener('resize',fit);host.addEventListener('scroll',fit,{passive:true});
 function show(lesson){
  if(getComputedStyle(host).position==='static'){previousPosition=host.style.position;host.style.position='relative';setPosition=true;}
  title.textContent=friendlyInstruction(String(lesson.title??labels.lesson));copy.textContent=friendlyInstruction(String(lesson.body??''));
  paused=true;card.hidden=false;fit();resume.focus({preventScroll:true});showLinaLesson(card,lesson.key,lesson.voiceContext);
 }
 function hide(){
  paused=false;card.hidden=true;
  if(setPosition){host.style.position=previousPosition;setPosition=false;}
 }
 function clearResult(){if(outNode)outNode.hidden=true;lastValue=null;}
 function reset(){hide();resetLinaLesson(card);seen=new Set();target=null;clearResult();}
 function setMode(){
  enabled=select.value==='teach';reset();document.documentElement.classList.toggle('mentor-2d-enabled',enabled);onMode(enabled);
 }
 select.addEventListener('change',setMode);
 resume.addEventListener('click',()=>{if(!paused)return;hide();onResume();});
 // Native button handles Space/Enter activation, but simulator-specific global
 // movement/pause shortcuts must not receive these keydowns while in the card.
 card.addEventListener('keydown',e=>e.stopPropagation());
 card.addEventListener('keyup',e=>e.stopPropagation());
 for(const name of ['pointerdown','pointerup','click'])card.addEventListener(name,e=>e.stopPropagation());
 function updateTarget(p){target=enabled?point(p):null;}
 function consider(lesson){
  if(!enabled||!lesson)return false;
  updateTarget(lesson.target);
  if(paused||lesson.key==null||seen.has(lesson.key))return false;
  seen.add(lesson.key);show(lesson);return true;
 }
 function drawTarget(ctx){
  if(!enabled||!target)return;
  ctx.save();ctx.beginPath();ctx.arc(target[0],target[1],1.1,0,2*Math.PI);ctx.strokeStyle='#101a21';ctx.lineWidth=.42;ctx.stroke();
  ctx.strokeStyle='#79e9ed';ctx.lineWidth=.22;ctx.stroke();ctx.beginPath();ctx.arc(target[0],target[1],.25,0,2*Math.PI);ctx.fillStyle='#79e9ed';ctx.fill();ctx.restore();
 }
 function updateOutcome(){
  const anchor=result(),value=enabled?outcome():null;
  if(anchor!==lastAnchor){outNode?.remove();outNode=null;lastAnchor=anchor;lastValue=null;}
  if(!anchor||!['pass','fail'].includes(value)){clearResult();return;}
  if(!outNode){
   outNode=document.createElement('div');outNode.className='mentor-2d-result';outNode.hidden=true;
   const img=document.createElement('img');img.className='lina-mentor-portrait';img.width=480;img.height=536;img.alt='';img.draggable=false;img.decoding='async';
   const lines=document.createElement('div'),who=document.createElement('b'),message=document.createElement('span');
   who.textContent=mentorName;message.className='lina-outcome-caption';lines.append(who,message);outNode.append(img,lines);anchor.after(outNode);
  }
  if(lastValue!==value||outNode.hidden){
   outNode.dataset.outcome=value;
   outNode.querySelector('img').src=asset(value==='fail'?'./lina-error.webp':'./lina-encourage.webp');
   outNode.querySelector('.lina-outcome-caption').textContent=mentorOutcome(value,seen.size);
   outNode.hidden=false;lastValue=value;
  }
 }
 return Object.freeze({get enabled(){return enabled;},get paused(){return paused;},reset,hide,consider,updateTarget,drawTarget,updateOutcome});
}

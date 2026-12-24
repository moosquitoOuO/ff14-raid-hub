import {create2DCoach} from './mentor-2d.mjs';
import {stageLessons,integrateMode,selectLegacy} from './tea-readonly-2d.mjs';
function install(){
 const b=window.__TEA2D_BRIDGE__,arena=b?.arena(),controls=document.querySelector('.tea-controls');
 if(!arena||!controls){requestAnimationFrame(install);return}
 const mode=document.querySelector('#tea-mode');let active=null;
 const coach=create2DCoach({arena,controls,onResume:()=>{b.clear();arena.focus({preventScroll:true})},onMode:on=>{selectLegacy(mode,on,'guide');if(mode.value!=='demo')window.__TEA2D_RESET__?.()},result:()=>document.querySelector('[data-testid="result-banner"]'),outcome:()=>{const {state:s,demo}=b.read();return demo?null:s.outcome==='clear'?'pass':s.outcome==='fail'?'fail':null}});
 integrateMode(mode);
 const seen=new Set(),marker=document.createElement('div');marker.style.cssText='position:absolute;width:18px;height:18px;border:2px solid #56edf5;background:#56edf533;border-radius:50%;transform:translate(-50%,-50%);pointer-events:none;z-index:2';marker.hidden=true;arena.parentElement.append(marker);
 function mark(p){marker.hidden=!p||!coach.enabled;if(p){marker.style.left=(p.x/640+.5)*100+'%';marker.style.top=(p.y/640+.5)*100+'%';}}
 window.__TEA2D_P4_STATE__=()=>{const {state:s,started}=b.read();return {time:s.simTime,over:s.outcome!=="playing",role:s.actors.find(a=>a.isPlayer).slot,positions:s.actors.map(a=>[a.x,a.y]),teachingPaused:coach.paused,running:started&&s.running}};
 window.__TEA2D__={reset(){coach.reset();seen.clear();mark(null);active=null},get enabled(){return coach.enabled},get paused(){return coach.paused},before(){
  coach.updateOutcome();
  if(!coach.enabled)return false;if(coach.paused)return true;
  const {state:s,demo,started}=b.read();if(!started||demo||s.outcome!=='playing')return false;
  const p=s.actors.find(a=>a.isPlayer),item=stageLessons(s,b.coach(),p).find(x=>s.simTime>=x.t&&!seen.has(x.id));
  if(!item)return false;seen.add(item.id);active=item;mark(item.point);b.clear();return coach.consider({key:item.id,title:item.head,body:item.body,target:null});
 }};
 document.addEventListener("click",e=>{if(coach.paused&&e.target.closest?.('#tea-pause,[data-testid="btn-pause"],[data-testid="mobile-pause"]')){e.stopImmediatePropagation();e.preventDefault()}},true);
 const observe=new MutationObserver(()=>coach.updateOutcome());observe.observe(document.querySelector('#root')||document.body,{childList:true,subtree:true});
}
requestAnimationFrame(install);

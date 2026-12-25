import {create2DCoach} from './mentor-2d.mjs';
import {teaP2VoiceContext} from './lina-lesson-pages.mjs';
import {p2Lessons,integrateMode,selectLegacy} from './tea-readonly-2d.mjs';
function install(){
 if(!window.__TEA2D_BRIDGE__||!document.querySelector(".tea-controls")){requestAnimationFrame(install);return}
 const b=window.__TEA2D_BRIDGE__,arena=b.arena,{cueId,build}=p2Lessons(b);let mark=null,lastKey=null;
 const mode=document.querySelector('#tea-mode');
 const coach=create2DCoach({arena,controls:document.querySelector('.tea-controls'),onResume:()=>{if(b.read().state.stageIdx===1)marker(null);b.clear();arena.focus({preventScroll:true})},onMode:on=>{marker(null);selectLegacy(mode,on,'challenge')},result:()=>document.querySelector('#modalSummary'),outcome:()=>{const {state:s}=b.read();return s.ended?(s.players[s.playerRole].alive?'pass':'fail'):null}});
 integrateMode(mode);
 const ring=document.createElementNS('http://www.w3.org/2000/svg','circle');for(const [k,v] of Object.entries({r:4,fill:'#56edf522',stroke:'#56edf5','stroke-width':1.2,'pointer-events':'none'}))ring.setAttribute(k,v);ring.style.display='none';arena.append(ring);
 function marker(p){mark=p;ring.style.display=coach.enabled&&p?'':'none';if(p){ring.setAttribute('cx',p.x*100);ring.setAttribute('cy',p.y*100);}}
 window.__TEA2D__={reset(){coach.reset();marker(null);lastKey=null},get paused(){return coach.paused},outcome:()=>coach.updateOutcome(),before(){
  if(!coach.enabled)return false;if(coach.paused)return true;
  const {state:s,roles}=b.read();if(s.mode!=='challenge'||s.demoMode||s.ended||s.waitingStart||!s.running||s.paused)return false;
  const id=cueId(s,roles),key=s.stageIdx+":"+id;if(lastKey===key)return false;lastKey=key;const item=build(s,id,roles);marker(item.waypoint||item.goal);
  if(coach.consider({key:item.key,title:item.title,body:item.self+'\n'+item.move+'\n'+item.reason,target:null,voiceContext:teaP2VoiceContext(s)})){b.clear();return true}return false;
 }};
 document.addEventListener('click',e=>{if(coach.paused&&e.target.closest('#actionShieldBtn,#pauseBtn,#tea-pause')){e.stopImmediatePropagation();e.preventDefault()}},true);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();

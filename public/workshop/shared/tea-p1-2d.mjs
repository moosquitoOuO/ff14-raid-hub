import {create2DCoach} from './mentor-2d.mjs';
import {decisions,integrateMode,selectLegacy} from './tea-readonly-2d.mjs';
function install(){
 if(!window.__TEA2D_BRIDGE__||!document.querySelector(".tea-controls")){requestAnimationFrame(install);return}
 const b=window.__TEA2D_BRIDGE__,cv=b.arena;
 let mark=null,seen=new Set();const legacy=document.querySelector('#tea-mode');
 const coach=create2DCoach({arena:cv,controls:document.querySelector('.tea-controls'),onResume:()=>{b.clear();cv.focus({preventScroll:true})},onMode:on=>selectLegacy(legacy,on,'challenge'),result:()=>document.querySelector('#result'),outcome:()=>{const s=b.read().state;return s.state==='passed'&&!s.mistakes.length?'pass':s.state==='failed'||s.state==='passed'&&s.mistakes.length?'fail':null}});
 integrateMode(legacy);
 window.__TEA2D__={reset(){coach.reset();seen.clear();mark=null},get paused(){return coach.paused},target:()=>coach.enabled?mark:null,outcome:()=>coach.updateOutcome(),before(){
  if(!coach.enabled)return false;if(coach.paused)return true;
  const {state:s,role,mode}=b.read();if(s.state!=='running'||mode==='demo')return false;
  const row=decisions(role).find(x=>s.t+.00001>=x.at&&!seen.has(x.at));if(!row)return false;
  seen.add(row.at);mark=b.route(row.goal);b.clear();return coach.consider({key:row.at,title:row.title,body:row.move+'\n'+row.why,target:mark});
 }};
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();

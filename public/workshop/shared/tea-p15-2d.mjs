import {create2DCoach} from './mentor-2d.mjs';
import {integrateMode,selectLegacy} from './tea-readonly-2d.mjs';
function install(){
 const b=window.__TEA2D_BRIDGE__,arena=b?.arena(),controls=document.querySelector('.tea-controls');
 if(!arena||!controls){requestAnimationFrame(install);return}
 const legacy=document.querySelector('#tea-mode');
 const coach=create2DCoach({arena,controls,onResume:()=>{b.clear();arena.focus({preventScroll:true})},onMode:on=>{const wanted=on?'guide':document.querySelector('#mentor2d-mode').value;if(wanted!=='demo'){window.__TEA2D_BRIDGE__.mode(wanted==='guide');document.querySelector('#tea-start').disabled=false;}else selectLegacy(legacy,false,'guide')},result:()=>document.querySelector('.result'),outcome:()=>{const {g,config}=window.__TEA2D_BRIDGE__.read();return g.over&&!config.demo?(g.actors.find(a=>a.human).mistakes.length?'fail':g.result&&g.actors.find(a=>a.human).dead?'fail':'pass'):null}});
 integrateMode(legacy);
 const seen=new Set();
 window.__TEA2D_1211_STATE__=()=>{const {g,config}=window.__TEA2D_BRIDGE__.read();return {time:g.t,over:g.over,role:g.actors.find(a=>a.human).n,positions:g.actors.map(a=>[a.x,a.y]),teachingPaused:coach.paused,running:config.running}};
 window.__TEA2D__={reset(){coach.reset();seen.clear()},get paused(){return coach.paused},outcome:()=>coach.updateOutcome(),before(g,c){
   if(!coach.enabled||c.demo||g.over)return false;if(coach.paused)return true;
   const {rows,tip,me}=window.__TEA2D_BRIDGE__.read();
   const row=rows.find((x,i)=>g.t+1e-6>=x.at&&!seen.has(i));
   if(!row)return false;
   const i=rows.indexOf(row);seen.add(i);b.clear();
   const reason=i===0?'先集合讓初次爆炸的起點公開後再跑。':i<=2?'先辨認已經顯示的爆炸方向，再依序追已炸過的安全點。':tip;
   return coach.consider({key:i,title:me+' 號',body:row.text+'\n'+reason,target:null});
 }};
}
requestAnimationFrame(install);

// Presentation only: compact a started, touch-first fullscreen trainer. The
// active state is read from its existing UI, never from mutation of the engine.
export function bindTouchFullscreenPlay({active,watch,attributes,landscapeOnly=false}){
 const root=document.documentElement;
 const coarse=matchMedia('(pointer: coarse)');
 let host=null;
 try{if(parent!==window)host=parent.document}catch{}
 const fullscreen=()=>!!document.fullscreenElement||!!(host?.fullscreenElement&&window.frameElement&&host.fullscreenElement.contains(window.frameElement));
 let was=false,frame=0;
 function sync(){
  frame=0;
  const landscape=innerWidth>innerHeight&&innerHeight<520;
  const compact=coarse.matches&&fullscreen()&&(landscape||(!landscapeOnly&&innerWidth<=700))&&active();
  if(compact===was)return;
  was=compact;
  if(compact){root.dataset.touchFullscreenPlay='true';window.scrollTo({top:0,behavior:'instant'})}
  else delete root.dataset.touchFullscreenPlay;
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(sync)}
 const observer=new MutationObserver(schedule);
 observer.observe(watch,{attributes:true,attributeFilter:attributes});
 document.addEventListener('fullscreenchange',schedule);
 host?.addEventListener('fullscreenchange',schedule);
 window.addEventListener('resize',schedule);
 coarse.addEventListener('change',schedule);
 window.addEventListener('pagehide',()=>{observer.disconnect();document.removeEventListener('fullscreenchange',schedule);host?.removeEventListener('fullscreenchange',schedule);window.removeEventListener('resize',schedule);coarse.removeEventListener('change',schedule);if(frame)cancelAnimationFrame(frame)},{once:true});
 schedule();
}

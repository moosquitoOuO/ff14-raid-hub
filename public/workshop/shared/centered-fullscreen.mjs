// Presentation only: square arena and a bounded HUD, centered as a two-column
// group, matching the already established P2/P3 fullscreen layout.
// Parent fullscreen belongs to this specific iframe shell, never another frame.
export function bindCenteredFullscreen({layout,board,topControls,extras=[],onChange=()=>{},flagRoot=document.documentElement,flag='full',boardVar='--board-side',sidebarVar='--sidebar-size'}){
 const root=flagRoot;
 let parentDoc=null,frame=0;
 try{if(parent!==window)parentDoc=parent.document}catch{}
 const embedded=()=>{try{return !!(parentDoc?.fullscreenElement&&window.frameElement&&parentDoc.fullscreenElement.contains(window.frameElement))}catch{return false}};
 const full=()=>!!document.fullscreenElement||embedded();
 function setVar(name,value){if(root.style.getPropertyValue(name)!==value)root.style.setProperty(name,value)}
 function fit(){
  frame=0;const active=full();if(root.dataset[flag]!==String(active))root.dataset[flag]=String(active);
  if(active&&innerWidth>=880&&innerHeight>=520){
   const body=getComputedStyle(document.body),px=name=>parseFloat(body[name])||0;
   const gap=parseFloat(getComputedStyle(layout).columnGap)||16;
   const sidebar=Math.round(Math.min(600,Math.max(310,innerWidth*.28)));
   const top=board.getBoundingClientRect().top+scrollY;
   const reserved=extras.filter(el=>el&&getComputedStyle(el).display!=='none').reduce((sum,el)=>{
    const style=getComputedStyle(el);return sum+el.getBoundingClientRect().height+(parseFloat(style.marginTop)||0)+(parseFloat(style.marginBottom)||0);
   },0);
   const width=innerWidth-px('paddingLeft')-px('paddingRight')-sidebar-gap;
   const height=innerHeight-top-reserved-px('paddingBottom')-8;
   const size=Math.floor(Math.max(280,Math.min(width,height)));
   setVar(boardVar,size+'px');setVar(sidebarVar,sidebar+'px');
  }else{root.style.removeProperty(boardVar);root.style.removeProperty(sidebarVar)}
  onChange(active);
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(fit)}
 const ro=new ResizeObserver(schedule);for(const node of [layout,board,topControls,...extras])if(node)ro.observe(node);
 document.addEventListener('fullscreenchange',schedule);parentDoc?.addEventListener('fullscreenchange',schedule);
 window.addEventListener('resize',schedule);
 window.addEventListener('pagehide',()=>{ro.disconnect();document.removeEventListener('fullscreenchange',schedule);parentDoc?.removeEventListener('fullscreenchange',schedule);window.removeEventListener('resize',schedule);if(frame)cancelAnimationFrame(frame)},{once:true});
 schedule();return {full,schedule};
}

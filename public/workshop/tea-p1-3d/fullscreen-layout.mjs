// P1 workshop presentation only. Parent fullscreen is on the same-origin game
// shell, so the child's document.fullscreenElement by itself is not sufficient.
export function bindFullscreenLayout(){
  const root=document.documentElement,body=document.body,main=document.querySelector('.sim-main'),box=document.querySelector('.arena-box');
  let parentDoc=null,scheduled=0;try{if(window.parent!==window)parentDoc=window.parent.document;}catch{/* standalone/cross-origin host */}
  const embeddedFullscreen=()=>{try{const el=parentDoc?.fullscreenElement;return !!(el&&window.frameElement&&el.contains(window.frameElement));}catch{return false;}};
  function full(){return !!document.fullscreenElement||embeddedFullscreen()}
  function setVar(name,value){if(root.style.getPropertyValue(name)!==value)root.style.setProperty(name,value)}
  function update(){scheduled=0;const active=full();if(root.dataset.p1Fullscreen!==String(active))root.dataset.p1Fullscreen=String(active);if(!active){root.style.removeProperty('--p1-board-side');root.style.removeProperty('--p1-sidebar-size');return;}
    // Mobile and very small windows use a natural stacked scroll layout instead
    // of clipping controls or shrinking a square field to an unusable size.
    if(innerWidth<880||innerHeight<520){root.style.removeProperty('--p1-board-side');root.style.removeProperty('--p1-sidebar-size');return;}
    const style=getComputedStyle(body),left=parseFloat(style.paddingLeft)||0,right=parseFloat(style.paddingRight)||0,bottom=parseFloat(style.paddingBottom)||0;
    const gap=parseFloat(getComputedStyle(main).columnGap)||12;const sidebar=Math.round(Math.min(600,Math.max(310,innerWidth*.28)));
    const visibleHeight=el=>el&&getComputedStyle(el).display!=='none'?el.getBoundingClientRect().height:0;
    const controls=document.querySelector('.p1-camera');const stage=box.closest('.arena-col,.center-stage');
    const extras=[controls,...(stage?[...stage.querySelectorAll(':scope > .tea-touch,:scope > .tea-touch-skills,:scope > .tea-mobile-current')]:[])].filter(Boolean);
    const reserved=extras.reduce((h,el)=>h+visibleHeight(el),0)+Math.max(10,extras.length*5);
    const width=innerWidth-left-right-sidebar-gap;const height=innerHeight-main.getBoundingClientRect().top-bottom-reserved;
    const side=Math.floor(Math.max(280,Math.min(width,height)));
    setVar('--p1-board-side',`${side}px`);setVar('--p1-sidebar-size',`${sidebar}px`);
  }
  function schedule(){if(!scheduled)scheduled=requestAnimationFrame(update)}
  const resize=new ResizeObserver(schedule);for(const el of [main,document.querySelector('.tea-shell-heading'),document.querySelector('.tea-controls'),document.querySelector('.p1-camera'),box])if(el)resize.observe(el);
  document.addEventListener('fullscreenchange',schedule);parentDoc?.addEventListener('fullscreenchange',schedule);window.addEventListener('resize',schedule);
  window.addEventListener('pagehide',()=>{resize.disconnect();parentDoc?.removeEventListener('fullscreenchange',schedule);document.removeEventListener('fullscreenchange',schedule);window.removeEventListener('resize',schedule);if(scheduled)cancelAnimationFrame(scheduled)},{once:true});
  schedule();return {full};
}

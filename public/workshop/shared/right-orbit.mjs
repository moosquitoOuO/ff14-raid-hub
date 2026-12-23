// One FF14-style camera gesture for both workshop arenas. Native Pointer Lock is
// requested only on a trusted physical RMB press; never on entry or after Escape.
// Where unsupported/denied, retain conventional right-drag using screen deltas.
export function bindRightOrbit(canvas,{drag,focus=()=>{},onStart=()=>{},onEnd=()=>{}}){
  let held=false,pending=false,token=0,pointerId=null,recordedId=null,lastX=0,lastY=0;
  const ownsLock=()=>document.pointerLockElement===canvas;
  const supported=()=>typeof canvas.requestPointerLock==='function';
  const snapshot=()=>({held,locked:ownsLock(),pending,fallback:held&&!pending&&!ownsLock()});
  const sync=()=>{canvas.dataset.orbitHeld=held?'true':'false';canvas.dataset.orbitLocked=ownsLock()?'true':'false';};
  function exit(){if(ownsLock())try{document.exitPointerLock()}catch{/* browser ended lock already */}}
  function release(){const wasHeld=held;held=false;pending=false;token++;const id=pointerId;pointerId=null;exit();if(id!==null)try{if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)}catch{}sync();if(wasHeld)onEnd();}
  function failed(id){if(token!==id)return;pending=false;sync();}
  function begin(e){if(!e.isTrusted||e.button!==2||held)return;e.preventDefault();held=true;lastX=e.clientX;lastY=e.clientY;pointerId=recordedId;focus();onStart();sync();
    // Capturing the pointer allows fallback drag even if the mouse leaves canvas.
    if(pointerId!==null)try{canvas.setPointerCapture(pointerId)}catch{}
    if(!supported())return;
    const id=++token;pending=true;sync();
    try{const result=canvas.requestPointerLock();if(result&&typeof result.catch==='function')result.catch(()=>failed(id));}catch{failed(id);}
  }
  canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')recordedId=e.pointerId;});
  canvas.addEventListener('mousedown',begin);
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  // Native relative movement is independent from display edges. Ignore no-button
  // cursor-warps emitted by Chromium while locked; actual mouseup/pointerup and
  // lock-loss events release immediately, not these synthetic motion events.
  document.addEventListener('mousemove',e=>{if(!held||!ownsLock()||pending)return;if(!(e.buttons&2))return;drag(e.movementX||0,e.movementY||0);},true);
  // If native pointer lock is pending or unsupported, use ordinary absolute drag.
  document.addEventListener('pointermove',e=>{if(!held||ownsLock()||e.pointerType!=='mouse')return;if(!(e.buttons&2)){release();return;}const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;drag(dx,dy);},true);
  function released(e){if(held&&(e.button===2||!(e.buttons&2)))release();}
  document.addEventListener('mouseup',released,true);
  document.addEventListener('pointerup',e=>{if(e.pointerType==='mouse')released(e);},true);
  document.addEventListener('pointercancel',e=>{if(held&&e.pointerType==='mouse')release();},true);
  canvas.addEventListener('lostpointercapture',e=>{if(held&&e.pointerId===pointerId&&!pending&&!ownsLock())release();});
  document.addEventListener('pointerlockchange',()=>{const locked=ownsLock();if(locked){pending=false;if(!held){exit();return;}}else if(!pending&&held){ // Escape, browser UI or lost lock: require a new held RMB gesture.
      release();return;
    }sync();});
  document.addEventListener('pointerlockerror',()=>{if(pending&&held){pending=false;sync();}});
  window.addEventListener('blur',release);window.addEventListener('pagehide',release);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
  // Most browsers consume Escape before the page; pointerlockchange is the primary
  // path. If delivered, handle it without also triggering 1211's game-pause shortcut.
  window.addEventListener('keydown',e=>{if(e.code==='Escape'&&(held||ownsLock())){e.preventDefault();e.stopImmediatePropagation();release();}},true);
  sync();return {snapshot,release,isHeld:()=>held||ownsLock()};
}

// MMW's existing real-time hosts remain authoritative. Their exact floor
// graphics become transparent decals on a native 3D scene. All actors, boss,
// physical props and platforms are separate world-space, lit 3D geometry.
import * as THREE from '../tea1211-3d/three.module.min.js';
import {Arena3D} from '../fru-shared/arena.mjs';
import {bindRightOrbit} from '../shared/right-orbit.mjs';
import {bindCenteredFullscreen} from '../shared/centered-fullscreen.mjs';
import {bindTouchFullscreenPlay} from '../shared/touch-fullscreen-play.mjs';
const TAU=Math.PI*2;
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
export const physicalPoint=(raid,phase,p)=>raid==='m7s'&&phase==='p2'&&valid(p)?[-p[0],p[1]]:p;
export const boardScale=(raid,phase,island)=>raid==='m8s'?(island?364:440)/40:raid==='m7s'&&phase==='p2'?512/50:512/40;
export const rotateInput=(raid,phase,input,orbit=0,overhead=false)=>{
 const [x,y]=input.map(Math.sign),c=Math.cos(orbit),s=Math.sin(orbit);
 return physicalPoint(raid,phase,overhead?[x,y]:[x*c+y*s,-x*s+y*c]);
};
const terrainMat=new THREE.MeshStandardMaterial({color:'#4b5161',roughness:.82,metalness:.08});
const make=(geo,mat=terrainMat)=>new THREE.Mesh(geo,mat);
const disk=new THREE.CylinderGeometry(1,1,.6,72);
const ring=(()=>{const shape=new THREE.Shape();shape.absarc(0,0,1,0,TAU,false);const hole=new THREE.Path();hole.absarc(0,0,.4,0,TAU,true);shape.holes.push(hole);return new THREE.ExtrudeGeometry(shape,{depth:.6,bevelEnabled:false,curveSegments:40}).rotateX(-Math.PI/2)})();
const slab=new THREE.BoxGeometry(1,.6,1);
function ringGeometry(radius,inner){
 const shape=new THREE.Shape();shape.absarc(0,0,radius,0,TAU,false);const hole=new THREE.Path();hole.absarc(0,0,inner,0,TAU,true);shape.holes.push(hole);
 return new THREE.ExtrudeGeometry(shape,{depth:.6,bevelEnabled:false,curveSegments:40}).rotateX(-Math.PI/2);
}
function propsModel(p){
 // Native labels are a presentation input, not a physics change. A role or
 // safe-position diagram marker must never be presented as a physical object.
 const r=p.r??2, label=String(p.sourceLabel||p.label||'');
 if(!label||r>5.5||['rect','cone','donut','spotlight','sector','meteor-done'].includes(p.kind))return null;
 if(p.kind==='tower'||/塔|tower/i.test(label))return 'tower';
 if(p.kind==='frog'||p.kind==='add'||/狼|蛙|殘影|幻影|分身|芽|花|wolf|frog|shadow|clone|sprout|flower|add/i.test(label))return 'clone';
 if(/石柱|仙人掌|pillar|cactus/i.test(label))return 'pillar';
 if(p.kind==='fire'||p.kind==='meteor'||/光牙|fang|蔓|vine/i.test(label))return 'crystal';
 if(/乙太|爆彈|炸彈|雷雲|aether|bomb|cloud|spore|孢/i.test(label))return 'orb';
 return null;
}
const copy=p=>valid(p)?[...p]:null;
const addButton=(parent,label,id,action)=>{
 const b=document.createElement('button');b.type='button';b.textContent=label;b.id=id;b.onclick=action;parent.append(b);return b;
};
export function mountMMW3D({canvas,raid,onFace=()=>{},active=()=>false}){
 const root=document.documentElement,host=canvas.parentElement,box=document.createElement('div');box.id='mmw-3d-mount';host.insertBefore(box,canvas);
 let arena;
 try{arena=new Arena3D(box)}catch(error){box.remove();const info=document.createElement('p');info.className='mmw-fallback';info.textContent='此瀏覽器無法初始化 WebGL 2，已切換為同一機制引擎的 2D 俯視圖。';canvas.after(info);return null;}
 const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./style.css',import.meta.url);document.head.append(style);
 root.dataset.mmw3d='true';canvas.hidden=true;arena.canvas.id='arena3d';arena.canvas.setAttribute('aria-label','第三人稱 3D 戰鬥場地，按 WASD 或方向鍵走位。');
 arena.floorPlane.visible=false;arena.overlayPlane.visible=false;arena.disc.visible=false;arena.slab.visible=false;
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.minFilter=THREE.LinearFilter;tex.generateMipmaps=false;
 const floor=make(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
 floor.position.y=.035;floor.renderOrder=2;arena.scene.add(floor);
 const stage=new THREE.Group();arena.scene.add(stage);
 const slabs=[make(slab),make(disk),make(ring)];slabs.forEach(o=>{o.visible=false;stage.add(o)});
 const islands=Array.from({length:5},()=>{const o=make(disk);o.visible=false;stage.add(o);return o});
 let ringKey='',lastDraw=-Infinity,lastKey='',lastPhase='',lastHero='',heading=-Math.PI/2,pointer=null,props=[],links=[],lastPos={};
 let currentState=null,frameContext=null,positions={},lastStep=null,lastStaticSig='';
 const display=arena.canvas;
 function face(a){if(!active())return;heading=Math.atan2(Math.sin(a),Math.cos(a));onFace(heading);}
 const focus=()=>display.focus({preventScroll:true});
 const orbit=bindRightOrbit(display,{focus,onStart:()=>{if(active())face(arena.facing())},drag:(dx,dy)=>{arena.drag(dx,dy);if(active())face(arena.facing())}});
 function clear(){pointer=null;orbit.release();}
 display.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;focus();pointer={id:e.pointerId,x:e.clientX,y:e.clientY,dx:e.clientX,dy:e.clientY,moved:false};
  try{display.setPointerCapture(e.pointerId)}catch{}
 });
 display.addEventListener('pointermove',e=>{
  if(pointer?.id!==e.pointerId)return;
  const dx=e.clientX-pointer.dx,dy=e.clientY-pointer.dy;pointer.dx=e.clientX;pointer.dy=e.clientY;
  if(Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>4)pointer.moved=true;
  if(pointer.moved)arena.drag(dx,dy);
 });
 display.addEventListener('pointerup',e=>{
  if(pointer?.id!==e.pointerId)return;
  pointer=null;try{display.releasePointerCapture(e.pointerId)}catch{}
 });
 for(const ev of ['pointercancel','lostpointercapture'])display.addEventListener(ev,()=>{pointer=null;});
 display.addEventListener('wheel',e=>{e.preventDefault();arena.zoom(Math.sign(e.deltaY)*3);},{passive:false});
 window.addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
 const nav=document.createElement('div');nav.className='mmw-camera';box.after(nav);
 const top=addButton(nav,'戰術俯視（V）','mmw-top',()=>toggleTop());addButton(nav,'拉近','mmw-zoom-in',()=>arena.zoom(-4));addButton(nav,'拉遠','mmw-zoom-out',()=>arena.zoom(4));
 addButton(nav,'重置視角','mmw-camera-reset',()=>{arena.reset();if(orbit.isHeld()&&active())face(arena.facing());syncView();});
 if(raid==='m6s'){
  addButton(nav,'面向畫面前方','mmw-face-view',()=>{face(arena.facing());focus()});
  for(const [id,label,a] of [['north','↑ I',-Math.PI/2],['west','← J',Math.PI],['south','↓ K',Math.PI/2],['east','→ L',0]])addButton(nav,label,'mmw-face-'+id,()=>{face(a);focus()});
 }
 const info=document.createElement('small');info.className='mmw-view-label';box.append(info);
 function syncView(){top.setAttribute('aria-pressed',String(arena.overhead));info.textContent=arena.overhead?'戰術俯視':'第三人稱 3D';}
 function toggleTop(){arena.overhead=!arena.overhead;syncView();if(orbit.isHeld()&&active())face(arena.facing());focus()}
 window.addEventListener('keydown',e=>{
  if(e.code==='KeyV'&&!e.repeat&&!e.target.closest?.('input,select,textarea,#mentor2d-card')){e.preventDefault();toggleTop();}
  if(raid==='m6s'&&['KeyI','KeyJ','KeyK','KeyL'].includes(e.code)&&!e.repeat&&!e.target.closest?.('input,select,textarea,#mentor2d-card')){e.preventDefault();face({KeyI:-Math.PI/2,KeyJ:Math.PI,KeyK:Math.PI/2,KeyL:0}[e.code]);}
  if(e.code==='KeyR'&&!e.repeat&&!e.target.closest?.('input,select,textarea,#mentor2d-card')){e.preventDefault();document.querySelector('#restart')?.click();}
 });
 const mobile=host.querySelector('.mobile');
 bindCenteredFullscreen({layout:document.querySelector('.layout'),board:box,topControls:document.querySelector('.controls'),extras:[nav,mobile],onChange:()=>arena.fit()});
 bindTouchFullscreenPlay({active:()=>!!frameContext&&frameContext.state!=='ready',watch:root,attributes:['running'],landscapeOnly:true});
 arena.externalSurface=(_,f)=>{
  const ctx=f.surface;
  const size=600/boardScale(raid,ctx.phaseId,ctx.island);floor.scale.set(size,1,size);
  const aspect=arena.camera.aspect,half=size/2;Object.assign(arena.top,{left:-half*Math.max(1,aspect),right:half*Math.max(1,aspect),top:half*Math.max(1,1/aspect),bottom:-half*Math.max(1,1/aspect)});arena.top.updateProjectionMatrix();
  const key=JSON.stringify([ctx.phaseId,ctx.radius,ctx.inner,ctx.half,ctx.removed,ctx.island]);
  if(key!==lastKey){
   lastKey=key;slabs.forEach(o=>o.visible=false);islands.forEach(o=>o.visible=false);
   if(ctx.island){for(let i=0;i<ctx.islandPositions.length;i++){const o=islands[i],p=ctx.islandPositions[i];o.visible=!ctx.removed.includes(i);o.position.set(p[0],-.3,p[1]);o.scale.set(8,1,8);}}
   else if(ctx.radius){
    const r=ctx.radius;if(ctx.inner){const o=slabs[2],k=r+':'+ctx.inner;if(k!==ringKey){if(ringKey)o.geometry.dispose();o.geometry=ringGeometry(r,ctx.inner);ringKey=k;}o.position.set(0,-.6,0);o.visible=true;}
    else{const o=slabs[1];o.visible=true;o.position.set(0,-.3,0);o.scale.set(r,1,r);}
   }else{const o=slabs[0];o.visible=true;o.position.set(0,-.3,0);o.scale.set(ctx.half[0]*2,1,ctx.half[1]*2);}
   lastDraw=-Infinity;
  }
  // Every draw uses the canonical visibility path. Upload immediately on new
  // steps, then at bounded refresh rate for animated decals.
  const now=performance.now();
  if(now-lastDraw>=25||ctx.step!==lastStep){tex.needsUpdate=true;lastDraw=now;lastStep=ctx.step;}
 };
 function begin(){props=[];links=[];}
 function prop(p){const model=propsModel(p);if(!model)return;if(props.some(q=>q.x===p.x&&q.y===p.y&&q.label===p.label&&q.renderModel===model))return;props.push({...p,r:p.r??2,renderModel:model,color:p.color||(p.kind==='fire'||p.kind==='meteor'?'#ff8e47':p.active?'#dcff73':'#77d2a7')});}
 function tether(from,to,color){if(valid(from)&&valid(to)&&typeof color==='string')links.push([copy(from),copy(to),color]);}
 function movement(v,pos,phaseId){
  if(!valid(v))return [0,0];
  if(v.some(Boolean)){const d=rotateInput(raid,phaseId,v,arena.orbit,arena.overhead);if(!orbit.isHeld()&&raid!=='m6s')heading=Math.atan2(physicalPoint(raid,phaseId,d)[1],physicalPoint(raid,phaseId,d)[0]);return d;}
  return [0,0];
 }
 function reset(){clear();arena.reset();heading=-Math.PI/2;positions={};lastKey='';lastDraw=-Infinity;lastStep=null;lastStaticSig='';syncView();}
 function render(ctx){
  frameContext=ctx;
  // Native scene only needs to repaint a paused/ready/done frame when the
  // camera, theme, viewport, cues or authoritative state actually changes.
  // While running we continue to render every requested frame.
  const signature=ctx.state==='running'?'':JSON.stringify([ctx.state,ctx.seed,ctx.hero,ctx.phaseId,ctx.step,ctx.t,ctx.elapsed,ctx.mode,ctx.hints,ctx.pos,ctx.facing,arena.overhead,arena.orbit,arena.pitch,arena.distance,orbit.snapshot(),root.dataset.theme,box.clientWidth,box.clientHeight]);
  if(signature&&signature===lastStaticSig)return;lastStaticSig=signature;
  const pp=p=>physicalPoint(raid,ctx.phaseId,p),pos=Object.fromEntries(Object.entries(ctx.pos).map(([k,p])=>[k,copy(pp(p))]));
  if(ctx.hero!==lastHero||ctx.phaseId!==lastPhase){lastHero=ctx.hero;lastPhase=ctx.phaseId;lastPos={};}
  for(const [k,p] of Object.entries(pos)){const old=lastPos[k];if(valid(old)&&Math.hypot(p[0]-old[0],p[1]-old[1])>.001&&!ctx.facing?.[k])positions[k]=Math.atan2(p[1]-old[1],p[0]-old[0]);}
  lastPos=pos;
  const angles={...positions};
  for(const [k,v] of Object.entries(ctx.facing||{}))if(valid(v)){const q=pp(v);angles[k]=Math.atan2(q[1],q[0]);}
  if(!ctx.facing?.[ctx.hero])angles[ctx.hero]=heading;
  const visibleProps=props.map(p=>{const [x,y]=pp([p.x,p.y]);return {...p,x,y,to:undefined,via:undefined};});
  const boss=ctx.boss?pp(ctx.boss.p):[0,0],bossFace=ctx.boss?.face?pp(ctx.boss.face):null;
  arena.render({phase:{id:ctx.phaseId,waymarks:[]},step:{sec:1,name:'',arenaRadius:ctx.radius||20,hideBoss:!ctx.boss,boss,bossLabel:ctx.boss?.label,bossHeading:bossFace?Math.atan2(bossFace[1],bossFace[0]):undefined,props:visibleProps,marks:ctx.marks,links:links.map(([a,b,c])=>[pp(a),pp(b),c])},state:ctx.state,t:0,hero:ctx.hero,pos,mem:{facing:angles},hints:false,externalSurface:true,surface:ctx});
  currentState={...arena.snapshot(),role:ctx.hero,mode:ctx.mode,hints:ctx.hints,seed:ctx.seed,step:ctx.step,t:ctx.t,elapsed:ctx.elapsed,state:ctx.state,heading:angles[ctx.hero],mouseOrbit:orbit.snapshot(),physicalPositions:pos,waymarks:ctx.waymarks,platforms:ctx.island?islands.filter(o=>o.visible).length:1};
 }
 syncView();
 return {display,begin,prop,tether,movement,clear,reset,render,isRight:()=>orbit.isHeld(),snapshot:()=>currentState,project:(x,y)=>arena.project(x,y)};
}

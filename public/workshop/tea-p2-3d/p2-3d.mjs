import {bindTouchFullscreenPlay} from '../shared/touch-fullscreen-play.mjs';
// Presentation adapter. The original verified P2 source continues to own all mechanics,
// timing, RNG, state transitions, NPC routing, controls and hit tests. Floor telegraphs
// are drawn directly from its live SVG layers, not re-created from a second ruleset.
import * as THREE from '../tea1211-3d/three.module.min.js';
import {createTutorial} from './tutorial.mjs';
import {bindRightOrbit} from '../shared/right-orbit.mjs';
import {bindFullscreenLayout} from './fullscreen-layout.mjs';
const $=id=>document.getElementById(id), R=20, N=1024, D=Math.PI/180;
const bridge=window.__P2_VIEW__, box=$('arenaSvg').parentElement;
const v=(x,y,h=0)=>new THREE.Vector3(x*R,h,y*R);
const mat=(c,roughness=.65,metalness=.2)=>new THREE.MeshStandardMaterial({color:c,roughness,metalness});
const mesh=(g,m,p,x=0,y=0,z=0)=>{let o=new THREE.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o;};
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const canvasTex=()=>{const c=document.createElement('canvas');c.width=c.height=N;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return {c,ctx:c.getContext('2d'),t};};
const number=(n,k,d=0)=>n.hasAttribute(k)?Number(n.getAttribute(k)):d;
function renderSVGNode(ctx,n,filter=()=>true){
  if(!filter(n))return;
  const tag=n.localName;ctx.save();ctx.globalAlpha*=number(n,'opacity',1);
  // Source renderer uses only translate/rotate for these groups.
  for(const m of (n.getAttribute('transform')||'').matchAll(/(translate|rotate)\(([^)]*)\)/g)){
    const a=m[2].trim().split(/[ ,]+/).map(Number);if(m[1]==='translate')ctx.translate(a[0],a[1]||0);else ctx.rotate(a[0]*D);
  }
  if(tag==='g'){for(const c of n.children)renderSVGNode(ctx,c,filter);ctx.restore();return;}
  const x=number(n,'x'),y=number(n,'y'),cx=number(n,'cx'),cy=number(n,'cy'),r=number(n,'r');
  let p=new Path2D();
  if(tag==='circle')p.arc(cx,cy,r,0,2*Math.PI);
  else if(tag==='rect'){const w=number(n,'width'),h=number(n,'height'),rx=number(n,'rx');if(rx) p.roundRect(x,y,w,h,Math.min(rx,w/2,h/2));else p.rect(x,y,w,h);}
  else if(tag==='line'){p.moveTo(number(n,'x1'),number(n,'y1'));p.lineTo(number(n,'x2'),number(n,'y2'));}
  else if(tag==='path')p=new Path2D(n.getAttribute('d'));
  else if(tag==='polygon'){const a=(n.getAttribute('points')||'').trim().split(/[ ,]+/).map(Number);p.moveTo(a[0],a[1]);for(let j=2;j<a.length;j+=2)p.lineTo(a[j],a[j+1]);p.closePath();}
  else if(tag==='text'){
    ctx.fillStyle=n.getAttribute('fill')||'#fff';ctx.font=`${n.getAttribute('font-weight')||'normal'} ${number(n,'font-size',6)}px sans-serif`;ctx.textAlign=({middle:'center',end:'right'})[n.getAttribute('text-anchor')]||'left';ctx.textBaseline=n.getAttribute('dominant-baseline')==='middle'?'middle':'alphabetic';ctx.fillText(n.textContent,x,y);ctx.restore();return;
  }else{ctx.restore();return;}
  let fill=n.getAttribute('fill')|| (tag==='line'?'none':'black');const stroke=n.getAttribute('stroke');
  if(fill==='url(#iceGrad)'||fill==='url(#tornadoGrad)'){
    const ice=fill.includes('ice'),g=ctx.createRadialGradient(cx-r*.2,cy-r*.3,0,cx,cy,r);
    for(const [a,c] of ice?[[0,'#e0f7ff'],[.65,'#7dd3fc'],[1,'#0284c7']]:[[0,'rgba(186,230,253,.95)'],[.6,'rgba(14,165,233,.75)'],[1,'rgba(3,105,161,.2)']])g.addColorStop(a,c);fill=g;
  }
  if(fill!=='none'){ctx.fillStyle=fill;ctx.fill(p)}
  if(stroke&&stroke!=='none'){ctx.strokeStyle=stroke;ctx.lineWidth=number(n,'stroke-width',1);ctx.lineCap=n.getAttribute('stroke-linecap')||'butt';ctx.setLineDash((n.getAttribute('stroke-dasharray')||'').split(/[ ,]+/).filter(Boolean).map(Number));ctx.stroke(p)}ctx.restore();
}
function paint(tex,layers){const ctx=tex.ctx;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,N,N);ctx.setTransform(N/240,0,0,N/240,N/2,N/2);for(const [id,filter] of layers)renderSVGNode(ctx,$(id),filter);tex.t.needsUpdate=true;}
function labelSprite(parent,size=2.1){const c=document.createElement('canvas');c.width=256;c.height=128;const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,depthTest:false}));s.scale.set(size*2,size,1);s.renderOrder=20;parent.add(s);return {s,c,tex,key:''};}
function updateLabel(o,name,color,tags=[],selected=false){const key=JSON.stringify([name,color,tags,selected]);if(key===o.key)return;o.key=key;const ctx=o.c.getContext('2d');ctx.clearRect(0,0,256,128);ctx.fillStyle=selected?'#142c3d':'#181c24ee';ctx.strokeStyle=selected?'#73e5ff':color;ctx.lineWidth=5;ctx.beginPath();ctx.roundRect(72,3,112,54,15);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 38px sans-serif';ctx.fillText(name,128,30);const w=Math.min(46,Math.floor(250/Math.max(1,tags.length))),start=128-tags.length*w/2;tags.forEach(([t,c],i)=>{const x=start+i*w;ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x+2,63,w-4,40,7);ctx.fill();ctx.strokeStyle='#111b28';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#fff';ctx.font=`bold ${t.length>2?20:29}px sans-serif`;ctx.fillText(t,x+w/2,83);});o.tex.needsUpdate=true;o.s.renderOrder=selected?23:20;}
function actor(parent,color){const group=new THREE.Group(),body=new THREE.Group();parent.add(group);group.add(body);const plate=mat(color,.49,.35),dark=mat('#242b3a'),metal=mat('#aaa8a0',.42,.46);mesh(new THREE.CylinderGeometry(.58,.43,1.10,12),plate,body,0,1.35,0);mesh(new THREE.SphereGeometry(.41,16,10),metal,body,0,2.17,0);mesh(new THREE.BoxGeometry(.47,.16,.12),dark,body,0,2.19,.36);for(const s of [-1,1]){mesh(new THREE.CapsuleGeometry(.18,.66,5,8),plate,body,s*.64,1.28,0).rotation.z=s*.18;mesh(new THREE.CapsuleGeometry(.17,.5,5,8),dark,body,s*.26,.55,0);mesh(new THREE.BoxGeometry(.38,.22,.48),metal,body,s*.26,.12,.10);}const tag=labelSprite(group,3.15);tag.s.position.y=3.5;return {group,body,tag};}
function boss(parent,kind){const group=new THREE.Group(),body=new THREE.Group();parent.add(group);group.add(body);let c=kind==='bj'?'#a7c445':'#dca36b',plate=mat(c,.4,.45),dark=mat('#3a3840',.48,.55),core=mat('#dfd5b9',.36,.63);if(kind==='bj'){mesh(new THREE.CylinderGeometry(.8,1.25,1.8,6),dark,body,0,1.15,0);mesh(new THREE.BoxGeometry(2.5,1.3,1.5),plate,body,0,2.65,0);mesh(new THREE.OctahedronGeometry(.65),core,body,0,3.65,0);for(const s of [-1,1]){mesh(new THREE.BoxGeometry(.8,1.6,1),dark,body,s*1.65,2.58,0).rotation.z=s*.2;mesh(new THREE.BoxGeometry(.73,.7,1.3),core,body,s*.74,.45,.15);}}else{mesh(new THREE.CylinderGeometry(.83,.9,1.0,8),dark,body,0,1.0,0);mesh(new THREE.OctahedronGeometry(1.12),plate,body,0,2.25,0);for(const s of [-1,1]){mesh(new THREE.BoxGeometry(1.5,.24,1.12),core,body,s*1.20,1.7,.15).rotation.y=-s*.4;mesh(new THREE.CylinderGeometry(.43,.6,1.1,8),dark,body,s*1.2,.87,.15);}}const tag=labelSprite(group,2.9);tag.s.position.y=4.7;updateLabel(tag,kind==='bj'?'正義':'飛機',c);return {group,body};}
function hazardObjects(parent){const ice=mesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:'#93dcf5',transparent:true,opacity:.78,roughness:.25,metalness:.12}),parent);ice.visible=false;const tornadoes=Array.from({length:4},()=>{const g=new THREE.Group();parent.add(g);for(let j=0;j<5;j++){const m=mesh(new THREE.TorusGeometry(1.3+j*.22,.10,6,26),new THREE.MeshBasicMaterial({color:'#63caff',transparent:true,opacity:.47,depthWrite:false}),g,0,.45+j*.62,0);m.rotation.x=Math.PI/2+j*.12;}g.visible=false;return g});const mines=Array.from({length:4},()=>{let g=mesh(new THREE.OctahedronGeometry(.45),mat('#b784fc',.28,.6),parent);g.visible=false;return g});const chakrams=Array.from({length:2},()=>{const g=new THREE.Group();parent.add(g);mesh(new THREE.TorusGeometry(1.08,.19,10,36).rotateX(Math.PI/2),new THREE.MeshBasicMaterial({color:'#efc6da'}),g,0,.85,0);mesh(new THREE.CylinderGeometry(.83,.83,.23,24),mat('#895366',.4,.5),g,0,.85,0);mesh(new THREE.CylinderGeometry(.34,.34,.35,16),mat('#e4d1dd',.35,.5),g,0,.85,0);g.visible=false;return g;});return {ice,tornadoes,mines,chakrams};}
class P2Arena{
  constructor(){this.scene=new THREE.Scene();this.scene.background=new THREE.Color('#111722');this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.domElement.id='p2-3d-canvas';this.renderer.domElement.tabIndex=0;this.renderer.domElement.setAttribute('aria-label','絕亞歷山大 P2 立體競技場');this.scene.add(new THREE.HemisphereLight('#e7eeff','#675245',2.3));const sun=new THREE.DirectionalLight('#ffdfb1',2.15);sun.position.set(-12,32,18);this.scene.add(sun);const rim=new THREE.DirectionalLight('#83b8ee',1.4);rim.position.set(20,12,-18);this.scene.add(rim);
    mesh(new THREE.CylinderGeometry(22,21.4,.85,96),mat('#59402d',.5,.5),this.scene,0,-.43,0);mesh(new THREE.CylinderGeometry(21.4,20,1.1,96),mat('#262830',.6,.55),this.scene,0,-1.38,0);
    this.floor=canvasTex();this.cues=canvasTex();const pg=new THREE.PlaneGeometry(48,48).rotateX(-Math.PI/2);mesh(pg,new THREE.MeshBasicMaterial({map:this.floor.t,transparent:true,depthWrite:false,side:THREE.DoubleSide}),this.scene,0,.02,0).renderOrder=1;mesh(pg,new THREE.MeshBasicMaterial({map:this.cues.t,transparent:true,depthWrite:false,side:THREE.DoubleSide}),this.scene,0,.08,0).renderOrder=2;
    paint(this.floor,[['layerFloor'],['layerMarkers']]);const {roles,roleColor,roleGroup}=bridge.read();this.actors=Object.fromEntries(roles.map(r=>[r,actor(this.scene,roleColor[roleGroup[r]])]));this.bosses={bj:boss(this.scene,'bj'),cc:boss(this.scene,'cc')};this.objects=hazardObjects(this.scene);
    this.coachRing=mesh(new THREE.RingGeometry(1.1,1.32,64).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#56edf5',transparent:true,opacity:.96,depthWrite:false,side:THREE.DoubleSide}),this.scene,0,.16,0);this.coachRing.renderOrder=9;this.coachRing.visible=false;this.coachPost=mesh(new THREE.ConeGeometry(.25,.58,12),new THREE.MeshBasicMaterial({color:'#56edf5'}),this.scene,0,1.2,0);this.coachPost.rotation.x=Math.PI;this.coachPost.visible=false;
    this.camera=new THREE.PerspectiveCamera(56,1,.1,180);this.top=new THREE.OrthographicCamera(-25,25,25,-25,.1,160);this.top.position.set(0,65,0);this.top.up.set(0,0,-1);this.top.lookAt(0,0,0);this.overhead=false;this.orbit=0;this.pitch=52*D;this.distance=27;this.ray=new THREE.Raycaster();this.plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
    this.dirty=true;this.obs=new MutationObserver(()=>this.dirty=true);for(const id of ['layerHazards','layerBosses','layerPlayers','layerOverlay'])this.obs.observe($(id),{childList:true,subtree:true,attributes:true});
    box.classList.add('p2-webgl');const heading=document.querySelector('.tea-shell-heading h1');if(heading){const mark=document.createElement('span');mark.className='p2-title-badge';mark.textContent='3D';heading.append(' ',mark)}box.append(this.renderer.domElement);this.fit();this.resize=new ResizeObserver(()=>this.fit());this.resize.observe(box);
  }
  fit(){const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h,false);let a=w/h;this.camera.aspect=a;this.camera.updateProjectionMatrix();Object.assign(this.top,{left:-25*Math.max(a,1),right:25*Math.max(a,1),top:25*Math.max(1,1/a),bottom:-25*Math.max(1,1/a)});this.top.updateProjectionMatrix();}
  reset(){this.orbit=0;this.pitch=52*D;this.distance=27;this.overhead=false;}
  drag(dx,dy){if(!this.overhead){this.orbit-=dx*.008;this.pitch=clamp(this.pitch+dy*.006,.28,1.4)}}
  zoom(d){this.distance=clamp(this.distance+d,12,60);}
  point(e){const b=this.renderer.domElement.getBoundingClientRect();this.ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:1-(e.clientY-b.top)/b.height*2},this.overhead?this.top:this.camera);const out=new THREE.Vector3();if(this.ray.ray.intersectPlane(this.plane,out))bridge.target(out.x/R,out.z/R);}
  render(){const {state,roles,roleColor,roleGroup,poisonMeta}=bridge.read();const {players,bosses}=state;if(!players[state.playerRole])return;
    if(this.dirty){this.dirty=false;paint(this.cues,[['layerHazards',n=>!n.classList.contains('chakram-body')],['layerBosses',n=>n.localName!=='text'],['layerPlayers',n=>n.localName==='g'||n.localName==='path'||n.localName==='circle'&&number(n,'r')>8],['layerOverlay']]);}
    for(const r of roles){const p=players[r],a=this.actors[r],me=r===state.playerRole,tags=[];a.group.position.copy(v(p.x,p.y));a.body.rotation.y=Math.PI/2-(p.facing??-Math.PI/2);a.body.rotation.z=p.alive?0:Math.PI/2;a.body.position.y=p.alive&&Math.hypot(p.x-p.tx,p.y-p.ty)>.02?.055*Math.sin(performance.now()*.02):0;if(p.poison)tags.push([poisonMeta[p.poison].greek,poisonMeta[p.poison].color]);if(p.vaccine)tags.push(['!'+poisonMeta[p.vaccine].greek,poisonMeta[p.vaccine].color]);if(p.water)tags.push(['水','#0ea5e9']);if(p.lightning)tags.push(['雷','#659b26']);if(p.waterVuln)tags.push(['水弱','#17609c']);if(p.lightVuln)tags.push(['雷弱','#467020']);const partner=$('layerPlayers').querySelector(`[data-target-hl="${r}"]`);if(partner)tags.unshift(['目標','#97701d']);updateLabel(a.tag,r,roleColor[roleGroup[r]],tags,me);const sz=this.overhead?(me?4.4:3.85):(me?3.5:3.0);a.tag.s.scale.set(sz*2,sz,1);}
    for(const k of ['bj','cc']){const b=bosses[k],a=this.bosses[k];a.group.position.copy(v(b.x,b.y));a.body.rotation.y=Math.PI/2-b.facing;}
    // Mirror the actual visible bodies from the authoritative SVG; never draw their future path.
    const bodies=$('layerHazards').querySelectorAll('.chakram-body');
    this.objects.chakrams.forEach((o,i)=>{const body=bodies[i];o.visible=!!body;if(body)o.position.copy(v(Number(body.dataset.cx)/100,Number(body.dataset.cy)/100));});
    const ice=state.iceBlock;this.objects.ice.visible=!!ice;if(ice){this.objects.ice.position.copy(v(ice.x,ice.y,ice.r*R*.66));this.objects.ice.scale.set(ice.r*R*.86,ice.r*R*1.15,ice.r*R*.86)}
    this.objects.tornadoes.forEach((o,i)=>{const w=state.waterTornadoes[i];o.visible=!!w;if(w){o.position.copy(v(w.x,w.y));o.rotation.y=performance.now()*.001}});this.objects.mines.forEach((o,i)=>{const m=state.mines[i];o.visible=!!m&&!m.cleared;if(o.visible)o.position.copy(v(m.x,m.y,.55));});
    const lesson=window.__P2_TEACHING__?.guide();this.coachRing.visible=this.coachPost.visible=!!lesson;if(lesson){this.coachRing.position.copy(v(lesson.x,lesson.y,.16));this.coachPost.position.copy(v(lesson.x,lesson.y,1.25+.15*Math.sin(performance.now()*.003)));}
    const me=players[state.playerRole],target=v(me.x,me.y,1.4),dist=this.distance;this.camera.position.copy(target).add(new THREE.Vector3(Math.sin(this.orbit)*Math.cos(this.pitch)*dist,Math.sin(this.pitch)*dist,Math.cos(this.orbit)*Math.cos(this.pitch)*dist));this.camera.lookAt(target.clone().add(new THREE.Vector3(-Math.sin(this.orbit)*3,0,-Math.cos(this.orbit)*3)));if(lesson){const lessonCamera=this.overhead?this.top:this.camera;lessonCamera.updateMatrixWorld();window.__P2_TEACHING__?.place(v(lesson.x,lesson.y,.16).project(lessonCamera));}this.scene.background.set(document.documentElement.dataset.theme==='light'?'#5b5148':'#111722');this.renderer.render(this.scene,this.overhead?this.top:this.camera);
  }
}
// A non-WebGL device still shows the exact same canonical coaching target.
function bindFallbackCoach(tutorial){
  const ns='http://www.w3.org/2000/svg',svg=$('arenaSvg'),g=document.createElementNS(ns,'g');
  g.id='p2-fallback-coach-marker';g.setAttribute('pointer-events','none');g.setAttribute('aria-hidden','true');g.style.display='none';
  const ring=document.createElementNS(ns,'circle');for(const [k,val] of Object.entries({r:7,fill:'none',stroke:'#56edf5','stroke-width':2.2}))ring.setAttribute(k,String(val));
  const cross=document.createElementNS(ns,'path');for(const [k,val] of Object.entries({d:'M -3 0 H 3 M 0 -3 V 3',stroke:'#56edf5','stroke-width':1.4,fill:'none'}))cross.setAttribute(k,String(val));
  g.append(ring,cross);svg.append(g);
  function loop(){requestAnimationFrame(loop);const goal=tutorial.guide();g.style.display=goal?'':'none';if(goal){g.setAttribute('transform',`translate(${goal.x*100}, ${goal.y*100})`);tutorial.place({x:goal.x/1.2,y:-goal.y/1.2});}}
  loop();
}
function initialise(){const tutorial=createTutorial(bridge);let arena;try{arena=new P2Arena()}catch(e){const p=document.createElement('p');p.className='p2-webgl-fallback';p.textContent='此裝置未能啟用 WebGL 2，保留原本 2D 練習版本，機制判定完全相同。';box.after(p);bindFullscreenLayout();bindFallbackCoach(tutorial);return;}
  const cv=arena.renderer.domElement,controls=document.createElement('div'),badge=document.createElement('div');controls.className='p2-camera';badge.className='p2-view-label';box.append(badge);box.after(controls);
  const btn=(name,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.addEventListener('click',()=>{fn();cv.focus({preventScroll:true})});controls.append(b);return b;};const toggle=btn('V 戰術俯視',()=>arena.overhead=!arena.overhead);btn('−',()=>arena.zoom(3));btn('+',()=>arena.zoom(-3));btn('↶',()=>arena.drag(32,0));btn('↷',()=>arena.drag(-32,0));btn('鏡頭復位',()=>arena.reset());const note=document.createElement('span');note.textContent='WASD 依鏡頭走位（右鍵 W 前進、A/D 側移；V 俯視北向）｜左鍵點擊走位、拖曳只轉鏡頭｜右鍵鎖定並轉角色面向・鬆開解鎖｜觸控走位・滾輪縮放';controls.append(note);
  bindFullscreenLayout();
  bindTouchFullscreenPlay({active:()=>['running','paused'].includes(document.body.dataset.teaRun),watch:document.body,attributes:['data-tea-run'],landscapeOnly:true});
  const hint=$('arenaControlHint');if(hint)hint.textContent='P 暫停・R 重試｜3D 場地與 2D 判定共用同一套腳本';
  window.addEventListener('keydown',e=>{if(e.code==='KeyV'&&!e.repeat&&!['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)){e.preventDefault();arena.overhead=!arena.overhead}});let active=null;
  const alignFacing=()=>{if(!arena.overhead)bridge.face(Math.atan2(-Math.cos(arena.orbit),-Math.sin(arena.orbit)))};
  const mouseOrbit=bindRightOrbit(cv,{drag:(dx,dy)=>{arena.drag(dx,dy);alignFacing()},focus:()=>cv.focus({preventScroll:true}),onStart:()=>{active=null;alignFacing()}});
  // P2's canonical world uses +x east, +y south. For a perspective orbit of θ,
  // W is camera-forward (-sinθ,-cosθ) and D is camera-right (cosθ,-sinθ).
  // The existing core normalizes the rotated vector, so speed and diagonal
  // magnitude are unchanged; click-to-move stays in canonical world coordinates.
  window.__P2_CAMERA_INPUT__={movement:(x,y)=>{if(arena.overhead)return {x,y};const c=Math.cos(arena.orbit),s=Math.sin(arena.orbit);return {x:x*c+y*s,y:-x*s+y*c}},lockedFacing:()=>!arena.overhead&&mouseOrbit.isHeld()?Math.atan2(-Math.cos(arena.orbit),-Math.sin(arena.orbit)):null};
  const DRAG_THRESHOLD=6;
  cv.addEventListener('pointerdown',e=>{if(active!==null||mouseOrbit.isHeld()||(e.pointerType==='mouse'&&e.button!==0&&e.button!==1))return;cv.focus({preventScroll:true});if(e.pointerType!=='mouse')e.preventDefault();const touch=e.pointerType!=='mouse';active={id:e.pointerId,touch,orbit:!touch&&(e.button===1||e.shiftKey),button:e.button,x:e.clientX,y:e.clientY,originX:e.clientX,originY:e.clientY};cv.setPointerCapture(e.pointerId);if(touch)arena.point(e)});
  cv.addEventListener('mousedown',e=>{if(active&&!active.touch&&active.button===0&&e.button!==0)active=null;if(e.button===1||(e.button===0&&e.shiftKey))e.preventDefault()});
  cv.addEventListener('pointermove',e=>{if(active?.id!==e.pointerId||mouseOrbit.isHeld())return;if(!active.touch&&(!(e.buttons&(active.button===1?4:1))||(active.button===0&&(e.buttons&~1)))){active=null;return;}if(active.touch){arena.point(e);return;}if(!active.orbit&&Math.hypot(e.clientX-active.originX,e.clientY-active.originY)>=DRAG_THRESHOLD){active.orbit=true;active.x=active.originX;active.y=active.originY;}if(active.orbit){arena.drag(e.clientX-active.x,e.clientY-active.y);active.x=e.clientX;active.y=e.clientY;}});
  cv.addEventListener('pointerup',e=>{if(active?.id!==e.pointerId)return;const clicked=!active.touch&&!active.orbit&&!mouseOrbit.isHeld()&&active.button===0&&e.button===0&&e.buttons===0&&Math.hypot(e.clientX-active.originX,e.clientY-active.originY)<DRAG_THRESHOLD;active=null;if(clicked)arena.point(e);});
  for(const k of ['pointercancel','lostpointercapture'])cv.addEventListener(k,e=>{if(active?.id===e.pointerId)active=null;});
  window.addEventListener('blur',()=>{active=null;});document.addEventListener('visibilitychange',()=>{if(document.hidden)active=null;});cv.addEventListener('webglcontextlost',()=>mouseOrbit.release());
  cv.addEventListener('wheel',e=>{e.preventDefault();arena.zoom(Math.sign(e.deltaY)*2)},{passive:false});
  // The early shared head script owns theme; do not replay stale iframe query.
  function loop(){requestAnimationFrame(loop);if(mouseOrbit.isHeld())alignFacing();arena.render();badge.textContent=arena.overhead?'北向俯視':`${['北','西北','西','西南','南','東南','東','東北'][((Math.round(arena.orbit/(Math.PI/4))%8)+8)%8]}向視角`;toggle.textContent=arena.overhead?'V 第三人稱':'V 戰術俯視';}
  window.__P2_3D__={snapshot:()=>({overhead:arena.overhead,orbit:arena.orbit,mouseOrbit:mouseOrbit.snapshot(),pitch:arena.pitch,distance:arena.distance,renderCalls:arena.renderer.info.render.calls,triangles:arena.renderer.info.render.triangles,actors:Object.keys(arena.actors),visibleChakrams:arena.objects.chakrams.filter(o=>o.visible).map(o=>[o.position.x/R,o.position.z/R]),coachMarker:arena.coachRing.visible?[arena.coachRing.position.x/R,arena.coachRing.position.z/R]:null,worldPositions:Object.fromEntries(Object.entries(arena.actors).map(([r,a])=>[r,[a.group.position.x/R,a.group.position.z/R]]))})};loop();
}
initialise();

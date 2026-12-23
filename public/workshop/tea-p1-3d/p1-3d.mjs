// The original 2D P1 script owns the simulation; this adapter renders the same
// canonical coordinates, actors and canvas telegraphs as an interactive 3D scene.
import * as THREE from '../tea1211-3d/three.module.min.js';
import {bindRightOrbit} from '../shared/right-orbit.mjs';
import {bindFullscreenLayout} from './fullscreen-layout.mjs';
import {createTutorial} from './tutorial.mjs';
const bridge=window.__P1_VIEW__, floorCanvas=document.getElementById('arena'),box=floorCanvas.parentElement;
const $=id=>document.getElementById(id), R=20,D=Math.PI/180;
const v=(p,h=0)=>new THREE.Vector3(p[0]*R,h,p[1]*R);
const mat=(c,roughness=.65,metalness=.2)=>new THREE.MeshStandardMaterial({color:c,roughness,metalness});
const mesh=(g,m,p,x=0,y=0,z=0)=>{let o=new THREE.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o;};
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function labelSprite(parent,size=2.1){const c=document.createElement('canvas');c.width=256;c.height=128;const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,depthTest:false}));s.scale.set(size*2,size,1);s.renderOrder=20;parent.add(s);return {s,c,tex,key:''};}
function updateLabel(o,name,color,tags=[],selected=false){const key=JSON.stringify([name,color,tags,selected]);if(key===o.key)return;o.key=key;const ctx=o.c.getContext('2d');ctx.clearRect(0,0,256,128);ctx.fillStyle=selected?'#142c3d':'#181c24ee';ctx.strokeStyle=selected?'#73e5ff':color;ctx.lineWidth=5;ctx.font='bold 38px sans-serif';const labelW=Math.min(250,Math.max(112,ctx.measureText(name).width+24));ctx.beginPath();ctx.roundRect((256-labelW)/2,3,labelW,54,15);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,128,30,labelW-16);const w=Math.min(46,Math.floor(250/Math.max(1,tags.length))),start=128-tags.length*w/2;tags.forEach(([t,c],i)=>{const x=start+i*w;ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x+2,63,w-4,40,7);ctx.fill();ctx.strokeStyle='#111b28';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#fff';ctx.font=`bold ${t.length>2?20:29}px sans-serif`;ctx.fillText(t,x+w/2,83);});o.tex.needsUpdate=true;o.s.renderOrder=selected?23:20;}
function actor(parent,color){const group=new THREE.Group(),body=new THREE.Group();parent.add(group);group.add(body);const plate=mat(color,.49,.35),dark=mat('#242b3a'),metal=mat('#aaa8a0',.42,.46);mesh(new THREE.CylinderGeometry(.58,.43,1.10,12),plate,body,0,1.35,0);mesh(new THREE.SphereGeometry(.41,16,10),metal,body,0,2.17,0);mesh(new THREE.BoxGeometry(.47,.16,.12),dark,body,0,2.19,.36);for(const s of [-1,1]){mesh(new THREE.CapsuleGeometry(.18,.66,5,8),plate,body,s*.64,1.28,0).rotation.z=s*.18;mesh(new THREE.CapsuleGeometry(.17,.5,5,8),dark,body,s*.26,.55,0);mesh(new THREE.BoxGeometry(.38,.22,.48),metal,body,s*.26,.12,.10);}const tag=labelSprite(group,3.15);tag.s.position.y=3.5;return {group,body,tag};}
const roleColor=r=>r.startsWith('D')?'#dd7e78':r.startsWith('H')?'#8ace9c':'#7aaee4';
function liquid(parent){
  const group=new THREE.Group(),body=new THREE.Group(),slate=mat('#53768b',.25,.22),core=mat('#93d1e5',.25,.15);parent.add(group);group.add(body);
  mesh(new THREE.SphereGeometry(1.5,20,14),slate,body,0,1.8,0).scale.set(.88,1.3,.72);
  mesh(new THREE.SphereGeometry(.65,20,12),core,body,0,3.65,0);
  for(const s of [-1,1]){mesh(new THREE.CapsuleGeometry(.38,1.38,8,10),slate,body,s*1.18,2.0,0).rotation.z=-s*.44;mesh(new THREE.CapsuleGeometry(.38,.85,8,10),slate,body,s*.55,.62,0);}
  const tag=labelSprite(group,3.6);tag.s.position.y=5;updateLabel(tag,'本體','#78c5df');
  return {group,body,tag};
}
function hand(parent){
  const group=new THREE.Group(),body=new THREE.Group(),palms=new THREE.Group(),fist=new THREE.Group(),blue=mat('#6baac7',.28,.3);parent.add(group);group.add(body);body.add(palms,fist);
  mesh(new THREE.BoxGeometry(1.9,1.4,.9),blue,palms,0,1.15,0);
  for(let i=0;i<4;i++)mesh(new THREE.CapsuleGeometry(.21,1.02,6,8),blue,palms,-.66+i*.44,2.17+(i===1||i===2?.16:0),0).rotation.z=(i-1.5)*.07;
  mesh(new THREE.CapsuleGeometry(.25,.75,6,8),blue,palms,-1.02,1.3,.20).rotation.z=.6;
  mesh(new THREE.IcosahedronGeometry(1.28,2),blue,fist,0,1.4,0).scale.set(1.12,1,.9);
  const tag=labelSprite(group,3.6);tag.s.position.y=4.2;return {group,body,tag,palms,fist};
}
function doll(parent){
  const group=new THREE.Group();parent.add(group);const brown=mat('#b27555'),dark=mat('#61443a'),metal=mat('#bc9e80');
  mesh(new THREE.CylinderGeometry(.50,.44,.9,8),brown,group,0,.67,0);mesh(new THREE.SphereGeometry(.42,12,8),metal,group,0,1.5,0);
  for(const side of [-1,1]){mesh(new THREE.BoxGeometry(.22,.7,.26),dark,group,side*.55,.8,0);mesh(new THREE.BoxGeometry(.30,.42,.30),dark,group,side*.23,.25,0);}
  return group;
}
class Arena3D{
  constructor(){
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color('#111722');
    this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    const cv=this.renderer.domElement;cv.id='p1-3d-canvas';cv.tabIndex=0;cv.setAttribute('aria-label','絕亞歷山大 P1 活水 3D 競技場');
    this.scene.add(new THREE.HemisphereLight('#e7eeff','#675245',2.3));const sun=new THREE.DirectionalLight('#ffdfb1',2.15);sun.position.set(-12,32,18);this.scene.add(sun);const rim=new THREE.DirectionalLight('#83b8ee',1.4);rim.position.set(20,12,-18);this.scene.add(rim);
    mesh(new THREE.CylinderGeometry(22,21.4,.85,96),mat('#59402d',.5,.5),this.scene,0,-.43,0);
    mesh(new THREE.CylinderGeometry(21.4,20,1.1,96),mat('#262830',.6,.55),this.scene,0,-1.38,0);
    // The texture size is exact: 305 canvas pixels per normalized arena radius.
    this.floor=new THREE.CanvasTexture(floorCanvas);this.floor.colorSpace=THREE.SRGBColorSpace;this.floor.anisotropy=Math.min(4,this.renderer.capabilities.getMaxAnisotropy());
    mesh(new THREE.PlaneGeometry(720/305*R,720/305*R).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:this.floor}),this.scene,0,.02,0);
    this.actors=Object.fromEntries(bridge.read().roles.map(r=>[r,actor(this.scene,roleColor(r))]));
    this.body=liquid(this.scene);this.hand=hand(this.scene);this.dolls=Array.from({length:4},()=>doll(this.scene));
    this.orbs=Array.from({length:2},()=>{const group=new THREE.Group();this.scene.add(group);mesh(new THREE.SphereGeometry(.9,24,16),new THREE.MeshStandardMaterial({color:'#76d9f5',emissive:'#3188bc',emissiveIntensity:.6,roughness:.22}),group,0,1,0);mesh(new THREE.TorusGeometry(1.02,.065,8,32),new THREE.MeshBasicMaterial({color:'#c7f9ff'}),group,0,1,0);return group});
    this.columns=Array.from({length:3},()=>{const g=new THREE.Group();this.scene.add(g);mesh(new THREE.CylinderGeometry(1.35,1.8,3,28,1,true),new THREE.MeshBasicMaterial({color:'#6bc3e9',transparent:true,opacity:.30,depthWrite:false,side:THREE.DoubleSide}),g,0,1.5,0);for(let i=0;i<3;i++)mesh(new THREE.TorusGeometry(1.55-i*.1,.07,7,32),new THREE.MeshBasicMaterial({color:'#b3edff',transparent:true,opacity:.65}),g,0,.24+i*1.05,0).rotation.x=Math.PI/2;return g;});
    this.marker=mesh(new THREE.RingGeometry(1.0,1.15,64).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#56edf5',transparent:true,opacity:.95,depthWrite:false,side:THREE.DoubleSide}),this.scene,0,.1,0);this.marker.renderOrder=8;
    this.post=mesh(new THREE.ConeGeometry(.27,.58,12),new THREE.MeshBasicMaterial({color:'#56edf5'}),this.scene);this.post.rotation.x=Math.PI;
    this.selectedRing=mesh(new THREE.RingGeometry(.86,1.04,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#73e5ff',depthWrite:false,side:THREE.DoubleSide}),this.scene,0,.1,0);
    this.camera=new THREE.PerspectiveCamera(56,1,.1,180);this.top=new THREE.OrthographicCamera(-25,25,25,-25,.1,160);this.top.position.set(0,65,0);this.top.up.set(0,0,-1);this.top.lookAt(0,0,0);
    this.overhead=false;this.orbit=0;this.pitch=52*D;this.distance=27;this.ray=new THREE.Raycaster();this.plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
    box.classList.add('p1-webgl');box.append(cv);floorCanvas.tabIndex=-1;bridge.use3D(true);
    this.fit();this.resize=new ResizeObserver(()=>this.fit());this.resize.observe(box);
  }
  fit(){const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h,false);let a=w/h;this.camera.aspect=a;this.camera.updateProjectionMatrix();Object.assign(this.top,{left:-25*Math.max(a,1),right:25*Math.max(a,1),top:25*Math.max(1,1/a),bottom:-25*Math.max(1,1/a)});this.top.updateProjectionMatrix();}
  reset(){this.orbit=0;this.pitch=52*D;this.distance=27;this.overhead=false;}
  drag(dx,dy){if(!this.overhead){this.orbit-=dx*.008;this.pitch=clamp(this.pitch+dy*.006,.28,1.4);}}
  zoom(d){this.distance=clamp(this.distance+d,12,60);}
  point(e){const b=this.renderer.domElement.getBoundingClientRect();this.ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:1-(e.clientY-b.top)/b.height*2},this.overhead?this.top:this.camera);const out=new THREE.Vector3();if(this.ray.ray.intersectPlane(this.plane,out))bridge.target(bridge.rotate([out.x/R,out.z/R],-bridge.read().state.deg));}
  render(){
    const {state:s,roles,role}=bridge.read(),world=(p,h=0)=>v(bridge.rotate(p,s.deg),h);
    this.floor.needsUpdate=true;
    for(const r of roles){const p=s.actors[r],a=this.actors[r],me=r===role;const d=bridge.rotate(p.face,s.deg);a.group.position.copy(world(p.p));a.body.rotation.y=Math.atan2(d[0],d[1]);a.body.rotation.z=p.hp>0?0:Math.PI/2;const tags=[];if(p.water>s.t)tags.push(['水弱','#17609c']);if(p.exhaust)tags.push(['蒸'+p.exhaust,'#b05e29']);if(p.mit>s.t)tags.push(['減傷','#488551']);updateLabel(a.tag,r,roleColor(r),tags,me);const size=this.overhead?(me?4.1:3.6):(me?3.45:3);a.tag.s.scale.set(size*2,size,1);}
    const me=s.actors[role];this.selectedRing.position.copy(world(me.p,.1));
    for(const [a,b] of [[this.body,s.body],[this.hand,s.hand]]){a.group.position.copy(world(b.p));const d=bridge.rotate(b.face,s.deg);a.body.rotation.y=Math.atan2(d[0],d[1]);}
    this.hand.group.visible=s.split;this.hand.palms.visible=s.palm==='open';this.hand.fist.visible=s.palm!=='open';updateLabel(this.hand.tag,s.palm==='open'?'手・掌':'手','#78c5df');
    this.columns.forEach((g,i)=>{g.visible=s.split;g.position.copy(world(s.cols[i]));});
    this.dolls.forEach((g,i)=>{g.visible=s.t>=33&&!s.dolls[i].fed;g.position.copy(world(s.dolls[i].p));});
    this.orbs.forEach((g,i)=>{const o=s.orbs[i];g.visible=!!o&&!o.gone;if(o)g.position.copy(world(o.p));});
    const lesson=window.__P1_TEACHING__?.guide();this.marker.visible=this.post.visible=!!lesson&&s.state!=='passed'&&s.state!=='failed';if(this.marker.visible){this.marker.position.copy(world(lesson,.13));this.post.position.copy(world(lesson,1.1));}
    const target=world(me.p,1.4),dist=this.distance;this.camera.position.copy(target).add(new THREE.Vector3(Math.sin(this.orbit)*Math.cos(this.pitch)*dist,Math.sin(this.pitch)*dist,Math.cos(this.orbit)*Math.cos(this.pitch)*dist));this.camera.lookAt(target.clone().add(new THREE.Vector3(-Math.sin(this.orbit)*3,0,-Math.cos(this.orbit)*3)));
    const camera=this.overhead?this.top:this.camera;camera.updateMatrixWorld();if(lesson){const p=world(lesson,.1).project(camera);window.__P1_TEACHING__.place(p.x,p.y);}
    this.scene.background.set(document.documentElement.dataset.theme==='light'?'#5b5148':'#111722');this.renderer.render(this.scene,camera);
  }
}
const coach=createTutorial(bridge,box);
function initialise(){
  let arena;try{arena=new Arena3D()}catch(e){const p=document.createElement('p');p.className='p1-webgl-fallback';p.textContent='此裝置未能啟用 WebGL 2，保留原本 2D 練習版本，機制判定完全相同。';box.after(p);box.classList.remove('p1-webgl');$('p1-3d-canvas')?.remove();floorCanvas.tabIndex=0;bridge.use3D(false);bindFullscreenLayout();return;}
  const cv=arena.renderer.domElement,controls=document.createElement('div'),badge=document.createElement('div');controls.className='p1-camera';badge.className='p1-view-label';box.append(badge);box.after(controls);
  const btn=(name,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.addEventListener('click',()=>{fn();cv.focus({preventScroll:true})});controls.append(b);return b;};
  const toggle=btn('V 戰術俯視',()=>arena.overhead=!arena.overhead);btn('−',()=>arena.zoom(3));btn('+',()=>arena.zoom(-3));btn('↶',()=>arena.drag(32,0));btn('↷',()=>arena.drag(-32,0));btn('鏡頭復位',()=>arena.reset());
  const note=document.createElement('span');note.textContent='WASD 依鏡頭走位（右鍵 W 前進、A/D 側移；V 俯視北向）｜左鍵點擊走位、拖曳只轉鏡頭｜右鍵鎖定並轉角色面向・鬆開解鎖｜觸控走位・滾輪縮放';controls.append(note);
  bindFullscreenLayout();
  window.addEventListener('keydown',e=>{if(e.code==='KeyV'&&!e.repeat&&!['INPUT','SELECT','TEXTAREA','BUTTON'].includes(e.target.tagName)){e.preventDefault();arena.overhead=!arena.overhead}});
  let active=null;
  const canonicalFace=()=>bridge.rotate([-Math.sin(arena.orbit),-Math.cos(arena.orbit)],-bridge.read().state.deg);
  const alignFacing=()=>{if(!arena.overhead)bridge.face(canonicalFace())};
  const mouseOrbit=bindRightOrbit(cv,{drag:(dx,dy)=>{arena.drag(dx,dy);alignFacing()},focus:()=>cv.focus({preventScroll:true}),onStart:()=>{active=null;bridge.stop();alignFacing()}});
  window.__P1_CAMERA_INPUT__={movement:([x,y])=>{if(arena.overhead)return[x,y];const c=Math.cos(arena.orbit),s=Math.sin(arena.orbit);return [x*c+y*s,-x*s+y*c]},lockedFacing:()=>!arena.overhead&&mouseOrbit.isHeld()?canonicalFace():null};
  const threshold=6;
  cv.addEventListener('pointerdown',e=>{if(active!==null||mouseOrbit.isHeld()||(e.pointerType==='mouse'&&e.button!==0&&e.button!==1))return;cv.focus({preventScroll:true});const touch=e.pointerType!=='mouse';if(touch)e.preventDefault();active={id:e.pointerId,touch,orbit:!touch&&(e.button===1||e.shiftKey),button:e.button,x:e.clientX,y:e.clientY,originX:e.clientX,originY:e.clientY};cv.setPointerCapture(e.pointerId);if(touch)arena.point(e);});
  cv.addEventListener('pointermove',e=>{if(active?.id!==e.pointerId||mouseOrbit.isHeld())return;if(!active.touch&&(!(e.buttons&(active.button===1?4:1))||(active.button===0&&(e.buttons&~1)))){active=null;return;}if(active.touch){arena.point(e);return;}if(!active.orbit&&Math.hypot(e.clientX-active.originX,e.clientY-active.originY)>=threshold){active.orbit=true;active.x=active.originX;active.y=active.originY;}if(active.orbit){arena.drag(e.clientX-active.x,e.clientY-active.y);active.x=e.clientX;active.y=e.clientY;}});
  cv.addEventListener('pointerup',e=>{if(active?.id!==e.pointerId)return;const click=!active.touch&&!active.orbit&&!mouseOrbit.isHeld()&&active.button===0&&e.button===0&&e.buttons===0&&Math.hypot(e.clientX-active.originX,e.clientY-active.originY)<threshold;active=null;if(click)arena.point(e);});
  for(const k of ['pointercancel','lostpointercapture'])cv.addEventListener(k,e=>{if(active?.id===e.pointerId)active=null;});
  window.addEventListener('blur',()=>{active=null;bridge.stop()});cv.addEventListener('webglcontextlost',()=>mouseOrbit.release());
  cv.addEventListener('wheel',e=>{e.preventDefault();arena.zoom(Math.sign(e.deltaY)*2)},{passive:false});
  function loop(){requestAnimationFrame(loop);if(mouseOrbit.isHeld())alignFacing();arena.render();badge.textContent=arena.overhead?'北向俯視':`${['北','西北','西','西南','南','東南','東','東北'][((Math.round(arena.orbit/(Math.PI/4))%8)+8)%8]}向視角`;toggle.textContent=arena.overhead?'V 第三人稱':'V 戰術俯視';}
  window.__P1_3D__={snapshot:()=>({overhead:arena.overhead,orbit:arena.orbit,mouseOrbit:mouseOrbit.snapshot(),pitch:arena.pitch,distance:arena.distance,renderCalls:arena.renderer.info.render.calls,triangles:arena.renderer.info.render.triangles,actors:Object.keys(arena.actors),coachMarker:arena.marker.visible?[arena.marker.position.x/R,arena.marker.position.z/R]:null,worldPositions:Object.fromEntries(Object.entries(arena.actors).map(([r,a])=>[r,[a.group.position.x/R,a.group.position.z/R]]))})};loop();
}
initialise();

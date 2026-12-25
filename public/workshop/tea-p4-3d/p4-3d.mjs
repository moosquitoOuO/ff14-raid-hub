import {bindCenteredFullscreen} from '../shared/centered-fullscreen.mjs';
import * as THREE from '../tea1211-3d/three.module.min.js';
import {bindRightOrbit} from '../shared/right-orbit.mjs';
import {installTeaching} from './tutorial.mjs';
const $=s=>document.querySelector(s), scale=20/260, TAU=Math.PI*2, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function whenReady(){
  const bridge=window.__P4_VIEW__,board=$('[data-testid="arena-canvas"]');
  if(!bridge||!board){requestAnimationFrame(whenReady);return;}
  initialise(bridge,board);
}
function initialise(bridge,board){
  const box=board.parentElement,coach=installTeaching(bridge,box);
  const controls=document.createElement('div');controls.className='p4-camera';box.after(controls);
  const badge=document.createElement('div');badge.className='p4-view-badge';box.append(badge);
  let arena=null,mouseOrbit=null,overhead=false,orbit=0,pitch=.87,distance=28,active=null;
  function button(name,fn){const el=document.createElement('button');el.type='button';el.textContent=name;el.addEventListener('click',()=>{fn();(arena?.renderer.domElement??board).focus({preventScroll:true})});controls.append(el);return el;}
  const layout=bindCenteredFullscreen({layout:document.querySelector('.p4-main'),board:box,topControls:document.querySelector('.tea-controls'),extras:[controls,...document.querySelectorAll('.p4-arena-card > .tea-touch,.p4-arena-card > .tea-touch-skills,.p4-arena-card > .p4-webgl-note')],flagRoot:document.body,flag:'p4Fullscreen',boardVar:'--p4-fullscreen-arena',sidebarVar:'--p4-fullscreen-sidebar',onChange:()=>arena?.fit()});
  const fitFullscreen=layout.schedule;
  window.addEventListener('keydown',e=>{if(e.code==='KeyP'&&!e.repeat&&!coach.active()&&!['INPUT','SELECT','TEXTAREA','BUTTON'].includes(e.target.tagName)){e.preventDefault();const pause=document.querySelector('#tea-pause');if(pause&&!pause.disabled)pause.click();}});
  const fsBtn=button('全螢幕',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(layout.full()&&parent!==window)await parent.document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{badge.textContent='此瀏覽器不支援內嵌全螢幕';}fitFullscreen();});fsBtn.id='p4-fullscreen';
  const seedLabel=document.createElement('label');seedLabel.textContent='隨機種子 ';
  const seed=document.createElement('input');seed.type='number';seed.min='1';seed.max='4294967295';seed.step='1';seed.value=String(bridge.read().seed);seedLabel.append(seed);controls.append(seedLabel);
  button('套用種子',()=>bridge.seed(Number(seed.value)));
  button('隨機新種子',()=>{seed.value=String(crypto.getRandomValues(new Uint32Array(1))[0]||1);bridge.seed(Number(seed.value));});
  const tips=document.createElement('span');tips.textContent='E／Esc 收刀 · Shift 疾跑 · Space 跳躍 · R 重試；全程為五段走位練習（兩輪地火），坦克死刑僅演出。';controls.append(tips);
  function vector(p,h=0){return new THREE.Vector3(p.x*scale,h,p.y*scale)}
  function mat(c){return new THREE.MeshStandardMaterial({color:c,roughness:.55,metalness:.18})}
  function mesh(parent,geo,m,x=0,y=0,z=0){const obj=new THREE.Mesh(geo,m);obj.position.set(x,y,z);parent.add(obj);return obj;}
  function sprite(parent){const c=document.createElement('canvas');c.width=256;c.height=128;const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const obj=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,depthTest:false}));parent.add(obj);obj.renderOrder=20;return{c,tex,obj,key:''};}
  function label(s,txt,color,selected){
    const k=JSON.stringify([txt,color,selected]);if(k===s.key)return;s.key=k;const ctx=s.c.getContext('2d');
    ctx.clearRect(0,0,256,128);ctx.fillStyle='rgba(12,21,31,.86)';ctx.beginPath();ctx.roundRect(35,25,186,65,12);ctx.fill();ctx.strokeStyle=selected?'#55ecf1':color;ctx.lineWidth=4;ctx.stroke();ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=txt.length>7?'bold 19px sans-serif':txt.length>4?'bold 26px sans-serif':'bold 38px sans-serif';ctx.fillText(txt,128,57,173);
    s.tex.needsUpdate=true;
  }
  function actor(scene,color){
    const group=new THREE.Group(),body=new THREE.Group();group.add(body);scene.add(group);
    const armor=mat(color),dark=mat('#243142'),skin=mat('#f7d5b5');
    mesh(body,new THREE.CapsuleGeometry(.32,.56,4,10),armor,0,.98,0);
    mesh(body,new THREE.SphereGeometry(.24,12,8),skin,0,1.61,0);
    for(const x of [-.37,.37])mesh(body,new THREE.CapsuleGeometry(.1,.43,3,7),dark,x,.99,0);
    for(const x of [-.15,.15])mesh(body,new THREE.CapsuleGeometry(.12,.34,4,8),dark,x,.36,0);
    const dir=mesh(body,new THREE.ConeGeometry(.21,.46,3),new THREE.MeshBasicMaterial({color:'#f7de91'}),0,.14,.66);dir.rotation.x=Math.PI/2;
    const ring=mesh(group,new THREE.RingGeometry(.6,.72,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#53eef4',side:THREE.DoubleSide,transparent:true,opacity:.9,depthWrite:false}),0,.12,0);ring.visible=false;
    const tag=sprite(group);tag.obj.position.y=2.08;
    return{group,body,ring,tag};
  }
  function alexander(scene,color){
    const group=new THREE.Group(),body=new THREE.Group();group.add(body);scene.add(group);
    const gold=mat(color),steel=mat('#303840'),glow=new THREE.MeshBasicMaterial({color:'#fff0a5'});
    mesh(body,new THREE.CylinderGeometry(.88,1.15,2.45,10),steel,0,1.55,0);
    mesh(body,new THREE.OctahedronGeometry(1.02),gold,0,2.82,0);
    mesh(body,new THREE.OctahedronGeometry(.54),glow,0,3.83,0);
    for(const i of [-1,1]){
      const wing=mesh(body,new THREE.BoxGeometry(.18,2.6,1.05),gold,i*1.27,2.5,0);wing.rotation.z=i*.66;
      mesh(body,new THREE.BoxGeometry(.65,.7,1.3),gold,i*.55,.42,.11);
    }
    return{group,body,gold,glow};
  }
  try {
    const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.domElement.id='p4-3d-canvas';renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','絕亞 P4 立體競技場');box.append(renderer.domElement);box.classList.add('p4-webgl');
    const scene=new THREE.Scene();scene.background=new THREE.Color('#111722');scene.add(new THREE.HemisphereLight('#e7eeff','#766047',2.4));const light=new THREE.DirectionalLight('#ffdfad',2.2);light.position.set(-10,32,14);scene.add(light);
    mesh(scene,new THREE.CylinderGeometry(20.65,20.2,1,96),mat('#674c34'),0,-.55,0);
    mesh(scene,new THREE.CylinderGeometry(20.3,19.8,1.2,96),mat('#262b33'),0,-1.6,0);
    // Exact live canvas is the floor-telegraph texture from the same engine:
    // no reimplementation of circles, ray widths, tether paths or timing.
    const tex=new THREE.CanvasTexture(bridge.floor());tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
    const geometry=new THREE.CircleGeometry(20,96).rotateX(-Math.PI/2);
    const uv=geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,.5+(uv.getX(i)-.5)*520/640,.5+(uv.getY(i)-.5)*520/640);
    mesh(scene,geometry,new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}),0,.035,0);
    const state=bridge.read();const actors=Object.fromEntries(state.roles.map(r=>[r,actor(scene,state.colors[r])]));
    const boss=alexander(scene,'#e0ba66'),clones=Array.from({length:4},()=>alexander(scene,'#8a8c91'));
    const goldenGhosts=Object.fromEntries(state.roles.map(r=>{
      const avatar=actor(scene,'#f9d97a');
      avatar.body.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.6;o.material.depthWrite=false;}});
      const aura=mesh(avatar.group,new THREE.SphereGeometry(.4,10,8),new THREE.MeshBasicMaterial({color:'#f6d96d',transparent:true,opacity:.9}),0,2.8,0);
      const blade=mesh(avatar.group,new THREE.BoxGeometry(.24,1.8,.22),new THREE.MeshBasicMaterial({color:"#fff8dd"}),0,4.05,0);
      const tip=mesh(avatar.group,new THREE.ConeGeometry(.22,.55,4),blade.material,0,5.2,0);
      const hilt=mesh(avatar.group,new THREE.BoxGeometry(.9,.13,.24),blade.material,0,3.38,0);
      return[r,{...avatar,aura,blade,tip,hilt}];
    }));
    const greenOrbs=Array.from({length:8},()=>mesh(scene,new THREE.SphereGeometry(1,18,12),new THREE.MeshStandardMaterial({color:'#80f59b',emissive:'#267f48',emissiveIntensity:.7,transparent:true,opacity:.94}),0,0,0));
    const exaOrbs=Object.fromEntries(Object.entries(state.exaTiles).map(([id,tile])=>[id,mesh(scene,new THREE.SphereGeometry(.9,14,10),new THREE.MeshBasicMaterial({color:'#ffe39b',transparent:true,opacity:.88}),tile.x*scale,4.8,tile.y*scale)]));

    const swordTag=sprite(scene);swordTag.obj.scale.set(5,2.5,1);
    const busterRing=mesh(scene,new THREE.RingGeometry(2.4,2.58,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#f8a392',side:THREE.DoubleSide,transparent:true,opacity:.86,depthWrite:false}),0,.18,0);
    const cageObjects=Array.from({length:7},()=>{const g=new THREE.Group();scene.add(g);const m=new THREE.MeshBasicMaterial({color:'#f0cd58',transparent:true,opacity:.66,depthWrite:false});mesh(g,new THREE.CylinderGeometry(2.8,2.8,3.2,16,1,true),new THREE.MeshBasicMaterial({color:'#fce08b',transparent:true,opacity:.19,side:THREE.DoubleSide,depthWrite:false}),0,1.65,0);for(let i=0;i<8;i++){let a=i*TAU/8;mesh(g,new THREE.CylinderGeometry(.045,.075,3.2,5),m,Math.cos(a)*2.8,1.65,Math.sin(a)*2.8);}return g;});
    const marker=mesh(scene,new THREE.RingGeometry(.98,1.18,64).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#69efff',transparent:true,opacity:1,depthWrite:false,side:THREE.DoubleSide}),0,.17,0);marker.renderOrder=12;
    const markerArrow=mesh(scene,new THREE.ConeGeometry(.25,.58,12),new THREE.MeshBasicMaterial({color:'#69efff'}),0,1.1,0);markerArrow.rotation.x=Math.PI;
    const camera=new THREE.PerspectiveCamera(56,1,.1,180),top=new THREE.OrthographicCamera(-25,25,25,-25,.1,160);top.position.set(0,65,0);top.up.set(0,0,-1);top.lookAt(0,0,0);
    const ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
    const fit=()=>{let w=box.clientWidth,h=box.clientHeight;if(w===0||h===0)return;renderer.setSize(w,h,false);const a=w/h;camera.aspect=a;camera.updateProjectionMatrix();Object.assign(top,{left:-25*Math.max(a,1),right:25*Math.max(a,1),top:25*Math.max(1,1/a),bottom:-25*Math.max(1,1/a)});top.updateProjectionMatrix()};
    const point=e=>{const b=renderer.domElement.getBoundingClientRect();ray.setFromCamera({x:2*(e.clientX-b.left)/b.width-1,y:1-2*(e.clientY-b.top)/b.height},overhead?top:camera);const out=new THREE.Vector3();if(ray.ray.intersectPlane(plane,out))bridge.target(out.x/scale,out.z/scale)};
    const render=()=>{
      const frame=bridge.read(),{state:s,alphaClones,exaTiles,exaWaves}=frame,p=s.actors.find(a=>a.isPlayer),t=s.simTime;tex.needsUpdate=true;
      for(const a of s.actors){const node=actors[a.slot];node.group.position.copy(vector(a));node.body.rotation.y=Math.PI/2-(a.facing??-Math.PI/2);node.body.position.y=a.isPlayer?Math.sin(frame.jump/.65*Math.PI)*.65:0;node.ring.visible=a.isPlayer;const fw=s.moduleId==='finalWord'&&s.fwBuffAssigned?({bigLight:'大光',smallLight:'小光',bigDark:'大暗',smallDark:'小暗'}[a.fwRole]??''):'';
        label(node.tag,a.slot+(fw?' '+fw:''),state.colors[a.slot],a.isPlayer);const sz=overhead?2.1:1.8;node.tag.obj.scale.set(sz*2,sz,1);}
      swordTag.obj.visible=s.outcome==='playing'&&(s.castKind==='motion'||s.castKind==='stillness');
      if(swordTag.obj.visible){swordTag.obj.position.copy(vector(p,3.4));label(swordTag,s.castKind==='motion'?'行動命令':'靜止命令',s.castKind==='motion'?'#f3f7ff':'#c084fc',false);}
      const buster=!!frame.transition&&frame.interlude>2.4&&(s.moduleId==='alpha'||s.moduleId==='beta');
      busterRing.visible=buster;
      if(buster){const victim=s.actors.find(a=>a.slot===(s.moduleId==='alpha'&&frame.interlude>3?'MT':'ST'));busterRing.position.copy(vector(victim,.18));}
      boss.group.visible=buster||(s.moduleId!=='alpha'&&s.moduleId!=='beta');boss.group.position.set(0,0,0);
      clones.forEach((n,i)=>{n.group.visible=false;n.gold.color.set('#989ba0');n.glow.color.set('#b6c2d0');if(!frame.transition&&s.moduleId==='alpha'&&t>=11.5){const c=alphaClones[i];n.group.visible=!!c;n.group.position.copy(vector(c));n.body.rotation.y=Math.PI/2-c.angle;n.body.scale.setScalar(.82);
        // The canonical safe clone is gold and the three sacrament clones are metallic.
        // No gold cue outside the original observation window for the beta donut.
        if(c.innerIndex===s.alphaSafeInner){n.gold.color.set('#e4b94a');n.glow.color.set('#fff6b5');}
      }});
      for(const a of s.actors){
        const g=goldenGhosts[a.slot],alpha=s.moduleId==='alpha'&&t>=2.5&&t<13.5&&(t<10.5||a.alphaRole==='bigCircle'||a.alphaRole==='none'),beta=s.moduleId==='beta'&&t>=2.5&&t<9.5;
        g.group.visible=alpha||beta;
        const previewSword=alpha&&(t>=3.5&&t<6.5?s.alphaSword1:t>=10.5&&t<13.5?s.alphaSword2:null);
        g.blade.visible=g.tip.visible=g.hilt.visible=!!previewSword;
        if(previewSword)g.blade.material.color.set(previewSword==='motion'?'#fff8dd':'#8853bb');
        if(g.group.visible){const q=alpha?{x:Math.cos(a.id*Math.PI/4+t*.8)*140,y:Math.sin(a.id*Math.PI/4+t*.8)*140}:a.betaRole==='bigLight'?{x:0,y:-215}:a.betaRole==='bigDark'?{x:215,y:0}:{x:Math.cos(t*1.4+a.id*Math.PI/4)*105,y:Math.sin(t*1.4+a.id*Math.PI/4)*105};
          g.group.position.copy(vector(q));g.body.rotation.y=-t*.8;g.ring.visible=a.isPlayer;label(g.tag,a.slot,'#f9d97a',a.isPlayer);g.tag.obj.scale.set(3.6,1.8,1);
          const betaLight=a.betaRole==='bigLight'||a.betaRole==='smallLight';
          g.aura.visible=beta||(alpha&&t>=6.5&&t<10.5&&a.alphaRole!=='none');
          g.aura.material.color.set(beta?(betaLight?'#f9df73':'#bd82ff'):a.alphaRole==='bigCircle'?'#c084fc':a.alphaRole==='lightning'?'#fde047':'#93c5fd');
          g.aura.scale.setScalar(alpha&&a.alphaRole==='bigCircle'?1.8:1);
        }
      }
      if(!frame.transition&&s.moduleId==='beta'&&t>=9.5){
        const initially=[{x:0,y:-242},{x:242,y:0},{x:0,y:242},{x:-242,y:0}];
        clones.forEach((n,i)=>{const id=['A','B','C','D'][i];const pos=s.betaJumpCenters[id]??initially[i];n.group.visible=i===0?t<12.8:t>=12.5;n.group.position.copy(vector(pos));n.body.rotation.y=Math.atan2(-pos.x,-pos.y);n.body.scale.setScalar(.8);});
      }
      greenOrbs.forEach((o,i)=>{o.visible=s.moduleId==='beta'&&t>=9.5&&t<12.8&&(s.betaIsShare?i<2:true);if(o.visible){
        const q=s.betaIsShare?[{x:-40,y:-196},{x:40,y:-196}][i]:[{x:-78,y:-214},{x:-52,y:-184},{x:-26,y:-216},{x:0,y:-186},{x:26,y:-216},{x:52,y:-184},{x:78,y:-214},{x:0,y:-160}][i];
        o.position.copy(vector(q,3.4+.18*Math.sin(t*5+i)));o.scale.setScalar(s.betaIsShare?1.5:.55);
      }});
      const local=s.simTime-s.exaRoundStart;
      for(const [id,o] of Object.entries(exaOrbs)){
        const w=exaWaves[s.exaPattern].findIndex(g=>g.includes(id)),age=local-[.8,2,3.2][w],hit=[5.2,7.2,9.2][w];
        o.visible=s.moduleId==='exatrines'&&age>=0&&local<hit;
        if(o.visible){o.material.color.set(['#f6b945','#74dcee','#bb9cf7'][w]);const tile=exaTiles[id];o.position.copy(vector(tile,3.2+7*(1-Math.min(1,age/1.1)**2)+.18*Math.sin(t*5+w)));}
      }
      cageObjects.forEach((g,i)=>{const c=s.cages[i];g.visible=s.moduleId==='prison'&&!!c&&t>=c.spawnTime;g.position.copy(vector(c??{x:0,y:0}));g.scale.setScalar(c?.locked?1:.92);});
      const lesson=coach.active();marker.visible=markerArrow.visible=!!lesson?.point;
      if(lesson?.point){marker.position.copy(vector(lesson.point,.17));markerArrow.position.copy(vector(lesson.point,1.2+.14*Math.sin(performance.now()*.004)));}
      const target=vector(p,1.25);camera.position.copy(target).add(new THREE.Vector3(Math.sin(orbit)*Math.cos(pitch)*distance,Math.sin(pitch)*distance,Math.cos(orbit)*Math.cos(pitch)*distance));camera.lookAt(target.clone().add(new THREE.Vector3(-Math.sin(orbit)*3,0,-Math.cos(orbit)*3)));
      scene.background.set(document.documentElement.dataset.theme==='light'?'#61564b':'#111722');
      const cam=overhead?top:camera;
      if(lesson?.point){cam.updateMatrixWorld();const q=vector(lesson.point,.15).project(cam);coach.place(clamp((q.x+1)/2,.07,.93),clamp((1-q.y)/2,.07,.93),q.z<1)};
      renderer.render(scene,cam);
    };
    arena={renderer,fit,point,render,actors,goldenGhosts};fit();new ResizeObserver(fit).observe(box);
  } catch(error) {
    console.warn('P4 workshop WebGL unavailable',error);
    const note=document.createElement('p');note.className='p4-webgl-note';note.textContent='此裝置未能啟用 WebGL 2，保留原本 2D 練習與完全相同的機制判定。';controls.after(note);
    badge.textContent='2D 備用模式';
  }
  if(arena){
    const cv=arena.renderer.domElement;
    const toggle=button('V 戰術俯視',()=>overhead=!overhead);
    const drag=(dx,dy)=>{if(!overhead){orbit-=dx*.008;pitch=clamp(pitch+dy*.006,.28,1.4);}};
    const facing=()=>Math.atan2(-Math.cos(orbit),-Math.sin(orbit));
    const align=()=>{if(!overhead)bridge.face(facing())};
    button('−',()=>distance=clamp(distance+3,12,60));button('+',()=>distance=clamp(distance-3,12,60));
    button('↶',()=>drag(32,0));button('↷',()=>drag(-32,0));button('鏡頭復位',()=>{orbit=0;pitch=.87;distance=28;overhead=false;});
    tips.textContent+=' WASD 依鏡頭走位 · 左鍵只轉鏡頭／點擊走位 · 按住右鍵轉角色，鬆開解鎖 · V 北向俯視。';
    mouseOrbit=bindRightOrbit(cv,{drag:(dx,dy)=>{drag(dx,dy);align()},focus:()=>cv.focus({preventScroll:true}),onStart:()=>{active=null;align()}});
    window.__P4_CAMERA_INPUT__={movement:(x,y)=>{if(overhead)return{x,y};const c=Math.cos(orbit),s=Math.sin(orbit);return{x:x*c+y*s,y:-x*s+y*c}},lockedFacing:()=>!overhead&&mouseOrbit.isHeld()?facing():null};
    cv.addEventListener('pointerdown',e=>{if(active||mouseOrbit.isHeld()||(e.pointerType==='mouse'&&e.button!==0&&e.button!==1))return;cv.focus({preventScroll:true});const touch=e.pointerType!=='mouse';active={id:e.pointerId,touch,drag:!touch&&(e.button===1||e.shiftKey),x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY,button:e.button};cv.setPointerCapture(e.pointerId);if(touch){e.preventDefault();arena.point(e)}});
    cv.addEventListener('pointermove',e=>{if(active?.id!==e.pointerId||mouseOrbit.isHeld())return;if(active.touch){arena.point(e);return;}if(!active.drag&&Math.hypot(e.clientX-active.ox,e.clientY-active.oy)>=6)active.drag=true;if(active.drag){drag(e.clientX-active.x,e.clientY-active.y);active.x=e.clientX;active.y=e.clientY;}});
    cv.addEventListener('pointerup',e=>{if(active?.id!==e.pointerId)return;const click=!active.touch&&!active.drag&&active.button===0&&!mouseOrbit.isHeld();active=null;if(click)arena.point(e)});
    for(const k of ['pointercancel','lostpointercapture'])cv.addEventListener(k,()=>active=null);
    window.addEventListener('blur',()=>active=null);
    cv.addEventListener('webglcontextlost',e=>{mouseOrbit.release();e.preventDefault();});
    cv.addEventListener('wheel',e=>{e.preventDefault();distance=clamp(distance+Math.sign(e.deltaY)*2,12,60)},{passive:false});
    window.addEventListener('keydown',e=>{if(e.code==='KeyV'&&!e.repeat&&!['INPUT','SELECT','TEXTAREA','BUTTON'].includes(e.target.tagName)){e.preventDefault();overhead=!overhead;}});
    const loop=()=>{requestAnimationFrame(loop);if(mouseOrbit.isHeld())align();arena.render();badge.textContent=overhead?'北向俯視':'第三人稱視角';toggle.textContent=overhead?'V 第三人稱':'V 戰術俯視';};loop();
  }else{
    const loop=()=>{requestAnimationFrame(loop);const l=coach.active();if(l?.point)coach.place(.5+l.point.x/640,.5+l.point.y/640);};loop();
  }
  window.__P4_3D__={snapshot:()=>({webgl:!!arena,overhead,orbit,pitch,distance,mouseOrbit:mouseOrbit?.snapshot(),renderCalls:arena?.renderer.info.render.calls??0,actors:arena?Object.keys(arena.actors):[],projections:arena?Object.entries(arena.goldenGhosts).filter(([,g])=>g.group.visible).map(([slot,g])=>({slot,sword:g.blade.visible?g.blade.material.color.getHexString():null,aura:g.aura.visible})):[],coach:coach.active()?.id??null,drawBuffer:arena?[arena.renderer.domElement.width,arena.renderer.domElement.height]:null})};
  fitFullscreen();
}
whenReady();

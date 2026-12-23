// 3D presentation only; rule state is supplied by the shared validated engine.
import * as THREE from './three.module.min.js';
import { D, P, TELE, FLASH, LINGER, CONE_HALF, CONE_LEN, DASH_HALF, ccPos, norm } from './rules.mjs';

const R=20;
const WY=(x,y,h=0)=>new THREE.Vector3(x*R,h,-y*R);
const ground=(r)=>new THREE.CircleGeometry(r,96).rotateX(-Math.PI/2);
const ringGeom=(r,w)=>new THREE.RingGeometry(r-w,r,96).rotateX(-Math.PI/2);
const basic=(color,opacity=1)=>new THREE.MeshBasicMaterial({color,opacity,transparent:opacity<1});
const standard=(color,roughness=.7,metalness=.15)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const mesh=(geometry,material,parent,x=0,y=0,z=0)=>{
  const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m;
};
function textureLabel(text,color,background='#17191f'){
  const c=document.createElement('canvas');c.width=128;c.height=128;
  const ctx=c.getContext('2d');ctx.clearRect(0,0,128,128);
  ctx.beginPath();ctx.arc(64,64,53,0,Math.PI*2);ctx.fillStyle=background;ctx.fill();
  ctx.lineWidth=6;ctx.strokeStyle=color;ctx.stroke();ctx.font='bold 62px Arial,sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(text,64,68);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
function label(text,color,parent,size=1.3,background='#17191f'){
  const spr=new THREE.Sprite(new THREE.SpriteMaterial({map:textureLabel(text,color,background),transparent:true,depthTest:false,depthWrite:false}));
  spr.scale.set(size,size,1);spr.renderOrder=15;parent.add(spr);return spr;
}
function planarArrow(color,parent,scale=1){
  const s=new THREE.Shape();s.moveTo(-.14,0);s.lineTo(-.14,.58);s.lineTo(-.44,.58);s.lineTo(0,1.3);s.lineTo(.44,.58);s.lineTo(.14,.58);s.lineTo(.14,0);s.closePath();
  const m=mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI/2),basic(color),parent,0,.14,0);
  m.scale.setScalar(scale);return m;
}
function clipMaterial(color,opacity){
  return new THREE.ShaderMaterial({
    uniforms:{tint:{value:new THREE.Color(color)},alpha:{value:opacity}},
    vertexShader:'varying vec3 wp; void main(){wp=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}',
    fragmentShader:'varying vec3 wp; uniform vec3 tint; uniform float alpha; void main(){if(length(wp.xz)>22.0) discard; gl_FragColor=vec4(tint,alpha);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    side:THREE.DoubleSide,transparent:true,depthWrite:false
  });
}
function overlay(g,parent,color,opacity,y=.07){
  const m=mesh(g,clipMaterial(color,opacity),parent,0,y,0);m.renderOrder=4;return m;
}
const tint=(m,c,a)=>{m.material.uniforms.tint.value.set(c);m.material.uniforms.alpha.value=a};
function platform(scene){
  // Raised brass/steel training platform with original proportions and distinct depth.
  const group=new THREE.Group();scene.add(group);
  mesh(new THREE.CylinderGeometry(22.0,21.1,.65,96),standard(0x312419,.53,.55),group,0,-.33,0);
  mesh(new THREE.CylinderGeometry(21,20,1.25,96),standard(0x171b21,.64,.4),group,0,-1.24,0);
  const floor=[
    [1.10,0x433426],[1.00,0x785837],[.87,0x816241],[.81,0x5c452b],[.74,0x4e2e20],[.56,0x887353],[.11,0x5b4a33]
  ];
  for(const [i,[r,c]] of floor.entries()) mesh(ground(r*R),standard(c,.68,.21),group,0,.005+i*.003,0);
  for(const [r,w,c] of [[1,.065,0xece5d5],[.87,.035,0x3a281d],[.81,.035,0x3a281d],[.74,.035,0x33221a],[.56,.035,0x392a20],[.11,.04,0x35271e],[.065,.025,0xd5b279]]) mesh(ringGeom(r*R,w*R*.18),basic(c),group,0,.04,0);
  // Uniform radial lines and outer teeth: exactly eight lines and sixteen teeth.
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const line=new THREE.Group();line.rotation.y=-a;group.add(line);
    mesh(new THREE.BoxGeometry(.065,.009,(.56-.11)*R),basic(0xded2b5,.78),line,0,.048,-(.56+.11)*R/2);
    mesh(new THREE.BoxGeometry(.04,.009,(1-.56)*R),basic(0xd5c6aa,.28),line,0,.048,-(1+.56)*R/2);
  }
  const tooth=new THREE.Shape();
  tooth.moveTo(P(-2.6,.995).x*R,P(-2.6,.995).y*R);
  tooth.lineTo(P(2.6,.995).x*R,P(2.6,.995).y*R);tooth.lineTo(0,.89*R);tooth.closePath();
  const toothG=new THREE.ShapeGeometry(tooth).rotateX(-Math.PI/2), toothM=standard(0x9d8761,.62,.3);
  for(let i=0;i<16;i++){const m=mesh(toothG,toothM,group,0,.045,0);m.rotation.y=-i*Math.PI/8;}
  const boltG=new THREE.CylinderGeometry(.25,.29,.09,12), lightG=new THREE.CylinderGeometry(.13,.13,.06,12);
  const boltM=standard(0x3a2920,.4,.6),lightM=basic(0xf4e4b8);
  for(let i=0;i<24;i++){
    const p=P((i+.5)*15,.65),pos=WY(p.x,p.y);
    mesh(boltG,boltM,group,pos.x,.065,pos.z);mesh(lightG,lightM,group,pos.x,.13,pos.z);
  }
  // Four world-fixed waymarks, beyond the white boundary; readable from both cameras.
  for(const [letter,a,color] of [['A',0,0xce5147],['B',90,0xdcc75c],['C',180,0x419bd7],['D',270,0xa577d6]]){
    const p=P(a,1.062),pos=WY(p.x,p.y),mark=new THREE.Group();mark.position.copy(pos);group.add(mark);
    mesh(new THREE.CylinderGeometry(.6,.72,.3,16),standard(color,.45,.35),mark,0,.12,0);
    mesh(new THREE.CylinderGeometry(.10,.10,1.2,8),basic(color),mark,0,.8,0);
    const spr=label(letter,'#ffffff',mark,1.36,'#'+color.toString(16).padStart(6,'0'));spr.position.y=1.75;
  }
  return group;
}
function buildActor(n,parent){
  const odd=n%2===1, color=odd?0xe7ddc8:0xd85855;
  const group=new THREE.Group();parent.add(group);
  const body=new THREE.Group();group.add(body);
  const plate=standard(color,.48,.33), trim=standard(0x4a3d33,.57,.42), dark=standard(0x282c34,.75,.12);
  // Use deliberate humanoid silhouettes; original primitives only.
  const torso=mesh(new THREE.CylinderGeometry(.31,.24,.68,12),plate,body,0,.92,0);
  mesh(new THREE.SphereGeometry(.23,12,8),standard(odd?0xece5d7:0xe48077,.50,.10),body,0,1.45,0);
  mesh(new THREE.BoxGeometry(.25,.1,.06),dark,body,0,1.47,-.20); // visor facing forward
  for(const side of [-1,1]){
    const arm=mesh(new THREE.CapsuleGeometry(.105,.47,4,7),plate,body,side*.34,.91,0);arm.rotation.z=-side*.18;
    const leg=mesh(new THREE.CapsuleGeometry(.105,.30,4,7),trim,body,side*.15,.36,0);
    mesh(new THREE.BoxGeometry(.24,.15,.33),dark,body,side*.15,.09,-.06);
  }
  const halo=mesh(ringGeom(.64,.08),basic(0x69d7ff),body,0,.085,0);halo.visible=false;
  const vuln=mesh(ringGeom(.54,.055),basic(0xc97dff),body,0,.112,0);vuln.visible=false;
  const arm=mesh(new THREE.SphereGeometry(.98,16,12),new THREE.MeshBasicMaterial({color:0x68dfff,transparent:true,opacity:.13,depthWrite:false,wireframe:true}),body,0,.84,0);arm.visible=false;
  const arrow=planarArrow(0xffe169,body,1.35);arrow.position.z=-.44;arrow.visible=false;
  const arrowBot=planarArrow(0xe7e1cf,body,.66);arrowBot.position.z=-.29;
  const tag=label(String(n),odd?'#f9eccf':'#fff0e8',group,1.05,odd?'#483e29':'#783c37');tag.position.y=2.0;
  const playerTag=label(String(n),'#62daff',group,1.36,'#132c3b');playerTag.position.y=2.22;playerTag.renderOrder=16;playerTag.visible=false;
  return {group,body,torso,halo,vuln,arm,arrow,arrowBot,tag,playerTag};
}
function buildBoom(parent){
  const group=new THREE.Group();parent.add(group);const disc=overlay(ground(1),group,0xf79b37,.18,.075), rim=overlay(ringGeom(1,.018),group,0xffd256,.93,.081);
  const grow=overlay(ringGeom(1,.025),group,0xffb94f,.9,.089);
  const flash=mesh(new THREE.CylinderGeometry(1,1,1,40,1,true),basic(0xffd477,.18),group,0,.55,0);flash.material.depthWrite=false;flash.material.side=THREE.DoubleSide;flash.visible=false;
  return {group,disc,rim,grow,flash};
}
function buildCC(parent){
  const group=new THREE.Group();parent.add(group);
  const origin=new THREE.Group();group.add(origin);
  const core=mesh(new THREE.OctahedronGeometry(.48),standard(0xc3b8ff,.28,.6),origin,0,1.0,0);
  mesh(new THREE.CylinderGeometry(.36,.50,.64,6),standard(0x564780,.44,.54),origin,0,.54,0);
  for(const side of [-1,1]){
    const wing=mesh(new THREE.BoxGeometry(.22,.27,1.1),standard(0xe0d8ff,.45,.42),origin,side*.48,.83,0);wing.rotation.z=side*.45;
  }
  const lbl=label('CC','#dcc6ff',origin,1.26,'#362557');lbl.position.y=1.95;
  const coneShape=new THREE.Shape();coneShape.moveTo(0,0);
  for(let i=0;i<=48;i++){const a=(-CONE_HALF+2*CONE_HALF*i/48)*D;coneShape.lineTo(Math.sin(a)*CONE_LEN*R,Math.cos(a)*CONE_LEN*R)}
  coneShape.closePath();
  const cone=overlay(new THREE.ShapeGeometry(coneShape).rotateX(-Math.PI/2),group,0xf65095,.28,.1);
  const dashShape=new THREE.Shape();dashShape.moveTo(-DASH_HALF*R,0);dashShape.lineTo(DASH_HALF*R,0);dashShape.lineTo(DASH_HALF*R,2.4*R);dashShape.lineTo(-DASH_HALF*R,2.4*R);dashShape.closePath();
  const dash=overlay(new THREE.ShapeGeometry(dashShape).rotateX(-Math.PI/2),group,0xf65095,.28,.102);
  return {group,origin,core,cone,dash};
}
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
export class Arena3D {
  constructor(container){
    this.container=container;this.scene=new THREE.Scene();
    this.scene.background=new THREE.Color(0x101722);
    this.scene.fog=new THREE.Fog(0x101722,78,145);
    this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.17;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));container.appendChild(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-hidden','true');
    this.scene.add(new THREE.HemisphereLight(0xe9efff,0x54443b,2.15));
    const sun=new THREE.DirectionalLight(0xffebca,2.05);sun.position.set(-16,36,12);this.scene.add(sun);
    const rim=new THREE.DirectionalLight(0x7daee8,1.5);rim.position.set(22,12,-17);this.scene.add(rim);
    platform(this.scene);
    this.actorSet=Array.from({length:8},(_,i)=>buildActor(i+1,this.scene));
    this.boomSet=Array.from({length:18},()=>buildBoom(this.scene));
    this.ccSet=Array.from({length:4},()=>buildCC(this.scene));
    this.guide=new THREE.Group();this.scene.add(this.guide);
    mesh(ringGeom(1,.10),basic(0x67d9ff,.87),this.guide,0,.15,0);
    this.ghostArrow=planarArrow(0x67d9ff,this.guide,.9);
    this.path=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineDashedMaterial({color:0x74dcff,dashSize:.45,gapSize:.2,transparent:true,opacity:.9}));this.scene.add(this.path);
    this.perspective=new THREE.PerspectiveCamera(60,1,.1,175);
    this.overheadCamera=new THREE.OrthographicCamera(-24,24,24,-24,.1,150);
    this.overheadCamera.up.set(0,0,-1);this.overheadCamera.position.set(0,68,0);this.overheadCamera.lookAt(0,0,0);
    this.orbit=0;this.pitch=53*D;this.distance=19.5;this.overhead=false;this.aspect=1;
    this.resize=new ResizeObserver(()=>this.fit());this.resize.observe(container);this.fit();
  }
  fit(){
    const w=Math.max(1,this.container.clientWidth),h=Math.max(1,this.container.clientHeight);this.aspect=w/h;
    this.renderer.setSize(w,h,false);this.perspective.aspect=this.aspect;this.perspective.updateProjectionMatrix();
    const extent=24;const horizontal=extent*Math.max(1,this.aspect),vertical=extent*Math.max(1,1/this.aspect);
    Object.assign(this.overheadCamera,{left:-horizontal,right:horizontal,top:vertical,bottom:-vertical});this.overheadCamera.updateProjectionMatrix();
  }
  setTheme(theme){
    const c=theme==='light'?0x584e45:0x101722;this.scene.background.set(c);this.scene.fog.color.set(c);
  }
  drag(dx,dy){if(this.overhead) return;this.orbit-=dx*.008;this.pitch=clamp(this.pitch+dy*.006,.26,1.38)}
  zoom(delta){this.distance=clamp(this.distance+delta,8,56)}
  resetCamera(){this.orbit=0;this.pitch=53*D;this.distance=19.5;this.overhead=false}
  cameraHeading(){if(this.overhead)return '北';const d=((Math.round(this.orbit/(Math.PI/4))%8)+8)%8;return ['北','西北','西','西南','南','東南','東','東北'][d]}
  direction(x,y){if(this.overhead)return {mx:x,my:y};const c=Math.cos(this.orbit),s=Math.sin(this.orbit);return {mx:x*c-y*s,my:x*s+y*c};}
  update(g,guide,demo){
    const t=g.t,me=g.actors.find(a=>a.human);
    for(let i=0;i<8;i++){
      const a=g.actors[i],v=this.actorSet[i];v.group.position.copy(WY(a.x,a.y));
      v.body.rotation.y=-a.face;v.body.position.y=a.moving&&!a.dead?.045+.035*Math.sin(t*19+i):0;v.body.rotation.z=a.dead?Math.PI/2:0;
      v.halo.visible=a.human&&!a.dead;v.arrow.visible=a.human&&!a.dead;v.arrowBot.visible=!a.human&&!a.dead;
      v.vuln.visible=a.vulnUntil>t&&!a.dead;v.arm.visible=a.human&&a.armUntil>t&&!a.dead;
      v.tag.visible=!a.human;v.playerTag.visible=a.human;
    }
    let k=0;
    for(const b of g.booms)for(const c of b.centers){
      const o=this.boomSet[k++],t0=b.det-TELE;
      const on=t>=t0&&t<=b.det+LINGER;o.group.visible=on;if(!on)continue;
      o.group.position.copy(WY(c.x,c.y));const radius=b.r*R;
      for(const m of [o.disc,o.rim])m.scale.set(radius,1,radius);
      const pre=t<b.det;const hit=t>=b.det&&t<b.det+FLASH;
      o.grow.visible=pre;o.flash.visible=hit;
      if(pre){const u=clamp((t-t0)/TELE,0,1);o.grow.scale.set(radius*u,1,radius*u);tint(o.disc,0xf79b37,.10+.28*u);tint(o.rim,0xffd65c,.96);}
      else if(hit){tint(o.disc,0xfff0b5,.86);tint(o.rim,0xffc943,1);o.flash.scale.set(radius,2.4,radius);o.flash.position.y=1.2}
      else{const fade=1-clamp((t-b.det-FLASH)/(LINGER-FLASH),0,1);tint(o.disc,0xf06e26,.48*fade);tint(o.rim,0xffc943,.9*fade)}
    }
    for(;k<this.boomSet.length;k++)this.boomSet[k].group.visible=false;
    for(let i=0;i<4;i++){
      const l=g.lcs[i],v=this.ccSet[i];v.group.visible=t>=l.spawn&&t<=l.dash+.6;
      if(!v.group.visible)continue;
      const odd=g.actors[l.odd-1],even=g.actors[l.even-1];let pos=ccPos(g,l);
      v.cone.visible=!l.doneC||(t<l.cleave+.4&&!!l.dir);
      if(v.cone.visible){
        const dir=l.doneC?l.dir:{x:Math.sin(odd.face),y:Math.cos(odd.face)},o=l.doneC?l.origin:pos;
        v.cone.position.copy(WY(o.x,o.y,.1));v.cone.rotation.y=-Math.atan2(dir.x,dir.y);tint(v.cone,l.doneC?0xff3450:0xff518e,l.doneC?.58:.28+.12*Math.sin(t*9));
      }
      v.dash.visible=l.doneC&&(!l.doneD||t<l.dash+.4);
      if(v.dash.visible){const o=l.doneD?l.dashFrom:pos,dir=l.doneD?l.dashDir:norm({x:even.x-o.x,y:even.y-o.y});v.dash.position.copy(WY(o.x,o.y,.104));v.dash.rotation.y=-Math.atan2(dir.x,dir.y);tint(v.dash,l.doneD?0xff3450:0xff518e,l.doneD?.58:.28+.12*Math.sin(t*9));}
      if(l.doneD&&l.dashFrom&&l.dashDir){const u=Math.min(1,(t-l.dash)/.4);pos={x:l.dashFrom.x+l.dashDir.x*2.2*u,y:l.dashFrom.y+l.dashDir.y*2.2*u}}
      v.origin.position.copy(WY(pos.x,pos.y));v.core.rotation.y=t*2;
    }
    const gh=g.ghost;this.guide.visible=guide&&!demo;this.path.visible=this.guide.visible;
    if(this.guide.visible){
      this.guide.position.copy(WY(gh.x,gh.y));this.guide.rotation.y=-gh.face;
      const c=gh.cmds[gh.ci],pts=[{x:gh.x,y:gh.y},...c.pts.slice(gh.pj)];this.path.geometry.dispose();this.path.geometry=new THREE.BufferGeometry().setFromPoints(pts.map(p=>WY(p.x,p.y,.17)));this.path.computeLineDistances();
    }
    if(!this.overhead){
      // Third-person follows the selected body; camera rotation does not alter the actual facing.
      const target=WY(me.x,me.y,1.0),h=Math.sin(this.pitch)*this.distance,r=Math.cos(this.pitch)*this.distance;
      this.perspective.position.copy(target).add(new THREE.Vector3(Math.sin(this.orbit)*r,h,Math.cos(this.orbit)*r));
      this.perspective.lookAt(target.clone().add(new THREE.Vector3(-Math.sin(this.orbit)*3,0,-Math.cos(this.orbit)*3)));
    }
    this.renderer.render(this.scene,this.overhead?this.overheadCamera:this.perspective);
  }
}

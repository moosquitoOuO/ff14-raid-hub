// Generic native WebGL presentation adapter (derived from existing FRU renderer). The canonical simulator owns every mechanic,
// timer, target, collision and player coordinate; this module only draws.
// Coordinate convention: x east, y south, 1 arena unit = 1 training yalm.
import * as THREE from '../tea1211-3d/three.module.min.js';

const TAU=Math.PI*2, HALF=25, GRID=2*HALF, CARD=['MT','ST','H1','H2','D1','D2','D3','D4'];

const MARK_COLORS=['#ffadab','#ffd477','#9fc9ff','#dda9ff','#ffadab','#ffd477','#9fc9ff','#dda9ff'];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const vec=(p,h=0)=>new THREE.Vector3(p[0],h,p[1]), valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const roleColor=k=>k.startsWith('H')?'#70c5a2':k.startsWith('D')?'#e09b92':'#83b4ef';
const lightMode=()=>document.documentElement.dataset.theme==='light';
const radius=s=>s?.arenaRadius??20, square=s=>s?.arenaShape==='square'||s?.arenaShape==='rect';
const halves=s=>[s?.arenaHalfWidth??radius(s),s?.arenaHalfHeight??radius(s)];
const center=s=>s?.arenaCenter??[0,0];
const boundsPath=(c,s)=>{const r=radius(s),[x,y]=halves(s),[cx,cy]=center(s);c.beginPath();if(s?.arenaRects)for(const rect of s.arenaRects)c.rect(...rect);else if(square(s))c.rect(cx-x,cy-y,2*x,2*y);else c.arc(cx,cy,r,0,TAU)};
function circle(c,x,y,r,fill,stroke,w=.11){if(!(r>0))return;c.beginPath();c.arc(x,y,r,0,TAU);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}}
function line(c,from,to,color,w=.14){c.beginPath();c.moveTo(...from);c.lineTo(...to);c.strokeStyle=color;c.lineWidth=w;c.stroke()}
function label(c,text,x,y,color='#edf4fc',size=.95){
 if(!text)return;c.font='700 '+size+'px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.strokeStyle='#142033';c.lineWidth=.18;c.strokeText(String(text),x,y);c.fillStyle=color;c.fillText(String(text),x,y);
}
function norm(canvas,draw,clear=true){
 const c=canvas.getContext('2d'),s=Math.min(canvas.width,canvas.height)/GRID;
 c.save();c.setTransform(s,0,0,s,canvas.width/2,canvas.height/2);
 if(clear)c.clearRect(-canvas.width/(2*s),-canvas.height/(2*s),canvas.width/s,canvas.height/s);
 draw(c);c.restore();
}
function shape(c,o,fill){
 if(!Number.isFinite(o?.x)||!Number.isFinite(o?.y))return;
 c.save();c.translate(o.x,o.y);c.rotate(o.a||0);c.fillStyle=fill;c.beginPath();
 switch(o.kind){
  case 'rect':c.fillRect(-o.w/2,-o.h/2,o.w,o.h);break;
  // Direction cues are rendered geometry, not dangerous hitboxes.
  case 'directionArrow':c.moveTo(1,0);c.lineTo(.05,-.65);c.lineTo(.05,-.28);c.lineTo(-.95,-.28);c.lineTo(-.95,.28);c.lineTo(.05,.28);c.lineTo(.05,.65);c.closePath();c.fill();break;
  case 'donut':c.arc(0,0,o.r,0,TAU);c.arc(0,0,o.inner,0,TAU,true);c.fill('evenodd');break;
  case 'cone':c.moveTo(0,0);c.arc(0,0,o.r,-o.arc/2,o.arc/2);c.closePath();c.fill();break;
  default:c.arc(0,0,o.r??2,0,TAU);c.fill();
 }
 c.restore();
}
function arrow(c,p,a,r=1.7,color='#f7df98',w=.16){
 if(!Number.isFinite(a)||!valid(p))return;
 const u=[Math.cos(a),Math.sin(a)],q=[p[0]+r*u[0],p[1]+r*u[1]];
 line(c,p,q,color,w);line(c,q,[q[0]-.7*Math.cos(a-.54),q[1]-.7*Math.sin(a-.54)],color,w);line(c,q,[q[0]-.7*Math.cos(a+.54),q[1]-.7*Math.sin(a+.54)],color,w);
}
function floor(c,{phase,step}){
 const r=radius(step), [cx,cy]=center(step), reach=r+Math.max(Math.abs(cx),Math.abs(cy)), pal=phase.id==='p2'||phase.id==='p25'?['#294451','#385a6b','#83c3d6']:phase.id==='p3'?['#383950','#49455f','#b5a7df']:phase.id==='p4'?['#3e4056','#57566d','#ded1f3']:phase.id==='p5'?['#483b51','#655369','#e0c1a2']:['#293951','#3e5065','#a9c8e4'];
 c.save();boundsPath(c,step);c.clip();
 for(let x=-Math.ceil(reach/5)*5-5;x<reach+5;x+=5)for(let y=-Math.ceil(reach/5)*5-5;y<reach+5;y+=5){c.fillStyle=(Math.round((x+y)/5)%2)?pal[0]:pal[1];c.fillRect(x,y,5,5)}
 for(let n=5;n<r;n+=5)circle(c,0,0,n,null,pal[2]+'22',.08);
 for(let n=-Math.ceil(reach/5)*5;n<=reach;n+=5){line(c,[n,-reach],[n,reach],pal[2]+'24',.06);line(c,[-reach,n],[reach,n],pal[2]+'24',.06)}
 // Fine radial metalwork keeps real geometry readable and does not reserve
 // any fake safe points. The r boundary is the actual collision boundary.
 circle(c,0,0,2.5,null,pal[2]+'55',.08);
 c.restore();boundsPath(c,step);c.strokeStyle=pal[2];c.lineWidth=.15;c.stroke();
 for(const [i,[txt,x,y]] of (phase.waymarks||[]).entries()){
  if(step.arenaRects&&!step.arenaRects.some(([a,b,w,h])=>x>=a&&x<=a+w&&y>=b&&y<=b+h))continue;
  const color=MARK_COLORS[i%MARK_COLORS.length];circle(c,x,y,.92,'#15212abb',color,.17);label(c,txt,x,y,color,.98);
 }
 label(c,'北',0,-Math.min(23.3,r+2.0),'#dae7f3',1.02);
}
function cluster(pos){
 const groups=[];
 for(const k of Object.keys(pos)){if(!valid(pos[k]))continue;const g=groups.find(g=>g.some(q=>distance(pos[q],pos[k])<1.8));if(g)g.push(k);else groups.push([k])}
 return groups.flatMap(g=>{const center=[g.reduce((s,k)=>s+pos[k][0],0)/g.length,g.reduce((s,k)=>s+pos[k][1],0)/g.length];const ans=[];for(let i=0;i<g.length;i+=3)ans.push({center,roles:g.slice(i,i+3),row:i/3});return ans});
}
function propKind(p){
 if(p.kind&&['rect','cone','donut','directionArrow'].includes(p.kind)||!p.label||!(p.r>0)||p.r>5.5)return null;
 if(p.kind==='saw')return 'saw';
 if(p.kind==='clone'&&p.modelCue==='clone')return 'clone';
 const title=String(p.label);
 if(p.dragonTell)return 'boss';
 // Label names are canonical display cues. Models are only decorative:
 // ground circles/lines below always keep the exact authoritative size.
 // Support both localized builds, without introducing unseen mechanic cues.
 if(/米特隆|暗之巫女|(?:\bMitron\b|\bOracle\b)/i.test(title)&&p.r===2)return 'boss';
 if(/冰柱|Icicle/i.test(title))return 'pillar';
 if(/晶|碎片|Crystal|Ice veil|Fragment of Fate/i.test(title))return 'crystal';
 if(/鏡|mirror/i.test(title))return 'mirror';
 if(/分身|舉刀|低刀|clone|Sword raised|Sword lowered/i.test(title))return 'clone';
 if(/沙漏|hourglass|↻|↺/i.test(title))return 'hourglass';
 if(/龍頭(?!爆炸)|dragon head(?!.*explosion)/i.test(title))return 'head';
 if(/塔|tower/i.test(title)||p.kind==='tower')return 'tower';
 if(/騎士|騎神|白龍|邪龍|聖龍|黑騎|歐米茄|Ω|Knight|Thordan|Hraesvelgr|Nidhogg|Omega/i.test(title))return 'clone';
 if(/眼睛|龍眼|紅眼|藍眼|Eye/i.test(title))return 'orb';
 if(/光球|大球|小球|白球|黃球|藍球|隕石|Meteor|\borb\b/i.test(title)||p.kind==='orb')return 'orb';
 if(p.kind==='cage')return 'cage';
 return null;
}
// Export the exact visibility adapter for independent testing. The helper is
// intentionally read-only and mirrors ui.mjs's actual drawing contract.
export function visibleFrame(f){
 const {phase,step:s,pos,mem,t,hero,hints,state,flash=[]}=f,r=radius(s);
 const props=[],hazards=[],persistent=s.persistentAt?.(mem,s,t)||[];
 const active=state!=='done',progress=Math.min(1,t/s.sec);
 if(active){
  for(const h of [...(s.hazards||[]),...(s.hazardsAt?.(pos,mem,s,t)||[])])if((hints&&(!h.teachPauseOnly||state==='paused'))||s.showHazards||h.show)hazards.push(h);
  if(s.repeat&&mem.cone&&(hints||s.showReplay))hazards.push({...mem.cone,_repeat:true});
  for(const p of s.propsAt?.(mem,s,t,pos)||s.props||[]){
   const turn=p.viaFraction??.75;
   const [from,to,u]=p.via?(progress<turn?[[p.x,p.y],p.via,progress/turn]:[p.via,p.to,(progress-turn)/(1-turn)]):[[p.x,p.y],p.to,progress];
   const x=to?from[0]+(to[0]-from[0])*u:from[0],y=to?from[1]+(to[1]-from[1])*u:from[1];
   if(!(f.propHints??hints)&&Number.isFinite(p.visibilityRadius)&&distance([x,y],pos[hero])>p.visibilityRadius)continue;
   props.push({...p,x,y,model:propKind(p)});
  }
 }
 const base=s.bossAt?.(mem,s,t)||s.boss||[0,0],motion=Math.min(1,progress*1.65);
 const bp=s.bossTo?base.map((v,i)=>v+(s.bossTo[i]-v)*motion):base;
 const boss=!s.hideBoss?{p:bp,r:s.bossRadius??5,label:s.bossLabel||'王',facing:s.headingAt?.(pos,mem,s,t)??s.bossHeading,wingCue:active?s.wingCueAt?.(t):null}:null;
 const links=(s.linksAt?.(mem,s,t,pos)||s.links||[]).flatMap(([a,b,color])=>{
  const from=typeof a==='string'?pos[a]:a,to=typeof b==='string'?pos[b]:b;
  return valid(from)&&valid(to)?[{from,to,color:color||'#eeeeaa'}]:[];
 });
 // Teaching location comes exclusively from lesson.target (which may
 // intentionally be absent during freeze/slide or before a reveal). Never
 // show the canonical AI target as an independent route answer.
 return {radius:r,square:square(s),props,hazards,persistent,flash:flash.filter(h=>t<(h.relativityBeam ? .65 : .32)),boss,links,hint:null};
}
// The direction tell is a rotating ring, not a font glyph or a future AoE.
function hourglassSpin(c,p,x,y){
 const q=p.rotationCue;if(!q)return;
 const d=q.spin,r=1.88,color=d>0?'#ffe367':'#78c6ff';
 c.save();c.translate(x,y);c.rotate(q.angle);c.lineCap='round';c.lineJoin='round';
 for(let i=0;i<3;i++){
  const start=i*Math.PI*2/3,end=start+d*1.12;
  c.beginPath();c.arc(0,0,r,start,end,d<0);c.strokeStyle='#172031';c.lineWidth=.57;c.stroke();c.strokeStyle=color;c.lineWidth=.32;c.stroke();
  const px=r*Math.cos(end),py=r*Math.sin(end),tx=-d*Math.sin(end),ty=d*Math.cos(end);
  c.beginPath();c.moveTo(px+tx*.52,py+ty*.52);c.lineTo(px-tx*.38-ty*.46,py-ty*.38+tx*.46);c.lineTo(px-tx*.38+ty*.46,py-ty*.38-tx*.46);c.closePath();
  c.fillStyle=color;c.strokeStyle='#172031';c.lineWidth=.16;c.stroke();c.fill();
 }
 c.restore();
}
function hourglassPulse(c,h,t){
 c.save();c.globalAlpha=1-Math.max(0,t-.12)/.53;shape(c,h,'#ff9657d0');c.restore();
}
function bossWings(c,p,x,y){
 if(!p.wingCue&&p.wingGlow!==-1&&p.wingGlow!==1)return;
 for(const side of [-1,1]){c.save();c.translate(x,y);if(p.wingCue)c.rotate((p.facing??0)+Math.PI/2);c.scale(side,1);c.beginPath();c.moveTo(.4,0);c.quadraticCurveTo(1.3,-1.9,4.4,-2.0);c.lineTo(3.4,-.85);c.lineTo(4.05,-.28);c.lineTo(3.0,.02);c.lineTo(3.35,.65);c.quadraticCurveTo(1.4,.95,.4,0);c.closePath();const glow=p.wingCue?(side<0?p.wingCue.light:p.wingCue.dark):side===p.wingGlow;c.fillStyle=glow?(p.wingCue&&side>0?'#d286e5':'#fff1af'):'#59667a';c.strokeStyle=glow?(p.wingCue&&side>0?'#f2c4ff':'#fffce3'):'#9aa6b9';c.lineWidth=.13;c.fill();c.stroke();c.restore();}
}
function cues(c,f,v,flat=false){
 const {step:s,pos,mem,hero,lesson,target}=f;
 c.save();boundsPath(c,s);c.clip();
 for(const h of v.flash){if(h.relativityBeam)hourglassPulse(c,h,f.t);else shape(c,h,h.positive?'#6cb4ff90':'#f25f507a');}
 for(const h of v.persistent)shape(c,h,h.color||'#cf633f80');
 for(const h of v.hazards)shape(c,h,h._repeat?'#b88be050':'#ef76505c');
 if(s.allowOutsideCueProps)c.restore();
 for(const p of v.props){
  shape(c,p,p.color||(p.kind==='spotlight'?'#ffe87595':p.kind==='fire'?'#ff8e47e0':p.active?'#dcff73':'#77d2a7'));
  if(p.label&&(!p.model||flat))label(c,p.label,p.x,p.y,'#edf6fb',.86);
  if(Number.isFinite(p.facingCue))arrow(c,[p.x,p.y],p.facingCue,2.1,'#f4dc8c',.22);
  if(flat)bossWings(c,p,p.x,p.y);
  hourglassSpin(c,p,p.x,p.y);
  if(p.kind==='frog')label(c,'蛙',p.x,p.y+1.4,'#c3f4db',.7);
 }
 if(s.allowOutsideCueProps){c.save();boundsPath(c,s);c.clip();}
 if(v.boss){
  const {p,r,label:title,facing}=v.boss;
  circle(c,...p,r,null,'#d7b8f0',.18);
  if(flat&&v.boss.wingCue)bossWings(c,v.boss,p[0],p[1]);
  if(flat){circle(c,...p,1.25,'#9579d6','#efe4fa',.1);label(c,title,p[0],p[1], '#fff',1.05)}
  if(Number.isFinite(facing))arrow(c,p,facing,r+.48,'#f7df98',.22);
 }
 for(const link of v.links)line(c,link.from,link.to,link.color,.16);
 if(valid(target)){
  // Click-to-move destination belongs to the player, never a route answer.
  circle(c,...target,.6,'#84dcf32a','#8bdeff',.10);
 }
 if(valid(lesson?.target)){
  c.setLineDash([.65,.55]);line(c,pos[hero],lesson.target,'#7fe9f5',.2);c.setLineDash([]);
  circle(c,...lesson.target,1.08,'#5ff2fe29','#67f0ff',.27);
 }
 if(Number.isFinite(lesson?.facing))arrow(c,pos[hero],lesson.facing,3.2,'#66e9f3',.19);
 // Exact actor coordinates and hitbox circles, even when nameplates cluster.
 for(const k of [...Object.keys(pos).filter(k=>k!==hero),hero]){
  if(!valid(pos[k]))continue;const p=pos[k],me=k===hero,color=me?'#f2eb93':roleColor(k);
  circle(c,...p,.64,flat?color:null,me?'#7eeeff':color,me?.21:.12);
  arrow(c,p,mem.facing?.[k]??0,1.3,me?'#ffeaae':'#d7e5fb',.10);
 }
 if(flat)for(const g of cluster(pos)){
  const me=g.roles.includes(hero);label(c,g.roles.map(k=>k+(s.marks?.includes(k)?'◆':'')).join(' '),g.center[0],g.center[1]-1.4-g.row*.9,me?'#fff0a6':'#fff',.91);
 }
 c.restore();
}

const mat=color=>new THREE.MeshStandardMaterial({color,roughness:.67,metalness:.19});
const basic=color=>new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide});
const mesh=(parent,geometry,material,x=0,y=0,z=0)=>{const o=new THREE.Mesh(geometry,material);o.position.set(x,y,z);parent.add(o);return o};
const planar=(r1,r2)=>new THREE.RingGeometry(r1,r2,40).rotateX(-Math.PI/2);
function tex(size,dynamic=false){
 const c=document.createElement('canvas');c.width=c.height=size;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
 if(dynamic){t.generateMipmaps=false;t.minFilter=THREE.LinearFilter}
 return {c,t};
}
function tag(parent){
 const c=document.createElement('canvas');c.width=512;c.height=96;
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;
 const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false,depthWrite:false}));sprite.renderOrder=30;parent.add(sprite);return {c,t,sprite,key:null};
}
function updateTag(o,title,color,me=false,height=.8){
 const key=[title,color,me,height].join('|');if(key===o.key)return;o.key=key;
 const c=o.c.getContext('2d');c.clearRect(0,0,512,96);c.font='700 53px system-ui';c.textAlign='center';c.textBaseline='middle';
 const width=Math.min(500,Math.max(95,c.measureText(title).width+34)),left=(512-width)/2;
 c.fillStyle=me?'#202127f1':'#101a29ec';c.beginPath();c.roundRect(left,5,width,86,13);c.fill();c.strokeStyle=color;c.lineWidth=4;c.stroke();c.fillStyle=me?'#fff2b2':'#f5f8fd';c.fillText(title,256,50,width-22);
 // Sprite texture includes transparent pad; scale using full texture width.
 o.sprite.scale.set(height*512/96,height,1);o.t.needsUpdate=true;
}
function actor(parent,k){
 const g=new THREE.Group(),body=new THREE.Group();parent.add(g);g.add(body);
 mesh(body,new THREE.CapsuleGeometry(.43,.66,4,10),mat(roleColor(k)),0,.92,0);
 mesh(body,new THREE.SphereGeometry(.31,12,8),mat('#e6d5bc'),0,1.77,0);
 mesh(body,new THREE.BoxGeometry(.43,.19,.81),mat('#c3b2a1'),0,1.12,0);
 mesh(body,new THREE.BoxGeometry(.43,.27,.31),mat('#627084'),0,.65,.43);
 const nose=mesh(body,new THREE.ConeGeometry(.13,.44,6),basic('#ead8a3'),.78,.26,0);nose.rotation.z=-Math.PI/2;
 const ring=mesh(g,planar(.64,.77),new THREE.MeshBasicMaterial({color:'#7eeeff',transparent:true,opacity:.92,depthWrite:false,side:THREE.DoubleSide}),0,.15,0);ring.renderOrder=4;
 return {g,body,ring};
}
function centralBoss(parent){
 const g=new THREE.Group(),body=new THREE.Group();parent.add(g);g.add(body);
 mesh(body,new THREE.CylinderGeometry(.94,1.3,2.25,10),mat('#675d90'),0,1.17,0);
 mesh(body,new THREE.BoxGeometry(1.04,.64,2.76),mat('#ab9eb9'),0,2.03,0);
 mesh(body,new THREE.OctahedronGeometry(.76),mat('#caafd5'),0,2.84,0);
 const fin=mesh(body,new THREE.ConeGeometry(.23,.83,6),basic('#f7df98'),1.57,.68,0);fin.rotation.z=-Math.PI/2;
 const plate=tag(g);plate.sprite.position.y=3.75;
 const wings=[];const wingGroup=new THREE.Group();body.add(wingGroup);wingGroup.rotation.y=-Math.PI/2;
 for(const side of [-1,1]){
  const feather=new THREE.Shape();feather.moveTo(.4,0);feather.quadraticCurveTo(1.3,1.9,4.4,2);feather.lineTo(3.4,.85);feather.lineTo(4.05,.28);feather.lineTo(3,.02);feather.lineTo(3.35,-.65);feather.quadraticCurveTo(1.4,-.95,.4,0);feather.closePath();
  const wm=new THREE.MeshBasicMaterial({color:'#59667a',side:THREE.DoubleSide});const o=mesh(wingGroup,new THREE.ShapeGeometry(feather),wm,0,1.6,0);o.scale.x=side;o.rotation.x=-.85;o.visible=false;wings.push({side,o,wm});
 }
 return {g,body,fin,plate,wings}
}
const colorOf=p=>{
 const c=p.color;
 if(typeof c==='string'){if(/^#[\da-f]{8}$/i.test(c))return c.slice(0,7);if(/^#[\da-f]{3,6}$/i.test(c))return c}
 return '#98b6e0';
};
function model(parent,kind){
 const g=new THREE.Group();parent.add(g);const material=mat('#b3cafa');const wings=[];let tail=null,direction=null;
 // Models fit inside the corresponding approximate canonical prop footprint.
 // Towers, mirrors, crystals, clones and hourglasses have distinct silhouettes,
 // but do not add gameplay zones or directional hints.
 if(kind==='boss'||kind==='clone'){
  mesh(g,new THREE.CylinderGeometry(.48,.75,1.7,8),material,0,.85,0);
  mesh(g,new THREE.BoxGeometry(.49,.4,1.65),material,0,1.45,0);
  mesh(g,new THREE.OctahedronGeometry(.46),material,0,2.02,0);
  if(kind==='clone'){direction=mesh(g,new THREE.ConeGeometry(.19,.65,6),basic('#f4dc8c'),1.1,.42,0);direction.rotation.z=-Math.PI/2;direction.visible=false;}
  if(kind==='boss')for(const side of [-1,1]){
   const feather=new THREE.Shape();feather.moveTo(.22,0);feather.quadraticCurveTo(.75,1.35,2.75,1.45);feather.lineTo(2.1,.68);feather.lineTo(2.5,.30);feather.lineTo(1.75,.18);feather.lineTo(1.95,-.2);feather.quadraticCurveTo(.78,-.35,.22,0);feather.closePath();
   const wm=new THREE.MeshBasicMaterial({color:'#59667a',side:THREE.DoubleSide});const o=mesh(g,new THREE.ShapeGeometry(feather),wm,0,1.32,0);o.scale.x=side;o.rotation.x=-.85;o.visible=false;wings.push({side,o,wm});
  }
  // Approximate glowing tail silhouette; no floor AoE or route prediction.
  if(kind==='boss'){
   const tm=new THREE.MeshBasicMaterial({color:'#fff1af'});tail=mesh(g,new THREE.ConeGeometry(.33,2.4,8),tm,0,.65,1.65);
   tail.rotation.x=Math.PI/2;tail.visible=false;
  }
 }else if(kind==='crystal'||kind==='head'){
  const o=mesh(g,new THREE.OctahedronGeometry(.82),material,0,1.0,0);o.scale.y=1.6;
 }else if(kind==='pillar'){
  mesh(g,new THREE.ConeGeometry(.78,2.1,7),material,0,1.05,0);
 }else if(kind==='mirror'){
  mesh(g,new THREE.CylinderGeometry(.79,.79,.12,28).rotateX(Math.PI/2),material,0,1.12,0);
  mesh(g,new THREE.CylinderGeometry(.9,.9,.08,32).rotateX(Math.PI/2),material,0,1.12,.04);
  mesh(g,new THREE.CylinderGeometry(.23,.46,.6,8),material,0,.3,0);
 }else if(kind==='hourglass'){
  mesh(g,new THREE.ConeGeometry(.7,.84,10).rotateZ(Math.PI),material,0,1.25,0);
  mesh(g,new THREE.ConeGeometry(.7,.84,10),material,0,.44,0);
 }else if(kind==='cage'){
  for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4;mesh(g,new THREE.CylinderGeometry(.05,.05,1.65,6),material,.78*Math.cos(a),.82,.78*Math.sin(a));}
  mesh(g,new THREE.TorusGeometry(.8,.06,7,12).rotateX(-Math.PI/2),material,0,1.65,0);
 }else if(kind==='saw'){
  mesh(g,new THREE.CylinderGeometry(.88,.88,.16,32),material,0,.16,0);
  for(let i=0;i<16;i++){const a=i*Math.PI/8;const tooth=mesh(g,new THREE.BoxGeometry(.18,.16,.36),material,.90*Math.cos(a),.16,.90*Math.sin(a));tooth.rotation.y=-a+Math.PI/2;}
  mesh(g,new THREE.CylinderGeometry(.26,.30,.2,12),mat('#6b7480'),0,.32,0);
 }else if(kind==='tower'){
  mesh(g,new THREE.TorusGeometry(.92,.08,7,32).rotateX(-Math.PI/2),material,0,.39,0);
  for(let i=0;i<4;i++)mesh(g,new THREE.CylinderGeometry(.065,.065,.7,6),material,.88*Math.cos(i*Math.PI/2),.35,.88*Math.sin(i*Math.PI/2));
 }else {
  mesh(g,new THREE.SphereGeometry(.59,16,10),material,0,.85,0);
 }
 const plate=tag(g);plate.sprite.position.y=kind==='boss'||kind==='clone'?2.8:kind==='pillar'?2.6:kind==='tower'?1.08:2.3;
 return {g,material,plate,wings,tail,direction};
}
function release(scene){
 const geometries=new Set(),materials=new Set(),textures=new Set();
 scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])if(m){materials.add(m);if(m.map)textures.add(m.map)}});
 textures.forEach(x=>x.dispose());materials.forEach(x=>x.dispose());geometries.forEach(x=>x.dispose());
}
export class Arena3D{
 constructor(box,roles=CARD){
  this.roles=[...roles];this.box=box;
  this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
  this.renderer.outputColorSpace=THREE.SRGBColorSpace;
  this.canvas=this.renderer.domElement;this.canvas.id='arena3d';this.canvas.tabIndex=0;
  this.canvas.style.cssText='display:block;width:100%;height:100%;touch-action:none';
  this.canvas.setAttribute('role','img');this.canvas.setAttribute('aria-label','3D');
  box.classList.add('webgl');box.prepend(this.canvas);
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color('#131a25');
  this.scene.add(new THREE.HemisphereLight('#e4eeff','#54495b',2.1));
  const key=new THREE.DirectionalLight('#f9e1c3',2);key.position.set(-16,32,15);this.scene.add(key);
  const rim=new THREE.DirectionalLight('#9bcaf4',1.25);rim.position.set(15,12,-20);this.scene.add(rim);
  this.disc=mesh(this.scene,new THREE.CylinderGeometry(20,19.4,.72,96),mat('#504c61'),0,-.42,0);
  this.slab=mesh(this.scene,new THREE.BoxGeometry(40,.72,40),mat('#504c61'),0,-.42,0);
  this.islands=Array.from({length:8},()=>{const m=mesh(this.scene,new THREE.BoxGeometry(1,.72,1),mat('#504c61'),0,-.42,0);m.visible=false;return m});
  this.floor=tex(1024);this.overlay=tex(1024,true);const geo=new THREE.PlaneGeometry(GRID,GRID).rotateX(-Math.PI/2);
  // Transparent floor has the exact same circle/square clip as hazards.
  mesh(this.scene,geo,new THREE.MeshBasicMaterial({map:this.floor.t,transparent:true,side:THREE.DoubleSide,depthWrite:false}),0,.022,0).renderOrder=1;
  mesh(this.scene,geo,new THREE.MeshBasicMaterial({map:this.overlay.t,transparent:true,depthWrite:false,side:THREE.DoubleSide}),0,.086,0).renderOrder=2;
  this.actors=Object.fromEntries(this.roles.map(k=>[k,actor(this.scene,k)]));
  this.labels=this.roles.map(()=>tag(this.scene));this.boss=centralBoss(this.scene);this.models=new Map();this.tethers=[];
  this.camera=new THREE.PerspectiveCamera(53,1,.1,190);
  this.top=new THREE.OrthographicCamera(-25,25,25,-25,.1,180);this.top.position.set(0,73,0);this.top.up.set(0,0,-1);this.top.lookAt(0,0,0);
  this.ray=new THREE.Raycaster();this.plane=new THREE.Plane(new THREE.Vector3(0,1,0),-.086);
  this.resize=new ResizeObserver(()=>this.fit());this.resize.observe(box);
  this.reset();this.fit();
 }
 reset(){this.orbit=0;this.pitch=56*Math.PI/180;this.distance=33;this.overhead=false;this.floorKey='';this.lastFrame=null;this.lastPaint=-Infinity;this.lastSignature=''}
 fit(){
  const w=this.box.clientWidth,h=this.box.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h,false);
  const a=w/h;this.camera.aspect=a;this.camera.updateProjectionMatrix();
  Object.assign(this.top,{left:-HALF*Math.max(1,a),right:HALF*Math.max(1,a),top:HALF*Math.max(1,1/a),bottom:-HALF*Math.max(1,1/a)});this.top.updateProjectionMatrix();
 }
 drag(dx,dy){if(!this.overhead){this.orbit-=dx*.008;this.pitch=clamp(this.pitch+dy*.006,.30,1.49)}}
 zoom(delta){this.distance=clamp(this.distance+delta,14,72)}
 movement(x,y){if(this.overhead)return [x,y];const c=Math.cos(this.orbit),s=Math.sin(this.orbit);return [x*c+y*s,-x*s+y*c]}
 facing(){return this.overhead?-Math.PI/2:Math.atan2(-Math.cos(this.orbit),-Math.sin(this.orbit))}
 cam(){return this.overhead?this.top:this.camera}
 point(e){
  const b=this.canvas.getBoundingClientRect();if(!b.width||!b.height)return null;const p=this.cam();p.updateMatrixWorld();
  this.ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:1-(e.clientY-b.top)/b.height*2},p);
  const out=new THREE.Vector3();if(!this.ray.ray.intersectPlane(this.plane,out))return null;return [out.x,out.z];
 }
 project(x,y){
  const p=this.cam();p.updateMatrixWorld();const v=vec([x,y],.086).project(p),b=this.canvas.getBoundingClientRect();
  return {x:b.left+(v.x+1)*b.width/2,y:b.top+(1-v.y)*b.height/2};
 }
 updateModels(props){
  const next=new Map();
  for(const p of props){
   if(!p.model)continue;const n=next.get(p.model)??0;next.set(p.model,n+1);
   let pool=this.models.get(p.model);if(!pool){pool=[];this.models.set(p.model,pool)}
   if(!pool[n])pool.push(model(this.scene,p.model));const o=pool[n];o.g.visible=true;
   o.g.position.set(p.x,.09,p.y);o.g.scale.setScalar(clamp(p.r??1,.45,2.15)*(p.model==='boss'?.8:1));
   o.material.color.set(colorOf(p));for(const w of o.wings){w.o.visible=!!p.dragonTell||p.wingGlow===-1||p.wingGlow===1;w.wm.color.set(p.dragonTell==='wing'||w.side===p.wingGlow?'#fff1af':'#59667a');}if(o.tail)o.tail.visible=p.dragonTell==='tail';updateTag(o.plate,p.label,colorOf(p),false,.98 / o.g.scale.x);
   if(p.model==='saw')o.g.rotation.y=p.spinAngle??0;else if(p.model==='mirror')o.g.rotation.y=Math.atan2(-p.x,-p.y);else if(p.model==='clone'&&Number.isFinite(p.facingCue))o.g.rotation.y=-p.facingCue;else o.g.rotation.y=0;
   if(o.direction)o.direction.visible=Number.isFinite(p.facingCue);
  }
  for(const [kind,pool] of this.models)for(let i=next.get(kind)??0;i<pool.length;i++)pool[i].g.visible=false;
 }
 updateTethers(links){
  const up=new THREE.Vector3(0,1,0);
  for(let i=0;i<links.length;i++){
   const l=links[i];if(!this.tethers[i])this.tethers.push(mesh(this.scene,new THREE.CylinderGeometry(.038,.038,1,6),new THREE.MeshBasicMaterial({color:'#e4dbb4'})));
   const o=this.tethers[i],a=vec(l.from,.78),b=vec(l.to,.78),d=b.clone().sub(a);
   o.visible=d.lengthSq()>1e-6;if(!o.visible)continue;
   o.position.copy(a).addScaledVector(d,.5);o.scale.set(1,d.length(),1);o.quaternion.setFromUnitVectors(up,d.normalize());o.material.color.set(l.color);
  }
  for(let i=links.length;i<this.tethers.length;i++)this.tethers[i].visible=false;
 }
 render(f){
  if(!f?.phase||!f?.step||!valid(f?.pos?.[f.hero]))return;
  const {phase,step:s,pos,mem,hero,t,state}=f,v=visibleFrame(f),now=performance.now();
  const key=JSON.stringify([phase.id,v.radius,v.square,halves(s),center(s),s.arenaRects??null,phase.waymarks]);
  if(key!==this.floorKey){
   this.floorKey=key;this.disc.visible=!v.square&&!s.arenaRects;this.slab.visible=v.square&&!s.arenaRects;for(const [i,island] of this.islands.entries()){const rect=s.arenaRects?.[i];island.visible=!!rect;if(rect){island.scale.set(rect[2],1,rect[3]);island.position.set(rect[0]+rect[2]/2,-.42,rect[1]+rect[3]/2);}}this.disc.scale.set(v.radius/20,1,v.radius/20);const [x,y]=halves(s);this.slab.scale.set(x/20,1,y/20);const [cx,cy]=center(s);this.slab.position.set(cx,-.42,cy);this.disc.position.set(cx,-.42,cy);
   norm(this.floor.c,c=>floor(c,f));this.floor.t.needsUpdate=true;this.lastPaint=-Infinity;
  }
  // The visibility signature changes immediately when a clone is no longer
  // visible, hint mode toggles, or a new decision starts: never retain reveals
  // until a later scheduled repaint. Dynamic ground paint otherwise runs at
  // ~30 Hz to avoid expensive texture copies at unstable browser frame rates.
  const signature=JSON.stringify([phase.id,s.name,state,!!f.hints,f.propHints??null,f.lesson?.target,f.lesson?.facing,v.flash.length,v.boss?.wingCue,v.props.map(p=>[p.kind,p.label,p.color,p.model,!!p.rotationCue,p.wingGlow,p.dragonTell,p.facingCue])]);
  if(this.lastFrame!==s||signature!==this.lastSignature||now-this.lastPaint>=32||t<(this.lastT??0)){
   this.lastSignature=signature;this.lastFrame=s;this.lastPaint=now;norm(this.overlay.c,c=>cues(c,f,v));this.overlay.t.needsUpdate=true;
  }this.lastT=t;this.visible=v;
  for(const k of this.roles){const o=this.actors[k];o.g.visible=valid(pos[k]);if(!o.g.visible)continue;o.g.position.set(pos[k][0],0,pos[k][1]);o.body.rotation.y=-(mem.facing?.[k]??0);o.ring.visible=k===hero}
  const groups=cluster(pos);
  for(let i=0;i<this.labels.length;i++){
   const g=groups[i],o=this.labels[i];o.sprite.visible=!!g;if(!g)continue;
   const me=g.roles.includes(hero),title=g.roles.map(k=>k+(s.marks?.includes(k)?'◆':'')).join(' ');
   o.sprite.position.set(g.center[0],2.7+g.row*1.00,g.center[1]);
   updateTag(o,title,me?'#7eeeff':roleColor(g.roles[0]),me,1.02);
  }
  this.boss.g.visible=!!v.boss;if(v.boss){
   this.boss.g.position.copy(vec(v.boss.p));this.boss.fin.visible=Number.isFinite(v.boss.facing);
   this.boss.body.rotation.y=-(v.boss.facing??0);
   for(const w of this.boss.wings){w.o.visible=!!v.boss.wingCue;w.wm.color.set(v.boss.wingCue?.[w.side<0?'light':'dark']?(w.side<0?'#fff1af':'#d286e5'):'#59667a');}
   updateTag(this.boss.plate,v.boss.label,'#cdb7ed',false,1.18);
  }
  this.updateModels(v.props);this.updateTethers(v.links);
  const p=vec(pos[hero],1.25),d=this.distance;
  this.camera.position.copy(p).add(new THREE.Vector3(Math.sin(this.orbit)*Math.cos(this.pitch)*d,Math.sin(this.pitch)*d,Math.cos(this.orbit)*Math.cos(this.pitch)*d));
  this.camera.lookAt(p.clone().add(new THREE.Vector3(-Math.sin(this.orbit)*2.1,0,-Math.cos(this.orbit)*2.1)));
  this.scene.background.set(lightMode()?'#6a6259':'#131a25');
  this.renderer.render(this.scene,this.cam());
 }
 snapshot(){
  return {webgl:true,overhead:this.overhead,orbit:this.orbit,pitch:this.pitch,distance:this.distance,drawBuffer:[this.canvas.width,this.canvas.height],
   renderCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,models:[...this.models].map(([kind,pool])=>[kind,pool.length,pool.filter(o=>o.g.visible).length]),
   geometryCount:this.renderer.info.memory.geometries,textureCount:this.renderer.info.memory.textures,
   positions:Object.fromEntries(this.roles.map(k=>[k,[this.actors[k].g.position.x,this.actors[k].g.position.z]])),boss:this.visible?.boss?.p??null,bossWingCue:this.visible?.boss?.wingCue??null,visibleHazards:this.visible?.hazards??[],visiblePersistent:this.visible?.persistent??[],visibleProps:this.visible?.props.map(p=>({label:p.label,x:p.x,y:p.y,kind:p.kind,model:p.model,rotationCue:p.rotationCue??null,wingGlow:p.wingGlow??null,dragonTell:p.dragonTell??null,facingCue:p.facingCue??null}))??[]};
 }
 destroy(){
  this.resize.disconnect();release(this.scene);this.renderer.dispose();this.canvas.remove();this.box.classList.remove('webgl');
 }
}
// Same geometry/visibility, accessible keyboard and pointer mapping, without
// WebGL. Fallback uses the identical frame, not a separate rules engine.
export class Arena2D{
 constructor(box,roles=CARD){
  this.roles=[...roles];this.box=box;this.canvas=document.createElement('canvas');this.canvas.id='arena2d';this.canvas.tabIndex=0;
  this.canvas.setAttribute('role','img');this.canvas.setAttribute('aria-label','2D');this.canvas.style.cssText='display:block;width:100%;height:100%;touch-action:none';box.prepend(this.canvas);
  this.overhead=true;this.resize=new ResizeObserver(()=>this.fit());this.resize.observe(box);this.fit();
 }
 fit(){let w=this.box.clientWidth,h=this.box.clientHeight;if(!w||!h)return;let p=Math.min(window.devicePixelRatio||1,1.6);w=Math.max(1,Math.round(w*p));h=Math.max(1,Math.round(h*p));if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h}}
 reset(){this.overhead=true}
 drag(){}zoom(){}
 movement(x,y){return [x,y]}
 facing(){return -Math.PI/2}
 point(e){const b=this.canvas.getBoundingClientRect(),s=Math.min(b.width,b.height)/GRID;if(!s)return null;return [(e.clientX-b.left-b.width/2)/s,(e.clientY-b.top-b.height/2)/s]}
 project(x,y){const b=this.canvas.getBoundingClientRect(),s=Math.min(b.width,b.height)/GRID;return {x:b.left+b.width/2+x*s,y:b.top+b.height/2+y*s}}
 render(f){if(!f?.phase||!f?.step||!valid(f?.pos?.[f.hero]))return;this.visible=visibleFrame(f);this.positions=Object.fromEntries(this.roles.map(k=>[k,[...f.pos[k]]]));norm(this.canvas,c=>{c.fillStyle=lightMode()?'#6a6259':'#131a25';c.fillRect(-this.canvas.width,-this.canvas.height,2*this.canvas.width,2*this.canvas.height);floor(c,f);cues(c,f,this.visible,true)})}
 snapshot(){return {webgl:false,overhead:true,drawBuffer:[this.canvas.width,this.canvas.height],positions:this.positions??{},boss:this.visible?.boss?.p??null,bossWingCue:this.visible?.boss?.wingCue??null,visibleHazards:this.visible?.hazards??[],visiblePersistent:this.visible?.persistent??[],visibleProps:this.visible?.props.map(p=>({label:p.label,x:p.x,y:p.y,kind:p.kind,model:p.model,rotationCue:p.rotationCue??null,wingGlow:p.wingGlow??null,dragonTell:p.dragonTell??null,facingCue:p.facingCue??null}))??[]}}
 destroy(){this.resize.disconnect();this.canvas.remove()}
}

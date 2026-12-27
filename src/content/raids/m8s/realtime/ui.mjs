import {nativeCue,nativeRoleStatus,nativeLiveStatus,nativeProp,nativeBossFace,challengeTitle,syncChallengeControls} from '../../workshop/mmw-shared/challenge.mjs';
import {drawWaymarks,waymarks} from '../m5s/waymarks.mjs';
import {create2DCoach} from '../../workshop/shared/mentor-2d.mjs';
import {lessonBody,pointOK} from '../m5s/coach.mjs';
import {tickOrbContacts,tickWolves} from './adds.mjs';
import {roles,dist,resolve,islandAt,hit,lockSigilThreat,lockCollapse,watchLamentLinks} from './rules.mjs';
import {getPhases,islands} from './phases.mjs';
const $=id=>document.getElementById(id), q=new URLSearchParams(location.search);
const canvas=$('arena'), c=canvas.getContext('2d'), floorSize=440;
const project=()=>{const scale=(phase?.island?364:floorSize)/40;c.setTransform(scale,0,0,scale,300,300);};
const opt=(v,label)=>new Option(label,v);
const seed=q.get('seed')?.slice(0,24)||String(Math.floor(Math.random()*999999));
$('seed').value=seed;
$('role').replaceChildren(...roles.map(k=>opt(k,k)));$('role').value=roles.includes(q.get('role'))?q.get('role'):'MT';
const themeKey='ff14-raid-portal-theme';
const validTheme=(value)=>value==='light'||value==='dark';
const setTheme=()=>{
 let theme=q.get('theme');
 try{const saved=localStorage.getItem(themeKey);if(validTheme(saved))theme=saved;}catch{ /* URL still works in restricted embeds. */ }
 document.documentElement.dataset.theme=validTheme(theme)?theme:'dark';
};
setTheme();
addEventListener('storage',event=>{if(event.key===themeKey||event.key===null)setTheme();});
let phases, phase, index, t, elapsed, state, pos, fails, hero, mem, flash, mistakes, frozen, gate;
const keys=new Set(), clicks=new Map(), DT=1/120;
let lessonOutcome=null, lastCoachAt=-Infinity;
const wants3D=q.get('view')==='3d';
const three=wants3D?(await import('../../workshop/mmw-shared/arena.mjs')).mountMMW3D({canvas,raid:'m8s',active:()=>state==='running'}):null;
const display=three?.display||canvas;
if(three){document.querySelector('h1').textContent+=' · 3D';document.title+=' · 3D';}
const nativeChallenge=()=>wants3D&&!coach.enabled;
const hintsEnabled=()=>!nativeChallenge()&&$('hints').checked;
const stepTitle=(s)=>nativeChallenge()?challengeTitle(index):s.name;
const stepCue=(s)=>nativeChallenge()?nativeCue(s):s.cue;
const movement={KeyW:[0,-1],ArrowUp:[0,-1],KeyA:[-1,0],ArrowLeft:[-1,0],KeyS:[0,1],ArrowDown:[0,1],KeyD:[1,0],ArrowRight:[1,0]};
const home=(k)=>{const i=roles.indexOf(k);return [(i%4-1.5)*3,i<4?-4:5];};
function setPhases(want){
 const s=$('seed').value.trim()||'1';
 phases=getPhases(s);
 $('phase').replaceChildren(...phases.map(p=>opt(p.id,p.title)));
 $('phase').value=phases.some(p=>p.id===want)?want:phases[0].id;
 changePhase();
}
function changePhase(){
 phase=phases.find(p=>p.id===$('phase').value);
 const cps=phase.checkpoints?.length?phase.checkpoints:[{id:'start',name:'整階段',index:0}];
 $('checkpoint').replaceChildren(...cps.map((p)=>opt(String(p.index),p.name)));
 reset();
}
function reset(){
 index=+$('checkpoint').value;t=elapsed=fails=0;mem={};flash=[];frozen={};gate={};mistakes=0;state='ready';
 hero=$('role').value;
 const init=phase.steps[index].initial||phase.steps[index].spawn;
 pos=Object.fromEntries(roles.map(k=>[k,[...(init?.[k]||(phase.island?islands[0]:home(k)))]]));
 keys.clear();clicks.clear();three?.clear();$('log').replaceChildren();$('result').textContent='';
 lessonOutcome=null;lastCoachAt=-Infinity;coach.reset();three?.reset();
 $('brief').textContent=phase.checkpoints?.find(x=>x.index===index)?.brief||phase.brief||'';ss();
}
function ss(){
 const step=phase.steps[index];
 if(wants3D)syncChallengeControls(document,nativeChallenge());
 $('mechanic').textContent=stepTitle(step);
 const status=step.statusTeachOnly&&!coach.enabled&&!$('hints').checked?undefined:step.status;
 $('status').textContent=nativeChallenge()?[nativeRoleStatus('m8s',step,hero,mem),nativeCue(step)].filter(Boolean).join('　'):(status?.[hero]||'')+(step.cue?'　'+step.cue:'');
 $('start').disabled=state==='running';
 $('provoke').hidden=!step.lockSigil||hero!=='ST';
 $('provoke').disabled=state!=='running'||!!mem.sigilProvoke;
 $('pause').disabled=!['running','paused'].includes(state);
 $('pause').textContent=state==='paused'?'繼續':'暫停';
}
function start(){
 reset();state='running';if(phase.steps[index].breakTarget)lockCollapse(phase.steps[index],pos,mem);ss();display.focus({preventScroll:true});
}
function toggle(){
 if(coach.paused)return;
 if(state==='running')state='paused';else if(state==='paused')state='running';else return;
 keys.clear();clicks.clear();three?.clear();ss();display.focus({preventScroll:true});
}
function provoke(){if(phase.steps[index].lockSigil&&hero==='ST'&&state==='running'){mem.sigilProvoke=true;ss();$('status').textContent+='　已挑釁';}}
$('provoke').onclick=provoke;
$('start').onclick=$('restart').onclick=start;$('pause').onclick=toggle;
$('role').onchange=$('checkpoint').onchange=reset;$('phase').onchange=changePhase;
$('random').onclick=()=>{$('seed').value=String(Math.floor(Math.random()*9999999));setPhases(phase.id);};
$('seed').onchange=()=>setPhases(phase.id);
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,select'))return;
 if(movement[e.code]){e.preventDefault();keys.add(e.code);}
 if(e.code==='Escape'&&!e.repeat)toggle();
 if(e.code==='KeyQ'&&!e.repeat)provoke();
});
addEventListener('keyup',e=>keys.delete(e.code));
function blur(){keys.clear();clicks.clear();three?.clear();if(state==='running') {state='paused';ss();}}
addEventListener('blur',blur);document.addEventListener('visibilitychange',()=>{if(document.hidden)blur();});
for(const b of document.querySelectorAll('button[data-key]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);clicks.set(e.pointerId,b.dataset.key);};
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,e=>clicks.delete(e.pointerId));
}
function mouth(i,j){
 const a=islands[i],b=islands[j],d=dist(a,b);
 return [a[0]+(b[0]-a[0])*6.7/d,a[1]+(b[1]-a[1])*6.7/d];
}
const neighbors=i=>[(i+1)%5,(i+4)%5];
function route(i,dest,removed){
 const queue=[[i,null]], seen=new Set([i]);
 while(queue.length){
  const [n,first]=queue.shift();
  for(const z of neighbors(n)){
   if(seen.has(z)||removed.includes(z))continue;
   if(z===dest)return first??z;
   seen.add(z);queue.push([z,first??z]);
  }
 }
 return null;
}
function motion(k,v,len,s){
 const p=pos[k];if(!len)return;
 const n=Math.hypot(...v);if(n>len)v=v.map(x=>x*len/n);
 const q=p.map((x,j)=>x+v[j]);
 if(!phase.island){
   const r=s.arenaRadius, d=Math.hypot(...q);
   if(d>r){
     if(k===hero){mem.arenaFaults??=new Set();mem.arenaFaults.add(k);}
     q[0]*=(r-.02)/d;q[1]*=(r-.02)/d;
   }
   Object.assign(p,q);return;
 }
 const i=islandAt(p,islands);
 if(i<0||dist(q,islands[i])>7.94)return;
 Object.assign(p,q);
 if((gate[k]??0)>elapsed||(n===0&&(k===hero||islandAt(s.targets?.[k]||p,islands)===i)))return;
 for(const j of neighbors(i))if(!s.removed?.includes(j)&&dist(q,mouth(i,j))<.85){
   pos[k]=[...mouth(j,i)];gate[k]=elapsed+(s.red?7:2);return;
 }
}
const centralActive=(s,t)=>!!s.arenaInner||t>=(s.centralAt??Infinity);
function tick(){
 const s=phase.steps[index];elapsed+=DT;t+=DT;
 let v=[0,0];for(const k of new Set([...keys,...clicks.values()])) {const a=movement[k];v=[v[0]+a[0],v[1]+a[1]];}
 v=three?three.movement(v,pos[hero],phase.id).map(x=>x*6.4*DT):v.map(x=>Math.sign(x)*6.4*DT);
 if((frozen[hero]??0)<=elapsed)motion(hero,v,6.4*DT,s);
 for(const k of roles)if(k!==hero&&(frozen[k]??0)<=elapsed&&s.targets?.[k]){
   let dst=s.follow?.role===k?s.follow.target(t,mem,elapsed):s.targetAt?.[k]?.(t)||s.targets[k];
   if(phase.island){
     const src=islandAt(pos[k],islands), dest=islandAt(dst,islands);
     if(src!==dest&&src>=0){
       const next=route(src,dest,s.removed||[]);
       if(next===null)continue;
       dst=mouth(src,next);
     }
   }
   if(centralActive(s,t)){
      const p=pos[k], vx=dst[0]-p[0], vy=dst[1]-p[1], den=vx*vx+vy*vy;
      const z=den?Math.max(0,Math.min(1,-(p[0]*vx+p[1]*vy)/den)):0;
      if(Math.hypot(p[0]+z*vx,p[1]+z*vy)<8.4){
        const a=Math.atan2(p[1],p[0]),b=Math.atan2(dst[1],dst[0]);
        const sign=Math.sign(Math.atan2(Math.sin(b-a),Math.cos(b-a)))||1;
        dst=[9.45*Math.cos(a+sign*.22),9.45*Math.sin(a+sign*.22)];
      }
   }
   motion(k,[dst[0]-pos[k][0],dst[1]-pos[k][1]],6.8*DT,s);
 }
 if(centralActive(s,t)){
    mem.center??=new Set();
    for(const k of roles)if(Math.hypot(...pos[k])<7.98)mem.center.add(k);
 }
 const activeOrbs=s.orbsAt?.(t,mem);
 if(s.wolfTrack)tickWolves(mem,pos,s.wolfTrack,t,DT,activeOrbs);
 if(activeOrbs)tickOrbContacts(mem,pos,activeOrbs,s.orbOwners,elapsed,s.contacts?.id);
 if(s.tickCheck)for(const err of s.tickCheck(pos,mem,t)||[]){
   mem.liveFaults??=new Map();mem.liveFaults.set(err.who+':'+err.msg,err);
 }
 if(s.watchLinksAfter!==undefined&&t>=s.watchLinksAfter)watchLamentLinks(mem,pos,s.links||[]);
 if(t+1e-6<s.sec)return;
 flash=[...(s.raidwide?[{kind:'circle',x:0,y:0,r:s.arenaRadius||40}]:[]),...(s.hazards||[]),...(s.repeat&&mem.cone?[mem.cone]:[])];
 if(s.lockSigil){const locked=lockSigilThreat(s,pos,mem,hero);frozen[locked.role]=elapsed+6;}
 const result=resolve(s,pos,mem);
 for(const err of mem.liveFaults?.values()||[])if(!result.some(x=>x.msg===err.msg&&x.who===err.who))result.push(err);
 mem.liveFaults?.clear();
 for(const k of mem.center||[])result.push({who:k,msg:'穿過中央即死區'});
 for(const err of mem.orbFaults||[])if(err.wipe)for(const k of roles)result.push({who:k,msg:err.msg+(k===err.who?'（你觸發）':'（'+err.who+' 觸發）')});else result.push(err);
 for(const k of mem.lamentFaults||[])result.push({who:k,msg:'獨狼詛咒持續期間，連線曾過近／過遠'});
 mem.center=new Set();mem.arenaFaults?.clear();mem.orbFaults=[];mem.lamentFaults=new Set();
 if(s.knockback) for(const k of roles){
   if(s.knockback.shape&&!hit(s.knockback.shape,pos[k]))continue;
   const p=pos[k], [x,y]=s.knockback.origin||[0,0], dx=p[0]-x,dy=p[1]-y,d=Math.hypot(dx,dy)||1;
   const q=[p[0]+dx/d*s.knockback.distance,p[1]+dy/d*s.knockback.distance];
   const limit=s.knockback.radius||s.arenaRadius;
   const qr=Math.hypot(...q);
   if(qr>limit){result.push({who:k,msg:'擊退出界'});Object.assign(p,q.map(v=>v*(limit-.02)/qr));}
   else Object.assign(p,q);
 }

 flash.push(...mem.resolvedShapes);
 for(const k of s.freeze||[]) frozen[k]=elapsed+1;
 const involved=result.filter(f=>f.who===hero);
 lessonOutcome=result.length?'fail':s.enrage?null:'pass';
 if(involved.length||result.length){
   if(involved.length)mistakes++;fails++;
   const li=document.createElement('li');li.textContent=stepTitle(s)+'：'+(nativeChallenge()?'判定失敗':[...new Set((involved.length?involved:result).map(f=>f.msg))].join('、'))+(involved.length?'（你）':'（隊友）');
   $('log').prepend(li);
   $('result').textContent=involved.length?'本次判定失敗，可繼續練後續。':'隊伍判定失敗，可繼續練後續。';
 } else $('result').textContent=stepTitle(s)+'：判定通過';
 if(s.breakTarget&&mem.collapse?.actual!==s.breaking){
   state='done';lessonOutcome='fail';$('result').textContent='鎖錯平台，後續路線中斷。請重跑本段。';ss();coach.updateOutcome();return;
 }
 if(index===phase.steps.length-1){
   state='done';lessonOutcome=fails?'fail':s.enrage?null:'pass';ss();$('result').textContent=fails?'走完了。隊伍有 '+fails+' 次失誤，其中 '+mistakes+' 次涉及你。':'練習完成，本段判定全部通過。';coach.updateOutcome();return;
 }
 coach.updateOutcome();
 index++;t=0;mem.collapse=undefined;
 if(phase.steps[index].breakTarget)lockCollapse(phase.steps[index],pos,mem);
 ss();
}
function circle(x,y,r){c.beginPath();c.arc(x,y,r,0,2*Math.PI);}
function shape(o,color){
 c.save();c.fillStyle=color;c.translate(o.x,o.y);c.rotate(o.a||0);c.beginPath();
 if(o.kind==='rect'){c.fillRect(-o.w/2,-o.h/2,o.w,o.h);}
 else if(o.kind==='donut'){c.arc(0,0,o.r,0,2*Math.PI);c.arc(0,0,o.inner,0,2*Math.PI,true);c.fill('evenodd');}
 else if(o.kind==='sector'){
   c.arc(0,0,o.r,-o.arc/2,o.arc/2);
   if(o.inner)c.arc(0,0,o.inner,o.arc/2,-o.arc/2,true);else c.lineTo(0,0);
   c.closePath();c.fill();
 }
 else if(o.kind==='cone'){c.moveTo(0,0);c.arc(0,0,o.r,-o.arc/2,o.arc/2);c.closePath();c.fill();}
 else {circle(0,0,o.r??2);c.fill();}
 c.restore();
}
function label(str,x,y,color='#eaf5ff',size=1.05){c.fillStyle=color;c.font='bold '+size+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(str,x,y);}
function draw(){
 three?.begin();c.setTransform(1,0,0,1,0,0);if(three)c.clearRect(0,0,600,600);else{c.fillStyle='#131d31';c.fillRect(0,0,600,600);}project();
 const s=phase.steps[index];const f=Math.min(1,t/s.sec);
 c.save();c.beginPath();
 if(!phase.island){
 if(s.arenaRadius){c.arc(0,0,s.arenaRadius,0,2*Math.PI);if(centralActive(s,t))c.arc(0,0,s.arenaInner||8,0,2*Math.PI,true);}else c.rect(-20,-20,40,40);c.clip();
 for(let x=0;x<8;x++)for(let y=0;y<8;y++){c.fillStyle=(x+y)%2?'#283958':'#34486a';c.fillRect(x*5-20,y*5-20,5,5);}
 c.strokeStyle='#97c7eb35';c.lineWidth=.06;for(let n=-20;n<=20;n+=5){c.beginPath();c.moveTo(n,-20);c.lineTo(n,20);c.moveTo(-20,n);c.lineTo(20,n);c.stroke();}
 }else for(const [i,[x,y]] of islands.entries()){
   if(s.removed?.includes(i))continue;
   circle(x,y,8);c.fillStyle='#34486a';c.fill();
   if(typeof s.islandSide?.[i]==='boolean'){c.save();circle(x,y,8);c.clip();c.fillStyle='#e8605550';c.fillRect(x+(s.islandSide[i]?-8:0),y-8,8,16);c.restore();}
   if((mem.collapse?.actual??s.breaking)===i){circle(x,y,8);c.fillStyle='#e8605570';c.fill();}
   label(['南','西南','西北','東北','東南'][i],x,y-5);
   for(const j of neighbors(i))if(!s.removed?.includes(j)){
    const [a,b]=mouth(i,j);circle(a,b,.85);c.fillStyle=s.red?'#eb7679':'#7cdafa';c.fill();
   }
 }
 if(s.checks?.some(c=>c.kind==='sigilCone')&&mem.sigil?.island>=0){const locked=islands[mem.sigil.island];shape({kind:'cone',x:0,y:0,a:Math.atan2(locked[1],locked[0]),arc:210*Math.PI/180,r:45},'#f2996250');}
 for(const [i,ray] of (s.rayShapes||[]).entries()){const [x,y]=islands[i];c.save();circle(x,y,8);c.clip();shape(ray,'#e8605550');c.restore();}
 for(const p of s.tower||[]){circle(...p,s.towerRadius||3);c.strokeStyle='#99ddff';c.lineWidth=.22;c.stroke();}
 for(const [a,b,near] of s.links||[]){c.beginPath();c.moveTo(...pos[a]);c.lineTo(...pos[b]);c.strokeStyle=near?'#e8aaff':'#ffa466';c.lineWidth=.15;c.stroke();three?.tether(pos[a],pos[b],c.strokeStyle);}
 for(const [a,b] of s.tethers||[]){c.beginPath();c.moveTo(...pos[a]);c.lineTo(...b);c.strokeStyle=b[0]<0?'#96ecff':'#f5b46a';c.lineWidth=.14;c.stroke();three?.tether(pos[a],b,c.strokeStyle);}
 if(s.raidwide&&state==='running'&&f>.55)shape({kind:'circle',x:0,y:0,r:s.arenaRadius||40},s.enrage?'#bd507e66':'#ef674338');
 drawWaymarks(c,'m8s',phase.id);
 if(t<.32&&flash.length) for(const h of flash)shape(h,h.positive?'#6cb4ff90':'#ff4b6b75');
 const hints=hintsEnabled();
 if(state!=='done'){
   const display=s.floorDisplay;
   for(const h of display||[])shape(h,'#e8605550');
   for(const h of s.hazards||[])if(!(display&&h.w===5&&h.h===5)&&(hints||s.showHazards||h.show))shape(h,'#e8605550');
   if(s.repeat&&mem.cone&&(hints||s.showReplay))shape(mem.cone,'#d76eff45');
   if(!nativeChallenge())for(const h of s.previewHazards||[])shape(h,'#ed956055');
   for(const h of s.visualAt?.(t,mem,pos)||[])shape(h,'#ed956055');
   for(const p of (s.propsAt?.(t,mem)||s.props||[]).filter(p=>!nativeChallenge()||nativeProp(p))){
     const turn=p.viaFraction??.75;
     const [from,to,u]=p.via?(f<turn?[[p.x,p.y],p.via,f/turn]:[p.via,p.to,(f-turn)/(1-turn)]):[[p.x,p.y],p.to,f];
     const x=to?from[0]+(to[0]-from[0])*u:from[0],y=to?from[1]+(to[1]-from[1])*u:from[1];
     shape({...p,x,y},p.kind==='spotlight'?'#ffe87595':p.kind==='fire'?'#ff8e47e0':p.active?'#dcff73':'#77d2a7');
     three?.prop({...p,x,y});
     if(p.label){const lx=phase.island?x:Math.max(-16,Math.min(16,x));const ly=phase.island?y:Math.max(-17,Math.min(17,y));label(p.label,lx,ly,p.color||'#eaf5ff',p.label.length>4?.7:.95);}
     if(p.kind==='frog')label('蛙',x,y+1.4,'#c3f4db',.7);
   }
 }
 const base=s.boss||[0,0], dest=s.bossTo||s.bossImpact, bossMotion=s.bossImpact?Math.max(0,1-(s.sec-t)/.18):Math.min(1,f*1.65);
 const [bx,by]=dest?base.map((v,i)=>v+(dest[i]-v)*bossMotion):base;if(!s.bench){circle(bx,by,5);c.strokeStyle='#d0bcff';c.lineWidth=.13;c.stroke();if(!three){circle(bx,by,1.25);c.fillStyle='#9b79da';c.fill();label(s.cue||'王',bx,by);}}
 if(hints&&s.targets?.[hero]){const [x,y]=s.follow?.role===hero?s.follow.target(t,mem,elapsed):s.targetAt?.[hero]?.(t)||s.targets[hero];circle(x,y,1.15);c.strokeStyle='#e3ff84';c.lineWidth=.19;c.stroke();}
 coach.drawTarget(c);
 for(const k of [...roles.filter(k=>k!==hero),hero]){
   const [x,y]=pos[k],focus=k===hero;
   circle(x,y,.64);c.fillStyle=focus?'#f3ef89':k[0]==='H'?'#82d9b8':k[0]==='D'?'#ff9e9e':'#80c2ff';if(three){c.strokeStyle=c.fillStyle;c.lineWidth=.12;c.stroke();continue;}c.fill();
   label(k,x,y-1.22,focus?'#f3ef89':'#fff',.93);
   if(s.marks?.includes(k)||s.breakTarget===k)label('◆',x,y-2.35,'#ffcb58',1.15);
 }
 c.restore();
 three?.render({phaseId:phase.id,pos,hero,step:index,t,elapsed,state,seed:$('seed').value,mode:coach.enabled?'teach':'challenge',hints,boss:s.bench?null:{p:[bx,by],label:stepCue(s)||'王',face:nativeBossFace(s.props)},marks:[...(s.marks||[]),...(s.breakTarget?[s.breakTarget]:[])],waymarks:waymarks('m8s',phase.id),half:[20,20],radius:s.arenaRadius,inner:centralActive(s,t)?(s.arenaInner||8):0,island:!!phase.island,islandPositions:islands,removed:s.removed||[]});
}
let prev=performance.now(),acc=0,hud=-1;
function frame(now){
 if(state==='running'){acc+=Math.min(.05,(now-prev)/1000);while(acc>=DT&&state==='running'){if(coach.enabled&&beforeCoachTick())break;tick();acc-=DT;}}
 else acc=0;
 prev=now;
 if(hud!==Math.floor(now/70)){
   hud=Math.floor(now/70);const s=phase.steps[index];$('progress').hidden=nativeChallenge();$('progress').value=Math.min(1,t/s.sec);
   const cd=phase.island?Math.max(0,(gate[hero]||0)-elapsed):0;
   $('count').textContent=state==='ready'?'尚未開始':state==='paused'?'已暫停':state==='done'?'練習完畢':'距判定 '+Math.max(0,s.sec-t).toFixed(1)+' 秒'+(cd>.02?'｜傳送冷卻 '+cd.toFixed(1)+' 秒':'');
   $('count').hidden=nativeChallenge();
   Object.assign(document.documentElement.dataset,{running:String(state==='running'),elapsed:elapsed.toFixed(3),phase:phase.id,step:String(index),x:pos[hero][0].toFixed(3),y:pos[hero][1].toFixed(3)});
 }
 draw();requestAnimationFrame(frame);
}

function coaching(s){
 const held=(frozen[hero]??0)>elapsed;
 const extra=[];
 let target=s.follow?.role===hero?s.follow.target(t,mem,elapsed):s.targetAt?.[hero]?.(t)||s.targets?.[hero];
 let key=held?'held':'free',portal=false;
 if(s.lockSigil&&hero==='ST'){
   extra.push(s.lockSigil.tankRole==='ST'?'你是本次一仇引導坦，詠唱結束前按 Q 挑釁，避免兩個死刑集中。':'這次保留 MT 一仇，不要挑釁，避免兩個死刑集中。');
 }
 if(s.enrage)extra.push('狂暴不能靠走位躲避；本練習不判定輸出過關。');
 if(phase.island&&pointOK(target)){
  const src=islandAt(pos[hero],islands),dest=islandAt(target,islands);
  if(src!==dest&&src>=0&&dest>=0){
   portal=true;
   const n=route(src,dest,s.removed||[]);
   target=n===null?null:mouth(src,n);
   key+=':island'+src+':'+dest;
   extra.push(n===null?'找不到可用的相鄰島；先確認鎖島結果。':(gate[hero]??0)>elapsed?'傳送冷卻中，等冷卻結束才走向標記的門。':'走到標記的傳送門，不能直接跨越島間空隙。');
  }else if(src===dest){extra.push('留在自己的島上處理判定，別誤踩傳送門。');}
 }else if(pointOK(target)&&centralActive(s,t)){
  const p=pos[hero],vx=target[0]-p[0],vy=target[1]-p[1],den=vx*vx+vy*vy;
  const z=den?Math.max(0,Math.min(1,-(p[0]*vx+p[1]*vy)/den)):0;
  if(Math.hypot(p[0]+z*vx,p[1]+z*vy)<8.4){
   const a=Math.atan2(p[1],p[0]),b=Math.atan2(target[1],target[0]);
   const sign=Math.sign(Math.atan2(Math.sin(b-a),Math.cos(b-a)))||1;
   target=[9.45*Math.cos(a+sign*.22),9.45*Math.sin(a+sign*.22)];
   extra.push('中央是即死區，沿外圈繞行，不要直接穿過場心。');
  }
 }
 if(held)target=null;
 if(s.follow?.role===hero)key+=':contact'+Object.keys(mem.contacts||{}).filter(k=>mem.contacts[k]).join(',');
 return {target,key,extra,held,route:portal};
}

function beforeCoachTick(){
 if(t!==0&&elapsed-lastCoachAt<.1)return false;
 lastCoachAt=elapsed;
 const s=phase.steps[index],lesson=coaching(s);
 const show=coach.consider({key:phase.id+':'+index+':'+(lesson.key||''),title:s.name,body:lessonBody({step:s,hero,at:pos[hero],target:lesson.target,status:lesson.status??s.status?.[hero],extra:lesson.extra||[],held:lesson.held,route:lesson.route}),target:lesson.target});
 if(show){state='paused';keys.clear();clicks.clear();three?.clear();ss();return true;}
 return false;
}
const coach=create2DCoach({arena:display,controls:document.querySelector('.controls'),onResume:()=>{
 if(state!=='paused')return;
 state='running';keys.clear();clicks.clear();three?.clear();ss();display.focus({preventScroll:true});
},onMode:()=>reset(),result:()=>$('result'),outcome:()=>lessonOutcome});

$('hints').addEventListener('change',ss);
if(three)window.__MMW_3D__=Object.freeze({snapshot:()=>three.snapshot(),project:(x,y)=>three.project(x,y)});
setPhases(q.get('phase'));requestAnimationFrame(frame);

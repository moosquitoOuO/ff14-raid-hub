import {nativeCue,nativeRoleStatus,nativeLiveStatus,nativeProp,challengeTitle,syncChallengeControls} from '../../workshop/mmw-shared/challenge.mjs';
import {zariFifthCoachNote} from './zari-routes.mjs';
import {drawBloomCues} from './bloom-cues.mjs';
import {drawWaymarks,waymarks,m7PhysicalPoint} from '../m5s/waymarks.mjs';
import {create2DCoach} from '../../workshop/shared/mentor-2d.mjs';
import {lessonBody,pointOK} from '../m5s/coach.mjs';
import {roles,dist,resolve,updatePreviewTethers,tetherDistance,tetherTick,tickP1Adds,liveTargets,tickP3Adds,stepMotion} from './rules.mjs';
import {getPhases} from './phases.mjs';
import {space} from './extra.mjs';
const $=id=>document.getElementById(id), q=new URLSearchParams(location.search);
const canvas=$('arena'), c=canvas.getContext('2d'), floorSize=512;
const project=()=>{const k=floorSize/(phase?.id==='p2'?50:40);c.setTransform(phase?.id==='p2'?-k:k,0,0,k,300,300);};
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
let phases, phase, index, t, elapsed, state, pos, fails, hero, mem, flash, mistakes, frozen, raidBlink;
const keys=new Set(), clicks=new Map(), DT=1/120;
let lessonOutcome=null, lastCoachAt=-Infinity;
const wants3D=q.get('view')==='3d';
const three=wants3D?(await import('../../workshop/mmw-shared/arena.mjs')).mountMMW3D({canvas,raid:'m7s',active:()=>state==='running'}):null;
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
 index=+$('checkpoint').value;t=elapsed=fails=0;mem={};flash=[];frozen={};mistakes=0;raidBlink=0;state='ready';
 hero=$('role').value;
 const init=phase.steps[index].initial||phase.steps[index].spawn;
 const preset=phase.steps[index].initialTethers;if(preset)mem.tethers=preset.map(w=>({...w,at:[...w.at]}));
 pos=Object.fromEntries(roles.map(k=>[k,[...(init?.[k]||home(k))]]));
 keys.clear();clicks.clear();three?.clear();$('log').replaceChildren();$('result').textContent='';
 lessonOutcome=null;lastCoachAt=-Infinity;coach.reset();three?.reset();
 $('brief').textContent=phase.checkpoints?.find(x=>x.index===index)?.brief||phase.brief||'';ss();
}
function ss(){
 const step=phase.steps[index];
 if(wants3D)syncChallengeControls(document,nativeChallenge());
 $('mechanic').textContent=stepTitle(step);
 const status=coach.enabled||$('hints').checked?step.status:step.statusLive??step.status;
 $('status').textContent=nativeChallenge()?[nativeRoleStatus('m7s',step,hero,mem),nativeCue(step)].filter(Boolean).join('　'):(status?.[hero]||'')+(step.cue?'　'+step.cue:'');
 $('start').disabled=state==='running';
 $('raid-action').hidden=!step.action||(step.actionRoles&&!step.actionRoles.includes(hero));
 $('raid-action').disabled=state!=='running'||$('raid-action').hidden;
 if(step.action)$('raid-action').textContent=(nativeChallenge()?'技能':step.action)+'（E）';
 $('pause').disabled=!['running','paused'].includes(state);
 $('pause').textContent=state==='paused'?'繼續':'暫停';
}
function start(){
 reset();state='running';ss();display.focus({preventScroll:true});
}
function toggle(){
 if(coach.paused)return;
 if(state==='running')state='paused';else if(state==='paused')state='running';else return;
 keys.clear();clicks.clear();three?.clear();ss();display.focus({preventScroll:true});
}
function raidAction(){const step=phase.steps[index];if(state==='running'&&step.action&&(!step.actionRoles||step.actionRoles.includes(hero))){mem.raidAction=index;$('status').textContent=(nativeChallenge()?'技能':step.action)+' 已輸入，等待判定';}}
$('raid-action').onclick=raidAction;
$('start').onclick=$('restart').onclick=start;$('pause').onclick=toggle;
$('role').onchange=$('checkpoint').onchange=reset;$('phase').onchange=changePhase;
$('random').onclick=()=>{$('seed').value=String(Math.floor(Math.random()*9999999));setPhases(phase.id);};
$('seed').onchange=()=>setPhases(phase.id);
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,select'))return;
 if(movement[e.code]){e.preventDefault();keys.add(e.code);}
 if(e.code==='KeyE'&&!e.repeat&&phase.steps[index].action){e.preventDefault();raidAction();}
 if(e.code==='Escape'&&!e.repeat)toggle();
});
addEventListener('keyup',e=>keys.delete(e.code));
function blur(){keys.clear();clicks.clear();three?.clear();if(state==='running') {state='paused';ss();}}
addEventListener('blur',blur);document.addEventListener('visibilitychange',()=>{if(document.hidden)blur();});
for(const b of document.querySelectorAll('button[data-key]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);clicks.set(e.pointerId,b.dataset.key);};
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,e=>clicks.delete(e.pointerId));
}
const motion=(p,v,len)=>stepMotion(p,v,len,space(phase.id));
function tick(){
 const s=phase.steps[index];elapsed+=DT;t+=DT;
 let v=[0,0];for(const k of new Set([...keys,...clicks.values()])) {const a=three?movement[k]:m7PhysicalPoint(phase.id,movement[k]);v=[v[0]+a[0],v[1]+a[1]];}
 v=three?three.movement(v,pos[hero],phase.id).map(x=>x*6.4*DT):v.map(x=>Math.sign(x)*6.4*DT);
 if((frozen[hero]??0)<=elapsed)motion(pos[hero],v,6.4*DT);
 const targets=liveTargets(s,mem);
 for(const k of roles)if(k!==hero&&(frozen[k]??0)<=elapsed&&targets?.[k])motion(pos[k],[targets[k][0]-pos[k][0],targets[k][1]-pos[k][1]],6.8*DT);
 tickP1Adds(s,mem,pos,DT,hero,mem.raidAction===index);
 tickP3Adds(s,mem,pos,DT,hero,mem.raidAction===index);
 if(mem.tethersPreview)updatePreviewTethers(mem,pos);
 if(s.tetherThreat&&Math.floor((elapsed-DT)/3)<Math.floor(elapsed/3)){
   const clipped=tetherTick(mem,pos);
   if(clipped.length){
     lessonOutcome='fail';
     fails++;const personal=clipped.includes(hero);if(personal)mistakes++;
     const li=document.createElement('li');li.textContent='荊棘持續傷害：'+clipped.join('、')+'離牆太遠';$('log').prepend(li);
     $('result').textContent=personal?'牆線太長，受到大量持續傷害':'隊友牆線太長';coach.updateOutcome();
   }
 }
 if(t+1e-6<s.sec)return;
 flash=[...(s.hazards||[]),...(s.repeat&&mem.cone?[mem.cone]:[])];
 mem.actor=hero;mem.actionTaken=mem.raidAction===index;
 const result=resolve(s,pos,mem);
 if(s.raidwide){raidBlink=elapsed+.33;const li=document.createElement('li');li.textContent='團傷 '+s.raidwide+'／'+s.raidwideTotal+'（提示節奏，不計傷害）';$('log').prepend(li);}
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
 if(index===phase.steps.length-1){
   state='done';lessonOutcome=fails?'fail':s.enrageEnd?null:'pass';ss();if(s.enrageEnd){$('result').textContent='狂暴時間到。走位失誤 '+mistakes+' 次；本練習不判定輸出過關。';coach.updateOutcome();return;}$('result').textContent=fails?'走完了。隊伍有 '+fails+' 次失誤，其中 '+mistakes+' 次涉及你。':'練習完成，本段判定全部通過。';coach.updateOutcome();return;
 }
 coach.updateOutcome();
 index++;t=0;ss();
}
function circle(x,y,r){c.beginPath();c.arc(x,y,r,0,2*Math.PI);}
function shape(o,color){
 c.save();c.fillStyle=color;c.translate(o.x,o.y);c.rotate(o.a||0);c.beginPath();
 if(o.kind==='rect'){c.fillRect(-o.w/2,-o.h/2,o.w,o.h);}
 else if(o.kind==='donut'){c.arc(0,0,o.r,0,2*Math.PI);c.arc(0,0,o.inner,0,2*Math.PI,true);c.fill('evenodd');}
 else if(o.kind==='cone'){c.moveTo(0,0);c.arc(0,0,o.r,-o.arc/2,o.arc/2);c.closePath();c.fill();}
 else {circle(0,0,o.r??2);c.fill();}
 c.restore();
}
function label(str,x,y,color='#eaf5ff',size=1.05){c.fillStyle=color;c.font='bold '+size+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.save();c.translate(x,y);if(phase?.id==='p2')c.scale(-1,1);c.fillText(str,0,0);c.restore();}
function draw(){
 three?.begin();c.setTransform(1,0,0,1,0,0);if(three)c.clearRect(0,0,600,600);else{c.fillStyle='#131d31';c.fillRect(0,0,600,600);}project();
 const s=phase.steps[index];const f=Math.min(1,t/s.sec);
 c.save();c.beginPath();const [hx,hy]=space(phase.id);c.rect(-hx,-hy,hx*2,hy*2);c.clip();
 for(let x=0;x<8;x++)for(let y=0;y<10;y++){c.fillStyle=(x+y)%2?'#283958':'#34486a';c.fillRect(x*5-20,y*5-25,5,5);}
 c.strokeStyle='#97c7eb35';c.lineWidth=.06;for(let n=-20;n<=20;n+=5){c.beginPath();c.moveTo(n,-20);c.lineTo(n,20);c.moveTo(-20,n);c.lineTo(20,n);c.stroke();}
 drawWaymarks(c,'m7s',phase.id);
 if(t<.32&&flash.length) for(const h of flash)shape(h,h.positive?'#6cb4ff90':'#ff4b6b75');
 const hints=hintsEnabled();
 if(state!=='done'){
   const display=s.floorDisplay;
   for(const h of display||[])shape(h,'#e8605550');
   for(const h of [...(s.hazards||[]),...(s.liveHazards?.(mem)||[])])if(!(display&&h.w===5&&h.h===5)&&(hints||s.showHazards||s.liveHazards||h.show||(phase.id!=='p1'&&h.kind==='rect'&&h.w<=5&&h.h<=5)))shape(h,'#e8605550');
   if(s.repeat&&mem.cone&&(hints||s.showReplay))shape(mem.cone,'#d76eff45');
   for(const h of mem.fields||[])shape(h,'#e8605550');
   drawBloomCues(c,mem,hints||coach.enabled,shape);
   if(s.stored)for(const [x,y] of mem.seeds||[])shape({x,y,r:12},'#d9a25845');
   for(const w of mem.tethers||[]){const q=pos[w.role];c.beginPath();c.moveTo(...w.at);c.lineTo(...q);c.lineWidth=.19;c.strokeStyle=mem.tethersPreview?'#d9aaff':tetherDistance(w.at,q)>22?'#fa5e63':tetherDistance(w.at,q)>11?'#f4af68':'#d9aaff';if(mem.tethersPreview)c.setLineDash([.38,.18]);c.stroke();three?.tether(w.at,q,c.strokeStyle);c.setLineDash([]);}
   const adds=s.p3Track&&mem.p3Live?mem.p3Live.map(a=>a.p):s.p1Track&&mem.p1Live?mem.p1Live.map(a=>a.p):s.aides?s.aides.map(a=>a.from.map((x,i)=>x+((Math.max(a.to[i]-3,Math.min(a.to[i]+3,pos[a.role][i]+(a.to[i]>0?-.9:.9))))-x)*f)):(s.cover?(mem.aides?.length?mem.aides:s.cover):[]);
   for(const [x,y] of adds){shape({x,y,r:2.1},'#7dcc93');label('芽',x,y,'#132331');three?.prop({kind:'add',x,y,r:2.1,label:'芽',color:'#7dcc93'});}
   for(const p of [...(s.props||[]),...(s.liveProps?.(mem)||[])].filter(p=>!nativeChallenge()||nativeProp(p))){
     const turn=p.viaFraction??.75;
     const [from,to,u]=p.via?(f<turn?[[p.x,p.y],p.via,f/turn]:[p.via,p.to,(f-turn)/(1-turn)]):[[p.x,p.y],p.to,f];
     const x=to?from[0]+(to[0]-from[0])*u:from[0],y=to?from[1]+(to[1]-from[1])*u:from[1];
     shape({...p,x,y},p.kind==='spotlight'?'#ffe87595':p.kind==='fire'||p.kind==='meteor'?'#ff8e47e0':p.kind==='meteor-done'?'#a3b1c572':p.active?'#dcff73':'#77d2a7');
     three?.prop({...p,x,y});
     if(p.label)label(p.label,x,y,'#10333b');
     if(p.kind==='frog')label('蛙',x,y+1.4,'#c3f4db',.7);
   }
 }
 const pulp=s.pulpFollow&&mem.pulp;
 const base=pulp?pulp.from:s.bossFrom||s.boss||[0,0], dest=pulp?pulp.center:s.dynamicBoss?s.dynamicBoss(mem):s.bossFrom?s.boss:s.bossTo, bossMotion=pulp?Math.min(1,f*4.5):Math.max(0,Math.min(1,(f-.21)*1.85));
 if(pulp&&state!=='done'){
   shape({kind:'circle',x:dest[0],y:dest[1],r:6},'#e8605550');
   if(hints&&f>.5)for(const k of roles)shape({kind:'cone',x:dest[0],y:dest[1],a:Math.atan2(pos[k][1]-dest[1],pos[k][0]-dest[0]),r:60,arc:25*Math.PI/180},'#ca8eff18');
 }
 if(s.wallTell&&f<.74){c.beginPath();c.moveTo(...base);c.lineTo(...s.wallTell);c.strokeStyle='#dfa8ff';c.lineWidth=.22;c.setLineDash([.38,.18]);c.stroke();c.setLineDash([]);}
 const [bx,by]=dest?base.map((v,i)=>v+(dest[i]-v)*bossMotion):base;circle(bx,by,5);c.strokeStyle='#d0bcff';c.lineWidth=.13;c.stroke();if(!three){circle(bx,by,1.25);c.fillStyle='#9b79da';c.fill();label(s.cue||'王',bx,by);}
 const planned=liveTargets(s,mem);
 if(hints&&planned?.[hero]){const [x,y]=planned[hero];circle(x,y,1.15);c.strokeStyle='#e3ff84';c.lineWidth=.19;c.stroke();}
 coach.drawTarget(c);
 for(const k of [...roles.filter(k=>k!==hero),hero]){
   const [x,y]=pos[k],focus=k===hero;
   circle(x,y,.64);c.fillStyle=focus?'#f3ef89':k[0]==='H'?'#82d9b8':k[0]==='D'?'#ff9e9e':'#80c2ff';if(three){c.strokeStyle=c.fillStyle;c.lineWidth=.12;c.stroke();continue;}c.fill();
   label(k,x,y-1.22,focus?'#f3ef89':'#fff',.93);
   if((s.seedUse&&mem.seedFlower?mem.seedFlower:s.marks)?.includes(k))label('◆',x,y-2.35,'#ffcb58',1.15);
 }
 if(elapsed<raidBlink){c.fillStyle='#f7725e4f';c.fillRect(-hx,-hy,hx*2,hy*2);}
 c.restore();
 three?.render({phaseId:phase.id,pos,hero,step:index,t,elapsed,state,seed:$('seed').value,mode:coach.enabled?'teach':'challenge',hints,boss:{p:[bx,by],label:stepCue(s)||'王'},marks:(s.seedUse&&mem.seedFlower?mem.seedFlower:s.marks),waymarks:waymarks('m7s',phase.id),half:[hx,hy],island:false,removed:[]});
}
let prev=performance.now(),acc=0,hud=-1;
function frame(now){
 if(state==='running'){acc+=Math.min(.05,(now-prev)/1000);while(acc>=DT&&state==='running'){if(coach.enabled&&beforeCoachTick())break;tick();acc-=DT;}}
 else acc=0;
 prev=now;
 if(hud!==Math.floor(now/70)){
   hud=Math.floor(now/70);const s=phase.steps[index];$('progress').hidden=nativeChallenge();$('progress').value=Math.min(1,t/s.sec);
   $('count').textContent=state==='ready'?'尚未開始':state==='paused'?'已暫停':state==='done'?'練習完畢':(s.enrage?'距狂暴 ':'距判定 ')+Math.max(0,s.sec+(s.enrageCarry||0)-t).toFixed(1)+' 秒';
   $('count').hidden=nativeChallenge();
   Object.assign(document.documentElement.dataset,{running:String(state==='running'),elapsed:elapsed.toFixed(3),phase:phase.id,step:String(index),x:m7PhysicalPoint(phase.id,pos[hero])[0].toFixed(3),y:pos[hero][1].toFixed(3)});
 }
 draw();requestAnimationFrame(frame);
}

function coaching(s){
 const held=(frozen[hero]??0)>elapsed;
 const extra=[];
 const fifth=zariFifthCoachNote(s,hero);if(fifth)extra.push(fifth);
 if(s.action&&(!s.actionRoles||s.actionRoles.includes(hero)))extra.push(s.action+'（E）');
 if(s.tetherThreat)extra.push('牆線離牆過遠會受到持續傷害，沿自己負責的牆側移動。');
 if(s.enrage)extra.push('狂暴不能靠走位躲避；本練習不判定輸出過關。');
 return {target:held?null:liveTargets(s,mem)?.[hero],extra,held,key:(held?'held':'free')};
}

function beforeCoachTick(){
 if(t!==0&&elapsed-lastCoachAt<.1)return false;
 lastCoachAt=elapsed;
 const s=phase.steps[index];if(s.skipCoach){coach.updateTarget(null);return false;}
 const lesson=coaching(s);
 const show=coach.consider({key:phase.id+':'+index+':'+(lesson.key||''),title:s.name,body:lessonBody({step:s,hero,at:m7PhysicalPoint(phase.id,pos[hero]),target:m7PhysicalPoint(phase.id,lesson.target),status:lesson.status??s.status?.[hero],extra:lesson.extra||[],held:lesson.held,route:lesson.route}),target:lesson.target});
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

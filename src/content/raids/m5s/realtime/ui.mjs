import {nativeCue,nativeRoleStatus,nativeLiveStatus,nativeProp,challengeTitle,syncChallengeControls} from '../../workshop/mmw-shared/challenge.mjs';
import {drawWaymarks,waymarks} from './waymarks.mjs';
import {create2DCoach} from '../../workshop/shared/mentor-2d.mjs';
import {lessonBody,pointOK} from './coach.mjs';
import {roles,dist,resolve} from './rules.mjs';
import {getPhases} from './phases.mjs';
import {floorParity} from './early.mjs';
import {drawArrowLabel} from './arrow-label.mjs';
const $=id=>document.getElementById(id), q=new URLSearchParams(location.search);
const canvas=$('arena'), c=canvas.getContext('2d'), floorSize=512;
const project=()=>{c.setTransform(floorSize/40,0,0,floorSize/40,300,300);};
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
let phases, phase, index, t, elapsed, state, pos, fails, hero, mem, flash, mistakes, frozen;
const keys=new Set(), clicks=new Map(), DT=1/120;
let lessonOutcome=null, lastCoachAt=-Infinity;
const wants3D=q.get('view')==='3d';
const three=wants3D?(await import('../../workshop/mmw-shared/arena.mjs')).mountMMW3D({canvas,raid:'m5s',active:()=>state==='running'}):null;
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
 index=+$('checkpoint').value;t=elapsed=fails=0;mem={};flash=[];frozen={};mistakes=0;state='ready';
 hero=$('role').value;
 const init=phase.steps[index].initial||phase.steps[index].spawn;
 pos=Object.fromEntries(roles.map(k=>[k,[...(init?.[k]||home(k))]]));
 keys.clear();clicks.clear();three?.clear();$('log').replaceChildren();$('result').textContent='';
 lessonOutcome=null;lastCoachAt=-Infinity;coach.reset();three?.reset();
 $('brief').textContent=phase.checkpoints?.find(x=>x.index===index)?.brief||phase.brief||'';ss();
}
function ss(){
 const step=phase.steps[index];
 if(wants3D)syncChallengeControls(document,nativeChallenge());
 $('mechanic').textContent=stepTitle(step);
 $('status').textContent=nativeChallenge()?[nativeRoleStatus('m5s',step,hero,mem),nativeCue(step)].filter(Boolean).join('　'):(step.status?.[hero]||'')+(step.cue?'　'+step.cue:'');
 $('start').disabled=state==='running';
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
$('start').onclick=$('restart').onclick=start;$('pause').onclick=toggle;
$('role').onchange=$('checkpoint').onchange=reset;$('phase').onchange=changePhase;
$('random').onclick=()=>{$('seed').value=String(Math.floor(Math.random()*9999999));setPhases(phase.id);};
$('seed').onchange=()=>setPhases(phase.id);
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,select'))return;
 if(movement[e.code]){e.preventDefault();keys.add(e.code);}
 if(e.code==='Escape'&&!e.repeat)toggle();
});
addEventListener('keyup',e=>keys.delete(e.code));
function blur(){keys.clear();clicks.clear();three?.clear();if(state==='running') {state='paused';ss();}}
addEventListener('blur',blur);document.addEventListener('visibilitychange',()=>{if(document.hidden)blur();});
for(const b of document.querySelectorAll('button[data-key]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);clicks.set(e.pointerId,b.dataset.key);};
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,e=>clicks.delete(e.pointerId));
}
function motion(p,v,len){
 if(!len) return;
 let n=Math.hypot(...v);if(n>len) v=v.map(x=>x*len/n);
 p[0]=Math.max(-19.8,Math.min(19.8,p[0]+v[0]));p[1]=Math.max(-19.8,Math.min(19.8,p[1]+v[1]));
}
function tick(){
 const s=phase.steps[index];elapsed+=DT;t+=DT;
 let v=[0,0];for(const k of new Set([...keys,...clicks.values()])) {const a=movement[k];v=[v[0]+a[0],v[1]+a[1]];}
 v=three?three.movement(v,pos[hero],phase.id).map(x=>x*6.4*DT):v.map(x=>Math.sign(x)*6.4*DT);
 if((frozen[hero]??0)<=elapsed)motion(pos[hero],v,6.4*DT);
 for(const k of roles)if(k!==hero&&(frozen[k]??0)<=elapsed&&s.targets?.[k])motion(pos[k],[s.targets[k][0]-pos[k][0],s.targets[k][1]-pos[k][1]],6.8*DT);
 if(t+1e-6<s.sec)return;
 flash=[...(s.hazards||[]),...(s.repeat&&mem.cone?[mem.cone]:[])];
 const result=resolve(s,pos,mem);
 flash.push(...mem.resolvedShapes);
 for(const k of s.freeze||[]) frozen[k]=elapsed+1;
 const involved=result.filter(f=>f.who===hero);
 lessonOutcome=result.length?'fail':'pass';
 if(involved.length||result.length){
   if(involved.length)mistakes++;fails++;
   const li=document.createElement('li');li.textContent=stepTitle(s)+'：'+(nativeChallenge()?'判定失敗':[...new Set((involved.length?involved:result).map(f=>f.msg))].join('、'))+(involved.length?'（你）':'（隊友）');
   $('log').prepend(li);
   $('result').textContent=involved.length?'本次判定失敗，可繼續練後續。':'隊伍判定失敗，可繼續練後續。';
 } else $('result').textContent=stepTitle(s)+'：判定通過';
 if(index===phase.steps.length-1){
   state='done';lessonOutcome=fails?'fail':'pass';ss();$('result').textContent=fails?'走完了。隊伍有 '+fails+' 次失誤，其中 '+mistakes+' 次涉及你。':'練習完成，本段判定全部通過。';coach.updateOutcome();return;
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
function label(str,x,y,color='#eaf5ff',size=1.05){if(drawArrowLabel(c,str,x,y,color,size))return;c.fillStyle=color;c.font='bold '+size+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(str,x,y);}
function draw(){
 three?.begin();c.setTransform(1,0,0,1,0,0);if(three)c.clearRect(0,0,600,600);else{c.fillStyle='#131d31';c.fillRect(0,0,600,600);}project();
 const s=phase.steps[index];const f=Math.min(1,t/s.sec);
 c.save();c.beginPath();c.rect(-20,-20,40,40);c.clip();
 for(let x=0;x<8;x++)for(let y=0;y<8;y++){c.fillStyle=(x+y)%2?'#283958':'#34486a';c.fillRect(x*5-20,y*5-20,5,5);}
 c.strokeStyle='#97c7eb35';c.lineWidth=.06;for(let n=-20;n<=20;n+=5){c.beginPath();c.moveTo(n,-20);c.lineTo(n,20);c.moveTo(-20,n);c.lineTo(20,n);c.stroke();}
 drawWaymarks(c,'m5s',phase.id);
 if(t<.32&&flash.length) for(const h of flash)shape(h,h.positive?'#6cb4ff90':'#ff4b6b75');
 const hints=hintsEnabled();
 if(state!=='done'){
   const floorClock=s.floorFrom+t;
   const display=s.floorPatterns?(floorClock<s.floorEnd?s.floorPatterns[floorParity(s.floorInitial,floorClock)]:[]):s.floorDisplay;
   for(const h of display||[])shape(h,'#e8605550');
   for(const h of s.hazards||[])if(!(display&&h.w===5&&h.h===5)&&(hints||s.showHazards||h.show||(phase.id!=='p1'&&h.kind==='rect'&&h.w<=5&&h.h<=5)))shape(h,'#e8605550');
   if(s.repeat&&mem.cone&&(hints||s.showReplay))shape(mem.cone,'#d76eff45');
   for(const p of (s.props||[]).filter(p=>!nativeChallenge()||nativeProp(p))){
     const turn=p.viaFraction??.75;
     const [from,to,u]=p.via?(f<turn?[[p.x,p.y],p.via,f/turn]:[p.via,p.to,(f-turn)/(1-turn)]):[[p.x,p.y],p.to,f];
     const x=to?from[0]+(to[0]-from[0])*u:from[0],y=to?from[1]+(to[1]-from[1])*u:from[1];
     shape({...p,x,y},p.kind==='spotlight'?'#ffe87595':p.kind==='fire'?'#ff8e47e0':p.active?'#dcff73':'#77d2a7');
     three?.prop({...p,x,y});
     if(p.label)label(p.label,x,y,'#10333b');
     if(p.kind==='frog')label('蛙',x,y+1.4,'#c3f4db',.7);
   }
 }
 const base=s.boss||[0,0], bossMotion=Math.min(1,f*1.65);
 const [bx,by]=s.bossTo?base.map((v,i)=>v+(s.bossTo[i]-v)*bossMotion):base;circle(bx,by,5);c.strokeStyle='#d0bcff';c.lineWidth=.13;c.stroke();if(!three){circle(bx,by,1.25);c.fillStyle='#9b79da';c.fill();label(s.cue||'王',bx,by);}
 if(hints&&s.targets?.[hero]){const [x,y]=s.targets[hero];circle(x,y,1.15);c.strokeStyle='#e3ff84';c.lineWidth=.19;c.stroke();}
 coach.drawTarget(c);
 for(const k of [...roles.filter(k=>k!==hero),hero]){
   const [x,y]=pos[k],focus=k===hero;
   circle(x,y,.64);c.fillStyle=focus?'#f3ef89':k[0]==='H'?'#82d9b8':k[0]==='D'?'#ff9e9e':'#80c2ff';if(three){c.strokeStyle=c.fillStyle;c.lineWidth=.12;c.stroke();continue;}c.fill();
   label(k,x,y-1.22,focus?'#f3ef89':'#fff',.93);
   if(s.marks?.includes(k))label('◆',x,y-2.35,'#ffcb58',1.15);
 }
 c.restore();
 three?.render({phaseId:phase.id,pos,hero,step:index,t,elapsed,state,seed:$('seed').value,mode:coach.enabled?'teach':'challenge',hints,boss:{p:[bx,by],label:stepCue(s)||'王'},marks:s.marks,waymarks:waymarks('m5s',phase.id),half:[20,20],island:false,removed:[]});
}
let prev=performance.now(),acc=0,hud=-1;
function frame(now){
 if(state==='running'){acc+=Math.min(.05,(now-prev)/1000);while(acc>=DT&&state==='running'){if(coach.enabled&&beforeCoachTick())break;tick();acc-=DT;}}
 else acc=0;
 prev=now;
 if(hud!==Math.floor(now/70)){
   hud=Math.floor(now/70);const s=phase.steps[index];$('progress').hidden=nativeChallenge();$('progress').value=Math.min(1,t/s.sec);
   $('count').textContent=state==='ready'?'尚未開始':state==='paused'?'已暫停':state==='done'?'練習完畢':'距判定 '+Math.max(0,s.sec-t).toFixed(1)+' 秒';
   $('count').hidden=nativeChallenge();
   Object.assign(document.documentElement.dataset,{running:String(state==='running'),elapsed:elapsed.toFixed(3),phase:phase.id,step:String(index),x:pos[hero][0].toFixed(3),y:pos[hero][1].toFixed(3)});
 }
 draw();requestAnimationFrame(frame);
}

function coaching(s){
 const held=(frozen[hero]??0)>elapsed;
 const target=s.targets?.[hero];
 return {target:held?null:target,held,key:held?'held':'free'};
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

if(three)window.__MMW_3D__=Object.freeze({snapshot:()=>three.snapshot(),project:(x,y)=>three.project(x,y)});
setPhases(q.get('phase'));requestAnimationFrame(frame);

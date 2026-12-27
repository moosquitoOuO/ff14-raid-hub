import {nativeCue,nativeRoleStatus,nativeLiveStatus,nativeProp,challengeTitle,syncChallengeControls} from '../../workshop/mmw-shared/challenge.mjs';
import {drawWaymarks,waymarks} from '../m5s/waymarks.mjs';
import {create2DCoach} from '../../workshop/shared/mentor-2d.mjs';
import {lessonBody,pointOK,direction} from '../m5s/coach.mjs';
import {m6Guide} from './coach.mjs';
import {safeNpcTarget,markLavaExposure,lavaExposureEvents} from './lava-walk.mjs';
import {roles,dist,resolve,visibleRoleStatus} from './rules.mjs';
import {getPhases} from './phases.mjs';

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
let phases, phase, index, t, elapsed, state, pos, fails, hero, mem, flash, mistakes, frozen, facing, paths, lost;
const keys=new Set(), clicks=new Map(), DT=1/120;
let lessonOutcome=null, lastCoachAt=-Infinity;
const wants3D=q.get('view')==='3d';
const three=wants3D?(await import('../../workshop/mmw-shared/arena.mjs')).mountMMW3D({canvas,raid:'m6s',onFace:a=>{if(state==='running'&&!phase.steps[index].flight&&!(phase.steps[index].hold?.includes(hero)||phase.steps[index].isHeld?.(hero,mem))&&(frozen[hero]??0)<=elapsed)facing[hero]=[Math.cos(a),Math.sin(a)]},active:()=>state==='running'}):null;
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
 index=+$('checkpoint').value;t=elapsed=fails=0;mem={...(phase.checkpoints?.find(cp=>cp.index===index)?.initialTint||phase.steps[index].initialTint),hero:$('role').value};flash=[];frozen={};mistakes=0;state='ready';
 hero=$('role').value; facing=Object.fromEntries(roles.map(k=>[k,[0,-1]])); paths=null; lost={};
 const init=phase.steps[index].initial||phase.steps[index].spawn;
 pos=Object.fromEntries(roles.map(k=>[k,[...(init?.[k]||home(k))]]));
 keys.clear();clicks.clear();three?.clear();$('log').replaceChildren();$('result').textContent='';
 lessonOutcome=null;lastCoachAt=-Infinity;coach.reset();three?.reset();
 $('brief').textContent=phase.checkpoints?.find(x=>x.index===index)?.brief||phase.brief||'';ss();
}
function ss(){
 const step=phase.steps[index];
 choose.hidden=stun.hidden=!step.zoo;ability.hidden=!step.action;ability.textContent=step.action||'';ability.disabled=step.actor!==hero&&!step.anyAction;
 if(wants3D)syncChallengeControls(document,nativeChallenge());
 $('mechanic').textContent=stepTitle(step);
 $('status').textContent=nativeChallenge()?(mem[hero]?'身上：'+mem[hero]+'色　':'')+[nativeRoleStatus('m6s',step,hero,mem,phase.steps[index-1]),nativeCue(step)].filter(Boolean).join('　'):(mem[hero]?'身上：'+mem[hero]+'色　':'')+visibleRoleStatus(step,hero,$('hints').checked)+(step.cue?'　'+step.cue:'');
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
$('hints').onchange=ss;
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,select'))return;
 if(movement[e.code]){e.preventDefault();keys.add(e.code);}
 if(['Space','KeyF','KeyE'].includes(e.code)&&state==='running'&&!e.repeat){
   if(e.target.closest?.('button')&&e.code==='Space')return;
   e.preventDefault();action(e.code==='KeyE'?'choose':e.code==='KeyF'?'attack':'stun');
 }
 if(e.code==='Escape'&&!e.repeat)toggle();
});
addEventListener('keyup',e=>keys.delete(e.code));
function blur(){keys.clear();clicks.clear();three?.clear();if(state==='running') {state='paused';ss();}}
addEventListener('blur',blur);document.addEventListener('visibilitychange',()=>{if(document.hidden)blur();});
for(const b of document.querySelectorAll('button[data-key]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);clicks.set(e.pointerId,b.dataset.key);};
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,e=>clicks.delete(e.pointerId));
}
const ability=$('action'),choose=$('choose'),stun=$('stun');
for(const [button,kind] of [[ability,'attack'],[choose,'choose'],[stun,'stun']])button.onclick=()=>{
 action(kind);display.focus({preventScroll:true});
};
function action(kind){
 const current=phase.steps[index];
 if(state==='running'&&current.input){current.input(kind,pos,mem,hero);return;}
 const s=phase.steps[index];if(state!=='running'||!s.action||s.actor!==hero&&!s.anyAction)return;
 if(s.ready&&!s.ready(mem))return;
 if(dist(pos[hero],s.aim(t,pos,mem))<=s.reach&&t>=s.from&&t<=s.until){
   mem.action=true;
   if(s.onAction)s.onAction({t,pos,mem,k:hero});
 }

}
canvas.addEventListener('pointerdown',e=>{
 if(state!=='running'||phase.steps[index].flight||phase.steps[index].hold?.includes(hero)||phase.steps[index].isHeld?.(hero,mem))return;
 const b=canvas.getBoundingClientRect(),aim=[((e.clientX-b.left)*600/b.width-300)*40/floorSize,((e.clientY-b.top)*600/b.height-300)*40/floorSize];
 const v=aim.map((x,i)=>x-pos[hero][i]),n=Math.hypot(...v);
 if(n>.1)facing[hero]=v.map(x=>x/n);
 display.focus({preventScroll:true});
});
function motion(p,v,len){
 if(!len) return;
 let n=Math.hypot(...v);if(n>len) v=v.map(x=>x*len/n);
 p[0]=Math.max(-19.8,Math.min(19.8,p[0]+v[0]));p[1]=Math.max(-19.8,Math.min(19.8,p[1]+v[1]));
}
function tick(){
 const s=phase.steps[index];elapsed+=DT;t+=DT;
 let v=[0,0];for(const k of new Set([...keys,...clicks.values()])) {const a=movement[k];v=[v[0]+a[0],v[1]+a[1]];}
 v=three?three.movement(v,pos[hero],phase.id).map(x=>x*6.4*DT):v.map(x=>Math.sign(x)*6.4*DT);
 if(s.flight){
   if(!paths)paths=Object.fromEntries(roles.map(k=>[k,[...pos[k]]]));
   for(const k of roles){
     const h=k===hero?facing[k]:(s.flyDirs?.[k]||s.flyDir);
     pos[k]=paths[k].map((x,i)=>x+h[i]*s.flight*Math.min(1,t/s.sec));
   }
 }else{
   const n=Math.hypot(...v);
   if(n&&!three?.isRight()&&((frozen[hero]??0)<=elapsed))facing[hero]=v.map(x=>x/n);
   for(const k of roles){
     if((frozen[k]??0)>elapsed||s.hold?.includes(k)||s.isHeld?.(k,mem))continue;
     const rawTarget=s.targetAt?.(k,t,pos,mem)||s.targets?.[k];
     const target=k===hero?rawTarget:safeNpcTarget(s,k,pos[k],rawTarget,mem);
     const d=k===hero?v:target?.map((x,i)=>x-pos[k][i]);
     if(d)motion(pos[k],d,(k===hero?6.4:6.8)*DT*(s.quicksand?.(pos[k])?.5:1));
     if(s.quicksand?.(pos[k])){
       lost[k]=(lost[k]||0)+DT;
       if(lost[k]>=3-1e-7)(mem.sandExpired??=new Set()).add(k);
     }else lost[k]=0;
   }
 }
 if(s.update)s.update({t,dt:DT,pos,mem});
 if(s.zoo&&mem.zoo?.events.length){
   const result=mem.zoo.events.splice(0),involved=result.filter(f=>f.who===hero);
   if(involved.length)mistakes++;fails++;
   const li=document.createElement('li');li.textContent=(nativeChallenge()?'判定失敗':[...new Set((involved.length?involved:result).map(f=>f.msg))].join('、'))+(involved.length?'（你）':'（隊友）');
   $('log').prepend(li);lessonOutcome='fail';coach.updateOutcome();
 }
 markLavaExposure(s,pos,mem);
 if(t+1e-6<s.sec)return;
 flash=[...(s.hazards||[])];mem.resolvedShapes=[];
const result=resolve(s,pos,mem,facing,lost);
 for(const k of mem.sandExpired||[])if(!result.some(f=>f.who===k&&f.msg==='陷入流沙'))result.push({who:k,msg:'陷入流沙'});
 mem.sandExpired=null;
 result.push(...lavaExposureEvents(mem));
 flash.push(...mem.resolvedShapes);
 for(const k of s.freeze||[]) frozen[k]=elapsed+1;
 paths=null;mem.action=false;
 const involved=result.filter(f=>f.who===hero);
 lessonOutcome=result.length?'fail':s.enrage?null:'pass';
 if(involved.length||result.length){
   if(involved.length)mistakes++;fails++;
   const li=document.createElement('li');li.textContent=stepTitle(s)+'：'+(nativeChallenge()?'判定失敗':[...new Set((involved.length?involved:result).map(f=>f.msg))].join('、'))+(involved.length?'（你）':'（隊友）');
   $('log').prepend(li);
   $('result').textContent=involved.length?'本次判定失敗，可繼續練後續。':'隊伍判定失敗，可繼續練後續。';
 } else $('result').textContent=stepTitle(s)+'：判定通過';
 if(index===phase.steps.length-1){
   state='done';lessonOutcome=fails?'fail':s.enrage?null:'pass';ss();
   const score=fails?'隊伍有 '+fails+' 次失誤，其中 '+mistakes+' 次涉及你。':'本段走位判定全部通過。';
   $('result').textContent=s.enrage?'藝術大亂鬥已結算，走位練習結束。'+score+' 未檢定輸出，不代表副本通關。':'練習完成。'+score;
   coach.updateOutcome();return;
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
function label(str,x,y,color='#eaf5ff',size=1.05){c.fillStyle=color;c.font='bold '+size+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(str,x,y);}
function draw(){
 three?.begin();c.setTransform(1,0,0,1,0,0);if(three)c.clearRect(0,0,600,600);else{c.fillStyle='#131d31';c.fillRect(0,0,600,600);}project();
 const s=phase.steps[index];const f=Math.min(1,t/s.sec);
 c.save();c.beginPath();c.rect(-20,-20,40,40);c.clip();
 for(let x=0;x<8;x++)for(let y=0;y<8;y++){c.fillStyle=(x+y)%2?'#283958':'#34486a';c.fillRect(x*5-20,y*5-20,5,5);}
 c.strokeStyle='#97c7eb35';c.lineWidth=.06;for(let n=-20;n<=20;n+=5){c.beginPath();c.moveTo(n,-20);c.lineTo(n,20);c.moveTo(-20,n);c.lineTo(20,n);c.stroke();}
 if(t<.32&&flash.length) for(const h of flash)shape(h,h.positive?'#6cb4ff90':'#ff4b6b75');
 if(s.terrain){
   c.fillStyle='#587c4b';c.fillRect(-20,-20,40,40);
   for(const ps of s.terrain.water){c.beginPath();ps.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=s.terrain.lava?'#a63c4a':'#4586a6';c.fill();}
   for(const bridge of s.terrain.bridges)shape(bridge,s.terrain.lava?'#a63c4a':'#8e7357');
 }
 drawWaymarks(c,'m6s',phase.id);
 const hints=hintsEnabled();
 if(state!=='done'){
   for(const h of s.persistent?.(mem)||[])shape(h,'#5bb9ce73');
   for(const h of s.area||[])shape(h,s.quicksand?'#975032a5':'#c99a4470');
   for(const h of s.hazards||[])if(hints||s.showHazards||h.show)shape(h,'#e8605550');
   for(const [x,y,txt] of s.creatures?.(t,pos,mem)||[]){circle(x,y,1.3);c.fillStyle='#fbbf76';c.fill();label(txt,x,y+1.9);three?.prop({kind:'add',x,y,r:1.3,label:txt,color:'#fbbf76'});}
   for(const p of [...(s.props||[]),...(s.liveProps?.(mem,t)||[])].filter(p=>!nativeChallenge()||nativeProp(p))){
     const turn=p.viaFraction??.75;
     const [from,to,u]=p.via?(f<turn?[[p.x,p.y],p.via,f/turn]:[p.via,p.to,(f-turn)/(1-turn)]):[[p.x,p.y],p.to,f];
     const x=to?from[0]+(to[0]-from[0])*u:from[0],y=to?from[1]+(to[1]-from[1])*u:from[1];
     shape({...p,x,y,r:p.grows?p.r*(.68+f*.55):p.r},p.kind==='spotlight'?'#ffe87595':p.kind==='fire'?'#ff8e47e0':p.active?'#dcff73':'#77d2a7');
     three?.prop({...p,x,y,r:p.grows?p.r*(.68+f*.55):p.r,sourceLabel:p.label,label:hints&&p.hintLabel?p.hintLabel:p.label});
     if(p.label)label(hints&&p.hintLabel?p.hintLabel:p.label,x,y,'#10333b');
     if(p.kind==='frog')label('蛙',x,y+1.4,'#c3f4db',.7);
   }
 }
 const base=s.boss||[0,0], bossMotion=Math.min(1,f*1.65);
 const [bx,by]=s.bossTo?base.map((v,i)=>v+(s.bossTo[i]-v)*bossMotion):base;circle(bx,by,5);c.strokeStyle='#d0bcff';c.lineWidth=.13;c.stroke();if(!three){circle(bx,by,1.25);c.fillStyle='#9b79da';c.fill();label(s.cue||'王',bx,by);}
 const dir=s.bossFace||[0,-1];
 c.beginPath();c.moveTo(bx+dir[0]*1.3,by+dir[1]*1.3);c.lineTo(bx+dir[0]*3.4,by+dir[1]*3.4);c.strokeStyle='#d0bcff';c.lineWidth=.19;c.stroke();
 if(hints&&s.targets?.[hero]){const [x,y]=s.targets[hero];circle(x,y,1.15);c.strokeStyle='#e3ff84';c.lineWidth=.19;c.stroke();}
 coach.drawTarget(c);
 if(coach.enabled&&state!=='done')drawFlightArrow(s);
 for(const k of [...roles.filter(k=>k!==hero),hero]){
   const [x,y]=pos[k],focus=k===hero;
   circle(x,y,.64);c.fillStyle=focus?'#f3ef89':k[0]==='H'?'#82d9b8':k[0]==='D'?'#ff9e9e':'#80c2ff';if(three){c.strokeStyle=c.fillStyle;c.lineWidth=.12;c.stroke();continue;}c.fill();
   if(focus){const [dx,dy]=facing[k];c.beginPath();c.moveTo(x,y);c.lineTo(x+dx*1.6,y+dy*1.6);c.strokeStyle='#f3ef89';c.lineWidth=.17;c.stroke();}
   label(k,x,y-1.22,focus?'#f3ef89':'#fff',.93);
   if(s.marks?.includes(k))label('◆',x,y-2.35,'#ffcb58',1.15);
 }
 c.restore();
 three?.render({phaseId:phase.id,pos,hero,step:index,t,elapsed,state,seed:$('seed').value,mode:coach.enabled?'teach':'challenge',hints,boss:{p:[bx,by],label:stepCue(s)||'王',face:dir},marks:s.marks,waymarks:waymarks('m6s',phase.id),half:[20,20],island:false,removed:[],facing});
}
let prev=performance.now(),acc=0,hud=-1;
function frame(now){
 if(state==='running'){acc+=Math.min(.05,(now-prev)/1000);while(acc>=DT&&state==='running'){if(coach.enabled&&beforeCoachTick())break;tick();acc-=DT;}}
 else acc=0;
 prev=now;
 if(hud!==Math.floor(now/70)){
   hud=Math.floor(now/70);const s=phase.steps[index];
   if(s.liveStatus)$('status').textContent=nativeChallenge()?nativeLiveStatus(s.liveStatus(mem)):s.liveStatus(mem);
   $('progress').hidden=nativeChallenge();$('progress').value=Math.min(1,t/s.sec);
   $('count').textContent=state==='ready'?'尚未開始':state==='paused'?'已暫停':state==='done'?'練習完畢':'距判定 '+Math.max(0,s.sec-t).toFixed(1)+' 秒';
   $('count').hidden=nativeChallenge();
   Object.assign(document.documentElement.dataset,{running:String(state==='running'),elapsed:elapsed.toFixed(3),phase:phase.id,step:String(index),x:pos[hero][0].toFixed(3),y:pos[hero][1].toFixed(3)});
 }
 draw();requestAnimationFrame(frame);
}

function coaching(s){
 const lesson=m6Guide(s,phase.steps[index+1],hero,mem,t,pos,phase.steps.slice(0,index+1).filter(x=>x.zoo).length);
 if((frozen[hero]??0)>elapsed){lesson.held=true;lesson.target=null;}
 lesson.key+=(lesson.held?':held':':free');
 lesson.status=[mem[hero]?'身上：'+mem[hero]+'色':'',s.status?.[hero],s.liveStatus?.(mem)].filter(Boolean).join('　');
 lesson.route=!!s.lavaCheck;
 return lesson;
}
function drawFlightArrow(s){
 if(state!=='running'&&state!=='paused')return;
 const next=phase.steps[index+1],p=s.targets?.[hero],dir=next?.flight&&(next.flyDirs?.[hero]||next.flyDir);
 if(!pointOK(p)||!pointOK(dir))return;
 const [x,y]=p,[dx,dy]=dir,tx=x+dx*3.5,ty=y+dy*3.5;
 c.save();c.strokeStyle='#e3ff84';c.lineWidth=.3;c.beginPath();c.moveTo(x,y);c.lineTo(tx,ty);c.lineTo(tx-dx*.8-dy*.5,ty-dy*.8+dx*.5);c.moveTo(tx,ty);c.lineTo(tx-dx*.8+dy*.5,ty-dy*.8-dx*.5);c.stroke();c.restore();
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

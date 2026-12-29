import {create2DCoach} from '../../workshop/shared/mentor-2d.mjs';
import {realtimeLesson} from '../../workshop/shared/realtime-lesson-2d.mjs';
import {roles,dist,resolve} from './rules.mjs';
import {getPhases} from './phases.mjs';

const $=id=>document.getElementById(id), q=new URLSearchParams(location.search);
const canvas=$('arena'), c=canvas.getContext('2d'), floorSize=512;
const project=()=>{c.setTransform(floorSize/44,0,0,floorSize/44,300,300);};
const opt=(v,label)=>new Option(label,v);
const seed=q.get('seed')?.slice(0,24)||String(Math.floor(Math.random()*999999));
// The owner's Taiwan PF variant is the default; explicit original Elemental links remain available.
$('variant').value=q.get('variant')==='elemental'?'elemental':'tw-pf';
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
const movement={KeyW:[0,-1],ArrowUp:[0,-1],KeyA:[-1,0],ArrowLeft:[-1,0],KeyS:[0,1],ArrowDown:[0,1],KeyD:[1,0],ArrowRight:[1,0]};
const home=(k)=>{const i=roles.indexOf(k);return [(i%4-1.5)*3,i<4?-4:5];};
function setPhases(want){
 const s=$('seed').value.trim()||'1';
 phases=getPhases(s,$('variant').value);
 $('phase').replaceChildren(...phases.map(p=>opt(p.id,p.title)));
 $('phase').value=phases.some(p=>p.id===want)?want:phases[0].id;
 changePhase();
}
function changePhase(){
 phase=phases.find(p=>p.id===$('phase').value);
 const cps=phase.checkpoints?.length?phase.checkpoints:[{id:'start',name:'整階段',index:0}];
 $('variant').disabled=!['p6','p7'].includes(phase.id);
 $('checkpoint').replaceChildren(...cps.map((p)=>opt(String(p.index),p.name)));
 reset();
}
function reset(){
 index=+$('checkpoint').value;t=elapsed=fails=0;mem={facing:Object.fromEntries(roles.map(k=>[k,0])),action:{}};flash=[];frozen={};mistakes=0;state='ready';
 hero=$('role').value;
 const init=phase.steps[index].initial||phase.steps[index].spawn;
 pos=Object.fromEntries(roles.map(k=>[k,[...(init?.[k]||home(k))]]));
 keys.clear();clicks.clear();$('log').replaceChildren();$('result').textContent='';delete $('result').dataset.result;
 $('brief').textContent=phase.checkpoints?.find(x=>x.index===index)?.brief||phase.brief||'';ss();
}
let partyStatusSignature='';
function renderStatus(step){
 const assistance=coach.enabled||$('hints').checked;
 const values=roles.map(k=>Number.isFinite(step.lockAt?.[k])&&t>=step.lockAt[k]?'凍結・無法移動':(!assistance?step.challengeStatus?.[k]:undefined)??step.statusAt?.(mem,k,step,t)??step.status?.[k]??(step.marks?.includes(k)?'點名':'—'));
 const sign=JSON.stringify([hero,...values]);
 const title=assistance?step.name:(step.challengeName??step.name);
 if($('mechanic').textContent!==title)$('mechanic').textContent=title;
 if(sign!==partyStatusSignature){partyStatusSignature=sign;$('partyStatus').replaceChildren(...roles.map((k,i)=>{const chip=document.createElement('span');chip.className='actor'+(k===hero?' is-you':'');const b=document.createElement('b');b.textContent=k+(k===hero?' · 你':'');chip.append(b,document.createTextNode(String(values[i])));return chip;}));}
 $('status').textContent=(values[roles.indexOf(hero)]==='—'?'':String(values[roles.indexOf(hero)]))+(step.cue&&(!step.cueTeachOnly||assistance)?'　'+step.cue:'');
}
function ss(){
 if(state==='ready'){coach.reset();lastCoachIndex=-1;lastCoachTime=-Infinity;}
 const step=phase.steps[index];
 renderStatus(step);
 $('start').disabled=state==='running'||coach.paused;$('readyOverlay').hidden=state!=='ready';
 const a=step.action,enabled=step.action?.roles?.includes(hero);
 $('action').hidden=!enabled;
 $('action').disabled=state!=='running'||!!(mem.action&&Number.isFinite(mem.action[hero]));
 if(enabled)$('action').textContent='Q '+(a.label||'機制技能');
 $('facing').textContent='面向：'+['東','東南','南','西南','西','西北','北','東北'][((Math.round((mem.facing?.[hero]??0)/(Math.PI/4))%8)+8)%8];
 $('pause').disabled=coach.paused||!['running','paused'].includes(state);
 $('pause').textContent=state==='paused'?'繼續':'暫停';
}
function start(){
 reset();state='running';ss();maybeCoach(true);if(!coach.paused)canvas.focus({preventScroll:true});
}
function toggle(){
 if(coach.paused)return;
 if(state==='running')state='paused';else if(state==='paused')state='running';else return;
 keys.clear();clicks.clear();ss();canvas.focus({preventScroll:true});
}
$('start').onclick=$('restart').onclick=$('overlayStart').onclick=start;$('pause').onclick=toggle;
function action(){const a=phase.steps[index].action;if(state!=='running'||!a?.roles?.includes(hero)||Number.isFinite(mem.action[hero]))return;mem.action[hero]=t;ss();$('result').textContent='已使用 '+a.label;}
$('action').onclick=action;
function face(a){if(state==='running'){mem.facing[hero]=a;ss();}}
for(const b of document.querySelectorAll('button[data-face]'))b.onclick=()=>{face(+b.dataset.face);canvas.focus({preventScroll:true});};
canvas.addEventListener('pointerdown',event=>{
 if(state!=='running')return;
 const rect=canvas.getBoundingClientRect(),x=((event.clientX-rect.left)/rect.width*600-300)*44/floorSize,y=((event.clientY-rect.top)/rect.height*600-300)*44/floorSize;
 if(Math.hypot(x-pos[hero][0],y-pos[hero][1])>.5)face(Math.atan2(y-pos[hero][1],x-pos[hero][0]));
 canvas.focus({preventScroll:true});
});
$('role').onchange=$('checkpoint').onchange=reset;$('phase').onchange=changePhase;
$('random').onclick=()=>{$('seed').value=String(Math.floor(Math.random()*9999999));setPhases(phase.id);};
$('seed').onchange=()=>setPhases(phase.id);$('variant').onchange=()=>setPhases(phase.id);
addEventListener('keydown',e=>{
 if(coach.paused||e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,select'))return;
 if(movement[e.code]){e.preventDefault();keys.add(e.code);}
 if((e.code==='Escape'||e.code==='Space')&&!e.repeat){e.preventDefault();toggle();} if(e.code==='KeyR'&&!e.repeat){e.preventDefault();start();}
 if(e.code==='KeyQ'&&!e.repeat){e.preventDefault();action();}
 const facingKeys={KeyI:-Math.PI/2,KeyL:0,KeyK:Math.PI/2,KeyJ:Math.PI};
 if(e.code in facingKeys){e.preventDefault();face(facingKeys[e.code]);}
});
addEventListener('keyup',e=>keys.delete(e.code));
function blur(){keys.clear();clicks.clear();if(state==='running') {state='paused';ss();}}
addEventListener('blur',blur);document.addEventListener('visibilitychange',()=>{if(document.hidden)blur();});
for(const b of document.querySelectorAll('button[data-key]')){
 b.onpointerdown=e=>{e.preventDefault();if(coach.paused)return;b.setPointerCapture(e.pointerId);clicks.set(e.pointerId,b.dataset.key);};
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,e=>clicks.delete(e.pointerId));
}
function motion(k,v,len,s){
 const p=pos[k], n=Math.hypot(...v);
 if(n<1e-8||!len)return;
 if(n>len)v=v.map(x=>x*len/n);
 const q=[p[0]+v[0],p[1]+v[1]],r=s.arenaRadius??20,d=s.arenaShape==="square"?Math.max(...q.map(Math.abs)):Math.hypot(...q);
 if(d>r){ if(k===hero){mem.arenaFaults??=new Set();mem.arenaFaults.add(k);}if(s.arenaShape==="square"){q[0]=Math.max(-r+.01,Math.min(r-.01,q[0]));q[1]=Math.max(-r+.01,Math.min(r-.01,q[1]));}else{q[0]*=(r-.01)/d;q[1]*=(r-.01)/d;} }
 mem.facing[k]=Math.atan2(v[1],v[0]);p[0]=q[0];p[1]=q[1];
}
function tick(){
 const s=phase.steps[index];elapsed+=DT;t+=DT;
 let v=[0,0];for(const k of new Set([...keys,...clicks.values()])) {const a=movement[k];v=[v[0]+a[0],v[1]+a[1]];}
 v=v.map(x=>Math.sign(x)*6.4*DT);
 if((frozen[hero]??0)<=elapsed&&t<(s.lockAt?.[hero]??Infinity))motion(hero,v,6.4*DT,s);
 for(const k of roles)if(k!==hero&&(frozen[k]??0)<=elapsed&&t<(s.lockAt?.[k]??Infinity)&&s.targets?.[k]){
   const dst=s.targetAt?.(k,t,pos,mem)||s.targets[k];
   motion(k,[dst[0]-pos[k][0],dst[1]-pos[k][1]],6.8*DT,s);
   if(Number.isFinite(s.facing?.[k]))mem.facing[k]=s.facing[k];
 }
 if(s.action?.roles&&t>=s.sec-Math.min(.25,s.sec/2))for(const k of s.action.roles)if(k!==hero&&!Number.isFinite(mem.action[k]))mem.action[k]=t;
 if(s.tickCheck){const errors=s.tickCheck(pos,mem,t,s)||[];for(const err of errors){mem.liveFaults??=new Map();mem.liveFaults.set(err.who+':'+err.msg,err);}}
 if(t+1e-6<s.sec)return;
 flash=[...(s.hazards||[]),...(s.repeat&&mem.cone?[mem.cone]:[])];
 const result=resolve(s,pos,mem);
 for(const err of mem.liveFaults?.values()||[])if(!result.some(x=>x.msg===err.msg&&x.who===err.who))result.push(err);
 flash.push(...mem.resolvedShapes);
 if(s.effects)s.effects(pos,mem,s);
 for(const k of s.freeze||[]) frozen[k]=elapsed+(s.freezeSeconds??1);
 const involved=result.filter(f=>f.who===hero);
 if(result.length){
   if(involved.length)mistakes++;fails++;
   const li=document.createElement('li');li.textContent=s.name+'：'+[...new Set((involved.length?involved:result).map(f=>f.msg))].join('、')+(involved.length?'（你）':'（隊友）');
   $('log').prepend(li);
   $('result').dataset.result='fail';$('result').textContent=involved.length?'本次判定失敗，可繼續練後續。':'隊伍判定失敗，可繼續練後續。';
 } else {$('result').dataset.result='pass';$('result').textContent=s.name+'：判定通過';}
 if(index===phase.steps.length-1){
   state='done';ss();$('result').dataset.result=fails?'fail':'pass';$('result').textContent=fails?'走完了。隊伍有 '+fails+' 次失誤，其中 '+mistakes+' 次涉及你。':'練習完成，本段判定全部通過。';return;
 }
 index++;t=0;mem.action={};mem.arenaFaults=new Set();mem.liveFaults=new Map();ss();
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
 c.setTransform(1,0,0,1,0,0);c.fillStyle='#131d31';c.fillRect(0,0,600,600);project();
 const s=phase.steps[index];const f=Math.min(1,t/s.sec);
 c.save();const R=s.arenaRadius??20;
 if(s.arenaShape==='square'){c.beginPath();c.rect(-R,-R,2*R,2*R);}else circle(0,0,R);
 c.clip();
 for(let x=0;x<10;x++)for(let y=0;y<10;y++){c.fillStyle=(x+y)%2?'#283958':'#34486a';c.fillRect(x*5-25,y*5-25,5,5);}
 c.strokeStyle='#9ac8eb22';c.lineWidth=.08;for(let r=5;r<21;r+=5){circle(0,0,r);c.stroke();}
 c.strokeStyle='#97c7eb35';c.lineWidth=.06;for(let n=-25;n<=25;n+=5){c.beginPath();c.moveTo(n,-25);c.lineTo(n,25);c.moveTo(-25,n);c.lineTo(25,n);c.stroke();}
 if(t<.32&&flash.length) for(const h of flash)shape(h,h.positive?'#6cb4ff90':'#ff4b6b75');
 const hints=$('hints').checked;
 if(phase.id==='p6')for(const p of mem.wrothPuddles||[])shape({kind:'circle',x:p[0],y:p[1],r:6},'#cf633f80');
 if(state!=='done'){
   for(const h of s.hazards||[])if(hints||s.showHazards||h.show)shape(h,'#e8605550');
   if(s.repeat&&mem.cone&&(hints||s.showReplay))shape(mem.cone,'#d76eff45');
   for(const p of s.propsAt?.(mem,s,t)||s.props||[]){
     const turn=p.viaFraction??.75;
     const [from,to,u]=p.via?(f<turn?[[p.x,p.y],p.via,f/turn]:[p.via,p.to,(f-turn)/(1-turn)]):[[p.x,p.y],p.to,f];
     const x=to?from[0]+(to[0]-from[0])*u:from[0],y=to?from[1]+(to[1]-from[1])*u:from[1];
     shape({...p,x,y},p.color||(p.kind==='spotlight'?'#ffe87595':p.kind==='fire'?'#ff8e47e0':p.active?'#dcff73':'#77d2a7'));
     if(p.label)label(p.label,x,y,'#10333b');
     if(p.kind==='frog')label('蛙',x,y+1.4,'#c3f4db',.7);
   }
 }
 const base=s.boss||[0,0], bossMotion=Math.min(1,f*1.65);
 const [bx,by]=s.bossTo?base.map((v,i)=>v+(s.bossTo[i]-v)*bossMotion):base;if(s.boss||!['p4','p45','p6'].includes(phase.id)){circle(bx,by,s.bossRadius??(phase.id==='p7'?8:5));c.strokeStyle='#d0bcff';c.lineWidth=.13;c.stroke();circle(bx,by,1.25);c.fillStyle='#9b79da';c.fill();label(s.bossLabel||'王',bx,by);}
 // A visible tether is information, not a target solution.
 for(const link of s.linksAt?.(mem,s)||s.links||[]){
    const [a,b,col]=link,from=typeof a==='string'?pos[a]:a,to=typeof b==='string'?pos[b]:b;
    if(!from||!to)continue;c.strokeStyle=col||'#eeeeaa';c.lineWidth=.16;c.beginPath();c.moveTo(...from);c.lineTo(...to);c.stroke();
 }
 if(hints&&s.targets?.[hero]){const [x,y]=s.targets[hero];circle(x,y,1.15);c.strokeStyle='#e3ff84';c.lineWidth=.19;c.stroke();}
 for(const k of [...roles.filter(k=>k!==hero),hero]){
   const [x,y]=pos[k],focus=k===hero;
   circle(x,y,.64);c.fillStyle=focus?'#f3ef89':k[0]==='H'?'#82d9b8':k[0]==='D'?'#ff9e9e':'#80c2ff';c.fill();

   const a=mem.facing[k]??0;
   c.strokeStyle=focus?'#f8f9be':'#b9ecff';c.lineWidth=.12;c.beginPath();c.moveTo(x,y);c.lineTo(x+1.30*Math.cos(a),y+1.30*Math.sin(a));c.stroke();


 }
 // Cluster labels without moving character hitboxes; role statuses also appear in the HUD.
 const clusters=[];
 for(const k of roles){const g=clusters.find(g=>g.some(q=>Math.hypot(pos[q][0]-pos[k][0],pos[q][1]-pos[k][1])<1.8));if(g)g.push(k);else clusters.push([k]);}
 for(const g of clusters){
   const x=g.reduce((a,k)=>a+pos[k][0],0)/g.length,y=g.reduce((a,k)=>a+pos[k][1],0)/g.length;
   for(let i=0;i<g.length;i+=3){
      const text=g.slice(i,i+3).map(k=>k+(s.marks?.includes(k)?'◆':'')).join(' ');
      label(text,x,y-1.4-(i/3)*1.0,g.slice(i,i+3).includes(hero)?'#f3ef89':'#fff',.91);
   }
 }
 c.restore();
 const markColors=['#ffadab','#ffdc79','#9fc9ff','#dda9ff','#ffadab','#ffdc79','#9fc9ff','#dda9ff'];
 const marks=phase.id==='p1'?[['A',-5,-8.5],['B',8.5,-5],['C',5,8.5],['D',-8.5,5],['1',5,-8.5],['2',8.5,5],['3',-5,8.5],['4',-8.5,-5]]:
   [['A',0,-13],['B',13,0],['C',0,13],['D',-13,0],['1',9.192,-9.192],['2',9.192,9.192],['3',-9.192,9.192],['4',-9.192,-9.192]];
 for(let i=0;i<marks.length;i++){const [txt,x,y]=marks[i];c.strokeStyle=markColors[i];c.lineWidth=.13;circle(x,y,.86);c.stroke();label(txt,x,y,markColors[i],.8);}
 label('北',0,-23.3,'#d4e4fc',.9);

}
const coach=create2DCoach({arena:canvas,controls:document.querySelector('.controls'),onMode:reset,onResume:()=>{state='running';keys.clear();clicks.clear();ss();canvas.focus({preventScroll:true});},result:()=>$('result'),outcome:()=>$('result').dataset.result});
let lastCoachIndex=-1,lastCoachTime=-Infinity;
function maybeCoach(force=false){
 if(!coach.enabled||state!=='running')return;
 if(!force&&lastCoachIndex===index&&t-lastCoachTime<.05-1e-6)return;
 lastCoachIndex=index;lastCoachTime=t;
 const lesson=realtimeLesson({raid:'dsr',phase,step:phase.steps[index],index,t,elapsed,pos,mem,hero,frozen});
 if(!lesson)return;
 if(coach.consider({...lesson,body:[lesson.body,lesson.why].filter(Boolean).join('\n')})){state='paused';keys.clear();clicks.clear();ss();}
}
let prev=performance.now(),acc=0,hud=-1;
function frame(now){
 if(state==='running'){acc+=Math.min(.05,(now-prev)/1000);while(acc>=DT&&state==='running'){if(coach.enabled){maybeCoach();if(state!=='running'){acc=0;break;}}const priorIndex=index;tick();acc-=DT;if(coach.enabled&&(priorIndex!==index||state==='done')){coach.updateOutcome();if(state==='done'){coach.hide();coach.updateTarget(null);}else{maybeCoach(true);if(state!=='running')acc=0;}}}}
 else acc=0;
 prev=now;
 if(hud!==Math.floor(now/70)){
   hud=Math.floor(now/70);const s=phase.steps[index];renderStatus(s);$('progress').value=Math.min(1,t/s.sec);
   $('count').textContent=state==='ready'?'尚未開始':state==='paused'?'已暫停':state==='done'?'練習完畢':'距判定 '+Math.max(0,s.sec-t).toFixed(1)+' 秒';
   $('facing').textContent='面向：'+['東','東南','南','西南','西','西北','北','東北'][((Math.round((mem.facing?.[hero]??0)/(Math.PI/4))%8)+8)%8];
   Object.assign(document.documentElement.dataset,{running:String(state==='running'),elapsed:elapsed.toFixed(3),phase:phase.id,variant:$('variant').value,step:String(index),x:pos[hero][0].toFixed(3),y:pos[hero][1].toFixed(3)});
 }
 draw();coach.drawTarget(c);requestAnimationFrame(frame);
}
setPhases(q.get('phase'));requestAnimationFrame(frame);

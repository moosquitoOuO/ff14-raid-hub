import {createEngine,getPhases,roles,DT} from './engine.mjs';
import {create2DCoach} from '../../workshop/shared/mentor-2d.mjs';
const $=id=>document.getElementById(id),canvas=$('arena'),ctx=canvas.getContext('2d'),query=new URLSearchParams(location.search);
const keys=new Set(),touchKeys=new Map(),move={KeyW:[0,-1],ArrowUp:[0,-1],KeyA:[-1,0],ArrowLeft:[-1,0],KeyS:[0,1],ArrowDown:[0,1],KeyD:[1,0],ArrowRight:[1,0]},face={KeyI:-Math.PI/2,KeyJ:Math.PI,KeyK:Math.PI/2,KeyL:0};
const raid=location.pathname.split('/').filter(Boolean).slice(-2)[0]||'m9s';
const allowed={m9s:['m9-half','m9-cage','m9-saws','m9-aether','m9-deadly'],m10s:['m10-water','m10-wave','m10-fire','m10-air','m10-jail','m10-split','m10-finale','m10-finale'],m11s:['m11-weapons','m11-orbital','m11-stampede','m11-towers'],m12s:['m12a-orbs','m12a-act1','m12a-coil','m12a-act3','m12a-act4','m12b-replication1','m12b-blood','m12b-kick','m12b-gray-green','m12b-replication2']}[raid]||['m9-half'];
const request=(query.get('packets')||'').split(',').filter(s=>allowed.includes(s));
const filter=request.length?request:allowed;
let engine=null,prev=null,acc=0,outcome=null,pointer=null;
const options=(items)=>items.map(([v,text])=>new Option(text,v));
function clear(){keys.clear();touchKeys.clear();pointer=null;acc=0;prev=null;}
function pauseForLesson(){
 const f=engine.view();
 if(f.state==='running'&&coach.consider({key:f.phase.id+':'+f.index,title:f.hero+' · '+f.step.name,body:f.step.lesson.body+' '+f.step.lesson.why,target:f.step.targets[f.hero]})){engine.pause();clear();}
}
const coach=create2DCoach({arena:canvas,controls:$('controls'),onResume:()=>{engine.resume();clear();canvas.focus({preventScroll:true});},onMode:()=>reset(false),result:()=>$('result'),outcome:()=>outcome});
function setPhases(){
 const items=getPhases($('seed').value).filter(p=>filter.includes(p.id));
 const desired=$('phase').value||query.get('phase')||filter[0];
 $('phase').replaceChildren(...options(items.map(p=>[p.id,p.title])));
 if(items.some(x=>x.id===desired))$('phase').value=desired;
}
function reset(start){
 clear();coach.reset();outcome=null;
 engine=createEngine({seed:$('seed').value,phaseId:$('phase').value,role:$('role').value});
 $('log').replaceChildren();$('result').textContent='';$('brief').textContent=coach.enabled?engine.view().phase.brief:'';
 if(start){engine.start();pauseForLesson();if(!coach.paused)canvas.focus({preventScroll:true});}
 draw();sync();
}
$('seed').value=query.get('seed')?.slice(0,24)||String(Math.floor(Math.random()*99999999));setPhases();
$('role').replaceChildren(...options(roles.map(k=>[k,k])));$('role').value=roles.includes(query.get('role'))?query.get('role'):'MT';
$('phase').onchange=$('role').onchange=()=>reset(false);
$('seed').onchange=()=>{setPhases();reset(false)};
$('random').onclick=()=>{$('seed').value=String(Math.floor(Math.random()*99999999));setPhases();reset(false);};
$('start').onclick=$('restart').onclick=()=>reset(true);
$('action').onclick=()=>{if(engine.action())$('action').disabled=true;canvas.focus({preventScroll:true})};
for(const b of document.querySelectorAll('[data-face]'))b.onclick=()=>{engine.face(Number(b.dataset.face));canvas.focus({preventScroll:true});};
for(const b of document.querySelectorAll('[data-move]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touchKeys.set(e.pointerId,b.dataset.move);};
 for(const k of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(k,e=>touchKeys.delete(e.pointerId));
}
addEventListener('keydown',e=>{
 if(e.target.closest?.('input,select')||coach.paused||e.metaKey||e.ctrlKey||e.altKey)return;
 if(move[e.code]){keys.add(e.code);e.preventDefault();}
 if(face[e.code]!==undefined){engine.face(face[e.code]);e.preventDefault();}
 if(e.code==='KeyQ'&&!e.repeat){engine.action();e.preventDefault();}
 if(e.code==='KeyR'&&!e.repeat)reset(true);
});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',clear);document.addEventListener('visibilitychange',clear);
const world=(x,y)=>{const r=canvas.getBoundingClientRect(),s=Math.min(r.width,r.height)/44;return [(x-r.left-r.width/2)/s,(y-r.top-r.height/2)/s]};
canvas.addEventListener('pointerdown',e=>{if(coach.paused||e.button!==0)return;e.preventDefault();canvas.setPointerCapture(e.pointerId);pointer=world(e.clientX,e.clientY);canvas.focus({preventScroll:true});});
canvas.addEventListener('pointermove',e=>{if(canvas.hasPointerCapture(e.pointerId))pointer=world(e.clientX,e.clientY)});
for(const event of ['pointerup','lostpointercapture','pointercancel'])canvas.addEventListener(event,()=>{pointer=null;});
function input(f){
 let x=0,y=0;
 for(const k of new Set([...keys,...touchKeys.values()])){x+=move[k]?.[0]||0;y+=move[k]?.[1]||0;}
 if(pointer&&!x&&!y){x=pointer[0]-f.pos[f.hero][0];y=pointer[1]-f.pos[f.hero][1];const n=Math.hypot(x,y);if(n<.2)return [0,0];}
 const n=Math.hypot(x,y);return n?[x/n,y/n]:[0,0];
}
function shape(h,color,stroke=false){
 ctx.save();ctx.fillStyle=color;ctx.strokeStyle=color;ctx.lineWidth=.18;ctx.beginPath();
 if(h.kind==='circle'||!h.kind){ctx.arc(h.x,h.y,h.r??1,0,Math.PI*2);}
 else if(h.kind==='donut'){ctx.arc(h.x,h.y,h.r,0,Math.PI*2);ctx.arc(h.x,h.y,h.inner,0,Math.PI*2,true);}
 else if(h.kind==='cone'){ctx.moveTo(h.x,h.y);ctx.arc(h.x,h.y,h.r,h.a-h.arc/2,h.a+h.arc/2);ctx.closePath();}
 else if(h.kind==='rect'){ctx.translate(h.x,h.y);ctx.rotate(h.a??0);ctx.rect(-h.w/2,-h.h/2,h.w,h.h);}
 else {ctx.arc(h.x,h.y,h.r??1,0,Math.PI*2)}
 if(stroke)ctx.stroke();else ctx.fill();ctx.restore();
}
function label(p,text,color='#f5f6f9',size=1){
 ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+size+'px system-ui';ctx.lineWidth=.16;ctx.strokeStyle='#171a22';ctx.strokeText(text,p[0],p[1]);ctx.fillText(text,p[0],p[1]);}
function draw(){
 const f=engine.view(),s=f.step,r=s.arenaRadius??20,c=s.arenaCenter||[0,0],w=s.arenaHalfWidth??r,h=s.arenaHalfHeight??r;
 ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#111720';ctx.fillRect(0,0,600,600);ctx.translate(300,300);ctx.scale(600/44,600/44);
 ctx.save();ctx.beginPath();if(s.arenaRects)for(const rect of s.arenaRects)ctx.rect(...rect);else if(s.arenaShape==='circle')ctx.arc(c[0],c[1],r,0,Math.PI*2);else ctx.rect(c[0]-w,c[1]-h,2*w,2*h);
 ctx.fillStyle='#222b37';ctx.fill();ctx.strokeStyle='#dce4e8';ctx.lineWidth=.17;ctx.stroke();ctx.clip();
 for(let y=-20;y<20;y+=5)for(let x=-20;x<20;x+=5)if(((x+y)/5)%2===0){ctx.fillStyle='#293543';ctx.fillRect(x,y,5,5)}
 for(const h of s.hazards||[])if(h.show)shape(h,'#ea9a4ca8');
 ctx.restore(); // actor cues can sit outside the traversable floor
 for(const p of s.propsAt?.(f.mem,s,f.t,f.pos)||s.props||[]){
  let color=p.color||({tower:'#ffd68a',cage:'#d45fc1',orb:'#7fc6dd',clone:'#d58b5c',object:'#b1bbc2',circle:'#ea9a4c'})[p.kind]||'#d5b38a';
  if(['rect','circle','cone','donut'].includes(p.kind))shape(p,color.length===7?color+'aa':color);
  else if(p.kind==='saw'){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.spinAngle||0);ctx.beginPath();for(let i=0;i<32;i++){const a=i*Math.PI/16,r=(p.r??2.1)*(i%2?.78:1);ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);}ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.beginPath();ctx.arc(0,0,.4,0,2*Math.PI);ctx.fillStyle='#4e5460';ctx.fill();ctx.restore();}
  else {shape({...p,kind:'circle'},color+(p.kind==='tower'?'66':p.kind==='cage'?'55':'dd'));if(['tower','cage'].includes(p.kind))shape({...p,kind:'circle'},color,true);}
  if(p.label)label([p.x,p.y],p.label,'#fff',.85);
  if(Number.isFinite(p.facingCue)){const a=p.facingCue,tip=[p.x+2*Math.cos(a),p.y+2*Math.sin(a)];ctx.strokeStyle='#f4dc8c';ctx.lineWidth=.22;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(...tip);ctx.lineTo(tip[0]-.55*Math.cos(a-.5),tip[1]-.55*Math.sin(a-.5));ctx.moveTo(...tip);ctx.lineTo(tip[0]-.55*Math.cos(a+.5),tip[1]-.55*Math.sin(a+.5));ctx.stroke();}
 }
 ctx.save();ctx.beginPath();if(s.arenaRects)for(const rect of s.arenaRects)ctx.rect(...rect);else if(s.arenaShape==='circle')ctx.arc(c[0],c[1],r,0,Math.PI*2);else ctx.rect(c[0]-w,c[1]-h,2*w,2*h);ctx.clip();
 for(const h of f.flash)if(f.t<.32||f.state==='done')shape(h,h.positive?'#77c9abc4':'#e85353b0');
 for(const [m,x,y] of f.phase.waymarks){shape({kind:'circle',x,y,r:.85},'#d7a96333');shape({kind:'circle',x,y,r:.85},'#d7b679',true);label([x,y],m,'#fae2a6',.9)}
 ctx.restore();
 const bossPos=s.bossAt?.(f.mem,s,f.t)||s.boss;
 if(!s.hideBoss&&bossPos){const [x,y]=bossPos;shape({kind:'circle',x,y,r:3.3},'#b396cd33');shape({kind:'circle',x,y,r:3.3},'#edb779',true);ctx.fillStyle='#dcb279';ctx.beginPath();const a=s.headingAt?.(f.pos,f.mem,s,f.t)??s.bossHeading??-Math.PI/2;ctx.moveTo(x+4*Math.cos(a),y+4*Math.sin(a));ctx.lineTo(x+2.6*Math.cos(a+.4),y+2.6*Math.sin(a+.4));ctx.lineTo(x+2.6*Math.cos(a-.4),y+2.6*Math.sin(a-.4));ctx.closePath();ctx.fill();label(bossPos,'Boss','#e7c2fc',1)}
 const links=s.linksAt?.(f.mem,s,f.t,f.pos)||s.links||[];
 for(const [a,b,color] of links){const p=typeof a==='string'?f.pos[a]:a,q=typeof b==='string'?f.pos[b]:b;if(!p||!q)continue;ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.strokeStyle=color;ctx.lineWidth=.22;ctx.stroke();}
 for(const k of [...roles.filter(k=>k!==f.hero),f.hero]){const p=f.pos[k],c=k==='MT'||k==='ST'?'#619ce7':k.startsWith('H')?'#75c39b':'#e68c84';shape({kind:'circle',x:p[0],y:p[1],r:.57},c);shape({kind:'circle',x:p[0],y:p[1],r:.7},k===f.hero?'#fff':'#171b20',true);const a=f.mem.facing[k];ctx.strokeStyle=k===f.hero?'#fff':'#161a23';ctx.lineWidth=.23;ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(p[0]+1.05*Math.cos(a),p[1]+1.05*Math.sin(a));ctx.stroke();label([p[0],p[1]-1.15],k,c,1);}
 coach.drawTarget(ctx);
}
function sync(){
 const f=engine.view(),s=f.step;
 $('mechanic').textContent=s.name;$('count').hidden=$('progress').hidden=!coach.enabled;$('count').textContent=(f.index+1)+' / '+f.phase.steps.length+' · '+Math.max(0,s.sec-f.t).toFixed(1)+'s';$('progress').value=Math.min(1,f.t/s.sec);
 $('status').textContent=(s.status?.[f.hero]||'—')+' · '+(f.state==='done'?'練習結束':f.state==='paused'?'教學暫停':f.state==='running'?'進行中':'準備');
 $('party').replaceChildren(...roles.map(k=>{const n=document.createElement('span');n.textContent=k+' '+(s.status?.[k]||'—');if(k===f.hero)n.className='hero';return n;}));
 $('start').disabled=f.state==='running'||coach.paused;$('action').hidden=coach.enabled&&!s.action;$('action').textContent=coach.enabled&&s.action?s.action.label:'Q';$('action').disabled=!!f.mem.action[f.hero];$('face-controls').hidden=false;
}
function event(result){
 const li=document.createElement('li');const relevant=result.involved.length?result.involved:result.result;
 li.textContent=result.name+' · '+(relevant.length?relevant.map(x=>x.who+' '+x.msg).join('；'):'判定通過');$('log').prepend(li);
 const advice=(result.guidance||[]).filter(g=>g.msg.startsWith('MMW 順位建議：'));if(advice.length){const info=document.createElement('li');info.textContent=advice.map(g=>g.who+' '+g.msg).join('；');$('log').prepend(info);}
 $('result').textContent=relevant.length?'本輪有失誤，繼續練習。':'本輪判定通過。';
 if(result.name.startsWith('Bloody Bondage')&&result.result.length)$('result').textContent='踩塔失誤後，後續牢籠仍按攻略指定角色近似續練，不會重現實際錯誤踩塔後的牢籠狀態；建議用同配置重練。';
 if(engine.view().state==='done'){outcome=engine.view().fails?'fail':'pass';$('result').textContent=outcome==='pass'?'本段所有機制判定通過。':'本段結束，請查看失誤紀錄。';coach.updateOutcome();}
}
let lastDraw=0;
function frame(now){
 if(prev===null)prev=now;let delta=Math.min(.08,(now-prev)/1000);prev=now;
 if(engine.view().state==='running'){acc+=delta;while(acc>=DT&&engine.view().state==='running'){acc-=DT;const v=engine.view(),e=engine.tick(input(v));if(e){event(e);pauseForLesson();if(coach.paused)break;}}}
 if(now-lastDraw>=32){lastDraw=now;draw();sync();}
 requestAnimationFrame(frame);
}
reset(false);requestAnimationFrame(frame);
document.querySelector('#mentor2d-mode option[value=challenge]').textContent='分段挑戰（無走位提示）';
document.querySelector('#mentor2d-mode option[value=teach]').textContent='分段教學';
// Read-only current player state for accessibility regression and browser QA.
// No future event or strategy target is exposed in challenge mode.
Object.defineProperty(window,'__HEAVYWEIGHT_2D__',{value:Object.freeze({snapshot:()=>{const f=engine.view();return {phase:f.phase.id,step:f.step.name,index:f.index,t:f.t,elapsed:f.elapsed,state:f.state,hero:f.hero,pos:[...f.pos[f.hero]],facing:f.mem.facing[f.hero],mistakes:f.mistakes,coach:coach.enabled,paused:coach.paused};}})});

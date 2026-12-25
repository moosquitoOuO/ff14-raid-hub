const EPS = 1e-8;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const round = (n) => Math.round(n * 1000) / 1000;
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const roles = ["MT","ST","H1","H2","D1","D2","D3","D4"];
// The seven New Minto waymarks stay fixed relative to the arena, including
// Titan's shrunken arena. Normalized visual estimates, not exact game coordinates.
// Source: New Minto lesson and https://asellog.com/uwu/ (diagram and client view).
export const UWU_WAYMARKS = Object.freeze([
  ['A',0,-36,'#e67575'],['B',36,0,'#e7d363'],['C',0,36,'#6eb3e8'],['D',-36,0,'#bba1dc'],
  ['1',0,0,'#e67575'],['2',0,-92,'#e7d363'],['3',65,-63,'#6eb3e8'],
].map(Object.freeze));
export const speed = Object.freeze({walk:29,sprint:43});

export function contains(s, p) {
  if (!s) return false;
  if (s.kind === "line") {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    const u = clamp(((p.x - s.x1) * dx + (p.y - s.y1) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(p.x - (s.x1 + u * dx), p.y - (s.y1 + u * dy)) <= s.width / 2 + EPS;
  }
  const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
  if (s.kind === "circle") return d <= s.r + EPS;
  if (s.kind === "diskCutouts") {
    return d <= s.r + EPS && !s.holes.some((h) => Math.hypot(p.x - h.x, p.y - h.y) < h.r - EPS);
  }
  if (s.kind === "ring") return d >= s.inner - EPS && d <= s.r + EPS;
  if (s.kind === "cone") return d <= s.r + EPS && (d <= EPS || Math.abs(angleDiff(Math.atan2(dy, dx), s.angle)) <= s.spread / 2 + EPS);
  if (s.kind === "rect") {
    const a = s.angle || 0, c = Math.cos(a), si = Math.sin(a);
    return Math.abs(dx * c + dy * si) <= s.w / 2 + EPS && Math.abs(-dx * si + dy * c) <= s.h / 2 + EPS;
  }
  return false;
}
const shapeAt = (s, w) => typeof s === "function" ? s(w) : s;
const copyShape = (shape) => shape.kind === "diskCutouts" ? {...shape,holes:shape.holes.map(h=>({...h}))} : {...shape};
const validTime = (t) => Number.isFinite(t) && t >= 0;
const direction = (d) => {
  const x = Number(d?.x) || 0, y = Number(d?.y) || 0, len = Math.hypot(x, y);
  return len > 1 ? [x/len,y/len] : [x,y];
};

export function createTrial(phase, {role,chapter,seed,audio=()=>{}}) {
  const scheduled=[], dangers=[], zones=[], ticks=[], actions=[], units=new Map(), buffs=new Map(), cooldowns=new Map(), logs=[], flashes=[];
  let time=0, cursor=0, duration=0, running=false, phaseStatus="ready", currentCue="", teachingCue="", resolution="", radius=100, lastThreat="", publishing=false, config;
  const player = {x:0,y:0,hp:100,locked:false};
  const put = (id, unit) => units.set(id, {...units.get(id),...unit});
  const append = (info,type="notice",instruction=info) => {
    if (!info && !instruction) return;
    logs.push({time,text:String(info||""),type,...(instruction!==info?{teachingText:String(instruction||"")}:{})});
    if (logs.length > 25) logs.shift();
  };
  const signal = (outcome,message) => {
    if (!running) return;
    running=false;phaseStatus=outcome;resolution=String(message);append(resolution,outcome);
  };
  const world={
    get t(){return time},get role(){return role},get seed(){return seed},get chapter(){return chapter},get radius(){return radius},
    player,units,state:{},
    unit:put,remove:(id)=>units.delete(id),
    use:(action,cooldown=0)=>{
      if ((cooldowns.get(action)||0)>time+EPS) return false;
      cooldowns.set(action,time+Math.max(0,cooldown));return true;
    },
    buff:(name,seconds)=>buffs.set(name,time+Math.max(0,seconds)),
    has:(name)=>(buffs.get(name)||0)>time+EPS,
    heal:(amount)=>{player.hp=clamp(player.hp+Math.max(0,amount),0,100)},
    hurt:(amount,label="受到傷害")=>{
      if (!running || !(amount>0)) return;
      player.hp=clamp(player.hp-amount,0,100);
      append(label+(amount<100?" · "+Math.round(amount)+" 傷害":""),"damage");
      if (player.hp<=0) signal("failed",label);
    },
    fail:(message)=>signal("failed",message||"機制未通過"),
    // Actual encounter signals are independently authored for challenge mode.
    // The more explicit instruction is available only to the teaching HUD.
    note:(message,observed=message)=>append(observed,"notice",message),
    cue:(message,observed=message)=>{currentCue=String(observed||"");teachingCue=String(message||"")},
    sound:()=>audio(),
    distance:(x,y)=>Math.hypot(player.x-x,player.y-y),
    knockback:(x,y,d)=>{
      let dx=player.x-x,dy=player.y-y,dist=Math.hypot(dx,dy);
      if (dist<EPS) {dx=0;dy=1;dist=1;}
      player.x+=dx*d/dist;player.y+=dy*d/dist;
      if (Math.hypot(player.x,player.y)>radius+EPS) signal("failed","被擊退出場");
    },
    setArenaRadius:(r)=>{if (Number.isFinite(r)&&r>0) radius=r},
  };
  const at=(t,fn)=>{
    if (!validTime(t)||typeof fn!=="function") throw new Error("Invalid encounter event at "+t);
    const event={t,fn,order:scheduled.length};
    // Mechanics can schedule a new snapshot after seeing what happened earlier in the run.
    if (publishing) {
      let k=cursor;
      while(k<scheduled.length && scheduled[k].t<=t+EPS)k++;
      scheduled.splice(k,0,event);
    } else scheduled.push(event);
  };
  const api={
    at,
    danger(spec){
      if(!validTime(spec.start)||!validTime(spec.end)||spec.end+EPS<spec.start) throw new Error("Invalid danger time: "+spec.label);
      dangers.push(spec);
      at(spec.end,(w)=>{
        if (spec.active && !spec.active(w)) return;
        const shape=shapeAt(spec.shape,w);
        if(!shape)return;
        const hit=contains(shape,player);
        flashes.push({shape,time,label:spec.label,hit});
        lastThreat=spec.label||"";
        if (hit) {
          // onHit may alter buffs/state; explicitly set damage:0 for custom damage.
          spec.onHit?.(w);
          world.hurt(spec.damage ?? 100,spec.label || "踏進攻擊範圍");
        } else spec.onMiss?.(w);
      });
    },
    check(t,label,fn){at(t,(w)=>{const ok=fn(w);if(ok!==true)world.fail(typeof ok==="string"&&ok?ok:label);});},
    zone(spec){zones.push(spec)},unit:put,onTick(fn){ticks.push(fn)},onAction(fn){actions.push(fn)},
  };
  if (phase.staticWaymarks) for(const [label,x,y,color] of UWU_WAYMARKS)
    put('static-waymark-'+label,{label,x,y,color,radius:3,waymark:true,visible:false});
  config = phase.build({role,chapter,seed,api});
  if (!(config?.duration>0) || !Number.isFinite(config.duration)) throw new Error("A trial needs a valid duration");
  duration=config.duration;
  [player.x,player.y]=config.spawn||[0,0];
  scheduled.sort((a,b)=>a.t-b.t||a.order-b.order);
  publishing=true;
  const resolve=()=>{
    let count=0;
    while(running&&cursor<scheduled.length&&scheduled[cursor].t<=time+EPS) {
      if (++count>1000) throw new Error("Timeline event loop at "+time);
      scheduled[cursor++].fn(world);
    }
  };
  const start=()=>{
    if(phaseStatus!=="ready")return;
    running=true;phaseStatus="running";resolve();
  };
  const advance=(seconds,input)=>{
    if (!running || !Number.isFinite(seconds) || seconds<=0) return;
    const [dx,dy]=direction(input), target=Math.min(duration,time+seconds);
    resolve();
    while(running && time+EPS<target){
      const dt=Math.min(1/120,target-time,(scheduled[cursor]?.t??Infinity)-time);
      if(dt<=EPS){resolve();continue;}
      if (!player.locked) {
        const velocity=world.has("sprint")?speed.sprint:speed.walk;
        player.x+=dx*dt*velocity;player.y+=dy*dt*velocity;
        const max=radius-1.25,len=Math.hypot(player.x,player.y);
        if(len>max){player.x*=max/len;player.y*=max/len;}
      }
      time+=dt;
      for (const f of ticks){if(!running)break;f(world,dt);}
      resolve();
    }
    if(running&&time+EPS>=duration){time=duration;resolve();signal("cleared","演練完成");}
    while(flashes.length>0 && time-flashes[0].time>.38) flashes.shift();
  };
  const action=(name)=>{
    if(!running)return;
    if(name==="sprint"){
      if (!player.locked&&world.use(name,19)) {world.buff("sprint",5);append("疾跑");}
      else return;
    }
    // Interact can intentionally remain usable in a phase-defined locked state (e.g. revive).
    if(player.locked && name!=="interact")return;
    for(const f of actions){if(!running)break;f(world,name);}
  };
  const activeDangers=()=>dangers.filter(d=>!d.hidden && d.start<=time+EPS && d.end>time+EPS && (!d.active||d.active(world))).map(d=>({shape:shapeAt(d.shape,world),label:d.label,start:d.start,end:d.end,tone:d.tone})).filter(d=>d.shape);
  const activeZones=()=>zones.filter(z=>(z.start??0)<=time+EPS&&(z.end??Infinity)>time+EPS&&(!z.active||z.active(world))).map(z=>({...z,shape:shapeAt(z.shape,world)})).filter(z=>z.shape);
  const data=()=>({time,duration,status:phaseStatus,seed,role,chapter,player,radius,cue:currentCue,teachingCue,resolution,lastThreat,units,logs,flashes,cooldowns,buffs,actions:config.actions,activeDangers:activeDangers(),activeZones:activeZones()});
  const snapshot=()=>{
    const d=data();
    return {time:round(time),duration,status:phaseStatus,seed,role,chapter,radius,cue:currentCue,teachingCue,resolution,lastThreat,
      player:{...player},units:[...units].map(([id,u])=>({id,...u})),logs:logs.map(x=>({...x})),
      activeDangers:d.activeDangers.map(x=>({...x,shape:copyShape(x.shape)})),activeZones:d.activeZones.map(x=>({...x,shape:copyShape(x.shape)}))};
  };
  return {start,advance,action,data,snapshot};
}

const $=(id)=>document.getElementById(id);
const keysToMove={KeyW:[0,-1],ArrowUp:[0,-1],KeyS:[0,1],ArrowDown:[0,1],KeyA:[-1,0],ArrowLeft:[-1,0],KeyD:[1,0],ArrowRight:[1,0]};
const keysToAction={Digit1:"hit",Numpad1:"hit",Digit2:"guard",Numpad2:"guard",Digit3:"utility",Numpad3:"utility",KeyE:"interact",ShiftLeft:"sprint",ShiftRight:"sprint"};
const actionKey={hit:"1",guard:"2",utility:"3",interact:"E",sprint:"Shift"};
const actionText={hit:"攻擊",guard:"防護",utility:"職能技",interact:"互動",sprint:"疾跑"};
const themeKey="ff14-raid-portal-theme";
function changeText(el,value){if(el.textContent!==value)el.textContent=value;}
function palette() {
 const s=getComputedStyle(document.documentElement),get=(n)=>s.getPropertyValue(n).trim();
 return {wall:get("--wall"),floor:get("--floor"),edge:get("--edge"),ink:get("--ink"),faint:get("--muted"),accent:get("--accent"),good:get("--good"),danger:get("--danger"),tell:get("--tell"),hit:get("--hit")};
}
function path(ctx,s){
 ctx.beginPath();
 if(s.kind==="circle") ctx.arc(s.x,s.y,s.r,0,Math.PI*2);
 else if(s.kind==="diskCutouts"){
   ctx.arc(s.x,s.y,s.r,0,Math.PI*2);
   for(const h of s.holes){ctx.moveTo(h.x+h.r,h.y);ctx.arc(h.x,h.y,h.r,0,Math.PI*2,true);}
 }
 else if(s.kind==="ring"){ctx.arc(s.x,s.y,s.r,0,Math.PI*2);ctx.moveTo(s.x+s.inner,s.y);ctx.arc(s.x,s.y,s.inner,0,Math.PI*2,true);}
 else if(s.kind==="line"){ctx.moveTo(s.x1,s.y1);ctx.lineTo(s.x2,s.y2);}
 else if(s.kind==="cone"){ctx.moveTo(s.x,s.y);ctx.arc(s.x,s.y,s.r,s.angle-s.spread/2,s.angle+s.spread/2);ctx.closePath();}
 else if(s.kind==="rect"){
   ctx.save();ctx.translate(s.x,s.y);ctx.rotate(s.angle||0);ctx.rect(-s.w/2,-s.h/2,s.w,s.h);ctx.restore();
 }
}
function paintShape(ctx,s,color,opacity){
 if(!s)return;
 ctx.save();ctx.globalAlpha=opacity;path(ctx,s);
 if(s.kind==="line"){ctx.strokeStyle=color;ctx.lineWidth=s.width;ctx.lineCap="round";ctx.stroke();}
 else {ctx.fillStyle=color;ctx.fill("evenodd");}
 ctx.restore();
}
function render(ctx,g,d,p,touch,target) {
 const {w,h,dpr,scale}=g;
 ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.fillStyle=p.wall;ctx.fillRect(0,0,w,h);
 ctx.translate(w/2,h/2);ctx.scale(scale,scale);
 ctx.textAlign="center";ctx.textBaseline="middle";
 const radius=d.radius;
 ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.fillStyle=p.floor;ctx.fill();
 ctx.save();ctx.clip();
 ctx.strokeStyle=p.edge;ctx.lineWidth=.28;
 ctx.beginPath();
 for(const r of [26,52,78,94]){ctx.moveTo(r,0);ctx.arc(0,0,r,0,Math.PI*2);}
 for(let i=0;i<16;i++){const a=i*Math.PI/8;ctx.moveTo(0,0);ctx.lineTo(Math.sin(a)*radius,Math.cos(a)*radius);}
 ctx.stroke();
 const waymarks=[...d.units.values()].filter(u=>u.waymark);
 for(const m of waymarks){
   ctx.save();ctx.fillStyle=m.color;ctx.globalAlpha=.35;ctx.strokeStyle=m.color;ctx.lineWidth=.9;
   ctx.beginPath();if(/^[1-4]$/.test(m.label))ctx.rect(m.x-4,m.y-4,8,8);else ctx.arc(m.x,m.y,4,0,Math.PI*2);
   ctx.fill();ctx.globalAlpha=1;ctx.stroke();text(ctx,m.label,m.x,m.y,p.ink,5);ctx.restore();
 }
 for(const z of d.activeZones) {
   paintShape(ctx,z.shape,z.color||p.accent,.35);
   if(z.label && Number.isFinite(z.shape.x)&&Number.isFinite(z.shape.y)) text(ctx,z.label,z.shape.x,z.shape.y,p.ink,4.5);
 }
 for(const danger of d.activeDangers){
   const f=clamp((d.time-danger.start)/Math.max(.1,danger.end-danger.start),0,1);
   paintShape(ctx,danger.shape,danger.tone==="charge" ? p.danger : p.tell,.23+f*.37);
 }
 for(const f of d.flashes)paintShape(ctx,f.shape,f.hit?p.hit:p.danger,Math.max(0, .48-(d.time-f.time)));
 // The tether is an existing encounter entity, not a suggested movement or
 // future hazard. Draw to the assigned role's current location only.
 for(const u of d.units.values())if(u.tetherTo||u.tetherUnit){
   const target=u.tetherUnit?d.units.get(u.tetherUnit):u.tetherTo===d.role?d.player:d.units.get('bot-'+u.tetherTo);
   if(target){ctx.save();ctx.strokeStyle=u.color||'#78dc78';ctx.lineWidth=.85;ctx.beginPath();ctx.moveTo(u.x,u.y);ctx.lineTo(target.x,target.y);ctx.stroke();ctx.restore();}
 }

 for(const [id,u] of d.units){
   if(u.visible===false||!Number.isFinite(u.x)||!Number.isFinite(u.y))continue;
   if(u.sprite==="boulder"){
     const r=u.radius||6;
     ctx.beginPath();
     [[-.9,.5],[-1,-.05],[-.51,-.68],[.13,-1],[.65,-.6],[.98,.1],[.62,.84],[-.19,.96]]
        .forEach(([x,y],i)=>i?ctx.lineTo(u.x+x*r,u.y+y*r):ctx.moveTo(u.x+x*r,u.y+y*r));
     ctx.closePath();ctx.fillStyle=u.color||"#aa7e59";ctx.fill();
     ctx.strokeStyle=p.wall;ctx.lineWidth=.9;ctx.stroke();
     ctx.beginPath();ctx.moveTo(u.x-.4*r,u.y-.46*r);ctx.lineTo(u.x+.2*r,u.y-.62*r);ctx.lineTo(u.x+.62*r,u.y-.18*r);
     ctx.strokeStyle="#efcfaa";ctx.lineWidth=.45;ctx.stroke();
   }else dot(ctx,u.x,u.y,u.radius||4,u.color||p.faint,p.wall);
   if(u.label)text(ctx,u.label,u.x,u.y-(u.radius||4)-3,p.ink,4.5);
 }
 if(target){
   ctx.beginPath();ctx.arc(target.x,target.y,2.2,0,Math.PI*2);ctx.strokeStyle=p.accent;ctx.lineWidth=.8;ctx.stroke();
 }
 const pos=d.player;
 dot(ctx,pos.x,pos.y,4,pos.locked?p.faint:p.accent,p.ink);
 text(ctx,d.role,pos.x,pos.y+7,p.ink,4.6);
 ctx.restore();
 ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.strokeStyle=p.edge;ctx.lineWidth=1;ctx.stroke();
 for(let i=0;i<4;i++){
   const a=i*Math.PI/2,sx=Math.sin(a),sy=-Math.cos(a);
   text(ctx,(waymarks.length?["N","E","S","W"]:["A 北","B 東","C 南","D 西"])[i],sx*(radius+7),sy*(radius+7),p.faint,4.8);
 }
 if(touch&&touch.kind==="drag"){
   ctx.setTransform(dpr,0,0,dpr,0,0);
   ctx.globalAlpha=.75;dot(ctx,touch.originX,touch.originY,24,p.wall,p.edge);
   dot(ctx,touch.originX+touch.x*23,touch.originY+touch.y*23,8,p.accent,p.ink);
   ctx.globalAlpha=1;
 }
}
function dot(ctx,x,y,r,color,edge){
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
 ctx.lineWidth=.8;ctx.strokeStyle=edge;ctx.stroke();
}
function text(ctx,value,x,y,color,size){
 ctx.font="700 "+size+"px system-ui,sans-serif";ctx.fillStyle=color;ctx.fillText(value,x,y);
}
function newSeed(){
 if(globalThis.crypto?.getRandomValues)return crypto.getRandomValues(new Uint32Array(1))[0];
 return Math.floor(Math.random()*0x100000000)>>>0;
}
function audioPing(ctx){
 if(!ctx || ctx.state!=="running")return;
 const now=ctx.currentTime;
 for(const [delay,hz,down] of [[0,870,1350],[.15,1030,720]]){
  const osc=ctx.createOscillator(), gain=ctx.createGain();
  osc.type="sine";osc.frequency.setValueAtTime(hz,now+delay);osc.frequency.exponentialRampToValueAtTime(down,now+delay+.12);
  gain.gain.setValueAtTime(.0001,now+delay);gain.gain.exponentialRampToValueAtTime(.075,now+delay+.017);gain.gain.exponentialRampToValueAtTime(.0001,now+delay+.13);
  osc.connect(gain).connect(ctx.destination);osc.start(now+delay);osc.stop(now+delay+.14);
 }
}
export async function mount(phase) {
 const [{create2DCoach},{default:ifritCoach},{default:titanCoach},{default:ultimaEarlyCoach},{default:ultimaLateCoach}]=await Promise.all([import("../../../workshop/shared/mentor-2d.mjs"),import("../../../workshop/uwu-p2-3d/coach.mjs"),import("../../../workshop/uwu-p3-3d/coach.mjs"),import("../../../workshop/uwu-p4-3d/coach.mjs"),import("../../../workshop/uwu-p5-3d/coach.mjs")]);
 const lessons=[ifritCoach,titanCoach,ultimaEarlyCoach,ultimaLateCoach][["p2-ifrit","p3-titan","p4-ultima-early","p5-ultima-late"].indexOf(location.pathname.split("/").at(-2))];
 const arena=$("arena"), ctx=arena.getContext("2d"), chapter=$("chapter"), role=$("role"), timeLabel=$("elapsed"), status=$("status"), startBtn=$("start"), retryBtn=$("retry");
 const actionButtons=new Map(), pressed=new Set();
 let trial=null,seed=newSeed(), raf=0,lastFrame=null, dims={w:200,h:200,dpr:1,scale:1}, theme,pointer=null,destination=null,audio=null, previousLog="";
 let statusBefore="ready",logPulse=0,paletteCache=palette();
 const coach=create2DCoach({arena,controls:document.querySelector(".setup"),onResume:()=>{pressed.clear();pointer=null;destination=null;lastFrame=null;arena.focus({preventScroll:true})},onMode:()=>boot(false,false),result:()=>$("result"),outcome:()=>current()?.status==="failed"?"fail":current()?.status==="cleared"?"pass":null});
 let target=null;
 function teach(){if(!coach.enabled||current()?.status!=="running")return false;if(coach.paused)return true;const item=lessons?.(trial.snapshot());target=item?.marker||null;if(item&&coach.consider({key:item.id,title:item.title,body:item.text,target:target?[target.x,target.y]:null})){pressed.clear();pointer=null;destination=null;return true}coach.updateTarget(target?[target.x,target.y]:null);return false;}
 $("title").textContent=phase.title;
 document.title=phase.title;
 $("intro").textContent=phase.description;
 for(const x of roles)role.add(new Option(x,x));
 for(const c of phase.chapters)chapter.add(new Option(c.label,c.id));
 function reflectTheme(value){
   theme=value==="light"?"light":"dark";document.documentElement.dataset.theme=theme;paletteCache=palette();paint();
   changeText($("theme"),theme==="light"?"深色":"淺色");
 }
 function cachedTheme(){try{return localStorage.getItem(themeKey)}catch{return null}}
 const mode = new URLSearchParams(location.search).get("theme");
 function setTheme(value){try{localStorage.setItem(themeKey,value)}catch{}reflectTheme(value);}
 function announceBird(){
   if($("sound").checked)audioPing(audio);
   logPulse=performance.now()+850;
 }
 function initAudio(){
   if(!$("sound").checked)return;
   try{if(!audio)audio=new AudioContext();if(audio.state==="suspended")audio.resume().catch(()=>{});}catch{}
 }
 function current(){return trial?.data()}
 function syncControls(d){
   const isPlaying=d.status==="running";
   role.disabled=isPlaying;chapter.disabled=isPlaying;
   changeText(startBtn,isPlaying?"換一局":"開始");
   retryBtn.disabled=d.status==="ready";
   const result=$("result");
   result.hidden=d.status!=="failed"&&d.status!=="cleared";
   if(!result.hidden){result.dataset.outcome=d.status;changeText(result,d.resolution);}
   for(const [name,btn] of actionButtons){
     const label=d.actions?.[name] ?? actionText[name];
     const cd=Math.max(0,(d.cooldowns.get(name)||0)-d.time);
     const disabled=label===false||label===null;
     btn.hidden=disabled;
     btn.disabled=!isPlaying;
     const base=actionKey[name]+" "+label;
     changeText(btn,cd>.05?base+" · "+cd.toFixed(1)+"s":base);
   }
 }
 function resize(){
   const rect=arena.getBoundingClientRect();
   const dpr=Math.min(2,Math.max(1,window.devicePixelRatio||1));
   if(!rect.width||!rect.height)return;
   dims={w:rect.width,h:rect.height,dpr,scale:Math.min(rect.width,rect.height)/224};
   arena.width=Math.round(rect.width*dpr);arena.height=Math.round(rect.height*dpr);
   paint();
 }
 function paint(stamp=performance.now()){
   const d=current();
   if(!d||!ctx)return;
   render(ctx,dims,d,paletteCache,pointer,destination);
   if(coach.enabled&&target){ctx.save();ctx.setTransform(dims.dpr*dims.scale,0,0,dims.dpr*dims.scale,dims.w*dims.dpr/2,dims.h*dims.dpr/2);coach.drawTarget(ctx);ctx.restore();}
   const stateName={ready:"準備",running:"進行中",failed:"失敗",cleared:"完成"}[d.status];
   changeText(status,stateName);
   const displayTime=(Math.floor(d.time*10)/10).toFixed(1)+" / "+d.duration.toFixed(0)+" 秒";
   changeText(timeLabel,displayTime);
   const pct=round(d.time/d.duration)*100+"%";
   if($("progress").style.width!==pct)$("progress").style.width=pct;
   changeText($("hp"),Math.ceil(d.player.hp)+"%");
   changeText($("cue"),(coach.enabled?d.teachingCue:d.cue) || (d.status==="ready"?"選擇職能與段落，按開始後所有機制會自動結算。":"讀場上的預兆與角色狀態。"));
   $("bird").hidden=stamp>logPulse;
   changeText($("buff"),[...d.buffs].filter(([,end])=>end>d.time).map(([name,end])=>(name==="sprint"?"疾跑":name)+" "+(end-d.time).toFixed(1)+"s").join(" · "));
   $("stageIntro").hidden=d.status==="running"&&!coach.enabled;
   const last=d.logs.filter(x=>coach.enabled?(x.teachingText??x.text):x.text).at(-1), log=last?(coach.enabled?(last.teachingText??last.text):last.text):"";
   if(previousLog!==log){changeText($("event"),log);previousLog=log;}
   syncControls(d);coach.updateOutcome();
   if(d.status!==statusBefore){statusBefore=d.status;if(d.status!=="running"){pressed.clear();pointer=null;destination=null;}}
 }
 function showError(err){
   console.error(err);cancelAnimationFrame(raf);raf=0;lastFrame=null;
   $("result").hidden=false;$("result").dataset.outcome="failed";
   changeText($("result"),"這一局無法繼續，請重開。");
   role.disabled=false;chapter.disabled=false;
 }
 function boot(run, randomize){
   coach.reset();target=null;
   cancelAnimationFrame(raf);raf=0;lastFrame=null;pressed.clear();pointer=null;destination=null;logPulse=0;previousLog="";changeText($("event"),"");
   if(randomize)seed=newSeed();
   const id=chapter.value;
   try{
    trial=createTrial(phase,{chapter:id,role:role.value,seed,audio:announceBird});
    changeText($("pattern"),"局號 "+seed.toString(16).padStart(8,"0").toUpperCase());
    const row=phase.chapters.find(x=>x.id===id);
    changeText($("stageIntro"),row?.description||"");
    if(run){
     initAudio();trial.start();if(!teach())arena.focus({preventScroll:true});
     raf=requestAnimationFrame(frame);
    }
    paint();
   }catch(err){showError(err);}
 }
 function motion(){
   if(pointer?.kind==="drag")return pointer;
   if(destination){
     const d=current(),x=destination.x-d.player.x,y=destination.y-d.player.y,len=Math.hypot(x,y);
     if(len<1){destination=null;return {x:0,y:0};}
     return {x:x/len*Math.min(1,len/6),y:y/len*Math.min(1,len/6)};
   }
   let x=0,y=0;
   for(const k of pressed){x+=keysToMove[k][0];y+=keysToMove[k][1];}
   return {x:Math.sign(x),y:Math.sign(y)};
 }
 function frame(stamp){
   if(!trial)return;
   try{
     if(lastFrame!==null){
       // Prevent a suspended tab or stalled machine from advancing through unseen cues.
       const dt=Math.min(.10,(stamp-lastFrame)/1000);
       if(!coach.enabled)trial.advance(dt,motion());
       else if(!coach.paused&&!teach()){let left=dt;while(left>1e-8&&current().status==="running"){const step=Math.min(.025,left);trial.advance(step,motion());left-=step;if(teach())break;}}
     }
     lastFrame=stamp;paint(stamp);
     if(current().status==="running")raf=requestAnimationFrame(frame);
   }catch(err){showError(err);}
 }
 function setDestination(p){
   let x=(p.x-dims.w/2)/dims.scale,y=(p.y-dims.h/2)/dims.scale;
   const radius=current().radius-1.4,len=Math.hypot(x,y);
   if(len>radius){x*=radius/len;y*=radius/len;}
   destination={x,y};
 }
 function localPoint(event){
   const r=arena.getBoundingClientRect();return {x:event.clientX-r.left,y:event.clientY-r.top};
 }
 arena.addEventListener("pointerdown",e=>{
   if(coach.paused||current()?.status!=="running"||pointer||e.button>0)return;
   const p=localPoint(e);
   if(e.pointerType==="mouse"){
     pointer={id:e.pointerId,kind:"target"};setDestination(p);
   } else {destination=null;pointer={id:e.pointerId,kind:"drag",originX:p.x,originY:p.y,x:0,y:0};}
   arena.setPointerCapture(e.pointerId);arena.focus({preventScroll:true});e.preventDefault();
 });
 arena.addEventListener("pointermove",e=>{
   if(coach.paused||pointer?.id!==e.pointerId)return;
   const p=localPoint(e);
   if(pointer.kind==="drag"){
      [pointer.x,pointer.y]=direction({x:(p.x-pointer.originX)/30,y:(p.y-pointer.originY)/30});
   } else setDestination(p);
   e.preventDefault();
 });
 for(const type of ["pointerup","pointercancel","lostpointercapture"])arena.addEventListener(type,e=>{
   if(pointer?.id===e.pointerId)pointer=null;
 });
 window.addEventListener("keydown",e=>{
   if(coach.paused)return;
   if(e.metaKey||e.ctrlKey||e.altKey||e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement)return;
   if(e.code==="KeyR"&&current()?.status!=="ready"){
     e.preventDefault();if(!e.repeat)boot(true,false);return;
   }
   if(current()?.status!=="running")return;
   if(keysToMove[e.code]){e.preventDefault();destination=null;pressed.add(e.code);return;}
   if(e.code==="Escape"&&destination){e.preventDefault();destination=null;return;}
   const a=keysToAction[e.code];
   if(a){e.preventDefault();if(!e.repeat)trial.action(a);}
 });
 window.addEventListener("keyup",e=>{if(pressed.delete(e.code))e.preventDefault();});
 function suspend(){
   pressed.clear();pointer=null;destination=null;lastFrame=null;
 }
 window.addEventListener("blur",suspend);document.addEventListener("visibilitychange",suspend);
 $("theme").onclick=()=>setTheme(theme==="light"?"dark":"light");
 window.addEventListener("storage",e=>{if(e.key===themeKey&&e.newValue)reflectTheme(e.newValue);});
 window.addEventListener("message",e=>{
   if(e.source!==window.parent||e.origin!==location.origin||!e.data||typeof e.data!=="object")return;
   if(["ff14-raid-portal-theme","theme","raid-portal-theme"].includes(e.data.type)&&["light","dark"].includes(e.data.theme))reflectTheme(e.data.theme);
 });
 for(const [name,label] of Object.entries(actionText)){
   const btn=document.createElement("button");btn.type="button";btn.dataset.action=name;
   btn.textContent=actionKey[name]+" "+label;
   let lastFinger=-Infinity;
   const fire=()=>{if(coach.paused)return;trial?.action(name);arena.focus({preventScroll:true});};
   btn.addEventListener("pointerdown",(event)=>{
     if(event.pointerType!=="touch"&&event.pointerType!=="pen")return;
     event.preventDefault();lastFinger=performance.now();fire();
   });
   btn.addEventListener("click",event=>{
     // A second touch can perform an action without dropping the held arena joystick;
     // suppress the synthetic click the same finger may generate on release.
     if(event.detail>0&&performance.now()-lastFinger<500)return;
     fire();
   });
   $("actions").append(btn);actionButtons.set(name,btn);
 }
 startBtn.onclick=()=>boot(true,true);
 retryBtn.onclick=()=>boot(true,false);
 role.onchange=chapter.onchange=()=>boot(false,false);
 const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(arena);
 reflectTheme(mode||cachedTheme()||"dark");
 boot(false,false);resize();
 Object.defineProperty(window,"__UWU_RT__",{value:Object.freeze({snapshot:()=>trial?.snapshot(),teaching:()=>({enabled:coach.enabled,paused:coach.paused})}),writable:false,configurable:false});
}

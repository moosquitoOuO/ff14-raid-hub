import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {reachLessonAction} from './lesson-action-helper.mjs';
const base=process.env.UWU_P5_TEST_BASE||'http://127.0.0.1:8951';
const b=await puppeteer.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const cases=[['','3d','MT','challenge',1],['en/','3d','ST','teach',258],['','2d','H1','challenge',3],['en/','2d','H2','challenge',516],['','3d','D1','challenge',1],['en/','2d','D2','challenge',514],['','2d','D3','challenge',7],['en/','3d','D4','challenge',519]];
try{
 for(const [lang,dim,role,mode,seed] of cases){
  const p=await b.newPage();await p.setViewport({width:1360,height:960});const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.evaluateOnNewDocument(seed=>{let now=performance.now(),seq=0,q=new Map();window.requestAnimationFrame=cb=>{q.set(++seq,cb);return seq};window.cancelAnimationFrame=id=>q.delete(id);window.__testFrames=n=>{for(let i=0;i<n;i++){now+=50;const a=[...q];q.clear();for(const [,cb] of a)cb(now)}};const rand=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>a.length===1&&a instanceof Uint32Array?(a[0]=seed,a):rand(a);},seed);
  await p.goto(base+'/'+lang+(dim==='3d'?'workshop/uwu-p5-3d/index.html':'sims/uwu/p5-ultima-late/index.html')+'?audit=1');
  await p.waitForFunction(dim=>dim==='3d'?!!window.__UWU_3D__:!!window.__UWU_RT__,{polling:100},dim);
  const read=()=>p.evaluate(dim=>dim==='3d'?window.__UWU_3D__.snapshot():window.__UWU_RT__.snapshot(),dim);
  const frame=async(n=4)=>p.evaluate(n=>window.__testFrames(n),n);
  await p.select('#role',role);await p.select('#chapter','boom');
  if(dim==='3d'){await p.select('#mode',mode);await p.$eval('#seed',(el,seed)=>{el.value=String(seed);el.dispatchEvent(new Event('change'))},seed);}
  await p.click('#start');await frame();
  if(dim==='3d'){assert.equal((await read()).view.webgl,true);await p.click('#top')}
  const sector=role==='MT'?'AB':role==='ST'?'BC':'CD', assigned=role==='MT'?['AB','AD']:[sector];
  let s=await read();assert.equal(s.seed,seed);
  const keys=new Set(), hits=new Map(), collisionEvidence=new Set();let last=-Infinity,clicks=0,seenTethers=false;
  const click=async([x,y])=>{let a;if(dim==='3d')a=await p.evaluate(([x,y])=>window.__UWU_3D__.project(x,y),[x,y]);else{const r=await p.$eval('#arena',e=>{let r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}});let k=Math.min(r.w,r.h)/224;a={x:r.x+r.w/2+x*k,y:r.y+r.h/2+y*k};}await p.mouse.click(a.x,a.y);clicks++};
  for(let i=0;i<220;i++){
   s=await read();if(s.status!=='running')break;
   if(mode==='challenge'&&dim==='3d')assert.equal(s.lesson,null);
   if(s.time<4.8)assert.equal(s.units.filter(u=>u.id.startsWith('purple')).length,0);
   if(s.time>=4.8&&s.units.some(u=>u.tetherUnit)){seenTethers=true;for(const u of s.units.filter(u=>u.tetherUnit))assert.ok(s.units.some(v=>v.id===u.tetherUnit));}
   for(const name of assigned){
    const n=s.logs.filter(l=>l.type==='damage'&&l.text.includes(name+' · '));
    if(n.length){assert.equal(n.length,1);assert.equal(s.units.filter(u=>u.id.startsWith('purple'+name)).length,0);hits.set(name,n[0].time);}
    if(s.units.filter(u=>u.id.startsWith('purple'+name)).length===2)collisionEvidence.add(name);
   }
   if(s.paused){await new Promise(r=>setTimeout(r,45));await frame(1);await reachLessonAction(p,'#lessonCard');await p.click('#continue');last=-Infinity;}
   if(mode==='teach'){
    if(s.lesson?.marker&&(s.time-last>=.2||s.paused)){await click([s.lesson.marker.x,s.lesson.marker.y]);last=s.time;}
   }else{
    let point=null;if(s.time<3.9)point=role==='MT'?[17,-17]:role==='ST'?[16,17]:[-16,17];
    else if(s.time>=4.8){let name=assigned.find(n=>!hits.has(n));if(name!=='AD'||s.time>=hits.get('AB')+.85){const units=s.units.filter(u=>u.id.startsWith('purple'+name)).sort((a,b)=>Math.hypot(a.x-s.player.x,a.y-s.player.y)-Math.hypot(b.x-s.player.x,b.y-s.player.y));if(units[0])point=[units[0].x,units[0].y];else if(!name)point=[0,-80]}}
    if(point&&s.time-last>=.2){await click(point);last=s.time;}
   }
   for(const [t,key] of [[2.5,'3'],[4.7,'2'],[9.9,'2']])if(s.time>=t&&!keys.has(t)){await p.keyboard.press(key);keys.add(t);}
   await frame();
  }
  s=await read();assert.equal(s.status,'cleared',JSON.stringify([lang,dim,role,s.time,s.resolution,s.player,Array.from(hits)]));assert.equal(s.time,26);assert.equal(hits.size,assigned.length);assert.ok(seenTethers);
  assert.deepEqual([...collisionEvidence].sort(),assigned.slice().sort());assert.deepEqual(errors,[]);
  for(const [name,t] of hits)assert.ok(t<4.8+(name==='AD'?12:4),name+' '+t);
  console.log(JSON.stringify({lang:lang||'TC',dim,role,seed,mode,hitTimes:[...hits],clicks,tethersBeforeContact:true,bothRemove:true,status:s.status,time:s.time}));
  await p.close();
 }
}finally{await b.close();}

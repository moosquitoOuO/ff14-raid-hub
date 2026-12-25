import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {reachLessonAction} from './lesson-action-helper.mjs';
const base=process.env.UWU_P5_TEST_BASE||'http://127.0.0.1:8947';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const expected=[['A',0,-36],['B',36,0],['C',0,36],['D',-36,0],['1',0,0],['2',0,-92],['3',65,-63]];
const marks=s=>s.units.filter(u=>u.waymark).map(u=>[u.label,u.x,u.y]);
const route=(t,seed)=>{
 const order=[['g','f','t'],['f','g','t'],['t','f','g']][(seed>>>8)%3];
 if(t>=46.3)return [0,-39];
 const i=Math.max(0,Math.floor((t-1)/15)),x=t-(1+15*i),what=order[i],m2=[0,-92],m3=[65,-63],mid=[32.5,-77.5],start=order[0]==='g'?m3:m2;
 if(x<0)return m2;
 if(what==='g')return x<4.85?[0,-53]:x<10.05?[0,-36]:m2;
 if(what==='f')return x<3.55?m2:m3;
 return x<3.05?start:x<5.6?mid:x<8.35?start:mid;
};
try{
 for(const [locale,dim,seed,role,mode,chapter='final'] of [['','3d',1,'MT','challenge'],['en/','3d',258,'D3','challenge'],['','3d',516,'H1','teach'],['en/','3d',519,'ST','challenge'],['','2d',257,'D1','challenge'],['en/','2d',514,'H2','challenge'],['','2d',0,'MT','challenge'],['','3d',0,'MT','challenge','sup'],['en/','3d',2584,'ST','challenge','sup'],['en/','2d',2584,'D4','challenge','sup']]){
  const p=await browser.newPage();await p.setViewport({width:1360,height:960});const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.evaluateOnNewDocument(seed=>{let now=performance.now(),seq=0,q=new Map();window.requestAnimationFrame=cb=>{q.set(++seq,cb);return seq};window.cancelAnimationFrame=id=>q.delete(id);window.__testFrames=n=>{for(let i=0;i<n;i++){now+=50;const a=[...q];q.clear();for(const [,cb] of a)cb(now)}};const rand=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>a.length===1&&a instanceof Uint32Array?(a[0]=seed,a):rand(a);},seed);
  await p.goto(base+'/'+locale+(dim==='3d'?'workshop/uwu-p5-3d/index.html':'sims/uwu/p5-ultima-late/index.html')+'?audit=1');
  await p.waitForFunction(dim=>dim==='3d'?!!window.__UWU_3D__:!!window.__UWU_RT__,{polling:100},dim);
  const read=()=>p.evaluate(dim=>dim==='3d'?window.__UWU_3D__.snapshot():window.__UWU_RT__.snapshot(),dim);
  const frame=()=>p.evaluate(()=>window.__testFrames(5));
  await p.select('#chapter',chapter);await p.select('#role',role);
  if(dim==='3d'){await p.select('#mode',mode);await p.$eval('#seed',(el,seed)=>{el.value=String(seed);el.dispatchEvent(new Event('change'))},seed);}
  await p.click('#start');await frame();
  let s=await read();assert.equal(s.seed,seed);assert.deepEqual(marks(s),expected);
  assert.ok(s.units.some(u=>u.id==='boss'));assert.ok(!s.units.some(u=>u.id==='primal'));assert.ok(!/starts with|首隻是/.test(s.cue));
  if(dim==='3d'){assert.equal(s.view.webgl,true);await p.click('#top');}
  const clicks=[],keys=new Set(),primalNames=[],bombs=new Map();let target=null;
  for(let k=0;k<350;k++){
   s=await read();assert.deepEqual(marks(s),expected);
   if(s.status!=='running')break;
   if(dim==='3d'&&mode==='challenge')assert.equal(s.lesson,null);
   const u=s.units.find(u=>u.id==='primal');
   if(u&&primalNames.at(-1)!==u.label){assert.equal(u.x,0);assert.equal(u.y,0);primalNames.push(u.label);}
   for(const a of s.logs.filter(l=>l.type==='damage'&&/乙太炸彈|Viscous Aetheroplasm/.test(l.text)))bombs.set(a.time,a.text);
   if(s.paused){await new Promise(r=>setTimeout(r,45));await frame();await reachLessonAction(p,'#lessonCard');await p.click('#continue');target=null;}
   const supPos=t=>t<14?(role==='MT'?[17,26]:role==='ST'?[-28,-25]:[0,0]):t<15.3?[-2,-36]:t<18.2?[-19,-20]:t<19.05?[-36,0]:t<21.45?[-61,0]:t<24.65?(role==='ST'?[-38,-38]:[-36,0]):t<26.17?(role==='ST'?[-61,-38]:[-65,0]):[0,0];
   const desired=mode==='teach'?(s.lesson?.marker?[s.lesson.marker.x,s.lesson.marker.y]:null):chapter==='sup'?supPos(s.time):route(s.time,seed);
   if(desired&&(!target||target.join(',')!==desired.join(','))){
    let pos;
    if(dim==='3d'){pos=await p.evaluate(([x,y])=>window.__UWU_3D__.project(x,y),desired);}
    else{const b=await p.$eval('#arena',el=>{let r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});const scale=Math.min(b.w,b.h)/224;pos={x:b.x+b.w/2+desired[0]*scale,y:b.y+b.h/2+desired[1]*scale};}
    await p.mouse.click(pos.x,pos.y);target=desired;clicks.push([s.time,...desired]);
   }
   for(const [t,key] of (chapter==='sup'?[[4.15,'3'],[5.7,'2'],[9.1,'3'],[11.6,'2'],[16.1,'1'],[17.1,'1'],[18.1,'1'],[27.8,'3']]:[[10.8,'2'],[25.8,'2'],[40.8,'2'],[49,'1'],[51,'1'],[53,'1']]))if(s.time>=t&&!keys.has(t)){await p.keyboard.press(key);keys.add(t);}
   await frame();
  }
  s=await read();assert.equal(s.status,'cleared',JSON.stringify([locale,dim,seed,role,s.time,s.resolution,s.player,clicks]));
  if(chapter==='final'){assert.equal(primalNames.length,3);assert.equal(bombs.size,3);}assert.deepEqual(errors,[]);
  console.log(JSON.stringify({locale:locale||'TC',dim,mode,chapter,seed,role,primalNames,bombs:[...bombs.values()],time:s.time,clicks:clicks.length,keys:[...keys],status:s.status}));
  await p.close();
 }
}finally{await browser.close()}

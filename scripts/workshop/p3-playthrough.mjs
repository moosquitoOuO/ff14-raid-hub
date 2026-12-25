import {reachLessonAction} from './lesson-action-helper.mjs';
// Actual browser-input playthrough, no mutation of game state or clock. The
// test reads the visible tutorial's marker/prompt and supplies mouse/keyboard.
import puppeteer from 'puppeteer-core';import assert from 'node:assert/strict';
const base=process.env.P3_TEST_BASE||'http://127.0.0.1:4293',renderer=process.env.P3_RENDERER||'2d',phase=process.env.P3_PHASE||'full',role=process.env.P3_ROLE||'7',number=process.env.P3_NUMBER||'2',seed=process.env.P3_SEED||'123';
const br=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-backgrounding-occluded-windows','--disable-background-timer-throttling','--disable-renderer-backgrounding']});const p=await br.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
const sn=()=>p.evaluate(()=>window.__TEA_P3_3D__.snapshot()),wait=ms=>new Promise(r=>setTimeout(r,ms));
const ang=(x)=>Math.atan2(Math.sin(x),Math.cos(x));
try{
 await p.setViewport({width:1200,height:950});await p.goto(base+'/workshop/tea-p3-3d/index.html?renderer='+renderer+'&phase='+phase+'&mode=teaching&role='+role+'&number='+number+'&seed='+seed);await p.waitForFunction(()=>window.__TEA_P3_3D__);if(renderer!=='2d'){await p.waitForFunction(()=>window.__TEA_P3_3D__.snapshot().camera?.triangles>1000);await p.click('#toggleView')};await p.click('#start');if(renderer!=='2d')await p.click('#toggleView');
 let prev='',stage='',lastClick=0,n=0,seen=new Set(),start=Date.now(),lastFace='';
 while(Date.now()-start<1000*(phase==='full'?600:160)){
  let x=await sn();if(x.phase!==stage){stage=x.phase;console.log('stage',stage,'total',x.total.toFixed(2));}if(x.done){console.log('RESULT',JSON.stringify({renderer,phase,role,number,seed,passed:x.passed,total:x.total,lessons:seen.size,clicks:n,issues:x.actors.flatMap(a=>a.issues.map(i=>a.role+':'+i)),logs:x.logs.filter(l=>l.bad)}));assert.equal(x.passed,true);assert.deepEqual(errors,[]);break;}
  if(x.paused){const h=x.lesson;seen.add(h.id);await reachLessonAction(p,'#coach');await p.click('#continue');prev='';lastFace='';if(h.id.includes(':arm:'))await p.keyboard.press('q');if(h.id.includes(':sprint:'))await p.keyboard.press('e');if(h.id.endsWith(':lb'))await p.keyboard.press('f');x=await sn();if(x.paused)continue;}
  if(x.marker){const key=x.phase+':'+x.marker.p.map(n=>n.toFixed(3)).join(',');if(key!==prev){const dest=await p.evaluate(()=>{const h=window.__TEA_P3_3D__,x=h.snapshot();return h.project(x.marker.p)});await p.mouse.click(...dest);prev=key;lastClick=Date.now();n++;}
    if(Number.isFinite(x.marker.face)&&Math.hypot(x.actors[x.role].p[0]-x.marker.p[0],x.actors[x.role].p[1]-x.marker.p[1])<1.0){const d=ang(x.marker.face-x.actors[x.role].face),facekey=x.phase+':'+x.actors[x.role].n;if(Math.abs(d)>.32&&lastFace!==facekey){lastFace=facekey;const b=await (await p.$(d>0?'#turnRight':'#turnLeft')).boundingBox(),steps=Math.round(Math.abs(d)/(Math.PI/12));for(let i=0;i<steps;i++)await p.mouse.click(b.x+b.width/2,b.y+b.height/2);}}
  }
  await wait(45);
 }
 assert.ok((await sn()).done,'Timed playthrough did not finish.');
}finally{await br.close()}

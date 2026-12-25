import {reachLessonAction} from './lesson-action-helper.mjs';
// Actual built portal entries, teaching overlay and targets, without injecting
// simulator positions or bypassing its real decision pauses.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const dist=resolve('dist'),prefix='/ff14-raid-hub/';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{
 let file=new URL(req.url,'http://localhost').pathname;
 if(!file.startsWith(prefix))throw Error();
 file=resolve(dist,file.slice(prefix.length)+(file.endsWith('/')?'index.html':''));
 if(!file.startsWith(dist+'/'))throw Error();
 res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));
}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const [locale,three] of [['',false],['en/',true]]){
  const p=await browser.newPage();await p.setViewport({width:1440,height:900});const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  // Capture the real rendered 2D coaching target without changing the simulation.
  if(!three)await p.evaluateOnNewDocument(()=>{
   const q=CanvasRenderingContext2D.prototype,arc=q.arc,stroke=q.stroke;
   q.arc=function(...a){this.__lastArc=a;return arc.apply(this,a)};
   q.stroke=function(...a){if(this.strokeStyle==='#79e9ed'&&this.__lastArc?.[2]===1.1)window.__haloCoachMarker=this.__lastArc.slice(0,2);return stroke.apply(this,a)};
  });
  try{
   await p.goto(base+locale+(three?'#/workshop/fru-p1-3d':'#/raid/fru/p1/sim'));
   const f=await(await p.waitForSelector('iframe')).contentFrame();
   await f.waitForFunction(three=>three?window.__FRU_3D__?.snapshot()?.view.webgl:document.documentElement.dataset.phase==='p1',{timeout:30000},three);
   await f.evaluate(()=>{const x=document.querySelector('#seed');x.value='5';x.dispatchEvent(new Event('change',{bubbles:true}));});
   await f.select('#role','H1');await f.select('#checkpoint','8');
   const mode=three?'#mode':'#mentor2d-mode',card=three?'#lessonCard':'#mentor2d-card',go=three?'#continue':'#mentor2d-continue',body=three?'#coachText':'#mentor2d-copy';
   await f.select(mode,'teach');if(three)await f.click('#top');await f.click('#start');
   let prior=-1;
   while(prior<17){
    await f.waitForFunction((card,prior,three)=>!document.querySelector(card).hidden&&(three?window.__FRU_3D__.snapshot().index:Number(document.documentElement.dataset.step))>prior,{timeout:30000},card,prior,three);
    const lesson=await f.evaluate((three,body)=>({index:three?window.__FRU_3D__.snapshot().index:Number(document.documentElement.dataset.step),target:three?window.__FRU_3D__.snapshot().lesson.target:window.__haloCoachMarker,text:document.querySelector(body).textContent}),three,body);
    prior=lesson.index;
    if(prior===16){
      assert.ok(Math.abs(lesson.target[0])<14&&Math.abs(lesson.target[0])>12,JSON.stringify(lesson));
      assert.match(lesson.text,three?/gap|circles/iu:/間隙|光輪/);
    }
    if(prior===17){
      assert.ok(Math.hypot(...lesson.target)<10,JSON.stringify(lesson));
      assert.match(lesson.text,three?/regroup inward|safe side/iu:/回場中/);
      const clock=await f.evaluate(three=>three?window.__FRU_3D__.snapshot().elapsed:document.documentElement.dataset.elapsed,three);
      await new Promise(r=>setTimeout(r,200));assert.equal(await f.evaluate(three=>three?window.__FRU_3D__.snapshot().elapsed:document.documentElement.dataset.elapsed,three),clock);
      console.log(locale||'TC',three?'3D':'2D','actual portal stack teaching target',lesson.target,lesson.text);
      break;
    }
    await reachLessonAction(f,card);await f.click(go);
    // 3D real projected clicks follow the teaching point after each pause.
    if(three&&lesson.target){const point=await f.evaluate(([x,y])=>window.__FRU_3D__.project(x,y),lesson.target),ib=await(await p.$('iframe')).boundingBox();if(point)await p.mouse.click(ib.x+point.x,ib.y+point.y);}
   }
   assert.deepEqual(errors,[]);
  }finally{await p.close();}
 }
 console.log('PASS built TC 2D and EN 3D portal teaching targets.');
}finally{await browser.close();server.close();}

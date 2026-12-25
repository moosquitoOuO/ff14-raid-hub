import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const dist=resolve(process.env.DIST||'dist'),prefix='/ff14-raid-hub/';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{
 let file=new URL(req.url,'http://localhost').pathname;if(!file.startsWith(prefix))throw Error();
 file=resolve(dist,file.slice(prefix.length)+(file.endsWith('/')?'index.html':''));
 if(!file.startsWith(dist+'/'))throw Error();
 res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));
}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const snap=async(f,kind)=>f.evaluate(k=>k==='2d'?{pos:{MT:['x','y'].map(p=>+document.documentElement.dataset[p])},index:+document.documentElement.dataset.step,elapsed:+document.documentElement.dataset.elapsed}:window.__FRU_3D__.snapshot(),kind);
try{
 for(const [lang,kind,goal] of [
 ['','3d',[0,0]],['en/','3d',[0,0]],['','flat',[0,0]],['en/','flat',[0,0]],
 ['','2d',[0,1]],['en/','2d',[0,12]],['','2d',[0,12]],['en/','2d',[0,1]],
 ['','3d',[0,1]],['en/','flat',[0,12]]
 ].filter((_,i)=>!process.env.CASES||process.env.CASES.split(',').map(Number).includes(i))){
  const p=await browser.newPage();await p.setViewport({width:1440,height:900,deviceScaleFactor:1});
  const err=[];p.on('pageerror',e=>err.push(String(e)));
  if(kind==='flat')await p.evaluateOnNewDocument(()=>{const fn=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...args){return k==='webgl'||k==='webgl2'||k==='experimental-webgl'?null:fn.call(this,k,...args)};});
  try{
   await p.goto(base+lang+(kind==='2d'?'#/raid/fru/p25/sim':'#/workshop/fru-p25-3d'));
   const frame=await(await p.waitForSelector('iframe')).contentFrame();
   await frame.waitForFunction(k=>k==='2d'?document.documentElement.dataset.phase==='p25':window.__FRU_3D__?.snapshot()?.view.webgl===(k==='3d'),{timeout:30000},kind);
   await frame.evaluate(()=>{const x=document.querySelector('#seed');x.value='1225';x.dispatchEvent(new Event('change',{bubbles:true}));});
   await frame.select('#role','MT');
   await frame.click('#start');
   const cv=await frame.$(kind==='2d'?'#arena':'#arena3d');await cv.scrollIntoView();
   if(kind==='2d'){
    const key=goal[1]<5?'w':'s';await frame.focus('#arena');await p.keyboard.down(key);
    await frame.waitForFunction(y=>y<5?+document.documentElement.dataset.y<=y+.2:+document.documentElement.dataset.y>=y-.2,{},goal[1]);await p.keyboard.up(key);
   }else{
    if(kind==='3d'){await frame.focus('#arena3d');await p.keyboard.press('v');await frame.waitForFunction(()=>window.__FRU_3D__.snapshot().view.overhead);}
    const point=await frame.evaluate(([x,y])=>window.__FRU_3D__.project(x,y),goal),ib=await(await p.$('iframe')).boundingBox();
    await p.mouse.click(ib.x+point.x,ib.y+point.y);
    await frame.waitForFunction(g=>Math.hypot(...window.__FRU_3D__.snapshot().pos.MT.map((v,i)=>v-g[i]))<.15,{timeout:7000},goal);
   }
   await frame.waitForFunction(k=>(k==='2d'?+document.documentElement.dataset.elapsed:window.__FRU_3D__.snapshot().elapsed)>4.5,{timeout:25000},kind);
   const before=await snap(frame,kind);
   await frame.waitForFunction(k=>(k==='2d'?+document.documentElement.dataset.step:window.__FRU_3D__.snapshot().index)===1,{timeout:18000},kind);
   const after=await snap(frame,kind);
   const log=await frame.$eval('#log',el=>el.textContent);
   const r=Math.hypot(...before.pos.MT),landing=Math.hypot(...after.pos.MT);
   console.log(JSON.stringify({lang:lang||'TC',kind,goal,before:before.pos.MT,after:after.pos.MT,r,landing,log}));
   assert.deepEqual(err,[]);
   if(goal[1]===0)assert.ok(r<.01,'exact center case must actually hit near-zero guard');
   if(goal[1]===1)assert.ok(r>.5&&r<1.5,'near-center case must remain away from singularity');
   if(goal[1]===12)assert.ok(r>11&&r<13,'edge case must actually exceed 10y');
   if(r<.01){assert.match(log,process.env.BASELINE?(lang?/knocks out of arena/iu:/寒波擊退會出界/):(lang?/cannot reliably determine knockback direction/iu:/無法可靠判定擊退方向/));assert.ok(landing<20);if(!process.env.BASELINE)assert.doesNotMatch(log,lang?/knocks out of arena/iu:/寒波擊退會出界/);}
   else if(r>10){assert.match(log,lang?/knocks out of arena/iu:/寒波擊退會出界/);}
   else {assert.doesNotMatch(log,lang?/knocks out of arena|cannot reliably determine/iu:/寒波擊退會出界|無法可靠判定/);}
  }finally{await p.close();}
 }
}finally{await browser.close();server.close();}

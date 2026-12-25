import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {getPhases} from '../../src/content/raids/fru/realtime/phases.mjs';
const root=resolve('dist'), mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const file=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+'/'))throw Error();res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
const nap=ms=>new Promise(r=>setTimeout(r,ms));
async function walk(page,goal,index,role){
 const down=new Set();
 try{
  for(let tries=0;tries<200;tries++){
   const q=await page.evaluate(()=>window.__FRU_3D__.snapshot());
   const [x,y]=q.pos[role],dx=goal[0]-x,dy=goal[1]-y;
   assert.equal(q.index,index,`stage advanced before reaching role waypoint ${role} ${JSON.stringify([x,y,goal,q.t])}`);
   if(Math.hypot(dx,dy)<.95)return q.pos[role];
   const next=new Set([Math.abs(dx)>.6?(dx>0?'d':'a'):null,Math.abs(dy)>.6?(dy>0?'s':'w'):null].filter(Boolean));
   for(const k of down)if(!next.has(k)){await page.keyboard.up(k);down.delete(k);}
   for(const k of next)if(!down.has(k)){await page.keyboard.down(k);down.add(k);}
   await nap(55);
  }
  throw Error('movement timeout');
 }finally{for(const k of down)await page.keyboard.up(k);}
}
async function run(locale,seed,native,role){
 const phase=getPhases(seed).find(p=>p.id==='p4'),[bait,dodge]=phase.steps,side=Math.sign(bait.props[1].y);
 const page=await browser.newPage();await page.setViewport({width:1200,height:850});
 try{
  const errs=[];page.on('pageerror',e=>errs.push(e.message));
  await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith(base)?r.continue():r.abort());
  if(!native)await page.evaluateOnNewDocument(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return /^webgl/.test(type)?null:old.call(this,type,...args);};});
  await page.goto(base+locale+'/workshop/fru-p4-3d/index.html?audit=1&seed='+seed+'&role='+role,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__FRU_3D__?.snapshot()?.view?.visibleProps.length===2,{timeout:60000});
  await page.select('#role',role);await page.select('#mode','challenge');
  let q=await page.evaluate(()=>window.__FRU_3D__.snapshot());
  assert.equal(q.view.webgl,native);assert.equal(q.view.overhead,!native);
  assert.deepEqual(q.view.visibleProps.map(p=>[p.x,p.y]),[[0,-18.5],[0,side*10]]);
  await page.click('#start');await page.waitForFunction(()=>window.__FRU_3D__.snapshot().state==='running');await page.focus('#arena3d');
  const first=await walk(page,bait.targets[role],0,role);
  await page.waitForFunction(()=>window.__FRU_3D__.snapshot().index===1,{timeout:120000});
  const record=await page.evaluate(()=>window.__FRU_3D__.snapshot().mem.p4Rhai);
  assert(Math.hypot(record[role][0]-bait.targets[role][0],record[role][1]-bait.targets[role][1])<1.3);
  const second=await walk(page,dodge.targets[role],1,role);
  await page.waitForFunction(()=>window.__FRU_3D__.snapshot().index===2,{timeout:120000});
  q=await page.evaluate(()=>window.__FRU_3D__.snapshot());assert.equal(q.fails,0,JSON.stringify({seed,role,last:q.last}));
  assert.deepEqual(errs,[]);console.log(JSON.stringify({locale:locale||'TC',seed,side,role,render:native?'native non-overhead WebGL':'forced 2D fallback',first,second,elapsed:q.elapsed,openingFailures:q.fails}));
 }finally{await page.close();}
}
try{
 for(const locale of ['','/en'])for(const native of [true,false])for(const [seed,role] of [[1,'MT'],[2,'D4'],[5,'MT'],[6,'ST']])await run(locale,seed,native,role);
}finally{await browser.close();server.close();}

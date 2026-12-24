import puppeteer from 'puppeteer-core';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,relative,extname} from 'node:path';
import assert from 'node:assert/strict';
import {getPhases} from '../../src/content/raids/top/realtime/phases.mjs';

const root=resolve(process.env.P6_ROOT||'src/content/raids/top/realtime'),en=process.env.P6_LANG==='en';
const server=createServer(async(req,res)=>{
 try{
  const file=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(relative(root,file).startsWith('..'))throw Error('invalid path');
  res.setHeader('Content-Type',({'.html':'text/html','.mjs':'text/javascript','.css':'text/css'})[extname(file)]||'text/plain');
  res.end(await readFile(file));
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-gpu']});
 // Seed1 inner-first, seed2 outer-first. Each run drives the actual player
 // through real movement input, not targets injected into the game state.
 for(const [seed,wrong] of [[1,false],[1,true],[2,false],[2,true]]){
  const p=getPhases(seed).find(p=>p.id==='p6'),from=p.checkpoints[1].index,s=p.steps.slice(from,p.checkpoints[2].index);
  const targets=Object.fromEntries(s.map((step,i)=>[i+from,step.targets.D1]));
  if(wrong&&seed===1)targets[from+4]=targets[from+5];
  if(wrong&&seed===2)targets[from+3]=targets[from+2];
  const page=await browser.newPage();await page.setViewport({width:1280,height:850});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.evaluateOnNewDocument(()=>{
   const raf=requestAnimationFrame.bind(window),start=performance.now();
   window.requestAnimationFrame=cb=>raf(t=>cb(start+(t-start)*2));
   // Record only actual game canvas fills, not an exposed data model.
   const native=CanvasRenderingContext2D.prototype.fillRect;
   CanvasRenderingContext2D.prototype.fillRect=function(...args){
    if(this.canvas.id==='arena'&&/255,\s*203,\s*118/.test(this.fillStyle)){
     window.goldDraws=(window.goldDraws||0)+1;
    }
    return native.apply(this,args);
   };
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/index.html?phase=p6&seed='+seed+'&role=D1');
  await page.select('#checkpoint',String(from));await page.click('#overlayStart');
  await page.evaluate(targets=>{
   const active=new Set(),send=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}));
   setInterval(()=>{
    const d=document.documentElement.dataset,t=targets[d.step];if(!t)return;
    const [dx,dy]=[t[0]-Number(d.x),t[1]-Number(d.y)],want=new Set();
    if(Math.abs(dx)>.4)want.add(dx>0?'KeyD':'KeyA');
    if(Math.abs(dy)>.4)want.add(dy>0?'KeyS':'KeyW');
    for(const code of active)if(!want.has(code)){send('keyup',code);active.delete(code);}
    for(const code of want)if(!active.has(code)){send('keydown',code);active.add(code);}
   },10);
  },targets);
  await page.waitForFunction(i=>+document.documentElement.dataset.step===i&&+document.documentElement.dataset.elapsed>8,{timeout:30000},from+2);
  assert.equal(await page.evaluate(()=>window.goldDraws||0),0,'opposite warning exposed too early');
  await page.waitForFunction(()=>window.goldDraws>0,{timeout:30000});
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.step),String(from+2),'warning should be before first hit');
  await page.waitForFunction(i=>+document.documentElement.dataset.step===i&&+document.documentElement.dataset.elapsed>12.2,{timeout:30000},from+2);
  assert.equal(await page.$eval('#hints',e=>e.checked),false,'second telegraph cannot require hints');
  await page.waitForFunction(i=>+document.documentElement.dataset.step>=i,{timeout:30000},from+3);
  assert(Number(await page.evaluate(()=>document.documentElement.dataset.elapsed))>=14-.05,'first hit only after full cast plus delay');
  const draws=await page.evaluate(()=>window.goldDraws);
  await page.waitForFunction(i=>+document.documentElement.dataset.step>=i,{timeout:30000},from+5);
  assert.equal(await page.evaluate(()=>window.goldDraws),draws,'preview must expire after first hit');
  const log=await page.$eval('#log',e=>e.textContent);
  if(wrong){
   const name=(en?'Cosmo Arrow ':'宇宙天箭 ')+(seed===1?3:2);
   assert(log.includes(name),log);
   assert(log.includes(en?'(You)':'（你）'),log);
  }else assert(!log.includes(en?'Cosmo Arrow':'宇宙天箭'),log);
  assert.deepEqual(errors,[]);await page.close();
  console.log(en?'EN':'TC',seed,wrong?'intentional failure':'safe movement','PASS',log);
 }
}finally{if(browser)await browser.close();server.close();}

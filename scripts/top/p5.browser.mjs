import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,relative,sep,extname} from 'node:path';
import p5 from '../../src/content/raids/top/realtime/p5.mjs';
import {rng} from '../../src/content/raids/top/realtime/rules.mjs';
const root=resolve('src/content/raids/top/realtime');
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html');if(relative(root,p).startsWith('..'+sep))throw Error('bad path');res.setHeader('Content-Type',mime[extname(p)]||'application/octet-stream');res.end(await readFile(p));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-gpu']});
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.evaluateOnNewDocument(()=>{
  let tm=performance.now();
  // Accelerate elapsed time without changing the simulator's fixed 120Hz tick.
  window.requestAnimationFrame=fn=>setTimeout(()=>{tm+=50;fn(tm)},0);
  const orig=CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText=function(txt,...args){
   const s=document.querySelector('#mechanic')?.textContent;
   if(s){window.labels??={};(window.labels[s]??=new Set()).add(String(txt));}
   if(s&&txt==='擴散砲口'){window.ringLabels??={};(window.ringLabels[s]??=new Set()).add(args.slice(0,2).map(x=>Math.round(x*100)/100).join(','));}
   return orig.call(this,txt,...args);
  };
  const oldRect=CanvasRenderingContext2D.prototype.fillRect;
  CanvasRenderingContext2D.prototype.fillRect=function(x,y,w,h){const step=document.querySelector('#mechanic')?.textContent;if(step?.includes('旋轉超能脈衝')&&w===50&&h===8){const t=this.getTransform();window.laserShapes??={};(window.laserShapes[step]??=new Set()).add([t.a,t.b,t.e,t.f].map(v=>v.toFixed(3)).join(','));}return oldRect.call(this,x,y,w,h);};
 });
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html?phase=p5&seed=38',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.documentElement.dataset.phase==='p5');
 assert.equal(await page.$eval('#hints',e=>e.checked),false);
 const cps=await page.$$eval('#checkpoint option',xs=>xs.map(x=>x.value));
 async function examine(cp,predicate,label){
  await page.select('#checkpoint',cp);await page.click('#overlayStart');
  await page.waitForFunction(predicate,{timeout:45000});
  const labels=await page.evaluate(()=>Object.fromEntries(Object.entries(window.labels??{}).map(([k,v])=>[k,[...v]])));
  assert.equal(await page.$eval('#hints',e=>e.checked),false);console.log(label,'rendered on canvas with hints OFF');
  return labels;
 }
 await examine(cps[0],()=>Object.entries(window.labels??{}).some(([n,v])=>n.includes('甲蟲側掃')&&[...v].includes('甲蟲砲口'))&&Object.entries(window.labels??{}).some(([n,v])=>n.includes('雙探測式')&&[...v].includes('Final 小電視發光側'))&&Object.values(window.laserShapes??{}).some(v=>v.size>=6),'Delta physical directional cues');
 await examine(cps[1],()=>Object.entries(window.labels??{}).some(([n,v])=>n.includes('背環雷射')&&[...v].some(x=>x==='背環 ↻'||x==='背環 ↺')),'Sigma rotation marker');
 await examine(cps[2],()=>Object.entries(window.labels??{}).some(([n,v])=>n.includes('第一組 M/F')&&[...v].some(x=>x.startsWith('1 Ω-M'))&&[...v].some(x=>x.startsWith('2 Ω-M')))&&Object.entries(window.labels??{}).some(([n,v])=>n.includes('三傳標記')&&[...v].includes('發光側')),'Omega both clone sets and monitor side');
 // Identical clone combination, distinct attack axes: inspect real rendered label coordinates.
 const seen=new Map();let variants;
 for(let i=0;i<128&&!variants;i++){
   const [_,s1,s2]=p5(rng(String(i)+':p5'))[0].sections[2];
   const signature=s1.props.map(p=>[p.label,p.x.toFixed(3),p.y.toFixed(3)]).join('|');
   const cue=s1.propsAt({},s1,2).filter(p=>p.label==='擴散砲口').map(p=>[Math.round(p.x*100)/100,Math.round(p.y*100)/100].join(',')).sort().join(';');
   const prev=seen.get(signature);if(prev&&prev.cue!==cue)variants=[prev,{seed:i,cue}];else seen.set(signature,{seed:i,cue});
 }
 assert.ok(variants);
 const actual=[];
 for(const variant of variants){
   await page.goto('http://127.0.0.1:'+server.address().port+'/index.html?phase=p5&seed='+variant.seed,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.documentElement.dataset.phase==='p5');
   const choices=await page.$$eval('#checkpoint option',xs=>xs.map(x=>x.value));
   await page.select('#checkpoint',choices[2]);await page.click('#overlayStart');
   await page.waitForFunction(()=>Object.entries(window.ringLabels??{}).some(([n,v])=>n.includes('第一組 M/F')&&v.size===2)&&Object.entries(window.ringLabels??{}).some(([n,v])=>n.includes('第二組 M/F')&&v.size===2),{timeout:45000});
   const ring=await page.evaluate(()=>Object.fromEntries(Object.entries(window.ringLabels).map(([k,v])=>[k,[...v].sort().join(';')])));
   const p=Object.entries(ring).find(([n])=>n.includes('第一組 M/F'))[1];assert.equal(p,variant.cue);actual.push(p);assert.equal(await page.$eval('#hints',e=>e.checked),false);
 }
 assert.notEqual(actual[0],actual[1]);console.log('Identical Omega clone pair: two distinct actual ring axes rendered with hints OFF',variants);
 assert.deepEqual(errors,[]);
}finally{if(browser)await browser.close();server.close();}

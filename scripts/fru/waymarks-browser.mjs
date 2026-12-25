import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=resolve('dist'), mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{const file=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+'/'))throw Error();res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const exact={A:[0,-10],B:[10,0],C:[0,10],D:[-10,0],1:[7.071,-7.071],2:[7.071,7.071],3:[-7.071,7.071],4:[-7.071,-7.071]};
try{
 for(const locale of ['','/en'])for(const phase of ['p1','p2','p25','p3','p4','p5'])for(const native of [true,false]){
  const page=await browser.newPage();
  await page.setViewport({width:1200,height:850});let errs=[];page.on('pageerror',e=>errs.push(e.message));
  await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith(base)?r.continue():r.abort());
  await page.evaluateOnNewDocument(()=>{
   // Read actual drawing arguments without changing paint or simulation.
   window.__waymarkPaint={};
   const p=CanvasRenderingContext2D.prototype,original=p.fillText;
   p.fillText=function(label,x,y,...rest){
    if(/^[ABCD1234]$/.test(label))window.__waymarkPaint[label]=[x,y];
    return original.call(this,label,x,y,...rest);
   };
  });
  const path=native?'/workshop/fru-'+phase+'-3d/index.html':'/sims/fru/index.html';
  await page.goto(base+locale+path+'?audit=1&seed=17&phase='+phase+'&role=D4',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>Object.keys(window.__waymarkPaint).length===8);
  const painted=await page.evaluate(()=>window.__waymarkPaint);
  assert.deepEqual(painted,exact,locale+phase+native);
  if(native){
   assert.equal(await page.evaluate(()=>window.__FRU_3D__.snapshot().view.webgl),true);
   await page.select('#role','D4');
   await page.select('#mode','teach');
   await page.click(native?'#start':'#overlayStart');
   await page.waitForFunction(()=>!document.querySelector('#lessonCard').hidden);
   assert.equal(await page.evaluate(()=>window.__FRU_3D__.snapshot().paused),true);
   await page.select('#mode','challenge');
  }
  await page.click(native?'#start':'#overlayStart');
  await page.waitForFunction(()=>document.documentElement.dataset.running==='true');
  const start=await page.evaluate(()=>({x:+document.documentElement.dataset.x,y:+document.documentElement.dataset.y}));
  await page.focus(native?'#arena3d':'#arena');await page.keyboard.down('d');
  await page.waitForFunction(s=>Math.hypot(+document.documentElement.dataset.x-s.x,+document.documentElement.dataset.y-s.y)>.2,{timeout:15000},start);
  await page.keyboard.up('d');
  assert.deepEqual(errs,[]);
  console.log(locale||'TC',phase,native?'WebGL teaching auto-pause then challenge input':'2D challenge input','PASS exact marker coordinates + real key motion');
  await page.close();
 }
}finally{await browser.close();server.close();}

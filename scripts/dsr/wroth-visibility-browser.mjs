import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,relative,sep} from 'node:path';

const root=resolve('dist'), mount='/ff14-raid-hub/';
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 try{
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(!path.startsWith(mount))throw Error('not mounted');
  const tail=path.slice(mount.length);
  const file=resolve(root,tail.endsWith('/')||!tail?tail+'index.html':tail);
  if(relative(root,file).startsWith('..'+sep))throw Error('bad path');
  res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+mount;
let browser;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
try{
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']});
 const page=await browser.newPage();await page.setViewport({width:1440,height:1000});
 // Observe already-rendered labels (the normal canvas calls are unchanged).
 // Both waymarks and eye labels are numeric, but only eye props use this color.
 await page.evaluateOnNewDocument(()=>{
  const ctx=CanvasRenderingContext2D.prototype,origTransform=ctx.setTransform,origText=ctx.fillText;
  let frame=[];
  window.__renderedWrothEyes=frame;
  ctx.setTransform=function(...args){
   if(this.canvas.id==='arena'&&args.join(',')==='1,0,0,1,0,0'){frame=[];window.__renderedWrothEyes=frame;}
   return origTransform.apply(this,args);
  };
  ctx.fillText=function(label,...args){
   if(this.canvas.id==='arena'&&this.fillStyle==='#10333b'&&/^[123]$/.test(String(label)))frame.push(String(label));
   return origText.call(this,label,...args);
  };
 });
 for(const locale of ['','en/'])for(const variant of ['elemental','tw-pf']){
  const pageErrors=[];const handler=e=>pageErrors.push(e.message);page.on('pageerror',handler);
  await page.goto(base+locale+'?visibilityCase='+variant+'#/raid/dsr/p6/sim',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>[...document.querySelectorAll('iframe')].some(f=>f.src.includes('/sims/dsr/index.html')));
  const f=page.frames().find(f=>f.url().includes('/sims/dsr/index.html'));
  assert(f,'portal iframe not found');await f.waitForSelector('#phase option');
  await f.select('#role','D3');await f.select('#variant',variant);
  await f.$eval('#seed',e=>{e.value='719023';e.dispatchEvent(new Event('change'));});
  await f.select('#checkpoint','5');
  assert.deepEqual(await f.evaluate(()=>[document.querySelector('#hints').checked,document.querySelector('#mentor2d-mode').value]),[false,'challenge']);
  await f.waitForFunction(()=>window.__renderedWrothEyes?.length===3);
  await f.click('#overlayStart');
  await f.waitForFunction(()=>+document.documentElement.dataset.elapsed>.25&&+document.documentElement.dataset.elapsed<1.5&&window.__renderedWrothEyes?.length===3);
  const x=await f.evaluate(()=>+document.documentElement.dataset.x);await page.keyboard.down('d');await delay(300);await page.keyboard.up('d');
  await f.waitForFunction(x=>+document.documentElement.dataset.x>x+.5,{},x);
  for(const [min,max,count] of [[2.15,4.5,6],[5.15,6.8,9]])await f.waitForFunction((a,b,c)=>+document.documentElement.dataset.elapsed>=a&&+document.documentElement.dataset.elapsed<b&&window.__renderedWrothEyes?.length===c,{},min,max,count);
  if(process.env.SCREENSHOT_DIR)await page.screenshot({path:process.env.SCREENSHOT_DIR+'/'+(locale?'en':'tc')+'-'+variant+'-challenge.png'});
  await f.click('#pause');await f.select('#mentor2d-mode','teach');await f.click('#overlayStart');
  await f.waitForFunction(()=>document.documentElement.dataset.elapsed==='0.000'&&document.documentElement.dataset.running==='false'&&!document.getElementById('mentor2d-card').hidden&&window.__renderedWrothEyes?.length===3);
  const before=await f.evaluate(()=>({...document.documentElement.dataset}));
  await page.keyboard.down('w');await delay(350);await page.keyboard.up('w');
  assert.deepEqual(await f.evaluate(()=>({...document.documentElement.dataset})),before);
  assert.equal(await f.evaluate(()=>window.__renderedWrothEyes.length),3);
  if(process.env.SCREENSHOT_DIR)await page.screenshot({path:process.env.SCREENSHOT_DIR+'/'+(locale?'en':'tc')+'-'+variant+'-teach.png'});
  await f.click('#mentor2d-card button');
  await f.waitForFunction(()=>document.documentElement.dataset.running==='true');
  await page.keyboard.down('w');await delay(250);await page.keyboard.up('w');
  await f.waitForFunction(y=>+document.documentElement.dataset.y<Number(y)-.5,{},before.y);
  assert.deepEqual(pageErrors,[]);page.off('pageerror',handler);
  console.log(locale||'TC',variant,'PASS: default challenge 3→6→9 eyes, actual keyboard movement; teaching paused 3 eyes, blocked movement/time, resume restored movement.');
 }
}finally{if(browser)await browser.close();server.close();}

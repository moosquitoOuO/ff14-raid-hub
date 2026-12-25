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
 await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith(base)?r.continue():r.abort());
 for(const locale of ['','en/'])for(const phase of ['p6','p7']){
  await page.goto(base+locale+'?audit=1#/raid/dsr/'+phase+'/sim',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>[...document.querySelectorAll('iframe')].some(f=>f.src.includes('/sims/dsr/index.html')));
  const f=page.frames().find(f=>f.url().includes('/sims/dsr/index.html'));
  await f.waitForSelector('#checkpoint option');
  await f.waitForFunction(()=>document.documentElement.dataset.variant==='tw-pf');
  assert.equal(await f.$eval('#variant',e=>e.value),'tw-pf');
  assert.equal(await f.$eval('#variant',e=>e.options.length),2);
  const brief=await f.$eval('#brief',e=>e.textContent);
  assert(locale?phase==='p6'?/fixed/i.test(brief):/332.*116.*116/.test(brief):phase==='p6'?brief.includes('冰火二固定'):/332.*116.*116/.test(brief),brief);
  await f.select('#variant','elemental');await f.waitForFunction(()=>document.documentElement.dataset.variant==='elemental');
  assert.equal(await f.$eval('#variant',e=>e.value),'elemental');
  await f.select('#variant','tw-pf');await f.waitForFunction(()=>document.documentElement.dataset.variant==='tw-pf');
  console.log(locale||'TC',phase,'default TW, original selectable, back to TW PASS',brief);
 }
}finally{if(browser)await browser.close();server.close();}

// Run after sync-content with the shared realtime trainer available.
// BASE_URL defaults to a local static HTTP server serving public/.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const base=process.env.BASE_URL??'http://127.0.0.1:8852', executablePath=process.env.CHROME_PATH??'/tmp/chromium';
const browser=await puppeteer.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];const page=await browser.newPage();await page.setViewport({width:1280,height:900});page.setDefaultTimeout(120000);page.setDefaultNavigationTimeout(120000);page.on('pageerror',e=>errors.push(e.message));
try{
 for(let i=1;i<=5;i++){
  await page.goto(base+'/workshop/ucob-p'+i+'-3d/index.html?seed=42&role=H3',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__REALTIME_3D__?.snapshot());
  await page.click('#start');
  await page.waitForFunction(()=>window.__REALTIME_3D__.snapshot().elapsed>.1);
  const a=await page.evaluate(()=>window.__REALTIME_3D__.snapshot());
  assert.equal(a.view.webgl,true);
  await page.focus('#arena3d');await page.keyboard.down('w');
  await page.waitForFunction(p=>{const s=window.__REALTIME_3D__.snapshot();return Math.hypot(s.pos.H3[0]-p[0],s.pos.H3[1]-p[1])>.2;}, {},a.pos.H3);
  await page.keyboard.up('w');const b=await page.evaluate(()=>window.__REALTIME_3D__.snapshot());
  console.log('3D',i,b.view.webgl,b.elapsed,Math.hypot(...b.pos.H3.map((x,j)=>x-a.pos.H3[j])));
 }
 for(let i=1;i<=5;i++){
  await page.goto(base+'/sims/ucob/index.html?phase=p'+i+'&seed=42',{waitUntil:'domcontentloaded'});await page.waitForSelector('#role option');
  await page.select('#role','H3');await page.click('#start');await page.focus('#arena');
  await page.waitForFunction(()=>document.documentElement.dataset.running==='true');
  const a=await page.evaluate(()=>[+document.documentElement.dataset.x,+document.documentElement.dataset.y]);
  await page.keyboard.down('w');await page.waitForFunction(p=>Math.hypot(+document.documentElement.dataset.x-p[0],+document.documentElement.dataset.y-p[1])>.2,{},a);await page.keyboard.up('w');
  const b=await page.evaluate(()=>[+document.documentElement.dataset.x,+document.documentElement.dataset.y]);console.log('2D',i,Math.hypot(b[0]-a[0],b[1]-a[1]),await page.$eval('#role',e=>e.value));
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}

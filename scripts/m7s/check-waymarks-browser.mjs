import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {waymarks} from '../../src/content/raids/m5s/realtime/waymarks.mjs';
const base=process.env.MMW_BASE||'http://127.0.0.1:4390/';
const locale=process.env.MMW_LOCALE||'';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 const page=await browser.newPage();await page.setViewport({width:1200,height:930});
 await page.evaluateOnNewDocument(()=>{
  navigator.sendBeacon=()=>false;
  const native=CanvasRenderingContext2D.prototype.fillText;
  window.__marks={};
  CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...args){
   if(this.font.includes('1.12px')){const a=this.getTransform();window.__marks[text]=[a.a*x+a.c*y+a.e,a.b*x+a.d*y+a.f,a.a,a.d];}
   return native.call(this,text,x,y,...args);
  };
 });
 page.on('pageerror',e=>console.error('pageerror',e));
 const phases={m5s:3,m6s:5,m7s:3,m8s:7};
 const pos=async()=>page.evaluate(()=>{const d=document.documentElement.dataset;return {x:+d.x,y:+d.y,step:+d.step,elapsed:+d.elapsed,running:d.running};});
 for(const [raid,count] of Object.entries(phases))for(let i=1;i<=count;i++){
  if(process.env.MMW_ONLY&&raid!==process.env.MMW_ONLY)continue;
  const phase='p'+i,role=['MT','ST','H1','H2','D1','D2','D3','D4'][((i-1)+Number(raid[1]))%8];
  await page.goto(base+locale+`sims/${raid}/index.html?audit=1&seed=1224&role=${role}&phase=${phase}`);
  await page.waitForFunction(p=>document.documentElement.dataset.phase===p,{},phase);await sleep(80);
  const markers=await page.evaluate(()=>window.__marks);
  const expected=waymarks(raid,phase);assert.deepEqual(Object.keys(markers).sort(),expected.map(x=>x[0]).sort());
  const k=raid==='m7s'&&phase==='p2'?512/50:raid==='m8s'?440/40:512/40;
  for(const [name,x,y] of expected){const a=markers[name];assert.ok(Math.abs(a[0]-(300+x*k))<.01,`${raid}/${phase}/${name} x ${a}`);assert.ok(Math.abs(a[1]-(300+y*k))<.01);assert.ok(a[2]>0&&a[3]>0,'upright mark text');}
  const before=await pos();await page.click('#start');await page.waitForFunction(()=>document.documentElement.dataset.running==='true');
  await page.keyboard.down('d');await sleep(350);await page.keyboard.up('d');await sleep(100);const after=await pos();
  assert.ok(after.x>before.x+.1||Math.abs(after.x-before.x)<.1); // potential island edge collision is legitimate
  if(raid==='m7s'&&phase==='p2')assert.ok(after.x>before.x+.1,'visible right key reflects canonical X correctly');
  await page.select('#mentor2d-mode','teach');await page.click('#start');await page.waitForFunction(()=>!document.querySelector('#mentor2d-card').hidden);
  const lesson=await page.$eval('#mentor2d-copy',e=>e.textContent);assert.ok(lesson.length>10);
  await page.waitForFunction(()=>document.querySelector('#mentor2d-card').dataset.lessonReady==='true');
  const pages=[];for(let n=0;n<12;n++){const a=await page.$eval('#mentor2d-card',e=>({kind:e.dataset.lessonKind,next:!e.querySelector('.lina-lesson-next').hidden&&!e.querySelector('.lina-lesson-nav').hidden}));pages.push(a.kind||'fallback');if(!a.next)break;await page.click('.lina-lesson-next');}
  const tb=await pos();await page.click('#mentor2d-continue');await page.keyboard.down('a');await sleep(300);await page.keyboard.up('a');await sleep(100);const ta=await pos();
  if(raid==='m7s'&&phase==='p2')assert.ok(ta.x<tb.x-.1,'teaching movement left stays physically aligned');
  if(raid==='m7s'&&phase==='p2')await (await page.$('#arena')).screenshot({path:process.env.MMW_SCREENSHOT||'.tmp/m7p2-markers.png'});
  console.log(JSON.stringify({locale:locale||'TC',raid,phase,role,seed:1224,result:'partial challenge and teaching; no full clear',markers:Object.keys(markers),pages,before,after,tb,ta,lesson:lesson.slice(0,100)}));
 }
}finally{await browser.close();}

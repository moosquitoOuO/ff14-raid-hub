import {reachLessonAction} from '../workshop/lesson-action-helper.mjs';
import {existsSync,statSync,createReadStream} from 'node:fs';
import {createServer} from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const CHROME=process.env.CHROME_PATH||'/usr/bin/chromium';
const dist=path.resolve('dist'),base='/ff14-raid-hub/';
const server=createServer((req,res)=>{
 const p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 if(!p.startsWith(base)){res.writeHead(404);return res.end();}
 let f=path.resolve(dist,p.slice(base.length));
 if(!f.startsWith(dist+'/')&&f!==dist){res.writeHead(403);return res.end();}
 if(existsSync(f)&&statSync(f).isDirectory())f=path.join(f,'index.html');
 if(!existsSync(f)){res.writeHead(404);return res.end();}
 res.writeHead(200,{'Content-Type':({'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml'})[path.extname(f)]||'application/octet-stream'});createReadStream(f).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port+base;
const browser=await puppeteer.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const count={m5s:3,m6s:5,m7s:3,m8s:7},jobs=Object.entries(count).flatMap(([raid,n])=>Array.from({length:n},(_,i)=>({raid,i}))).flatMap(o=>['','en/'].map(lang=>({...o,lang})));
const failures=[];let idx=0,passed=0;
try{
 await Promise.all(Array.from({length:2},async()=>{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  while(idx<jobs.length){
   const {raid,i,lang}=jobs[idx++],role=['MT','ST','H1','H2','D1','D2','D3','D4'][i%8],label=lang+raid+'/p'+(i+1);
   try{
    errors.length=0;await page.setViewport({width:process.env.SAVAGE_VIEWPORT?+process.env.SAVAGE_VIEWPORT:i%3===1?390:i%3===2?320:1280,height:900});
    await page.goto(origin+lang+'#/raid/'+raid+'/p'+(i+1)+'/sim',{waitUntil:'domcontentloaded'});
    const iframe=await page.waitForSelector('iframe');const frame=await iframe.contentFrame();
    await frame.waitForSelector('#mentor2d-mode',{timeout:15000});
    await frame.select('#role',role);await frame.$eval('#seed',e=>{e.value='82117';e.dispatchEvent(new Event('change'));});
    assert.equal(await frame.$eval('#mentor2d-mode',e=>e.value),'challenge');
    assert.ok(await frame.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Challenge viewport overflows');
    await frame.$eval('#start',e=>e.click());
    await wait(250);assert.ok(await frame.$eval('#mentor2d-card',e=>e.hidden));
    await frame.select('#mentor2d-mode','teach');await frame.$eval('#start',e=>e.click());
    await frame.waitForSelector('#mentor2d-card:not([hidden])',{timeout:5000});await reachLessonAction(frame,'#mentor2d-card');await wait(150);
    const read=()=>frame.evaluate(()=>({elapsed:document.documentElement.dataset.elapsed,step:document.documentElement.dataset.step,x:document.documentElement.dataset.x,y:document.documentElement.dataset.y}));
    const before=await read();await wait(250);assert.deepEqual(await read(),before,'pause freezes game');
    const overlay=await frame.evaluate(()=>{const c=document.querySelector('#mentor2d-card'),a=document.querySelector('#arena'),r=c.getBoundingClientRect(),ar=a.getBoundingClientRect(),b=document.querySelector('#mentor2d-continue').getBoundingClientRect();return {cover:[r.width-ar.width,r.height-ar.height,r.x-ar.x,r.y-ar.y],text:c.textContent,button:b.height,visible:b.top<r.bottom&&b.bottom<=r.bottom+1,scroll:c.scrollHeight-c.clientHeight};});
    assert.ok(await frame.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Teaching viewport overflows');
    assert.ok(overlay.cover.every(x=>Math.abs(x)<3),'overlay bounds '+JSON.stringify(overlay.cover));
    assert.ok(overlay.button>=24&&overlay.visible,'button visible '+JSON.stringify(overlay));
    if(lang){const han=overlay.text.match(/\p{Script=Han}+/gu)||[];assert.ok(han.every(h=>h==='霜璃娜'),'English-only overlay: '+han.join('|'));}
    await frame.click('#mentor2d-continue');await wait(350);
    assert.ok(+(await read()).elapsed>+before.elapsed,'time resumes');
    assert.ok(!errors.length,errors.join(';'));passed++;console.log('PASS',label,role,'cover',overlay.cover,'scroll',overlay.scroll);
   }catch(e){failures.push([label,e.message]);console.error('FAIL',label,e.message,errors);}
  }
  await page.close();
 }));
 console.log({passed,total:jobs.length,failures});assert.equal(failures.length,0);
}finally{await browser.close();server.close();}

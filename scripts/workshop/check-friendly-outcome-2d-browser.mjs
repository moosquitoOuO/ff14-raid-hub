import {reachLessonAction} from './lesson-action-helper.mjs';
// Native M5S first tank resolution: idle in the correct initial MT sector.
// Confirm actual mechanism success, result portrait and challenge suppression.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const root=path.resolve('dist');
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const server=http.createServer((req,res)=>{let rel=new URL(req.url,'http://localhost').pathname.replace(/^\/ff14-raid-hub(?=\/)/,'');if(rel.endsWith('/'))rel+='index.html';const f=path.resolve(root,'.'+rel);if(!f.startsWith(root+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'}).end(fs.readFileSync(f));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+'/ff14-raid-hub/';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const locale of ['','en/']){
  const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewport({width:1440,height:900});
  await page.goto(base+locale+'#/raid/m5s/p1/sim');
  const f=await(await page.waitForSelector('iframe.sim-frame')).contentFrame();await f.waitForSelector('#mentor2d-mode');await f.select('#role','MT');await f.select('#mentor2d-mode','teach');await f.click('#start');
  await f.waitForSelector('#mentor2d-card:not([hidden])',{visible:true});await reachLessonAction(f,'#mentor2d-card');
  await f.click('#mentor2d-continue');
  const visibleOutcome=()=>f.waitForFunction(()=>{const n=document.querySelector('.mentor-2d-result');return n&&!n.hidden&&n.querySelector('img')?.complete&&n.querySelector('img').naturalWidth>0},{timeout:25000});
  await visibleOutcome();
  const first=await f.$eval('.mentor-2d-result',n=>({outcome:n.dataset.outcome,src:n.querySelector('img').src,caption:n.querySelector('.lina-outcome-caption').textContent}));
  assert.equal(first.outcome,'pass');assert.match(first.src,/lina-encourage\.webp$/);assert.ok(first.caption.length>4);
  const actual=await f.$eval('#result',n=>n.textContent);assert.ok(actual.length>3);assert.match(actual,locale?/pass/i:/通過/);
  await f.select('#mentor2d-mode','challenge');
  assert.ok(await f.evaluate(()=>[...document.querySelectorAll('.mentor-2d-result')].every(n=>n.hidden||!n.getBoundingClientRect().height)));
  assert.deepEqual(errors,[]);console.log('PASS',locale||'tc',first,actual);await page.close();
 }
}finally{await browser.close();server.close();}

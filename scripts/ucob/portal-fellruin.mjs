import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH??'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const base=process.env.BASE_URL??'http://127.0.0.1:8859/',page=await browser.newPage(),errors=[];
page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));await page.setViewport({width:1280,height:900});
try{
 await page.goto(base+'#/raid/ucob/p3/guide');await page.waitForFunction(()=>Array.from(document.images).some(i=>i.src.includes('quickmarch.svg')&&i.complete&&i.naturalWidth>0));
 await page.evaluate(()=>Array.from(document.images).find(i=>i.src.includes('fellruin.svg'))?.scrollIntoView());await page.waitForFunction(()=>Array.from(document.images).some(i=>i.src.includes('fellruin.svg')&&i.complete&&i.naturalWidth>0));
 console.log('P3 actual guide: Quickmarch and Fellruin images loaded');
 await page.goto(base+'#/raid/ucob/p3/sim');const iframe=await page.waitForSelector('iframe');let frame=await iframe.contentFrame();await frame.waitForSelector('#role option');
 const cp2=await frame.$eval('#checkpoint',e=>Array.from(e.options).find(o=>o.textContent.includes('災厄')).value);await frame.select('#checkpoint',cp2);await frame.select('#role','H2');await frame.click('#start');await frame.focus('#arena');await frame.waitForFunction(()=>document.documentElement.dataset.running==='true');
 let a=await frame.evaluate(()=>[+document.documentElement.dataset.x,+document.documentElement.dataset.y]);await page.keyboard.down('w');await frame.waitForFunction(p=>Math.hypot(+document.documentElement.dataset.x-p[0],+document.documentElement.dataset.y-p[1])>.2,{},a);await page.keyboard.up('w');
 console.log('P3 actual Fellruin 2D iframe: H2 movement from user keyboard');
 await page.goto(base+'#/workshop/ucob-p3-3d');const iframe3=await page.waitForSelector('iframe');frame=await iframe3.contentFrame();await frame.waitForFunction(()=>window.__REALTIME_3D__?.snapshot());const cp3=await frame.$eval('#checkpoint',e=>Array.from(e.options).find(o=>o.textContent.includes('災厄')).value);await frame.select('#checkpoint',cp3);await frame.click('#start');await frame.waitForFunction(()=>window.__REALTIME_3D__.snapshot().elapsed>.1);
 let s=await frame.evaluate(()=>window.__REALTIME_3D__.snapshot());assert.equal(s.view.webgl,true);await frame.focus('#arena3d');await page.keyboard.down('w');await frame.waitForFunction(p=>{const s=window.__REALTIME_3D__.snapshot();return Math.hypot(s.pos.MT[0]-p[0],s.pos.MT[1]-p[1])>.2},{},s.pos.MT);await page.keyboard.up('w');
 console.log('P3 actual Fellruin WebGL iframe: MT movement from user keyboard');assert.deepEqual(errors,[]);
}finally{await browser.close()}

import {reachLessonAction} from './lesson-action-helper.mjs';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const root=process.env.MENTOR_TEST_ROOT||'http://127.0.0.1:5873';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 for(const [raid,phases] of Object.entries({dsr:['p1','p2','p3','p4','p45','p5','p6','p7'],fru:['p1','p2','p25','p3','p4','p5'],top:['p1','p2','p3','p4','p5','p6']})){
  for(const phase of phases){
   const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.setViewport({width:1100,height:900});
   await page.goto(root+'/sims/'+raid+'/index.html?role=D3&seed=5&phase='+phase);
   await page.waitForSelector('#mentor2d-mode');
   assert.equal(await page.$eval('#mentor2d-mode',e=>e.value),'challenge');
   await page.select('#mentor2d-mode','teach');await page.click('#overlayStart');
   await page.waitForSelector('#mentor2d-card',{visible:true});await reachLessonAction(page,'#mentor2d-card');
   await page.waitForFunction(()=>document.documentElement.dataset.running==='false');
   const snapshot=()=>page.evaluate(()=>{const {x,y,elapsed,step}=document.documentElement.dataset;return {x,y,elapsed,step};});
   const before=await snapshot();await page.keyboard.down('KeyW');
   await new Promise(r=>setTimeout(r,170));await page.keyboard.up('KeyW');
   assert.deepEqual(await snapshot(),before);
   const size=await page.evaluate(()=>{const a=document.querySelector('#arena').getBoundingClientRect(),b=document.querySelector('#mentor2d-card').getBoundingClientRect(),c=document.querySelector('#mentor2d-continue').getBoundingClientRect();return {diff:Math.max(...['left','top','width','height'].map(k=>Math.abs(a[k]-b[k]))),button:c.height};});
   assert(size.diff<=2&&size.button>=44,JSON.stringify(size));
   await page.click('#mentor2d-continue');
   await page.waitForFunction(t=>Number(document.documentElement.dataset.elapsed)>Number(t),{},before.elapsed);
   await page.select('#mentor2d-mode','challenge');
   assert.equal(await page.$eval('#mentor2d-card',e=>e.hidden),true);
   assert.deepEqual(errors,[],raid+' '+phase);
   console.log(raid,phase,before,size);await page.close();
  }
 }
}finally{await browser.close();}

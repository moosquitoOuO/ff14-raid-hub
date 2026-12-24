import assert from 'node:assert/strict';
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
import {getPhases} from '../../src/content/raids/m5s/realtime/phases.mjs';

const base=process.env.M5S_ARROW_BASE||'http://127.0.0.1:4317/ff14-raid-hub/';
assert.match(base,/^http:\/\/(127\.0\.0\.1|localhost):\d+\//);
const labels=['→','↘','↓','↙','←','↖','↑','↗'];
const screenshotDir=process.env.M5S_ARROW_SCREENSHOTS||'/tmp/m5s-arrow-proof';
fs.mkdirSync(screenshotDir,{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try {
 for(const locale of ['','en/']){
  const p=await browser.newPage();
  await p.setViewport({width:1366,height:950});
  await p.evaluateOnNewDocument((labels)=>{
   const proto=CanvasRenderingContext2D.prototype, native=proto.fillText;
   window.__arrowTextCalls=[];
   proto.fillText=function(text,...args){
    if(labels.includes(text))window.__arrowTextCalls.push(text);
    return native.call(this,text,...args);
   };
  },labels);
  await p.goto(base+locale+'#/raid/m5s/p3/sim');
  await p.waitForSelector('iframe');
  const frame=await (await p.$('iframe')).contentFrame();
  await frame.waitForSelector('#seed');
  await frame.waitForFunction(()=>document.documentElement.dataset.phase==='p3');
  await frame.$eval('#seed',el=>{el.value='1224';el.dispatchEvent(new Event('change'));});
  await frame.select('#role','D3');
  await frame.waitForFunction(()=>document.documentElement.dataset.step==='0'&&document.querySelector('#role').value==='D3');
  const phase=getPhases('1224').find(p=>p.id==='p3');
  const props=phase.steps[0].props.filter(p=>labels.includes(p.label));
  // Verify the painted arrow-head direction and body on the actual seeded
  // arena, not a separate drawing. Sample 3 interior points in the same fill.
  const validate=async (props,color)=>{
   const result=await frame.evaluate(({props,labels,color})=>{
    const ctx=document.querySelector('#arena').getContext('2d');
    return props.map(p=>{
     const a=labels.indexOf(p.label)*Math.PI/4;
     const sample=(x,y)=>{
      const px=Math.floor(300+(p.x+1.05*(Math.cos(a)*x-Math.sin(a)*y))*12.8);
      const py=Math.floor(300+(p.y+1.05*(Math.sin(a)*x+Math.cos(a)*y))*12.8);
      return Array.from(ctx.getImageData(px,py,1,1).data).slice(0,3);
     };
     const close=rgb=>rgb.every((v,i)=>Math.abs(v-color[i])<35);
     return {label:p.label,body:close(sample(-.35,0)),head:close(sample(.35,.17)),noReverseHead:!close(sample(-.35,.31))};
    });
   },{props,labels,color});
   for(const item of result) assert.ok(item.body&&item.head&&item.noReverseHead,JSON.stringify(item));
   assert.deepEqual(await frame.evaluate(()=>window.__arrowTextCalls),[]);
   return result;
  };
  console.log(locale||'TC','P3 seed1224 D3',await validate(props,[16,51,59]));
  await (await frame.$('#arena')).screenshot({path:screenshotDir+'/'+(locale?'en':'tc')+'-m5s-p3-1224.png'});
  // Let the real clock run through the two frog cuts to the boss cue.
  await frame.click('#start');
  await frame.waitForFunction(()=>document.documentElement.dataset.step==='2',{timeout:25000});
  const cue=phase.steps[2].cue;
  console.log(locale||'TC','P3 boss cue',await validate([{x:0,y:0,label:cue}],[234,245,255]));
  await p.close();
 }
} finally {await browser.close();}

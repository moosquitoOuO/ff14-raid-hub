import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const base=process.env.P4_TEST_BASE||'http://127.0.0.1:4317/ff14-raid-hub';
assert.match(base,/^http:\/\/(localhost|127\.0\.0\.1):\d+/);
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 for(const locale of ['','/en']){
  for(const [width,height,webgl] of [[1366,900,true],[390,844,true],[390,844,false]]){
   const p=await browser.newPage();
   await p.setViewport({width,height,hasTouch:width===390,isMobile:width===390});
   if(!webgl)await p.evaluateOnNewDocument(()=>{
    const getContext=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
     if(/webgl/i.test(type))return null;
     return getContext.call(this,type,...args);
    };
   });
   await p.goto(base+locale+'/workshop/tea-p4-3d/index.html?seed=123');
   await p.waitForFunction(()=>window.__P4_3D__?.snapshot()&&document.querySelector('#tea-start'),{timeout:25000});
   assert.equal(await p.evaluate(()=>window.__P4_3D__.snapshot().webgl),webgl);
   const legacy=await p.$('[data-testid="btn-start"]');
   assert.ok(legacy);
   assert.equal(await legacy.evaluate(e=>getComputedStyle(e).visibility),webgl?'hidden':'visible');
   // Real sequential keyboard focus from the first control through the arena
   // and sidebar. Legacy overlay must not appear in the WebGL focus order.
   await p.focus('#tea-role');
   const seen=[];
   for(let i=0;i<35;i++){
    await p.keyboard.press('Tab');
    seen.push(await p.evaluate(()=>document.activeElement?.id||document.activeElement?.dataset.testid||document.activeElement?.tagName));
   }
   assert.equal(seen.includes('btn-start'),!webgl,JSON.stringify(seen));
   assert.ok(seen.includes('tea-start'),JSON.stringify(seen));
   if(webgl)assert.ok(seen.includes('p4-3d-canvas'),JSON.stringify(seen));
   await p.focus('#tea-start');await p.keyboard.press('Enter');
   await p.waitForFunction(()=>window.__P4_VIEW__.read().state.simTime>0,{timeout:10000});
   await p.focus(webgl?'#p4-3d-canvas':'[data-testid="arena-canvas"]');
   const y=await p.evaluate(()=>window.__P4_VIEW__.read().state.actors.find(a=>a.isPlayer).y);
   await p.keyboard.down('w');
   await p.waitForFunction(y=>window.__P4_VIEW__.read().state.actors.find(a=>a.isPlayer).y<y-3,{timeout:10000},y);
   await p.keyboard.up('w');
   console.log('PASS',locale||'TC',width,'WebGL',webgl,'Tab, Enter start, W move');
   await p.close();
  }
  const p=await browser.newPage();await p.goto(base+locale+'/#/workshop/tea-p4-3d');
  await p.waitForSelector('.workshop-note');
  if(locale)assert.match(await p.$eval('.workshop-note',e=>e.textContent),/\. This unofficial/);
  await p.close();
 }
}finally{await browser.close();}

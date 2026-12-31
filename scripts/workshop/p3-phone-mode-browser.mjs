import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const root=path.resolve('dist');
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp'};
const server=http.createServer((req,res)=>{
 let name=new URL(req.url,'http://localhost').pathname.replace(/^\/ff14-raid-hub(?=\/)/,'');
 if(name.endsWith('/'))name+='index.html';
 const file=path.resolve(root,'.'+name);
 if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const b=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
try {
 for(const language of ['','en/'])for(const width of [320,390,1280]){
  const page=await b.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width,height:width<500?844:900,isMobile:width<500,hasTouch:width<500});
  await page.goto(origin+'/ff14-raid-hub/'+language+'?audit=1#/workshop/tea-p3-3d',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('iframe.workshop-game-frame',{timeout:30000});
  const frame=await (await page.$('iframe.workshop-game-frame')).contentFrame();
  assert(frame);
  await frame.waitForSelector('#mode',{timeout:30000});
  const geometry=()=>frame.evaluate(()=>{
    const select=document.querySelector('#mode'),grid=select.closest('.controls'),style=getComputedStyle(select),r=select.getBoundingClientRect(),cv=document.createElement('canvas').getContext('2d');
    cv.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
    // Native arrow allowance (22px) plus computed padding and border.
    const labelNeed=Math.max(...[...select.options].map(o=>cv.measureText(o.textContent).width))+
      parseFloat(style.paddingLeft)+parseFloat(style.paddingRight)+parseFloat(style.borderLeftWidth)+parseFloat(style.borderRightWidth)+22;
    return {w:r.width,need:labelNeed,display:getComputedStyle(grid).display,doc:document.documentElement.scrollWidth,view:innerWidth,selected:select.value,body:document.body.dataset.teaEditorial};
  });
  const g=await geometry();assert.equal(g.body,'p3-workshop');assert(g.doc<=g.view+2,'no horizontal overflow');
  if(width<500){assert.equal(g.display,'grid');assert(g.w>=g.need,'all mode labels fit '+JSON.stringify(g));}
  else assert.equal(g.display,'flex','desktop preserves original flex');
  await frame.select('#mode','teaching');
  assert.equal((await geometry()).selected,'teaching');
  await frame.waitForFunction(()=>window.__TEA_P3_3D__?.snapshot()?.camera?.triangles>1000,{timeout:45000});
  await frame.click('#start');await frame.waitForFunction(()=>!document.querySelector('#coach').hidden,{timeout:45000});
  const t=await frame.evaluate(()=>window.__TEA_P3_3D__.snapshot().total);
  await new Promise(r=>setTimeout(r,200));assert.equal(await frame.evaluate(()=>window.__TEA_P3_3D__.snapshot().total),t,'teaching stays paused');
  assert.deepEqual(errors,[]);console.log(language||'TC',width,JSON.stringify(g),'selected teaching and opened paused lesson');
  await page.close();
 }
}finally{await b.close();server.close();}

import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import puppeteer from 'puppeteer-core';
const out=resolve('dist'), prefix='/ff14-raid-hub/';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname;if(!path.startsWith(prefix))throw Error();const f=resolve(out,path.slice(prefix.length)+(path.endsWith('/')?'index.html':''));if(!f.startsWith(out+'/'))throw Error();res.setHeader('Content-Type',mime[extname(f)]||'application/octet-stream');res.end(await readFile(f));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
try{
 for(const mode of ['native','fallback'])for(const route of ['fru-p1-3d','m5s-p1-3d']){
  const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(mode==='fallback'?['--disable-webgl','--disable-webgl2']:[])]});
  const page=await browser.newPage();await page.setViewport({width:1400,height:1000});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   // Default FRU renderer must retain its existing behavior, independent of MMW adapter.
    await page.goto(base+'?audit=1#/workshop/'+route,{waitUntil:'domcontentloaded',timeout:60000});
    const iframe=await page.waitForSelector('iframe.workshop-game-frame',{timeout:60000}),f=await iframe.contentFrame();
    if(route.startsWith('fru')){
      await f.waitForFunction(()=>window.__FRU_3D__?.snapshot()?.view?.webgl!==undefined);
      const view=await f.evaluate(()=>window.__FRU_3D__.snapshot().view);
      assert.equal(view.webgl,mode==='native');
      if(mode==='native')assert(view.triangles>0);
      else assert(!(await f.$eval('#fallbackNote',x=>x.hidden)));
    }else if(mode==='native'){
      await f.waitForFunction(()=>window.__MMW_3D__?.snapshot()?.webgl);
      assert((await f.evaluate(()=>window.__MMW_3D__.snapshot().triangles))>100);
    }else{
      await f.waitForSelector('.mmw-fallback',{visible:true});
      assert.equal(await f.evaluate(()=>window.__MMW_3D__),undefined);
      assert(await f.$eval('#arena',el=>!el.hidden));
      assert.equal(await f.$('#arena3d'),null);
    }
    await f.click('#start');
    const selector=route.startsWith('fru')?'#arena3d':mode==='native'?'#arena3d':'#arena';
    await f.focus(selector);
    await page.keyboard.down('w');await new Promise(r=>setTimeout(r,250));await page.keyboard.up('w');
    assert.deepEqual(errors,[]);console.log('PASS',route,mode,'actual start and input; correct renderer status');
  }finally{const child=browser.process();browser.disconnect();if(child&&!child.killed)child.kill('SIGTERM');}
 }
}finally{server.close()}

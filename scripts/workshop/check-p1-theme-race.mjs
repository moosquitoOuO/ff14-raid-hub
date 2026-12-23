// Reproduce an iframe whose immutable initial theme query becomes stale while the
// same-origin workshop parent changes theme during the document's HTTP flight.
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
import {fileURLToPath} from 'node:url';
const root=process.env.THEME_TEST_ROOT||path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css'};
const key='ff14-raid-portal-theme',assetRoot=process.env.THEME_TEST_ASSET_ROOT||path.join(root,'public');
const full=process.env.THEME_TEST_FULL==='1';
let held=null,resolveRequest,holdPath=null;
const requestArrived=()=>new Promise(r=>resolveRequest=r);
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/host'){
  const id=u.searchParams.get('id'),theme=u.searchParams.get('theme'),lang=u.searchParams.get('lang')==='en'?'/en':'',delay=u.searchParams.get('delay')==='module'?'0':'1';
  assert.ok(/^tea(?:1211|-p[12])-3d$/.test(id));assert.ok(['dark','light'].includes(theme));
  res.setHeader('content-type','text/html');res.end(`<!doctype html><html data-theme="${theme}"><script>localStorage.setItem('${key}','${theme}');function switchTheme(t){document.documentElement.dataset.theme=t;localStorage.setItem('${key}',t)}</script><iframe src="${lang}/workshop/${id}/index.html?theme=${theme}&delay=${delay}&test=1"></iframe>`);return;
 }
 const p=path.resolve(assetRoot,'.'+u.pathname);
 if(!p.startsWith(assetRoot+'/')||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.statusCode=404;res.end();return;}
 const send=()=>{res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))};
 if(u.searchParams.get('delay')==='1'||u.pathname===holdPath){holdPath=null;held=send;resolveRequest?.();return;}send();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox',...(full?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-gpu']),'--disable-dev-shm-usage']});
const ids=process.env.CHECK_EXISTING_THEMES==='1'?['tea-p1-3d','tea-p2-3d','tea1211-3d']:['tea-p1-3d'];
const fails=[],langs=full?['tc','en']:['tc'],delays=full?['document','module']:['document'];
const entry=(lang,id)=>`${lang==='en'?'/en':''}/workshop/${id}/index.html`;
const moduleFile=id=>id==='tea1211-3d'?'trainer.mjs':id==='tea-p2-3d'?'p2-3d.mjs':'p1-3d.mjs';
async function read(frame,id){
 return frame.evaluate(id=>{if(id==='tea-p1-3d'){const {state,seed,role,runSerial}=window.__P1_VIEW__.read();return {t:state.t,state:state.state,seed,role,runSerial,actors:state.actors};}
 if(id==='tea-p2-3d'){const s=window.__TEA_SIM__.getState();return {t:s.stageElapsed,stage:s.stageIdx,paused:s.paused,seed:s.seed,role:s.playerRole,actors:s.players};}
 const s=window.__tea1211.snapshot();return {t:s.t,running:s.running,role:s.role,pattern:s.pattern,actors:s.actors};},id);
}
try{
 for(const lang of langs)for(const id of ids)for(const delay of delays)for(const start of ['dark','light']){
  const p=await browser.newPage(),arrived=requestArrived(),end=start==='dark'?'light':'dark';
  await p.setViewport({width:1200,height:900});
  if(delay==='module')holdPath=entry(lang,id).replace('index.html',moduleFile(id));
  const loaded=p.goto(base+'/host?id='+id+'&theme='+start+'&lang='+lang+'&delay='+delay,{waitUntil:'load'});await arrived;
  await p.evaluate(t=>switchTheme(t),end);held();held=null;await loaded;
  const iframe=await p.$('iframe'),frame=await iframe.contentFrame();
  await frame.waitForSelector('body');await frame.waitForFunction(()=>location.pathname.includes('/workshop/')&&document.readyState==='complete',{polling:50});
  const initial=await frame.evaluate(()=>document.documentElement.dataset.theme);
  console.log(lang,id,start+'->'+end,'parent toggle while child '+delay+' response is held, actual child',initial);
  if(initial!==end)fails.push({id,start,end,actual:initial});
  if(full&&delay==='module'&&start==='dark'){
    const check=id==='tea-p1-3d'?'__P1_3D__':id==='tea-p2-3d'?'__P2_3D__':'__tea1211';
    await frame.waitForFunction(k=>window[k]?.snapshot().triangles>1000,{polling:50},check);
    const startButton=id==='tea1211-3d'?'#start':'#tea-start';
    const pauseButton=id==='tea1211-3d'?'#start':'#tea-pause';
    await frame.click(startButton);await new Promise(r=>setTimeout(r,400));await frame.click(pauseButton);
    const before=await read(frame,id);assert.ok(before.t>0,JSON.stringify(before));
    await p.evaluate(t=>switchTheme(t),start);await frame.waitForFunction(t=>document.documentElement.dataset.theme===t,{polling:50},start);
    await new Promise(r=>setTimeout(r,100));assert.deepEqual(await read(frame,id),before,'theme must not reset paused state');
    if(id==='tea1211-3d'){const label=await frame.$eval('#theme',b=>b.textContent);assert.equal(label,lang==='en'?'Light':'淺色');}
    console.log(lang,id,'native WebGL paused state unchanged',before.t);
  }else{await p.evaluate(t=>switchTheme(t),start);await frame.waitForFunction(t=>document.documentElement.dataset.theme===t,{polling:50},start);}
  if(initial===end){await p.evaluate(t=>document.documentElement.dataset.theme=t,end);await frame.waitForFunction(t=>document.documentElement.dataset.theme===t,{polling:50},end);}
  await p.close();
 }
 for(const lang of langs)for(const id of ids){
  const p=await browser.newPage();await p.goto(base+entry(lang,id)+'?theme=light');await p.waitForFunction(()=>document.readyState==='complete');
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'light');
  await p.evaluate(id=>{localStorage.setItem('ff14-raid-portal-theme','light');localStorage.setItem(id==='tea1211-3d'?'tea1211-3d-theme':id==='tea-p2-3d'?'tea-sim-theme':'p1-tea-theme','light');},id);
  await p.goto(base+entry(lang,id)+'?theme=dark');await p.waitForFunction(()=>document.readyState==='complete');
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'dark');await p.close();
 }
 assert.deepEqual(fails,[]);
}finally{await browser.close();await new Promise(r=>server.close(r))}

import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,relative,sep,extname} from 'node:path';
const root=resolve('dist'),mount='/ff14-raid-hub/';
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
const server=createServer(async(req,res)=>{
 try{const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(!path.startsWith(mount))throw Error('not mounted');
  const tail=path.slice(mount.length),file=resolve(root,tail.endsWith('/')||!tail?tail+'index.html':tail);
  if(relative(root,file).startsWith('..'+sep))throw Error('outside root');
  res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');res.end(await readFile(file));
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+mount;
let browser;
const text=(f,id)=>f.$eval(id,e=>e.textContent);
try{
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']});
 if(!process.env.TETHER_ONLY)for(const locale of ['','en/'])for(const [raid,phase,variant] of [...Array.from({length:6},(_,i)=>['top','p'+(i+1)]),['dsr','p7','tw-pf'],['dsr','p7','elemental']]){
  const p=await browser.newPage();await p.setViewport({width:1440,height:1000});
  await p.setRequestInterception(true);p.on('request',r=>r.url().startsWith(base)?r.continue():r.abort());
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+locale+'?audit=1#/raid/'+raid+'/'+phase+'/sim');
  await p.waitForFunction(raid=>[...document.querySelectorAll('iframe')].some(f=>f.src.includes('/sims/'+raid+'/index.html')),{},raid);
  const f=p.frames().find(f=>f.url().includes('/sims/'+raid+'/index.html'));
  await f.waitForSelector('#mentor2d-mode');
  await f.select('#role','D3');
  await f.$eval('#seed',e=>{e.value='12212255';e.dispatchEvent(new Event('change'));});
  if(variant)await f.select('#variant',variant);
  await f.waitForFunction(()=>document.getElementById('checkpoint').options.length>0);
  assert.equal(await f.$eval('#hints',e=>e.checked),false);
  assert.equal(await f.$eval('#mentor2d-mode',e=>e.value),'challenge');
  await f.click('#overlayStart');
  await f.waitForFunction(()=>Number(document.documentElement.dataset.elapsed)>.04);
  const before=await text(f,'#status'),mechanic=await text(f,'#mechanic'),party=await text(f,'#partyStatus');
  // Check actual in-frame keyboard movement while Challenge is running.
  const x=await f.evaluate(()=>+document.documentElement.dataset.x),key=x>15?'a':'d';
  await f.focus('#arena');await p.keyboard.down(key);
  await f.waitForFunction((x,k)=>(Number(document.documentElement.dataset.x)-x)*(k==='d'?1:-1)>.3,{},x,key);
  await p.keyboard.up(key);await f.click('#pause');
  await f.click('#hints');
  await f.waitForFunction(before=>document.querySelector('#status').textContent.length>before.length,{},before);
  const hinted=await text(f,'#status');
  assert.equal(await text(f,'#mechanic'),mechanic);
  if(raid==='top'&&phase==='p1'){
    assert.match(before,locale?/3#/:/3號/);assert.doesNotMatch(before,locale?/· Tether|· Tower/:/· 接線|· 踩塔/);
    assert.match(hinted,locale?/cross the actual line/i:/穿過實際連線/);
  }
  if(raid==='top'&&phase==='p2'){
    assert.match(before,/Ω-[MF]/);assert.doesNotMatch(before,locale?/example/i:/範例/);
  }
  if(raid==='top'&&phase==='p5'){
    assert.match(before,locale?/Green Tether/i:/綠線/);assert.doesNotMatch(party,locale?/Outer|Inner/:/外組|內組/);
    assert.match(hinted,locale?/relative north/i:/眼睛作北/);
  }
  if(raid==='dsr'){
    assert.doesNotMatch(party,locale?/stand due|maintain facing/i:/先站正|保持面向/);
    assert.match(hinted,locale?/Before cast:/i:/讀條前：/);
  }
  await f.click('#hints');await f.waitForFunction(before=>document.querySelector('#status').textContent===before,{},before);
  await f.select('#mentor2d-mode','teach');
  await f.click('#overlayStart');
  await f.waitForFunction(hint=>document.querySelector('#status').textContent===hint,{},hinted);
  assert.equal(await f.$eval('#hints',e=>e.checked),false);
  await f.waitForFunction(()=>!document.querySelector('#mentor2d-card').hidden);
  assert.deepEqual(errors,[]);
  console.log(locale||'TC',raid,phase,variant||'',JSON.stringify({before,hinted,mechanic,actualMovement:true,teachingOverlay:true}));
  await p.close();
 }
 // Intercept a real red line and verify the actual canvas endpoint follows the holder.
 for(const locale of ['', 'en/']){
  const p=await browser.newPage();await p.setViewport({width:1440,height:1000});
  await p.setRequestInterception(true);p.on('request',r=>r.url().startsWith(base)?r.continue():r.abort());
  await p.evaluateOnNewDocument(()=>{
   const proto=CanvasRenderingContext2D.prototype, move=proto.moveTo,line=proto.lineTo,stroke=proto.stroke;
   proto.moveTo=function(x,y){this.__from=[x,y];return move.call(this,x,y);};
   proto.lineTo=function(x,y){this.__to=[x,y];return line.call(this,x,y);};
   proto.stroke=function(...a){if(this.strokeStyle==='#fc6267'&&this.__from?.every(x=>x===0)){
    window.tetherDraws??=[];window.tetherDraws.push(this.__to);if(window.tetherDraws.length>80)window.tetherDraws.shift();
   }return stroke.apply(this,a);};
  });
  await p.goto(base+locale+'?audit=1#/raid/top/p1/sim');
  await p.waitForFunction(()=>[...document.querySelectorAll('iframe')].some(f=>f.src.includes('/sims/top/index.html')));
  const f=p.frames().find(f=>f.url().includes('/sims/top/index.html'));
  await f.waitForSelector('#mentor2d-mode');await f.select('#role','H1');
  await f.$eval('#seed',e=>{e.value='1';e.dispatchEvent(new Event('change'));});
  const label=locale?'Holding Tether':'持線';
  assert(!(await text(f,'#status')).includes(label));
  await f.click('#overlayStart');await f.focus('#arena');await p.keyboard.down('s');
  await f.waitForFunction(label=>document.querySelector('#status').textContent.includes(label),{},label);
  await p.keyboard.up('s');await p.keyboard.down('w');
  await f.waitForFunction(()=>+document.documentElement.dataset.y<-2);
  await p.keyboard.up('w');
  await f.waitForFunction(label=>{const {x,y}=document.documentElement.dataset;return document.querySelector('#status').textContent.includes(label)&&window.tetherDraws?.slice(-8).some(q=>Math.hypot(q[0]-Number(x),q[1]-Number(y))<.2);},{},label);
  assert.equal(await f.$eval('#hints',e=>e.checked),false);
  console.log(locale||'TC','P1 H1 actual tether interception, persisted HUD and moving canvas endpoint PASS');
  await p.close();
 }
}finally{if(browser)await browser.close();server.close();}

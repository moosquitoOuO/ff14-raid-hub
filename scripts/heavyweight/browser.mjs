import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import puppeteer from 'puppeteer-core';
const dist=resolve('dist'),prefix='/ff14-raid-hub/',mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');if(!url.pathname.startsWith(prefix)){res.writeHead(404).end();return;}let file=resolve(dist,url.pathname.slice(prefix.length));if(file!==dist&&!file.startsWith(dist+'/'))throw Error('invalid path');if((await stat(file)).isDirectory())file+='/index.html';res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--window-size=1300,950']});
const packetRoutes={
'm9s':['p1','p2','p3','p4'],'m10s':['p1','p2','p3','p4','p5'],'m11s':['p1','p2','p3'],'m12s':['p1','p2','p3','p4','p5','p6','p7','p8']};
const records=[];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function open(page,route){
 await page.goto(base+'#'+route+'?audit=1',{waitUntil:'domcontentloaded'});
 const iframe=await page.waitForSelector('iframe',{timeout:30000});const f=await iframe.contentFrame();assert.ok(f);
 return f;
}
try{
 for(const [raid,phases] of Object.entries(packetRoutes))for(const phase of phases){if(process.env.HW_ONLY&&process.env.HW_ONLY!=='2D'&&process.env.HW_ONLY!==raid)continue;
  const page=await browser.newPage();const errors=[];page.on('pageerror',x=>errors.push(x.message));await page.setViewport({width:1260,height:880});
  const f=await open(page,'/raid/'+raid+'/'+phase+'/sim');
  await f.waitForFunction(()=>window.__HEAVYWEIGHT_2D__);
  const choice=await f.$$eval('#phase option',a=>a.map(x=>x.value));
  for(const packet of choice){
   await f.select('#mentor2d-mode','challenge');await f.select('#phase',packet);await f.click('#start');await f.waitForFunction(()=>window.__HEAVYWEIGHT_2D__.snapshot().state==='running');await f.focus('#arena');let before=await f.evaluate(()=>window.__HEAVYWEIGHT_2D__.snapshot());
   await page.keyboard.down('KeyD');try{await f.waitForFunction(old=>{const s=window.__HEAVYWEIGHT_2D__.snapshot();return Math.hypot(s.pos[0]-old.pos[0],s.pos[1]-old.pos[1])>.2},{timeout:15000},before);}finally{await page.keyboard.up('KeyD')}let after=await f.evaluate(()=>window.__HEAVYWEIGHT_2D__.snapshot());
   assert.ok(after.t>before.t||after.index>before.index);assert.ok(Math.hypot(after.pos[0]-before.pos[0],after.pos[1]-before.pos[1])>.15,{raid,phase,packet});
   await f.select('#mentor2d-mode','teach');await f.click('#start');
   await f.waitForFunction(()=>window.__HEAVYWEIGHT_2D__.snapshot().paused);
   const paused=await f.evaluate(()=>window.__HEAVYWEIGHT_2D__.snapshot());await wait(120);
   assert.equal((await f.evaluate(()=>window.__HEAVYWEIGHT_2D__.snapshot())).t,paused.t);
   // Shared paginated Lina teaching can require multiple Next clicks before Continue.
   for(let n=0;n<12;n++){const next=await f.$('.lina-lesson-next');if(!next||!await next.evaluate(x=>x.getClientRects().length&&!x.disabled))break;await next.click();await wait(60);}
   const cont=await f.$('#mentor2d-continue');
   if(await cont.evaluate(x=>x.getClientRects().length&&!x.disabled))await cont.click();
   // Some catalogs are asynchronous and overlay may still be reading; do not falsely claim resume.
   records.push({mode:'2D',raid,phase,packet,moved:true,paused:true,resumed:!(await f.evaluate(()=>window.__HEAVYWEIGHT_2D__.snapshot().paused))});console.log('2D',raid,phase,packet);
  }
  assert.deepEqual(errors,[]);await page.close();
 }
 const wrappers=(await import('node:fs/promises')).readdir;
 for(const slug of (await wrappers(resolve('public/workshop'))).filter(x=>/^m(?:9|10|11|12)s-.*-3d$/.test(x))){if(process.env.HW_ONLY&&process.env.HW_ONLY!=='3D'&&!slug.startsWith(process.env.HW_ONLY))continue;
  const page=await browser.newPage(),errors=[];page.on('pageerror',x=>errors.push(x.message));await page.setViewport({width:1260,height:880});
  const f=await open(page,'/workshop/'+slug);
  await f.waitForFunction(()=>window.__REALTIME_3D__?.snapshot()?.view,{timeout:30000});
  const init=await f.evaluate(()=>window.__REALTIME_3D__.snapshot());assert.equal(init.view.webgl,true,slug+' WebGL required');
  await f.click('#start');await f.waitForFunction(()=>window.__REALTIME_3D__.snapshot()?.state==='running');
  await f.focus('#arena3d');const before=await f.evaluate(()=>window.__REALTIME_3D__.snapshot());
  await page.keyboard.down('KeyW');try{await f.waitForFunction(old=>{const s=window.__REALTIME_3D__.snapshot(),p=s.pos[s.hero],q=old.pos[old.hero];return Math.hypot(p[0]-q[0],p[1]-q[1])>.2},{timeout:15000},before)}finally{await page.keyboard.up('KeyW')};
  const after=await f.evaluate(()=>window.__REALTIME_3D__.snapshot());
  assert.ok(Math.hypot(after.pos[after.hero][0]-before.pos[before.hero][0],after.pos[after.hero][1]-before.pos[before.hero][1])>.15,slug+' held W actual position');
  await f.select('#mode','teach');await f.click('#start');
  await f.waitForFunction(()=>window.__REALTIME_3D__.snapshot()?.paused,{timeout:12000});
  assert.deepEqual(errors,[]);
  records.push({mode:'3D',slug,phase:init.phase,moved:true,paused:true,webgl:true});console.log('3D',slug);
  await page.close();
 }
 console.log(JSON.stringify(records,null,2));
}finally{await browser.close();await new Promise(r=>server.close(r))}

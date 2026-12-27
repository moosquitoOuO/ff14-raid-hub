import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import puppeteer from 'puppeteer-core';
const dist=resolve('dist'),prefix='/ff14-raid-hub/',mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');if(!url.pathname.startsWith(prefix))throw Error('prefix');let file=resolve(dist,url.pathname.slice(prefix.length));if(file!==dist&&!file.startsWith(dist+'/'))throw Error('invalid path');if((await stat(file)).isDirectory())file+='/index.html';res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const cases=[
 ['ucob','p1','ucob-p1-3d','H3'],['ucob','p3','ucob-p3-3d','H2'],['m9s','p1','m9s-half-3d','D1'],['m9s','p3','m9s-deadly-3d','D1'],['m10s','p1','m10s-fire-3d','D1'],['m11s','p1','m11s-weapons-3d','D1'],['m12s','p1','m12s-m12a-orbs-3d','D1'],['m12s','p3','m12s-m12a-act3-3d','D1'],['m12s','p4','m12s-m12a-act4-3d','D1'],['m12s','p8','m12s-m12b-gray-green-3d','D1'],['m12s','p6','m12s-m12b-replication2-3d','D1']
];
const newGuideLinks=[['m9s','p3'],['m12s','p6']];
try{
 for(const locale of ['tc','en']){
  if(process.env.ONLY_LOCALE&&process.env.ONLY_LOCALE!==locale)continue;
  const root=base+(locale==='en'?'en/':'');
  for(const [raid,phase,slug,role] of cases){
   if(process.env.ONLY_PHASES&&!process.env.ONLY_PHASES.split(',').includes(raid+'/'+phase))continue;
   for(const mode of ['2D','3D']){
    if(process.env.ONLY_MODE&&process.env.ONLY_MODE!==mode)continue;
    const page=await browser.newPage();page.setDefaultTimeout(45000);await page.setViewport({width:1260,height:900});const errors=[];page.on('pageerror',e=>errors.push(e.message));
    try{
     const route=mode==='2D'?'/raid/'+raid+'/'+phase+'/sim':'/workshop/'+slug;
     await page.goto(root+'?audit=1#'+route,{waitUntil:'domcontentloaded'});
     const iframe=await page.waitForSelector('iframe');const f=await iframe.contentFrame();assert.ok(f);
     if(mode==='3D'){const a=await page.waitForSelector('.workshop-feedback-btn');const href=await a.evaluate(e=>e.getAttribute('href'));const query=new URLSearchParams({raid,phase,view:'sim',workshop:slug});assert.equal(href,'#/feedback?'+query);const feedbackPage=await browser.newPage();try{await feedbackPage.goto(root+href);await feedbackPage.waitForSelector('.feedback-form');assert.equal(await feedbackPage.$eval('.feedback-source code',e=>e.textContent),'[Workshop 3D: '+slug+']');assert.equal(await feedbackPage.$eval('.feedback-page .back-link',e=>e.getAttribute('href')),'#/workshop/'+slug);}finally{await feedbackPage.close()}}
     await f.waitForSelector('#role option');
     if(mode==='3D')await f.waitForFunction(()=>window.__REALTIME_3D__?.snapshot()?.view?.webgl===true);
     await f.select('#role',role);
     await f.click('#start');
     const snap=await f.evaluate(mode=>{
       if(mode==='3D'){const x=window.__REALTIME_3D__.snapshot();return x.pos[x.hero]}
       if(window.__HEAVYWEIGHT_2D__)return window.__HEAVYWEIGHT_2D__.snapshot().pos;
       return [+document.documentElement.dataset.x,+document.documentElement.dataset.y];
     },mode);
     await f.focus(mode==='3D'?'#arena3d':'#arena');
     await page.keyboard.down('KeyD');
     try{await f.waitForFunction((old,mode)=>{
       let p;if(mode==='3D'){const x=window.__REALTIME_3D__.snapshot();p=x.pos[x.hero];}
       else if(window.__HEAVYWEIGHT_2D__)p=window.__HEAVYWEIGHT_2D__.snapshot().pos;
       else p=[+document.documentElement.dataset.x,+document.documentElement.dataset.y];
       return Math.hypot(p[0]-old[0],p[1]-old[1])>.15;
     },{timeout:30000},snap,mode);}finally{await page.keyboard.up('KeyD')}
     const result=await f.evaluate(mode=>({challenge:mode==='3D'?document.querySelector('#mode')?.value:document.querySelector('#mentor2d-mode')?.value,modeLabel:mode==='3D'?document.querySelector('#mode option:checked')?.textContent:document.querySelector('#mentor2d-mode option:checked')?.textContent}),mode);
     assert.notEqual(result.challenge,'teach');
     if(mode==='3D')assert.doesNotMatch(result.modeLabel,/全程|Full Challenge/i);
     assert.deepEqual(errors,[]);
     console.log(JSON.stringify({locale,raid,phase,mode,actualMovement:true,webgl:mode==='3D',...result}));
    }finally{await page.close()}
   }
  }
  // Guide-only sections have no simulator link, while valid workshop tools
  // preserve exact canonical phase reporting context. Do not submit forms.
  for(const [raid,phase] of newGuideLinks){
   const page=await browser.newPage();
   try{
    await page.goto(root+'?audit=1#/raid/'+raid+'/'+phase+'/guide',{waitUntil:'domcontentloaded'});
    await page.waitForSelector('main');
    const info=await page.evaluate(()=>[...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')));
    assert.equal(info.some(h=>h.includes('/raid/'+raid+'/'+phase+'/sim')),true);
    console.log(JSON.stringify({locale,guide:raid+'/'+phase,simLink:true}));
   }finally{await page.close()}
  }
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}

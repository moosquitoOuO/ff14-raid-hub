import {reachLessonAction} from './lesson-action-helper.mjs';
// Exercise actual workshop gameplay with deliberate wrong movement. The
// mentor has no game-state test hook; it must follow canonical failure state.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const root=path.resolve('dist');
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const server=http.createServer((req,res)=>{let name=new URL(req.url,'http://localhost').pathname.replace(/^\/ff14-raid-hub(?=\/)/,'');if(name.endsWith('/'))name+='index.html';const file=path.resolve(root,'.'+name);if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const all=[
 ['tea-p1-3d','#p1-tutorial','#tea-mode','tutorial','#tea-start','#p1-tutorial-continue','P1'],
 ['tea-p2-3d','#p2-tutorial-card','#tea-mode','tutorial','#tea-start','#p2-tutorial-continue','P2'],
 ['tea-p3-3d','#coach','#mode','teaching','#start','#continue','P3'],
 ['tea-p4-3d','.p4-coach-card','#tea-mode','tutorial','#tea-start','.p4-coach-card button','P4'],
 ['uwu-p2-3d','#lessonCard','#mode','teach','#start','#continue','UWU'],
 ['fru-p1-3d','#lessonCard','#mode','teach','#start','#continue','FRU']];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const routeFilter=process.env.OUTCOME_ROUTES?.split(',');
const locale=process.env.OUTCOME_LOCALE==='tc'?'':'en/';
const canonicalFail=(frame,type)=>frame.evaluate(t=>{
 if(t==='P1'){const s=window.__P1_VIEW__.read().state;return s.state==='failed'||s.mistakes.length>0;}
 if(t==='P2'){const s=window.__P2_VIEW__.read().state;return s.ended&&s.players[s.playerRole].alive===false;}
 if(t==='P3')return window.__TEA_P3_3D__.snapshot().failed===true;
 if(t==='P4')return window.__P4_VIEW__.read().state.outcome==='fail';
 if(t==='UWU')return window.__UWU_3D__.snapshot().status==='failed';
 if(t==='FRU')return document.querySelector('#result').dataset.result==='fail';
},type);
try{
 for(const [route,card,mode,teach,start,button,type] of all.filter(x=>!routeFilter||routeFilter.includes(x[0]))){
   const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.setViewport({width:1440,height:900});
   await page.goto(base+'/ff14-raid-hub/'+locale+'/#/workshop/'+route);
   const frame=await(await page.waitForSelector('iframe.workshop-game-frame')).contentFrame();
   await frame.waitForSelector(mode);await frame.select(mode,teach);await frame.click(start);
   await frame.waitForFunction(sel=>!document.querySelector(sel)?.hidden,{timeout:30000},card);
   // Continue each authentic pause, then deliberately walk toward an invalid
   // direction. No teleport, modified collision, engine state writes or fake
   // failure events. One actual failure at any resolution is enough.
   const poses=new Set();let observed=false;
   const end=Date.now()+105000;
   while(Date.now()<end){
     const visible=await frame.$eval(card,x=>!x.hidden);
     if(await canonicalFail(frame,type)){observed=true;break;}
     if(visible){
       const src=await frame.$eval(card,x=>x.querySelector('.lina-mentor-portrait').src);
       poses.add(src.split('/').at(-1));await page.keyboard.up('w');await reachLessonAction(frame,card);await frame.click(button);
       await sleep(100);await page.keyboard.down('w');
     }
     await sleep(120);
   }
   await page.keyboard.up('w');assert.ok(observed,route+' actual deliberate fault not observed');
   await frame.waitForFunction(()=>{const n=document.querySelector('.lina-mentor-outcome[data-outcome=fail]');return n&&!n.hidden&&n.getBoundingClientRect().height>0&&n.querySelector('img')?.complete&&n.querySelector('img')?.naturalWidth>0},{timeout:15000});
   const outcome=await frame.$eval('.lina-mentor-outcome[data-outcome=fail]',n=>({src:n.querySelector('img').src,caption:n.querySelector('.lina-outcome-caption').textContent,name:n.querySelector('b').textContent}));
   assert.ok(outcome.src.endsWith('/lina-error.webp'));assert.ok(outcome.caption.length>=4);assert.equal(outcome.name,locale?'Lina':'霜璃娜');
   // Mode/ready or retry hides old outcome; the existing result is untouched.
   if(await frame.$eval(mode,n=>!n.disabled)){
     await frame.select(mode,'challenge');
     await frame.waitForFunction(()=>[...document.querySelectorAll('.lina-mentor-outcome')].every(x=>x.hidden||x.getBoundingClientRect().height===0),{timeout:5000});
   }
   assert.deepEqual(errors,[]);console.log(route,'actual failed result',outcome,'normal poses observed',Array.from(poses));await page.close();
 }
 console.log('PASS: actual canonical failure mentorship and challenge suppression.');
}finally{await browser.close();server.close();}

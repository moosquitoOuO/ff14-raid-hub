import {reachLessonKind,reachLessonAction} from './lesson-action-helper.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const root=path.resolve('dist'),prefix='/ff14-raid-hub/';
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp','.png':'image/png'};
const diagramPaths={dsr:'guides/dsr/images/p1-slashes.svg',tea:'guides/tea/p3-inception/images/wormhole.svg'};
// Inject only test-local mappings into the real catalog. Production mappings
// are reviewed separately; no fixture is bundled as a player-facing answer.
const fixture=(content)=>JSON.parse(content).map(row=>{
 if(!((row.raid==='tea'&&row.phase==='p3')||(row.raid==='dsr'&&row.phase==='p1')))return row;
 return {...row,diagrams:[
 {path:diagramPaths[row.raid],tc:{alt:'測試圖例',caption:'測試圖例說明'},en:{alt:'Fixture illustration',caption:'Fixture explanation'}},
 ...(row.raid==='dsr'?[{path:diagramPaths[row.raid].replace(/[^/]+$/, 'not-found-fixture.svg'),tc:{alt:'未找到圖例',caption:'測試錯誤'},en:{alt:'Missing illustration',caption:'Test error'}}]:[])
 ]};
});
const server=http.createServer((req,res)=>{
 let name=new URL(req.url,'http://localhost').pathname.replace(/^\/ff14-raid-hub(?=\/)/,'');if(name.endsWith('/'))name+='index.html';
 const file=path.resolve(root,'.'+name);
 if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
 const data=fs.readFileSync(file);
 res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(name.includes('/lesson-details/')&&name.endsWith('.json')?JSON.stringify(fixture(data.toString('utf8'))):data);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const cases=[
 ['dsr','sims/dsr/index.html?phase=p1&seed=5','#mentor2d-card','#mentor2d-mode','teach','#overlayStart','#mentor2d-continue','#restart'],
 ['tea','workshop/tea-p3-3d/index.html','#coach','#mode','teaching','#start','#continue','#restart'],
];
const snapshot=(p,raid)=>p.evaluate(r=>{
 if(r==='dsr'){const {x,y,elapsed,step,running}=document.documentElement.dataset;return {time:Number(elapsed),players:[x,y,step],paused:running==='false'};}
 const s=window.__TEA_P3_3D__.snapshot();return {time:s.total,players:s.actors,paused:s.paused,native:s.camera?.triangles};
},raid);
try{
 for(const [raid,route,card,mode,teaching,start,resume,retry] of cases.filter(r=>!process.env.DIAGRAM_RAID||r[0]===process.env.DIAGRAM_RAID)){
  for(const [locale,width] of [['',1100],['en/',390]]){
   const p=await browser.newPage(),requests=[],errors=[];p.on('request',r=>{if(r.url().includes('/guides/'))requests.push(r.url());});p.on('pageerror',e=>errors.push(String(e)));
   await p.setViewport({width,height:900});await p.goto(base+locale+route,{waitUntil:'domcontentloaded'});await p.waitForSelector(mode);
   if(raid==='tea')await p.waitForFunction(()=>window.__TEA_P3_3D__?.snapshot());
   assert(await p.$eval(card,c=>c.hidden));assert.equal(requests.length,0);
   await p.select(mode,teaching);await p.click(start);
   await p.waitForFunction(c=>document.querySelector(c)?.dataset.lessonPage==='1',{},card);
   assert.equal(await p.$$(card+' .lina-diagram-image').then(a=>a.length),0);assert.equal(requests.length,0,'images must not preload');
   assert.equal(await p.$eval(card,c=>c.querySelector('.lina-mentor').dataset.pose),'listen');
   await p.waitForFunction(c=>{const i=document.querySelector(c+' .lina-mentor-portrait');return i?.complete&&i.naturalWidth>0;},{},card);
   const before=await snapshot(p,raid);assert(before.paused);if(raid==='tea')assert(before.native>0,'actual WebGL');
   assert(await reachLessonKind(p,card,'diagram'));
   assert.equal(await p.$eval(card,c=>c.dataset.lessonPage),'2');
   assert.equal(await p.$eval(card,c=>c.querySelector('.lina-mentor').dataset.pose),raid==='dsr'?'divide':'explain');
   await p.waitForFunction(c=>{const i=document.querySelector(c+' .lina-mentor-portrait');return i?.complete&&i.naturalWidth>0;},{},card);
   await p.waitForFunction(c=>{const im=document.querySelector(c+' .lina-diagram-preview img');return im?.complete&&im.naturalWidth>0;},{},card);
   assert.equal(await p.$$(card+' .lina-diagram-figure').then(x=>x.length),1);
   const data=await p.$eval(card,c=>({url:c.querySelector('.lina-diagram-image').src,copy:c.querySelector('.lina-diagram-note').textContent,caption:c.querySelector('.lina-diagram-caption').textContent}));
   assert.equal(data.url,base+locale+diagramPaths[raid]);assert(locale?data.copy.includes('schematic'):data.copy.includes('並非本次'));assert(locale?data.caption==='Fixture explanation':data.caption==='測試圖例說明');
   const selector=card+' .lina-diagram-preview',view=card+' .lina-diagram-viewer';
   await p.click(selector);await p.waitForSelector(view,{visible:true});
   await p.waitForFunction(v=>{const im=document.querySelector(v+' img');return im?.complete&&im.naturalWidth>0;},{},view);
   const geo=await p.$eval(view,v=>{const r=v.getBoundingClientRect(),c=v.parentElement.getBoundingClientRect(),media=v.querySelector('.lina-diagram-viewer-media'),close=v.querySelector('button');return {within:r.left>=c.left-1&&r.right<=c.right+1&&r.top>=c.top-1&&r.bottom<=c.bottom+1,close:close.getBoundingClientRect().height,closeVisible:close.getBoundingClientRect().top>=-1&&close.getBoundingClientRect().bottom<=innerHeight+1,imgWidth:media.querySelector('img').getBoundingClientRect().width,viewportWidth:media.clientWidth,mediaHeight:media.clientHeight,active:document.activeElement===close,modal:v.getAttribute('aria-modal')};});
   assert(geo.within&&geo.close>=44&&geo.closeVisible&&geo.imgWidth>=560&&geo.mediaHeight>0&&geo.active&&geo.modal==='true',JSON.stringify(geo));
   // Native keyboard/game inputs and direct/synthetic resume controls cannot
   // skip the modal or advance either the encounter or teaching page.
   for(const key of ['KeyW','KeyP','KeyR','ArrowLeft','Enter']){if(key==='Enter')await p.focus(view+' .lina-diagram-viewer-media');await p.keyboard.press(key);}
   await p.evaluate(s=>document.querySelector(s).click(),resume);
   const next=card+' .lina-lesson-next';await p.evaluate(s=>document.querySelector(s).click(),next);
   const pause=await p.$('#pause');if(pause)await p.evaluate(()=>document.querySelector('#pause').click());
   await wait(150);const frozen=await snapshot(p,raid);assert.equal(frozen.time,before.time);assert.deepEqual(frozen.players,before.players);
   assert.equal(await p.$eval(card,c=>c.dataset.lessonZoom),'true');assert.equal(await p.$eval(card,c=>c.dataset.lessonPage),'2');
   assert.equal(await p.$eval(card,c=>c.querySelector('.lina-mentor').dataset.pose),raid==='dsr'?'divide':'explain');
   await p.waitForFunction(c=>{const i=document.querySelector(c+' .lina-mentor-portrait');return i?.complete&&i.naturalWidth>0;},{},card);
   await p.keyboard.press('Tab');assert(await p.$eval(view,v=>v.contains(document.activeElement)));
   await p.keyboard.press('Escape');await p.waitForSelector(view,{hidden:true});
   assert(await p.$eval(selector,b=>document.activeElement===b));assert.equal((await snapshot(p,raid)).time,before.time);
   await p.click(selector);await p.click(view+' button');await p.waitForSelector(view,{hidden:true});
   await p.click(card+' .lina-lesson-prev');assert.equal(await p.$$(card+' .lina-diagram-image').then(a=>a.length),0);
   assert(await reachLessonKind(p,card,'diagram'));if(raid==='dsr'){await p.click(card+' .lina-lesson-next');await p.waitForSelector(card+' .lina-diagram-failure',{visible:true});}
   await reachLessonAction(p,card);assert.equal(await p.$eval(card,c=>c.dataset.lessonPage),'3');
   assert.equal(await p.$eval(card,c=>c.querySelector('.lina-mentor').dataset.pose),'notice');
   await p.waitForFunction(c=>{const i=document.querySelector(c+' .lina-mentor-portrait');return i?.complete&&i.naturalWidth>0;},{},card);
   assert.equal(await p.$$(card+' .lina-diagram-image').then(a=>a.length),0);
   await p.click(resume);await p.waitForFunction(c=>document.querySelector(c).hidden,{},card);
   let advanced=false;for(let i=0;i<75;i++){await wait(100);if((await snapshot(p,raid)).time>before.time+.005){advanced=true;break;}}assert(advanced,'clock did not resume');
   // A real retry from the middle teaching page must discard its picture.
   await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector(mode);
   if(raid==='tea')await p.waitForFunction(()=>window.__TEA_P3_3D__?.snapshot());
   await p.select(mode,teaching);await p.click(start);await p.waitForFunction(c=>document.querySelector(c)?.dataset.lessonPage==='1',{},card);
   await p.click(card+' .lina-lesson-next');
   if(await p.$(retry)){await p.click(retry);await p.waitForFunction(c=>document.querySelector(c)?.dataset.lessonPage==='1',{},card);assert.equal(await p.$$(card+' .lina-diagram-image').then(a=>a.length),0);assert.equal(await p.$eval(card,c=>c.querySelector('.lina-mentor').dataset.pose),'listen');}
   requests.length=0;await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector(mode);assert(await p.$eval(card,c=>c.hidden));assert.equal(requests.length,0);assert.equal(await p.$$(card+' .lina-diagram-image').then(a=>a.length),0);
   if(process.env.DIAGRAM_SCREEN){await p.select(mode,teaching);await p.click(start);await p.waitForFunction(c=>document.querySelector(c)?.dataset.lessonPage==='1',{},card);await reachLessonKind(p,card,'diagram');await p.screenshot({path:'/tmp/diagram-'+raid+'-'+(locale?'en':'tc')+'-preview.png'});await p.click(selector);await p.screenshot({path:'/tmp/diagram-'+raid+'-'+(locale?'en':'tc')+'-zoom.png'});}
   assert.deepEqual(errors,[]);console.log('PASS',raid,locale||'tc',width,geo);await p.close();
  }
 }
}finally{await browser.close();server.close();}

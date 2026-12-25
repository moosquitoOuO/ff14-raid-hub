import {reachLessonKind,reachLessonAction} from './lesson-action-helper.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const root=path.resolve('dist');
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp'};
const fixtures=process.env.LESSON_FIXTURES==='1',gate=process.env.LESSON_GATE_TEST||'';
const fixtureRows=Object.keys({tea:1,uwu:1,fru:1,dsr:1,top:1,m5s:1,m6s:1,m7s:1,m8s:1}).flatMap(raid=>['p1','p15','p2','p25','p3','p4','p4a','p4b','p5','p6','p7','p45'].map(phase=>({raid,phase,id:raid+'-'+phase,match:{tc:[],en:[]},tc:{observe:'測試觀察提示',why:'測試機制原理'},en:{observe:'Test observation',why:'Test explanation'},source:'fixture'})));
const server=http.createServer((req,res)=>{
 let name=new URL(req.url,'http://localhost').pathname.replace(/^\/ff14-raid-hub(?=\/)/,'');if(name.endsWith('/'))name+='index.html';
 if(fixtures&&name.includes('/lesson-details/')&&name.endsWith('.json')){res.writeHead(200,{'content-type':mime['.json']});res.end(JSON.stringify(fixtureRows));return;}
 const file=path.resolve(root,'.'+name);
 if(gate&&name.includes('/lesson-details/')&&name.endsWith('.json')){setTimeout(()=>{if(res.destroyed)return;if(gate==='failure'){res.writeHead(503);res.end();}else{res.writeHead(200,{'content-type':mime['.json']});res.end(gate==='missing'?'[]':fs.readFileSync(file));}},gate==='timeout'?5200:3600);return;}
 if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const cases=[
 ['sims/dsr/index.html?phase=p1&seed=5','#mentor2d-card','#mentor2d-mode','teach','#overlayStart','#mentor2d-continue','2D'],
 ['sims/top/index.html?phase=p1&seed=5','#mentor2d-card','#mentor2d-mode','teach','#overlayStart','#mentor2d-continue','2D'],
 ['sims/m5s/index.html?phase=p1&seed=5','#mentor2d-card','#mentor2d-mode','teach','#start','#mentor2d-continue','2D'],
 ['sims/fru/index.html?phase=p1&seed=5','#mentor2d-card','#mentor2d-mode','teach','#overlayStart','#mentor2d-continue','2D'],
 ['workshop/tea-p1-3d/index.html','#p1-tutorial','#tea-mode','tutorial','#tea-start','#p1-tutorial-continue','P1'],
 ['workshop/tea-p2-3d/index.html','#p2-tutorial-card','#tea-mode','tutorial','#tea-start','#p2-tutorial-continue','P2'],
 ['workshop/tea-p3-3d/index.html','#coach','#mode','teaching','#start','#continue','P3'],
 ['workshop/tea-p4-3d/index.html','.p4-coach-card','#tea-mode','tutorial','#tea-start','.p4-coach-card > button','P4'],
 ['workshop/uwu-p2-3d/index.html','#lessonCard','#mode','teach','#start','#continue','UWU'],
 ['workshop/fru-p1-3d/index.html','#lessonCard','#mode','teach','#start','#continue','FRU']
];
const snapshot=(p,type)=>p.evaluate(t=>{
 if(t==='2D'){const {x,y,elapsed,step,running}=document.documentElement.dataset;return {time:Number(elapsed),players:[x,y,step],paused:running==='false'};}
 if(t==='P1'){let s=window.__P1_VIEW__.read().state;return {time:s.t,players:s.actors,paused:s.state==='paused',rendered:window.__P1_3D__.snapshot().triangles};}
 if(t==='P2'){let s=window.__TEA_SIM__.getState();return {time:s.stageElapsed,players:s.players,paused:s.paused,rendered:window.__P2_3D__.snapshot().triangles};}
 if(t==='P3'){let s=window.__TEA_P3_3D__.snapshot();return {time:s.total,players:s.actors,paused:s.paused,rendered:s.camera?.triangles};}
 if(t==='P4'){let s=window.__P4_VIEW__.read().state;return {time:s.simTime,players:s.actors,paused:!!window.__P4_3D__.snapshot().coach,rendered:window.__P4_3D__.snapshot().renderCalls};}
 if(t==='FRU'){let s=window.__FRU_3D__.snapshot();return {time:s.elapsed,players:s.pos,paused:s.paused,rendered:s.view?.triangles};}
 let s=window.__UWU_3D__.snapshot();return {time:s.time,players:s.player,paused:s.paused,rendered:s.view?.triangles};
},type);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const waitNative=async(page,type)=>{if(type==='2D')return;await page.waitForFunction(t=>({P1:window.__P1_3D__,P2:window.__P2_3D__,P3:window.__TEA_P3_3D__,P4:window.__P4_3D__,FRU:window.__FRU_3D__,UWU:window.__UWU_3D__})[t]?.snapshot(),{timeout:20000},type);};
try{
 for(const [route,card,mode,teach,start,resume,type] of cases.filter(c=>!process.env.LESSON_ROUTE||new RegExp(process.env.LESSON_ROUTE).test(c[0]))){
  for(const [locale,width] of [['',1100],['en/',390]]){
   const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.setViewport({width,height:900});
   await page.goto(base+'/'+locale+route,{waitUntil:'domcontentloaded'});await page.waitForSelector(mode);await waitNative(page,type);assert.equal(await page.$eval(card,c=>c.hidden),true);
   assert.equal(await page.$eval(card,c=>c.dataset.lessonPage||''),'');
   await page.select(mode,teach);await page.click(start);
   const pauseSelector=await page.$('#pause')?'#pause':await page.$('#tea-pause')?'#tea-pause':null;
   async function attemptBypass(expected){
    await page.evaluate(selector=>document.querySelector(selector).click(),resume);
    if(pauseSelector)await page.click(pauseSelector);
    await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.press('KeyP');await page.keyboard.press('Space');await wait(200);
    const after=await snapshot(page,type);assert.equal(after.time,expected.time,route+' resume bypass');assert.deepEqual(after.players,expected.players,route+' bypass player move');assert.equal(after.paused,true);
   }
   if(gate){
    await page.waitForFunction(c=>document.querySelector(c)?.dataset.lessonLoading==='true',{timeout:5000},card);
    assert(await page.$eval(resume,e=>e.disabled),'pending Continue enabled');
    const pendingSnap=await snapshot(page,type);assert.equal(pendingSnap.paused,true);const pendingAction=await page.$eval(card,c=>[...c.querySelectorAll('.lina-lesson-action')].map(x=>x.textContent).join('|'));
    await attemptBypass(pendingSnap);
    await page.waitForFunction(c=>document.querySelector(c)?.dataset.lessonReady==='true',{timeout:7000},card);
    if(gate!=='delayed'){
     assert.equal(await page.$eval(card,c=>c.dataset.lessonPage||''),'');assert.equal(await page.$eval(resume,e=>e.disabled),false);assert.equal(await page.$eval(card,c=>[...c.querySelectorAll('.lina-lesson-action')].map(x=>x.textContent).join('|')),pendingAction);assert.equal(await page.$eval(card,c=>c.dataset.lessonStatus),gate==='missing'?'unmatched':'unavailable');assert(await page.$eval(card,c=>!c.querySelector('.lina-lesson-notice').hidden&&c.querySelector('.lina-lesson-notice').textContent.length>5));
     await page.click(resume);await page.waitForFunction(c=>document.querySelector(c).hidden,{},card);
     let went=false;for(let i=0;i<50;i++){await wait(100);if((await snapshot(page,type)).time>pendingSnap.time+.005){went=true;break;}}assert(went,'fallback did not resume');
     console.log(route,locale||'tc',gate,'PASS pending gate and exact fallback');await page.close();continue;
    }
   }
   await page.waitForFunction(c=>document.querySelector(c)?.dataset.lessonReady==='true',{},card);
   const readyState=await page.$eval(card,c=>({data:{...c.dataset},title:c.querySelector('#lessonTitle,#mentor2d-title,#p1-coach-title,#p2-tutorial-heading,#coachTitle,strong')?.textContent,body:c.innerText}));assert.equal(readyState.data.lessonPage,'1',route+' '+JSON.stringify(readyState));
   await wait(120);
   const before=await snapshot(page,type);assert.equal(before.paused,true,route);if(type!=='2D')assert(before.rendered>0,route+' WebGL');
   await attemptBypass(before);assert.equal(await page.$eval(card,c=>c.dataset.lessonPage),'1');
   const action=await page.$eval(card,c=>[...c.querySelectorAll('.lina-lesson-action')].map(x=>x.textContent).join('|'));
   const geometry=await page.$eval(card,c=>{const b=c.querySelector('.lina-lesson-next').getBoundingClientRect(),r=c.getBoundingClientRect(),body=c.querySelector('.lina-lesson-body');return {buttonHeight:b.height,inBounds:b.left>=r.left-1&&b.right<=r.right+1&&b.bottom<=r.bottom+1,bodyHeight:body.clientHeight,copy:body.textContent,pose:c.querySelector('.lina-mentor').dataset.pose,scroll:scrollY};});
   assert(geometry.buttonHeight>=44&&geometry.inBounds&&geometry.bodyHeight>0&&geometry.copy&&['guide','listen'].includes(geometry.pose),route+' '+JSON.stringify(geometry));
   assert(await reachLessonKind(page,card,'why'));assert.equal(await page.$eval(card,c=>c.dataset.lessonPage),'2');
   const second=await page.$eval(card,c=>({text:c.querySelector('.lina-lesson-body').textContent,pose:c.querySelector('.lina-mentor').dataset.pose}));assert(second.text&&(geometry.pose==='listen'?['explain','divide'].includes(second.pose):second.pose==='think'));
   const readable=await page.$eval(card,c=>{const b=c.querySelector('.lina-lesson-body'),pause=c.querySelector('.lina-mentor-pause');return {overflow:b.scrollHeight-b.clientHeight,font:parseFloat(getComputedStyle(b).fontSize),pause:pause?.getBoundingClientRect().height,scroll:scrollY};});assert(readable.font>=16&&readable.pause>0,route+' unreadable lesson '+JSON.stringify(readable));
   if(width<700&&readable.overflow>3){await page.focus(card+' .lina-lesson-body');await page.keyboard.press('End');await wait(160);assert(await page.$eval(card,c=>c.querySelector('.lina-lesson-body').scrollTop>0),route+' inner scroll failed');assert.equal(await page.evaluate(()=>scrollY),readable.scroll);}
   await page.keyboard.press('KeyW');await wait(150);
   const frozen=await snapshot(page,type);assert.equal(frozen.time,before.time);assert.deepEqual(frozen.players,before.players);
   while(await page.$eval(card,c=>c.dataset.lessonIndex!=='1'))await page.click(card+' .lina-lesson-prev');assert.equal(await page.$eval(card,c=>c.dataset.lessonPage),'1');
   await reachLessonAction(page,card);assert.equal(await page.$eval(card,c=>c.dataset.lessonPage),'3');
   assert.equal(await page.$eval(card,c=>[...c.querySelectorAll('.lina-lesson-action')].map(x=>x.textContent).join('|')),action);
   assert.equal(await page.$eval(card,c=>c.querySelector('.lina-mentor').dataset.pose),geometry.pose==='listen'?'notice':'careful');
   const frozen2=await snapshot(page,type);assert.equal(frozen2.time,before.time);assert.deepEqual(frozen2.players,before.players);
   assert((await page.$eval(resume,e=>e.getBoundingClientRect().height))>=44);
   const actionBounds=await page.$eval(card,c=>{const body=c.querySelector('.p1-coach-copy,.p2-tutorial-copy,#coachText,.mentor-2d-copy,p');return {bodyHeight:body?.clientHeight,cardHeight:c.clientHeight,cardScroll:c.scrollHeight-c.clientHeight};});assert(actionBounds.bodyHeight>0,route+' clipped action '+JSON.stringify(actionBounds));
   await page.click(resume);await page.waitForFunction(c=>document.querySelector(c).hidden,{},card);
   let advanced=false;for(let i=0;i<75;i++){await wait(100);if((await snapshot(page,type)).time>before.time+.005){advanced=true;break;}}assert(advanced,route+' clock did not resume');
   assert.deepEqual(errors,[],route+' '+locale);
   // Reopen the actual simulator as a fresh challenge; some native modes
   // intentionally disable the selector during a run.
   await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector(mode);await waitNative(page,type);
   assert.equal(await page.$eval(mode,e=>e.value),'challenge');assert.equal(await page.$eval(card,c=>c.hidden),true);assert.equal(await page.$eval(card,c=>c.dataset.lessonPage||''),'');
   if(pauseSelector&&(['UWU','FRU'].includes(type)||route.startsWith('sims/dsr'))){
    await page.click(start);await wait(200);await page.click(pauseSelector);await wait(120);
    const manual=await snapshot(page,type);assert.equal(manual.paused,true,route+' manual pause blocked');await page.click(pauseSelector);
    let resumed=false;for(let i=0;i<30;i++){await wait(100);if((await snapshot(page,type)).time>manual.time+.005){resumed=true;break;}}assert(resumed,route+' manual resume blocked');
   }
   if(['P2','UWU','FRU'].includes(type)||route.startsWith('sims/dsr')){
    // Real restart while paused on explanation page 2 must re-arm page 1.
    await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector(mode);await waitNative(page,type);await page.select(mode,teach);
    const retry=type==='P2'?'#tea-retry':type==='UWU'||type==='FRU'?'#retry':'#restart';await page.click(start);
    await page.waitForFunction(c=>document.querySelector(c)?.dataset.lessonPage==='1',{},card);await page.click(card+' .lina-lesson-next');
    await page.click(retry);await page.waitForFunction(c=>document.querySelector(c)?.dataset.lessonPage==='1',{},card);assert(['guide','listen'].includes(await page.$eval(card,c=>c.querySelector('.lina-mentor').dataset.pose)));
    if(type==='P2'&&locale){
      // A later, longer real role-specific instruction in a narrow phone arena.
      await page.setViewport({width:320,height:850});
      await page.evaluate(()=>window.__TEA_SIM__.testHooks.jumpToStage(10));
      await page.waitForFunction(c=>document.querySelector(c)?.dataset.lessonReady==='true'&&document.querySelector(c)?.dataset.lessonPage==='1',{},card);
      await reachLessonKind(page,card,'why');
      const long=await page.$eval(card,c=>{const x=c.querySelector('.lina-lesson-body'),r=x.getBoundingClientRect(),b=c.getBoundingClientRect();return {text:x.textContent,shown:x.clientHeight,full:x.scrollHeight,font:parseFloat(getComputedStyle(x).fontSize),contained:r.top>=b.top&&r.bottom<=b.bottom,outer:scrollY};});
      assert(long.shown>0&&long.font>=16&&long.contained,JSON.stringify(long));
      if(long.full>long.shown+3){await page.focus(card+' .lina-lesson-body');await page.keyboard.press('End');await wait(150);assert(await page.$eval(card,c=>c.querySelector('.lina-lesson-body').scrollTop>0));assert.equal(await page.evaluate(()=>scrollY),long.outer);}
      console.log('P2 EN 320px later explanation',JSON.stringify({shown:long.shown,full:long.full,font:long.font,length:long.text.length}));
    }
   }
   console.log(route,locale||'tc',width,'PASS',JSON.stringify({time:before.time,lesson:geometry.copy.slice(0,38)}));await page.close();
  }
 }
}finally{await browser.close();server.close();}

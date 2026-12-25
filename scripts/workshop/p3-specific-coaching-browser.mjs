import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const base=process.env.P3_TEST_BASE||'http://127.0.0.1:4397';
const server=process.env.P3_TEST_BASE?null:spawn('python3',['-m','http.server','4397','--bind','127.0.0.1','--directory','dist'],{stdio:'ignore'});
const b=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-backgrounding-occluded-windows','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
try{
 await wait(400);
 for(const native of [false,true]){
  const p=await b.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.setViewport({width:1200,height:920});
  const card=native?'#coach':'#mentor2d-card',resume=native?'#continue':'#mentor2d-continue',start=native?'#start':'#tea-start';
  const snap=()=>p.evaluate(n=>n?window.__TEA_P3_3D__.snapshot():window.__TEA_P3__.snapshot(),native);
  await p.goto(base+(native?'/workshop/tea-p3-3d/index.html?seed=124&phase=wormhole&role=0&mode=teaching&number=4':'/sims/tea/p3-inception/index.html'));
  if(native)await p.waitForFunction(()=>window.__TEA_P3_3D__?.snapshot().camera?.triangles>1000);
  else{await p.waitForSelector('#mentor2d-mode');await p.select('#drill','wormhole');await p.select('#number','4');await p.select('#pattern','1');await p.select('#mentor2d-mode','teach');}
  await p.click(start);
  let sawDice=false,sawMove=false,sawJump=false;
  async function currentPages(){
   await p.waitForFunction(sel=>{const c=document.querySelector(sel);return c&&!c.hidden&&c.dataset.lessonReady==='true'}, {timeout:45000},card);
   const before=await snap(),time=before.total,pages=[],images=[];
   for(;;){
    const row=await p.$eval(card,e=>({kind:e.dataset.lessonKind,copy:e.querySelector('.lina-lesson-speech')?.textContent??'',action:e.querySelector('#coachText,#mentor2d-copy')?.textContent??'',image:e.querySelector('.lina-diagram-preview img')?.src}));
    assert(row.kind,'structured lesson should load');pages.push(row.kind==='action'?row.action:row.copy);
    if(row.kind==='diagram'){images.push(row.image);await p.waitForFunction(sel=>{const im=document.querySelector(sel+' .lina-diagram-preview img');return im?.complete&&im.naturalWidth>0},{},card);}
    assert.equal((await snap()).total,time);
    assert.deepEqual((await snap()).actors,before.actors);
    if(row.kind==='action')break;
    await p.click(card+' .lina-lesson-next');
   }
   return {t:native?before.t:before.time,pages,images,before};
  }
  for(let k=0;k<8;k++){
   const lesson=await currentPages(),all=lesson.pages.join(' ');
   if(lesson.t<8.4){assert.doesNotMatch(all,/你是 4 號/);assert.match(all,/場中央/);}
   else if(!sawDice){assert.match(all,/你是 4 號/);assert.match(all,/奇數在 D 西、偶數在 B 東/);assert.match(all,/飛輪鎖定/);assert(lesson.images.some(i=>i.endsWith('wormhole.svg')));sawDice=true;}
   else if(lesson.t>=16.1&&!sawMove){
    assert.match(all,/你是 4 號/);assert.match(all,/B 與 C 之間（東南）/);assert.match(all,/先等飛輪真的通過/);assert.match(all,/暫避點/);sawMove=true;
    if(native){
     const human=lesson.before.actors[0],pt=lesson.before.marker.p;
     assert(pt[0]>50&&pt[1]>50);
     await p.click(resume);await p.click('#toggleView');
     const projected=await p.evaluate(()=>{const x=window.__TEA_P3_3D__;return x.project(x.snapshot().marker.p)});
     await p.mouse.click(...projected);await wait(1200);
     const after=await snap();
     assert(after.t>lesson.t&&after.actors[0].p[0]>human.p[0]+1&&after.actors[0].p[1]>human.p[1]+1,'real 3D pointer moves toward indicated south-east');
    }else{
     await p.click(resume);const cv=await p.$('#arena'),r=await cv.boundingBox();
     await p.mouse.click(r.x+r.width*.69,r.y+r.height*.65);await wait(900);
     const after=await snap();
     assert(after.time>lesson.t&&after.actors[0].p[0]>lesson.before.actors[0].p[0]+1&&after.actors[0].p[1]>lesson.before.actors[0].p[1]+1,'real 2D pointer moves toward indicated south-east');
    }
    console.log(native?'native 3D':'2D',lesson.t.toFixed(2),'real-input southeast move',all);
    continue;
   }else if(sawMove&&lesson.t>=20.3){
    // 2D pattern 1: north-east BJ, #3 jumps. Native seed 124 maps
    // to pattern 2: north-west BJ, #4 jumps. Same #4, different real duty.
    assert.match(all,native?/正義號在 西北/:/正義號在 東北/);
    assert.match(all,native?/你是負責引超級跳的 4 號/:/3 號引超級跳，不是你/);
    assert.match(all,/東南.*固定紅點/);
    console.log(native?'native 3D':'2D',lesson.t.toFixed(2),'personal jump assignment',all);
    sawJump=true;break;
   }
   console.log(native?'native 3D':'2D',lesson.t.toFixed(2),lesson.pages.join(' | '),lesson.images.length?'diagram':'');
   await p.click(resume);
   await p.waitForFunction(sel=>document.querySelector(sel).hidden,{},card);
  }
  assert(sawDice&&sawMove&&sawJump,'dice reveal, timed movement, and mirrored personal jump cue reached');
  assert.deepEqual(errors,[]);
  await p.close();
 }
}finally{await b.close();server?.kill();}

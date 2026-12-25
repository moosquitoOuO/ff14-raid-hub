import assert from 'node:assert/strict';
import {existsSync, statSync, createReadStream, mkdirSync} from 'node:fs';
import {createServer} from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import puppeteer from 'puppeteer-core';

const root=fileURLToPath(new URL('../',import.meta.url));
const dist=path.join(root,'dist'),base='/ff14-raid-hub/';
const chrome=process.env.CHROME_PATH||['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync);
assert.ok(chrome,'Set CHROME_PATH');
assert.ok(existsSync(path.join(dist,'en','index.html')),'Build first: GITHUB_ACTIONS=true npm run build:all');
const server=createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(!url.pathname.startsWith(base)){res.writeHead(404);res.end();return}
  let file=path.resolve(dist,decodeURIComponent(url.pathname.slice(base.length)));
  if(file!==dist&&!file.startsWith(dist+path.sep)){res.writeHead(403);res.end();return}
  if(existsSync(file)&&statSync(file).isDirectory())file=path.join(file,'index.html');
  if(!existsSync(file)){res.writeHead(404);res.end();return}
  const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg'};
  res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});createReadStream(file).pipe(res);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port+base;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const near=(a,b,tolerance=2)=>Math.abs(a-b)<=tolerance;
const snapshots=async frame=>frame.evaluate(()=>{
  const rect=selector=>{const el=document.querySelector(selector),r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
  const board=rect('#board'),aside=rect('aside'),canvas=rect(document.querySelector('.arena-box.webgl')?'#arena3d':'#fallback');
  return {width:innerWidth,height:innerHeight,board,aside,canvas,coach:rect('#coach'),skills:rect('.skills'),full:document.documentElement.dataset.full,
    cols:getComputedStyle(document.querySelector('main')).gridTemplateColumns,
    scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,
    scrollTop:scrollY,sidebarHeight:document.querySelector('aside').clientHeight,
    sidebarScroll:document.querySelector('aside').scrollHeight,sidebarOverflow:getComputedStyle(document.querySelector('aside')).overflowY,
    fallback:!document.querySelector('.arena-box.webgl')};
});
let browser;
try{
  browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const matrix=[
    ['zh-Hant',1920,1080,false],['en',1440,900,false],['en',2560,1080,false],
    ['zh-Hant',1440,900,true],['en',1440,900,true],
    ['zh-Hant',390,844,false],['en',390,844,false],['en',900,500,false],
  ];
  for(const [lang,width,height,fallback] of matrix){
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    if(fallback)await page.evaluateOnNewDocument(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.startsWith('webgl')?null:get.call(this,type,...args)}});
    await page.setViewport({width,height});
    await page.goto(origin+(lang==='en'?'en/':'')+'#/workshop/tea-p3-3d');
    const frame=await (await page.waitForSelector('iframe.workshop-game-frame')).contentFrame();
    await frame.waitForFunction(()=>window.__TEA_P3_3D__?.snapshot().frameCount>3);
    await frame.select('#phase','stasis'); await frame.select('#role','0');
    await frame.$eval('#seed',el=>{el.value='123';el.dispatchEvent(new Event('change',{bubbles:true}))});
    const before=await snapshots(frame),state=()=>frame.evaluate(()=>window.__TEA_P3_3D__.snapshot());
    const config=(await state()).config;
    assert.equal(before.fallback,fallback);
    await page.click('.workshop-game-toolbar button');
    await Promise.all([page.waitForFunction(()=>!!document.fullscreenElement),frame.waitForFunction(()=>document.documentElement.dataset.full==='true')]);
    await sleep(500);
    const full=await snapshots(frame);
    assert.equal(full.fallback,fallback);
    assert.equal(full.full,'true'); assert.ok(full.scrollWidth<=full.width+1);
    assert.ok(near(full.board.width,full.board.height));
    assert.ok(near(full.canvas.width,full.board.width-2)&&near(full.canvas.height,full.board.height-2));
    if(full.width>=880&&full.height>=520){
      assert.ok(near(full.board.left,full.width-full.aside.right),'fullscreen group must have equal outer margins');
      assert.equal(Math.round(full.aside.width),Math.round(Math.min(600,Math.max(310,full.width*.28))));
      assert.ok(full.aside.right>full.board.right);
      assert.ok(full.skills.bottom<=full.height+1,'skills must fit in desktop fullscreen');
      assert.equal(full.sidebarOverflow,'auto');
      if(full.sidebarScroll>full.sidebarHeight)assert.ok(await frame.$eval('aside',el=>{el.scrollTop=el.scrollHeight;return el.scrollTop>0}));
    }else{
      assert.ok(near(full.board.left,full.width-full.board.right));
      assert.ok(full.aside.top>=full.board.bottom);
      assert.ok(full.board.height<=full.height+1);
    }
    assert.deepEqual((await state()).config,config,'fullscreen must preserve selections');
    if(process.env.SCREENSHOT_DIR){mkdirSync(process.env.SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,`p3-${lang}-${width}-${height}-${fallback?'fallback':'native'}.png`)})}
    // Normal simulation inputs must still work after fullscreen. Choose desktop
    // cases so controls and board start are visible without a separate scroll.
    if(full.width>=880&&full.height>=520){
      await frame.click('#start'); await frame.waitForFunction(()=>window.__TEA_P3_3D__.snapshot().t>.1);
      const start=await state(); await (await frame.$(fallback?'#fallback':'#arena3d')).focus();
      await page.keyboard.down('d'); await frame.waitForFunction(p=>Math.hypot(...window.__TEA_P3_3D__.snapshot().actors[0].p.map((v,i)=>v-p[i]))>1,{},start.actors[0].p); await page.keyboard.up('d');
      if(!fallback){await page.keyboard.press('v');assert.equal((await state()).camera.overhead,true)}
      const live=await state();
      assert.ok(live.playing); assert.ok(live.t>start.t);
      await frame.select('#mode','teaching');await frame.click('#start');
      await frame.waitForFunction(()=>window.__TEA_P3_3D__.snapshot().paused,{timeout:15000});
      const paused=await state(),lesson=await snapshots(frame);
      assert.ok(near(lesson.coach.width,lesson.board.width-2)&&near(lesson.coach.height,lesson.board.height-2),'lesson must cover actual arena');
      await sleep(200);assert.equal((await state()).t,paused.t);
      await frame.click('#continue');assert.equal((await state()).paused,false);
    }
    await page.click('.workshop-game-toolbar button');
    await Promise.all([page.waitForFunction(()=>!document.fullscreenElement),frame.waitForFunction(()=>document.documentElement.dataset.full==='false')]);
    await sleep(150);
    const exited=await snapshots(frame);
    assert.ok(near(exited.board.width,before.board.width),'embedded layout must restore after exit');
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({lang,width,height,fallback,iframe:[full.width,full.height],board:Math.round(full.board.width),left:full.board.left,right:full.width-full.aside.right,sidebar:full.aside.width,stacked:full.width<880||full.height<520}));
    await page.close();
  }
  // Standalone (new tab) on a short touch viewport: the Fullscreen control
  // starts below the arena. Its own native fullscreen entry must show the
  // arena instead of carrying over the old scroll into the smaller board.
  for(const lang of ['zh-Hant','en']){
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setViewport({width:844,height:390,isMobile:true,hasTouch:true});
    await page.goto(origin+(lang==='en'?'en/':'')+'workshop/tea-p3-3d/index.html?seed=123');
    await page.waitForFunction(()=>window.__TEA_P3_3D__?.snapshot().frameCount>3);
    assert.ok(await page.evaluate(()=>matchMedia('(pointer:coarse)').matches));
    // Real control click after scrolling into its initial view, as a user does.
    await page.$eval('#full',el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    const before=await snapshots(page.mainFrame());
    assert.ok(before.scrollTop>0);
    const config=await page.evaluate(()=>window.__TEA_P3_3D__.snapshot().config);
    await page.click('#full');
    await page.waitForFunction(()=>!!document.fullscreenElement&&document.documentElement.dataset.full==='true');
    await sleep(350);
    const full=await snapshots(page.mainFrame());
    assert.ok(near(full.board.left,full.width-full.board.right));
    assert.ok(full.board.top>=-2&&full.board.bottom<=full.height+2,'standalone short fullscreen must make arena visible');
    assert.ok(full.board.height<=full.height+1&&full.aside.top>=full.board.bottom);
    assert.deepEqual(await page.evaluate(()=>window.__TEA_P3_3D__.snapshot().config),config);
    if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,`p3-standalone-${lang}-landscape.png`)});
    // Scroll normally to the exit control; it remains available below board.
    await page.click('#full');
    await page.waitForFunction(()=>!document.fullscreenElement&&document.documentElement.dataset.full==='false');
    await sleep(350);
    const exited=await snapshots(page.mainFrame());
    assert.ok(near(exited.board.width,before.board.width),'standalone normal arena dimensions restored');
    assert.ok(near(exited.scrollTop,before.scrollTop),'standalone normal scroll position restored');
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({lang,standalone:true,coarse:true,viewport:[full.width,full.height],board:[full.board.top,full.board.bottom],initialScroll:before.scrollTop,exitScroll:exited.scrollTop}));
    await page.close();
  }
  console.log('P3 real portal and standalone fullscreen regression matrix passed.');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}

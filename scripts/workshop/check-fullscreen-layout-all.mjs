import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const root=path.resolve(process.env.WORKSHOP_DIST||'dist');
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'};
const app=http.createServer((req,res)=>{
 const n=decodeURIComponent(new URL(req.url,'http://localhost').pathname.replace(/^\/ff14-raid-hub(?=\/)/,''));
 let f=path.resolve(root,'.'+n);if(f!==root&&!f.startsWith(root+'/'))return res.writeHead(403).end();
 if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
 if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
 res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'}).end(fs.readFileSync(f));
});
await new Promise(r=>app.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+app.address().port+'/ff14-raid-hub/';
const routes=[...fs.readFileSync('src/data/workshop.ts','utf8').matchAll(/id: "([\w-]+3d)",/g)].map(x=>x[1]);
assert.equal(routes.length,15);
const sizes=(process.env.FS_SIZES||'1920x1080').split(',').map(s=>s.split('x').map(Number));
const locales=(process.env.FS_LOCALES||'tc,en').split(',');
const chosen=routes.filter(r=>!process.env.FS_FILTER||new RegExp(process.env.FS_FILTER).test(r));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let failures=0;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 for(const [width,height] of sizes)for(const locale of locales)for(const route of chosen){
  const p=await browser.newPage();const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  try{
   await p.setViewport({width,height,isMobile:width<700,hasTouch:width<700});
   await p.goto(base+(locale==='en'?'en/':'')+'#/workshop/'+route,{waitUntil:'domcontentloaded'});
   const frame=await(await p.waitForSelector('iframe.workshop-game-frame',{timeout:15000})).contentFrame();
   const selectors=route==='tea1211-3d'?['#canvasWrap','.hud','#arena canvas']:route==='tea-p4-3d'?['.p4-canvas-wrap','.p4-side','.p4-canvas-wrap canvas']:route==='tea-p1-3d'||route==='tea-p2-3d'?['.arena-box','.side-dock','.arena-box canvas']:['.arena-box','aside','.arena-box canvas'];
   await frame.waitForFunction(r=>{
    try{if(r==='tea-p1-3d')return window.__P1_3D__?.snapshot().triangles>0;
    if(r==='tea-p2-3d')return window.__P2_3D__?.snapshot().triangles>0;
    if(r==='tea-p3-3d')return window.__TEA_P3_3D__?.snapshot().camera?.triangles>0;
    if(r==='tea-p4-3d')return window.__P4_3D__?.snapshot().renderCalls>0;
    if(r==='tea1211-3d')return !!document.querySelector('#arena canvas');
    if(r.startsWith('fru'))return window.__FRU_3D__?.snapshot()?.view?.webgl;
    return window.__UWU_3D__?.snapshot()?.view?.triangles>0;
    }catch{return false}
   },{timeout:25000},route);
   const meters=()=>frame.evaluate(([board,side,canvas])=>{
    const rect=e=>{const a=e?.getBoundingClientRect();return a&&[a.x,a.y,a.width,a.height].map(v=>Math.round(v*10)/10)};
    const vis=e=>!!e&&!!e.getBoundingClientRect().width&&getComputedStyle(e).display!=='none';
    const b=document.querySelector(board),s=document.querySelector(side);
    return {view:[innerWidth,innerHeight],board:rect(b),side:rect(s),canvas:[...document.querySelectorAll(canvas)].filter(vis).map(c=>[rect(c),c.width,c.height]),scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight,scrollY],mode:[document.documentElement.dataset.full,document.documentElement.dataset.p1Fullscreen,document.documentElement.dataset.p2Fullscreen,document.body.dataset.p4Fullscreen],body:rect(document.body),layout:rect(b.closest('main,.sim-main,.p4-main,.workspace'))};
   },selectors);
   const normal=await meters();
   await p.click('.workshop-game-toolbar button');
   await p.waitForFunction(()=>document.fullscreenElement?.classList.contains('workshop-game-shell')||!!document.fullscreenElement,{timeout:7000});
   await wait(500);const full=await meters();
   const [x,y,w,h]=full.board,[sx,sy,sw,sh]=full.side;
   const stacked=sy>=y+h-4;
   const groupLeft=stacked?x:Math.min(x,sx);
   const groupRight=stacked?x+w:Math.max(x+w,sx+sw);
   const groupOffset=(groupLeft+groupRight)/2-full.view[0]/2;
   const boardOffset=x+w/2-full.view[0]/2;
   const sidebarShare=sw/full.view[0];
   let teachVerified=false;
   if(process.env.FS_TEACH==='1'&&(route==='tea-p4-3d'||route.startsWith('fru')||route.startsWith('uwu'))){
    const p4=route==='tea-p4-3d',card=p4?'.p4-coach-card':'#lessonCard',resume=p4?'.p4-coach-card > button':'#continue';
    const snap=()=>frame.evaluate(r=>{
     if(r==='tea-p4-3d'){const s=window.__P4_VIEW__.read().state;return [s.simTime,s.actors]}
     if(r.startsWith('fru')){const s=window.__FRU_3D__.snapshot();return [s.elapsed,s.pos]}
     const s=window.__UWU_3D__.snapshot();return [s.time,s.player];
    },route);
    await frame.select(p4?'#tea-mode':'#mode',p4?'tutorial':'teach');
    await frame.click(p4?'#tea-start':'#start');
    await frame.waitForFunction(c=>document.querySelector(c)?.dataset.lessonPage==='1',{timeout:15000},card);
    const frozen=await snap();
    const total=Number(await frame.$eval(card,c=>c.dataset.lessonTotal));
    for(let step=1;step<=total;step++){
     const check=await frame.$eval(card,c=>{const r=c.getBoundingClientRect(),b=c.closest('.arena-box,.p4-canvas-wrap').getBoundingClientRect();return [c.dataset.lessonIndex,r.width>0&&r.height>0&&r.top>=b.top-2&&r.bottom<=b.bottom+2&&r.left>=b.left-2&&r.right<=b.right+2]});
     assert.deepEqual(check,[String(step),true]);assert.deepEqual(await snap(),frozen,'teaching time/position changed while fullscreen');
     if(step<total)await frame.click(card+' .lina-lesson-next');
    }
    await frame.click(resume);await frame.waitForFunction(c=>document.querySelector(c).hidden,{timeout:15000},card);teachVerified=true;
   }
   await p.click('.workshop-game-toolbar button');
   await p.waitForFunction(()=>document.fullscreenElement===null,{timeout:7000});
   await wait(400);const restore=await meters();
   const result={route,locale,width,height,normal,full,restore,stacked,groupOffset:Math.round(groupOffset),boardOffset:Math.round(boardOffset),sidebarShare:Math.round(sidebarShare*100),teachVerified,errors};
   console.log(JSON.stringify(result));
   if(process.env.FS_ASSERT==='1'){
    assert.ok(Math.abs(groupOffset)<=12,'layout group is not centered');
    assert.ok(stacked||sx>=x+w-2||x>=sx+sw-2,'board/sidebar overlap');
    if(!stacked){assert.ok(sidebarShare<=.40,'sidebar dominates fullscreen');assert.ok(y+h<=full.view[1]+2,'board cropped by bottom');}
    assert.ok(full.scroll[0]<=full.view[0]+2,'horizontal overflow');
    assert.ok(full.canvas.some(([r,cw,ch])=>r[2]>=w-4&&r[3]>=h-4&&cw>0&&ch>0),'actual canvas must match field');
    assert.ok(Math.abs(normal.board[2]-restore.board[2])<=3,'exit board width restoration');
    assert.ok(Math.abs(normal.board[3]-restore.board[3])<=3,'exit board height restoration');
    assert.equal(errors.length,0);
   }
  }catch(e){failures++;console.error(JSON.stringify({route,locale,width,height,error:String(e),pageErrors:errors}));}
  finally{await p.close()}
 }
}finally{await browser.close();app.close()}
if(failures)throw new Error(failures+' failed browser cases');

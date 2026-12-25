import assert from 'node:assert/strict';
import fs from 'node:fs';import http from 'node:http';import path from 'node:path';import puppeteer from 'puppeteer-core';
const root=path.resolve('dist'),prefix='/ff14-raid-hub/';
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp','.png':'image/png'};
const server=http.createServer((req,res)=>{const uri=new URL(req.url,'http://localhost').pathname;if(!uri.startsWith(prefix)){res.writeHead(404).end();return;}let name=uri.slice(prefix.length);if(!name||name.endsWith('/'))name+='index.html';const file=path.resolve(root,name);
 if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const cases=[
 {name:'fru-full',raid:'fru',route:'fru-p1-3d',locale:'',width:1440,height:900,full:true,card:'#lessonCard',image:'p1-cyclonic.svg'},
 {name:'fru-phone',raid:'fru',route:'fru-p1-3d',locale:'en/',width:390,height:844,card:'#lessonCard',image:'p1-cyclonic.svg'},
 {name:'tea-wormhole',raid:'tea',route:'tea-p3-3d',locale:'',width:1440,height:900,full:true,phase:'wormhole',card:'#coach',image:'wormhole.svg'},
 {name:'dsr-two',raid:'dsr',direct:'sims/dsr/index.html?phase=p3&seed=5',locale:'',width:390,height:844,card:'#mentor2d-card',image:'p3-arrows.svg',count:2},
 {name:'tea-inception',raid:'tea',route:'tea-p3-3d',locale:'en/',width:1100,height:850,phase:'inception',card:'#coach',image:'inception.svg'},
];
const snapshot=(frame,raid)=>frame.evaluate(r=>{if(r==='dsr'){const {x,y,elapsed,step,running}=document.documentElement.dataset;return {time:Number(elapsed),players:[x,y,step],paused:running==='false',native:true};}if(r==='fru'){const s=window.__FRU_3D__.snapshot();return {time:s.elapsed,players:s.pos,paused:s.paused,native:s.view.webgl};}const s=window.__TEA_P3_3D__.snapshot();return {time:s.total,players:s.actors.map(a=>a.p),paused:s.paused,native:s.camera?.triangles>0};},raid);
async function getPreview(f,card){
 return f.$eval(card,c=>{const image=c.querySelector('.lina-diagram-preview img'),button=image.closest('button'),caption=button.parentElement.querySelector('figcaption'),speech=c.querySelector('.lina-lesson-speech'),body=c.querySelector('.lina-lesson-body'),nav=c.querySelector('.lina-lesson-nav'),portrait=c.querySelector('.lina-mentor'),r=c.getBoundingClientRect(),i=image.getBoundingClientRect(),b=button.getBoundingClientRect(),t=caption.getBoundingClientRect(),s=speech.getBoundingClientRect(),d=body.getBoundingClientRect(),n=nav.getBoundingClientRect(),h=portrait.getBoundingClientRect(),css=getComputedStyle(button),icss=getComputedStyle(image);
 return {page:c.dataset.lessonPage,illustrated:c.hasAttribute('data-lesson-illustrated'),cardWidth:r.width,cardHeight:r.height,imageWidth:i.width,imageHeight:i.height,ratio:image.naturalWidth/image.naturalHeight,visibleImageHeight:Math.max(0,Math.min(i.bottom,d.bottom)-Math.max(i.top,d.top)),src:image.src,caption:caption.textContent,captionBelow:t.top>=b.bottom-1,bubbleBefore:s.bottom<=i.top+1,bubbleBackground:getComputedStyle(speech).backgroundColor,transparent:css.backgroundColor==='rgba(0, 0, 0, 0)'&&icss.backgroundColor==='rgba(0, 0, 0, 0)',navContained:n.top>=r.top&&n.bottom<=r.bottom+1,header:h.top>=r.top&&h.bottom<=d.top+1,headingHidden:c.querySelector('.lina-lesson-heading').getBoundingClientRect().width<=1&&!!c.querySelector('.lina-lesson-heading').textContent&&c.getAttribute('aria-labelledby')==='lina-lesson-heading',bodyHeight:d.height,overflow:body.scrollHeight-body.clientHeight,scrollCue:!c.querySelector('.lina-lesson-scroll-hint').hidden};
 });
}
try{
 for(const c of cases.filter(c=>!process.env.DIAGRAM_VIEW||new RegExp(process.env.DIAGRAM_VIEW).test(c.name))){
  const p=await browser.newPage(),requests=[],errors=[];p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().includes('/guides/'))requests.push(r.url());});
  await p.setViewport({width:c.width,height:c.height,isMobile:c.width<600,hasTouch:c.width<600,deviceScaleFactor:1});
  await p.goto(base+c.locale+(c.direct||'#/workshop/'+c.route));const frame=c.direct?p.mainFrame():await(await p.waitForSelector('iframe.workshop-game-frame')).contentFrame();
  if(c.direct)await frame.waitForSelector('#mentor2d-mode');else await frame.waitForFunction(r=>r==='fru'?window.__FRU_3D__?.snapshot()?.view.webgl:window.__TEA_P3_3D__?.snapshot()?.camera?.triangles>0,{timeout:60000},c.raid);
  assert(await frame.$eval(c.card,e=>e.hidden));assert.equal(requests.length,0);
  if(c.full){
   await p.click('.workshop-game-toolbar button.ghost-btn');await p.waitForFunction(()=>document.fullscreenElement?.classList.contains('workshop-game-shell'));
   await wait(350);
  }
  if(c.phase)await frame.select('#phase',c.phase);
  if(c.name==='fru-full')await frame.select('#role','D1');
  if(c.raid==='tea')await frame.select('#number','4');
  const mode=c.direct?'#mentor2d-mode':'#mode',resume=c.direct?'#mentor2d-continue':'#continue';
  await frame.select(mode,c.raid==='tea'?'teaching':'teach');
  await frame.click(c.direct?'#overlayStart':'#start');
  // The P3 routes reach the first suitable illustration through their actual
  // timed decision sequence, not via fabricated catalog entries.
  const card=c.card;
  let found=false;
  for(let j=0;j<12;j++){
   await frame.waitForFunction(sel=>!document.querySelector(sel).hidden&&document.querySelector(sel).dataset.lessonReady==='true',{timeout:90000},card);
   const page1=await frame.$eval(card,e=>({p:e.dataset.lessonPage,bubble:!!e.querySelector('.lina-lesson-speech'),illustrated:e.hasAttribute('data-lesson-illustrated'),headingHidden:e.querySelector('.lina-lesson-heading').getBoundingClientRect().width<=1&&!!e.querySelector('.lina-lesson-heading').textContent&&e.getAttribute('aria-labelledby')==='lina-lesson-heading'}));
   assert(!page1.illustrated);if(page1.p==='1'){assert(page1.bubble&&page1.headingHidden);const speech=await frame.$eval(card+' .lina-lesson-speech',e=>e.textContent);if(c.name==='fru-full'&&j===0)assert.match(speech,/^D1，現在我們來看暴風破的第一輪扇形。/);if(c.name==='tea-wormhole'&&await frame.$eval(card,e=>e.dataset.lessonId==='tea-p3-wormhole'))assert.match(speech,/看頭上！你是 4 號欸/);if(process.env.DIAGRAM_SCREEN&&j===0){const el=await frame.$(card);await el.scrollIntoView();await p.screenshot({path:'/tmp/readable-'+c.name+'-observe.png'});}assert.equal(await frame.$$(card+' .lina-diagram-image').then(a=>a.length),0);await frame.click(card+' .lina-lesson-next');
    if(await frame.$(card+'[data-lesson-illustrated] .lina-diagram-preview img')){await frame.waitForFunction(sel=>{const im=document.querySelector(sel+' .lina-diagram-preview img');return im?.complete&&im.naturalWidth>0;},{timeout:20000},card);
     const src=await frame.$eval(card+' .lina-diagram-preview img',i=>i.src);if(src.endsWith(c.image)){found=true;break;}
    }
    await frame.click(card+' .lina-lesson-next');
   }
   await frame.click(resume);await frame.waitForFunction(sel=>document.querySelector(sel).hidden,{},card);
  }
  assert(found,'actual guide diagram not found '+c.name);
  const before=await snapshot(frame,c.raid);assert(before.paused&&before.native);
  const g=await getPreview(frame,card);assert(g.illustrated&&g.page==='2'&&g.captionBelow&&g.bubbleBefore&&g.navContained&&g.header&&g.transparent&&g.headingHidden,JSON.stringify(g));
  assert(g.imageWidth>=g.cardWidth*.86,JSON.stringify(g));
  assert(Math.abs(g.imageWidth/g.imageHeight-g.ratio)<.025,JSON.stringify(g));
  assert(g.bubbleBackground!=='rgba(0, 0, 0, 0)'&&g.visibleImageHeight>=Math.min(g.imageHeight*.35,50),JSON.stringify(g));
  if(c.full)assert(g.imageWidth>=500,'fullscreen diagram should be wide '+JSON.stringify(g));
  if(c.width<600)assert(g.imageWidth>=270,'phone diagram should use available width '+JSON.stringify(g));
  if(c.count){
    await frame.waitForFunction(sel=>Array.from(document.querySelectorAll(sel+' .lina-diagram-preview img')).every(im=>im.complete&&im.naturalWidth>0),{},card);
    const all=await frame.$$eval(card+' .lina-diagram-figure',figs=>figs.map(f=>{const im=f.querySelector('img'),cap=f.querySelector('figcaption'),r=f.getBoundingClientRect(),i=im.getBoundingClientRect();return {w:i.width,h:i.height,n:im.naturalWidth/im.naturalHeight,top:r.top,bottom:r.bottom,caption:cap.textContent,below:cap.getBoundingClientRect().top>=i.bottom}}));
    assert.equal(all.length,c.count);assert(all.every(x=>x.w>=g.cardWidth*.86&&Math.abs(x.w/x.h-x.n)<.025&&x.caption&&x.below));assert(all[1].top>=all[0].bottom);
  }
  if(process.env.DIAGRAM_SCREEN){const el=await frame.$(card);await el.scrollIntoView();await p.screenshot({path:'/tmp/readable-'+c.name+'-preview.png'});}
  // Ensure the footer is pinned even after the phone or square illustration
  // scrolls, and Zoom remains a real readable increase.
  await frame.evaluate(sel=>{const b=document.querySelector(sel+' .lina-lesson-body');b.scrollTop=b.scrollHeight;},card);
  await wait(100);const atEnd=await getPreview(frame,card);assert(atEnd.navContained&&!atEnd.scrollCue);
  await frame.click(card+' .lina-diagram-preview');
  await frame.waitForFunction(sel=>{const v=document.querySelector(sel+' .lina-diagram-viewer'),im=v?.querySelector('img');return !v.hidden&&im?.complete&&im.naturalWidth>0;},{},card);
  const zoom=await frame.$eval(card+' .lina-diagram-viewer',v=>({w:v.querySelector('img').getBoundingClientRect().width,media:v.querySelector('.lina-diagram-viewer-media').clientWidth,close:v.querySelector('.lina-diagram-close').getBoundingClientRect().height,modal:v.getAttribute('aria-modal')}));
  assert(zoom.w>=g.imageWidth*1.2&&zoom.close>=44&&zoom.modal==='true',JSON.stringify({g,zoom}));
  await p.keyboard.press('KeyW');await p.keyboard.press('KeyP');await wait(100);const frozen=await snapshot(frame,c.raid);assert.equal(frozen.time,before.time);assert.deepEqual(frozen.players,before.players);
  if(process.env.DIAGRAM_SCREEN)await p.screenshot({path:'/tmp/readable-'+c.name+'-zoom.png'});
  await p.keyboard.press('Escape');await frame.waitForFunction(sel=>document.querySelector(sel+' .lina-diagram-viewer').hidden,{},card);assert(await frame.$eval(card+' .lina-diagram-preview',e=>document.activeElement===e));
  await frame.click(card+' .lina-lesson-next');
  assert(await frame.$eval(card,e=>e.dataset.lessonPage==='3'&&!e.hasAttribute('data-lesson-illustrated')&&e.querySelector('.lina-lesson-action-speech')?.getBoundingClientRect().height>0&&e.querySelector('.lina-lesson-original-heading')?.getBoundingClientRect().width<=1&&!!e.querySelector('.lina-lesson-original-heading')?.textContent));
  if(process.env.DIAGRAM_SCREEN){const el=await frame.$(card);await el.scrollIntoView();await p.screenshot({path:'/tmp/readable-'+c.name+'-action.png'});}
  await frame.click(resume);await frame.waitForFunction(sel=>document.querySelector(sel).hidden,{},card);
  await frame.select(mode,'challenge');assert(await frame.$eval(card,e=>e.hidden&&!e.hasAttribute('data-lesson-illustrated')));
  assert.deepEqual(errors,[]);console.log('PASS',c.name,JSON.stringify({card:[g.cardWidth,g.cardHeight],preview:[g.imageWidth,g.imageHeight],ratio:g.ratio,visible:g.visibleImageHeight,zoom:zoom.w,scroll:g.overflow}));await p.close();
 }
}finally{await browser.close();server.close();}

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import puppeteer from 'puppeteer-core';

// Real portal entry, not direct iframe navigation. Optional pre-change build
// serves from a second loopback origin so both use the actual Pages base.
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'};
async function serve(directory){
 const root=path.resolve(directory),prefix='/ff14-raid-hub/';
 assert.ok(fs.existsSync(path.join(root,'en','index.html')),'strict bilingual build required');
 const server=http.createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(!pathname.startsWith(prefix))return res.writeHead(404).end();
  let f=path.resolve(root,pathname.slice(prefix.length));
  if(f!==root&&!f.startsWith(root+path.sep))return res.writeHead(403).end();
  if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
  if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
  res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 return {server,base:'http://127.0.0.1:'+server.address().port+prefix};
}
const current=await serve(process.env.SIM_EDITORIAL_DIST||'dist');
const prior=process.env.SIM_EDITORIAL_BASELINE?await serve(process.env.SIM_EDITORIAL_BASELINE):null;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const routes=[
 {type:'2d',route:'raid/tea/p2/sim',iframe:'.sim-frame',shell:'.sim-shell',toolbar:'.sim-toolbar',fullscreen:'.sim-toolbar-group:last-child > button',feedback:'.sim-toolbar-group:last-child a[href^="#/feedback"]',feedbackFragment:'#/feedback?raid=tea&phase=p2&view=sim'},
 {type:'3d',route:'workshop/tea-p2-3d',iframe:'.workshop-game-frame',shell:'.workshop-game-shell',toolbar:'.workshop-game-toolbar',fullscreen:'.workshop-game-toolbar button',feedback:'.workshop-feedback-btn',feedbackFragment:'#/feedback?raid=tea&phase=p2&view=sim&workshop=tea-p2-3d'}
];
const sizes=(process.env.SIM_EDITORIAL_SIZES||'1440x900,390x844,320x750').split(',').map(x=>x.split('x').map(Number));
const locales=(process.env.SIM_EDITORIAL_LOCALES||'tc,en').split(',');
const themes=(process.env.SIM_EDITORIAL_THEMES||'dark,light').split(',');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const near=(x,y)=>Math.abs(x-y)<=2;
async function fresh(base,spec,locale,theme,width,height){
 const p=await browser.newPage();
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 const origin=new URL(base).origin;
 // No external requests, including feedback submits, in these tests.
 await p.setRequestInterception(true);
 p.on('request',r=>r.url().startsWith(origin)||r.url().startsWith('data:')||r.url().startsWith('blob:')?r.continue():r.abort());
 await p.setViewport({width,height,isMobile:width<600,hasTouch:width<600});
 const url=base+(locale==='en'?'en/':'')+'?theme='+theme+'#/'+spec.route;
 await p.goto(url,{waitUntil:'domcontentloaded'});
 const frame=await (await p.waitForSelector(spec.iframe,{timeout:15000})).contentFrame();
 if(spec.type==='3d'){
  await frame.waitForFunction(()=>window.__P2_3D__?.snapshot()?.triangles>0,{timeout:30000});
 }else{
  await frame.waitForFunction(()=>typeof window.__TEA_SIM__?.getState==='function',{timeout:30000});
 }
 await p.waitForFunction(()=>document.fonts.status==='loaded');
 await sleep(120);
 return {p,frame,errors};
}
function readGeometry(p,spec){
 return p.evaluate(({iframe,shell,toolbar})=>{
  const e=document.querySelector(iframe),s=document.querySelector(shell),t=document.querySelector(toolbar),a=document.querySelector('.app-shell');
  const r=e.getBoundingClientRect(),b=s.getBoundingClientRect(),tb=t.getBoundingClientRect(),h=document.querySelector('.site-header').getBoundingClientRect();
  const color=el=>getComputedStyle(el).backgroundColor;
  return {screen:[innerWidth,innerHeight],frame:[r.x,r.y,r.width,r.height],child:[e.contentWindow.innerWidth,e.contentWindow.innerHeight],
   shell:[b.x,b.y,b.width,b.height],toolbar:[tb.x,tb.y,tb.width,tb.height],header:[h.height],outerWidth:document.documentElement.scrollWidth,
   theme:document.documentElement.dataset.theme,klass:a.className,bg:color(a),bar:color(t),head:color(document.querySelector('.site-header')),
   clipped:[...t.querySelectorAll('button,a,select')].filter(x=>x.getBoundingClientRect().width>0).some(x=>{const q=x.getBoundingClientRect();return q.left<tb.left-2||q.right>tb.right+2}),
   src:e.getAttribute('src'),active:!!document.fullscreenElement,toolbarText:t.innerText};
 },spec);
}
async function checkFullscreen(p,spec){
 const before=await readGeometry(p,spec);
 await p.click(spec.fullscreen);
 await p.waitForFunction(sel=>document.fullscreenElement?.matches(sel),{timeout:8000},spec.shell);
 if(spec.type==='3d')await p.waitForFunction(sel=>document.querySelector(sel)?.getAttribute('aria-pressed')==='true',{timeout:8000},spec.fullscreen);
 // Wait for React's fullscreen-specific toolbar text and flex sizing.
 await sleep(350);
 const full=await readGeometry(p,spec);
 assert.equal(full.active,true);
 assert.ok(full.frame[2]>=before.frame[2]-2,'fullscreen reduced iframe width');
 assert.ok(full.frame[3]>0&&full.child[1]>0,'fullscreen collapsed iframe');
 assert.ok(near(full.child[0],full.frame[2])&&near(full.child[1],full.frame[3]),'iframe must occupy its captured frame');
 assert.equal(full.src,before.src,'fullscreen must keep iframe source');
 assert.equal(full.clipped,false);
 await p.click(spec.fullscreen);
 await p.waitForFunction(()=>!document.fullscreenElement,{timeout:8000});
 if(spec.type==='3d')await p.waitForFunction(sel=>document.querySelector(sel)?.getAttribute('aria-pressed')==='false',{timeout:8000},spec.fullscreen);
 await sleep(350);
 const exit=await readGeometry(p,spec);
 assert.equal(exit.active,false);
 assert.ok(near(exit.frame[2],before.frame[2])&&near(exit.frame[3],before.frame[3]),'exit must restore iframe dimensions');
 assert.equal(exit.src,before.src);
 return {before,full,exit};
}
let count=0;
try{
 for(const spec of routes.filter(r=>!process.env.SIM_EDITORIAL_TYPE||r.type===process.env.SIM_EDITORIAL_TYPE))for(const [width,height] of sizes)for(const locale of locales)for(const theme of themes){
  const tag=spec.type+'/'+locale+'/'+theme+'/'+width+'x'+height;
  let old=null;
  if(prior){
   const {p}=await fresh(prior.base,spec,locale,theme,width,height);
   try{old=await checkFullscreen(p,spec)}finally{await p.close()}
  }
  const {p,frame,errors}=await fresh(current.base,spec,locale,theme,width,height);
  try{
   if(process.env.SIM_EDITORIAL_SCREENSHOTS){
    fs.mkdirSync(process.env.SIM_EDITORIAL_SCREENSHOTS,{recursive:true});
    await p.screenshot({path:path.join(process.env.SIM_EDITORIAL_SCREENSHOTS,tag.replaceAll('/','-')+'.png'),fullPage:spec.type==='3d'});
   }
   const geom=await checkFullscreen(p,spec),{before,full}=geom;
   assert.match(before.klass,/\bsim-editorial-shell\b/);
   assert.equal(before.theme,theme);
   assert.equal(before.bg,theme==='dark'?'rgb(24, 27, 30)':'rgb(241, 234, 221)');
   assert.equal(before.bar,theme==='dark'?'rgb(36, 41, 46)':'rgb(248, 241, 229)');
   assert.equal(before.head,theme==='dark'?'rgb(30, 34, 37)':'rgb(247, 241, 229)');
   assert.ok(before.outerWidth<=width+2,tag+' outer horizontal overflow');
   assert.ok(!before.clipped,tag+' toolbar control clipped');
   assert.ok(near(before.child[0],before.frame[2])&&near(before.child[1],before.frame[3]));
   if(old)for(const stage of ['before','full']){
    assert.ok(geom[stage].frame[2]>=old[stage].frame[2]-2,tag+' reduced iframe width in '+stage);
    assert.ok(geom[stage].frame[3]>=old[stage].frame[3]-2,tag+' reduced iframe height in '+stage+' '+geom[stage].frame[3]+' < '+old[stage].frame[3]+' / '+JSON.stringify([geom[stage].toolbar,geom[stage].toolbarText,old[stage].toolbar,old[stage].toolbarText]));
   }
   const fb=await p.$eval(spec.feedback,e=>({href:e.getAttribute('href'),target:e.target}));
   assert.deepEqual(fb,{href:spec.feedbackFragment,target:'_blank'},'feedback source is intact');
   const localeLink=await p.$eval('.locale-toggle',e=>e.href);
   assert.equal(new URL(localeLink).hash,'#/'+spec.route);
   assert.equal(new URL(localeLink).pathname,locale==='en'?'/ff14-raid-hub/':'/ff14-raid-hub/en/');
   // Portal theme changes without reloading or replacing the running iframe.
   await p.click('.theme-toggle');
   const nextTheme=theme==='dark'?'light':'dark';
   await p.waitForFunction(t=>document.documentElement.dataset.theme===t,{},nextTheme);
   await frame.waitForFunction(t=>document.documentElement.dataset.theme===t,{timeout:8000},nextTheme);
   assert.equal((await readGeometry(p,spec)).src,before.src,'theme toggle reloaded the iframe');
   if(spec.type==='2d'){
    // Actual adjacent control targets (not hardcoded hidden links).
    const next=await p.$eval('.phase-navigation--simulator a[rel=next]',e=>e.getAttribute('href'));
    await p.click('.phase-navigation--simulator a[rel=next]');
    await p.waitForFunction(h=>location.hash===h,{},next);
    await p.select('.sim-toolbar select','p2');
    await p.waitForFunction(()=>location.hash==='#/raid/tea/p2/sim');
   }else{
    await p.click('.workshop-trainer .back-link');
    await p.waitForFunction(()=>location.hash==='#/workshop');
    await p.waitForSelector('.workshop-list');
   }
   assert.deepEqual(errors,[]);
   console.log('PASS',tag,'frame',before.child.join('x'),'fullscreen',full.child.join('x'),old?'baseline '+old.before.child.join('x')+' / '+old.full.child.join('x'):'');count++;
  }finally{await p.close()}
 }
}finally{await browser.close();current.server.close();prior?.server.close();}
console.log('PASS cases:',count);

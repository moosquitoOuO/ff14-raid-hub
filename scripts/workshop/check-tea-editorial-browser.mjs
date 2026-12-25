import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import puppeteer from 'puppeteer-core';
const root=path.resolve(process.env.WORKSHOP_DIST||'dist'),prefix='/ff14-raid-hub/';
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 const n=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(!n.startsWith(prefix))return res.writeHead(404).end();
 let f=path.resolve(root,n.slice(prefix.length));if(f!==root&&!f.startsWith(root+'/'))return res.writeHead(403).end();
 if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
 if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
 res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'}).end(fs.readFileSync(f));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const cases=[...['p1','p15','p2','p3','p4'].map(x=>['2d-'+x,'raid/tea/'+x+'/sim']),...['tea-p1-3d','tea1211-3d','tea-p2-3d','tea-p3-3d','tea-p4-3d'].map(x=>[x,'workshop/'+x])];
const chosen=cases.filter(([x])=>!process.env.TEA_STYLE_FILTER||new RegExp(process.env.TEA_STYLE_FILTER).test(x)),sizes=(process.env.TEA_STYLE_SIZES||'1440x900').split(',').map(x=>x.split('x').map(Number)),locales=(process.env.TEA_STYLE_LOCALES||'tc').split(',');
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{for(const [w,h] of sizes)for(const locale of locales)for(const [id,url] of chosen){
 const p=await browser.newPage();const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 try{
  await p.setViewport({width:w,height:h,isMobile:w<700,hasTouch:w<700});
  await p.goto(base+(locale==='en'?'en/':'')+'#/'+url,{waitUntil:'domcontentloaded'});
  const frame=await(await p.waitForSelector('iframe',{timeout:20000})).contentFrame();
  const old3d=id==='tea1211-3d'||id==='tea-p3-3d';
  const board=id==='tea1211-3d'?'#canvasWrap':id==='tea-p3-3d'?'#board':id.endsWith('p4')||id==='tea-p4-3d'?'.p4-canvas-wrap':id.endsWith('p3')?'.board,.arena-box':'.arena-box,.board,.arena-wrap';
  const settings=id==='tea1211-3d'?'.settings':id==='tea-p3-3d'?'.controls':'body > .tea-controls';
  const role=old3d?'#role':'#tea-role';
  const start=old3d?'#start':'#tea-start';
  const panel=id==='tea1211-3d'?'.hud':id==='tea-p3-3d'?'aside':'.tea-readout';
  const heading=id==='tea1211-3d'?'.brand strong':id==='tea-p3-3d'?'header h1':'.tea-shell-heading h1';
  await frame.waitForSelector(role,{visible:true,timeout:20000});
  if(id==='tea-p1-3d')await frame.waitForFunction(()=>window.__P1_3D__?.snapshot().triangles>0,{timeout:20000});
  if(id==='tea-p2-3d')await frame.waitForFunction(()=>window.__P2_3D__?.snapshot().triangles>0,{timeout:20000});
  if(id==='tea-p3-3d')await frame.waitForFunction(()=>window.__TEA_P3_3D__?.snapshot().camera?.triangles>0,{timeout:20000});
  if(id==='tea-p4-3d')await frame.waitForFunction(()=>window.__P4_3D__?.snapshot().renderCalls>0,{timeout:20000});
  if(id==='tea1211-3d')await frame.waitForSelector('#arena canvas',{timeout:20000});
  const metrics=()=>frame.evaluate(({board,role,settings,panel,heading,start})=>{
   const b=document.querySelector(board),r=document.querySelector(role),s=document.querySelector(settings),u=document.querySelector(panel),a=document.querySelector(heading),go=document.querySelector(start),rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(x=>Math.round(x*10)/10)};
   const sty=(e,prop)=>getComputedStyle(e)[prop];
   return {theme:document.documentElement.dataset.theme,body:sty(document.body,'backgroundColor'),roleRadius:sty(r,'borderRadius'),controlRadius:sty(go,'borderRadius'),roleSize:rect(r),settings:rect(s),panel:rect(u),board:rect(b),headingFont:sty(a,'fontFamily'),heading:rect(a),view:[innerWidth,innerHeight],scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],title:a.textContent,style:!!document.querySelector('link[href*="tea-shared/editorial.css"]')};
  },{board,role,settings,panel,heading,start});
  await wait(150);
  const dark=await metrics();
  if(process.env.TEA_STYLE_SCREENSHOTS&&(/p2|p3|1211/.test(id))&&w>=1000)await p.screenshot({path:path.join(process.env.TEA_STYLE_SCREENSHOTS,id+'-'+locale+'-'+dark.theme+'-'+w+'.png')});
  await p.click('.theme-toggle');await frame.waitForFunction(t=>document.documentElement.dataset.theme!==t,{},dark.theme);await wait(150);const light=await metrics();
  if(process.env.TEA_STYLE_SCREENSHOTS&&(/p2|p3|1211/.test(id))&&w>=1000)await p.screenshot({path:path.join(process.env.TEA_STYLE_SCREENSHOTS,id+'-'+locale+'-'+light.theme+'-'+w+'.png')});
  if(process.env.TEA_STYLE_ASSERT==='1'){
   for(const m of [dark,light]){assert.ok(m.style,'shared TEA stylesheet not attached');assert.ok(m.scroll[0]<=m.view[0]+2,'horizontal overflow '+JSON.stringify(m));assert.ok(m.board[2]>240&&m.board[3]>200,'arena too small');assert.ok(parseFloat(m.roleRadius)<=6&&parseFloat(m.controlRadius)<=6,'old round controls');assert.ok(m.roleSize[2]>0&&m.roleSize[3]>=32);assert.equal(m.body,m.theme==='light'?'rgb(241, 234, 221)':'rgb(24, 27, 30)');}
  }
  // The selector and start must remain actionable, not presentation duplicates.
  const choices=await frame.$eval(role,r=>[...r.options].map(o=>o.value));await frame.select(role,choices[Math.min(2,choices.length-1)]);
  const clock=id==='tea1211-3d'?'#time':id==='tea-p3-3d'?'#clock':'#tea-time';
  await frame.$eval(start,e=>e.scrollIntoView({block:'center',inline:'nearest'}));
  await frame.click(start);
  if(id==='tea-p3-3d'){
   // The native start is below the fold in the embedded view. Read the
   // authoritative engine instead of a possibly throttled visible clock.
   if(!await frame.evaluate(()=>window.__TEA_P3_3D__.snapshot().playing)){await frame.focus(start);await p.keyboard.press('Space')}
   await frame.waitForFunction(()=>{const s=window.__TEA_P3_3D__.snapshot();return s.playing&&s.total>0},{timeout:30000});
  }else{
   const first=await frame.$eval(clock,e=>e.textContent);
   await frame.waitForFunction((sel,t)=>document.querySelector(sel)?.textContent!==t,{timeout:20000},clock,first);
  }
  await pageKey('d');
  async function pageKey(key){await p.keyboard.down(key);await wait(180);await p.keyboard.up(key)}
  assert.equal(errors.length,0,errors.join(';'));
  console.log(JSON.stringify({id,locale,w,h,dark,light,started:true,errors}));
 }finally{await p.close()}
}}finally{await browser.close();server.close()}

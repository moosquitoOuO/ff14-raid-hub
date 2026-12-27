import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import puppeteer from 'puppeteer-core';
import {getPhases} from '../../src/content/raids/m9s/realtime/phases.mjs';
const root=resolve('dist'),prefix='/ff14-raid-hub/',mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix))throw Error('prefix');let f=resolve(root,u.pathname.slice(prefix.length));if(f!==root&&!f.startsWith(root+'/'))throw Error('path');if((await stat(f)).isDirectory())f+='/index.html';res.setHeader('Content-Type',mime[extname(f)]||'application/octet-stream');res.end(await readFile(f));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const seed='1',phase=getPhases(seed).find(p=>p.id==='m12a-orbs'),expected=phase.steps[0].propsAt({},phase.steps[0],0);
assert.equal(expected.length,2);assert.ok(expected.every(p=>p.y<-15));
try{
 for(const locale of ['','en/']){
  const page=await browser.newPage();page.setDefaultTimeout(60000);await page.setViewport({width:1280,height:950});
  try{
   await page.goto(base+locale+'sims/m12s/index.html?phase=m12a-orbs&seed='+seed+'&role=MT',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.__HEAVYWEIGHT_2D__?.snapshot());
   // Confirm actual colored pixels at the two out-of-arena actor positions,
   // not just metadata. Background is RGB(17,23,32); label pixels don't count.
   const results=await page.evaluate(expected=>{const c=document.querySelector('#arena'),ctx=c.getContext('2d');return expected.map(p=>{const x=Math.round(300+p.x*600/44),y=Math.round(300+p.y*600/44),d=ctx.getImageData(x-8,y-8,16,16).data;let n=0;for(let i=0;i<d.length;i+=4){if(p.label==='Purple'?d[i]>110&&d[i+2]>140&&d[i+2]>d[i+1]*1.25:d[i+1]>130&&d[i+1]>d[i]*1.25)n++;}return {label:p.label,coloredPixels:n};});},expected);
   assert.ok(results.every(p=>p.coloredPixels>15),JSON.stringify(results));
   console.log(locale||'tc','2D native out-of-floor pixels',JSON.stringify(results));
   await page.goto(base+locale+'workshop/m12s-m12a-orbs-3d/index.html?seed='+seed+'&role=MT',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.__REALTIME_3D__?.snapshot()?.view?.webgl===true);
   const scene=await page.evaluate(expected=>{const w=window.__REALTIME_3D__,v=w.snapshot().view,b=document.querySelector('#arena3d').getBoundingClientRect();return {props:v.visibleProps,projected:expected.map(p=>{const q=w.project(p.x,p.y);return q.x>=b.left&&q.x<=b.right&&q.y>=b.top&&q.y<=b.bottom;})};},expected);
   assert.equal(scene.props.length,2);assert.ok(scene.props.every(p=>p.y<-15&&p.model));assert.ok(scene.projected.every(Boolean),JSON.stringify(scene));
   console.log(locale||'tc','3D native out-of-floor actor cues',JSON.stringify(scene));
  }finally{await page.close()}
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}

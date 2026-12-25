import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=resolve('dist'), mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/'){res.setHeader('Content-Type','text/html');res.end('<html><body><div id="native" style="width:640px;height:640px;position:relative"></div><div id="fallback" style="width:640px;height:640px;position:relative"></div></body></html>');return;}
 const file=resolve(root,'.'+path);if(!file.startsWith(root+'/'))throw Error();res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const lang of ['','/en']){
  const page=await browser.newPage();await page.setViewport({width:1200,height:850});
  await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith(base)?r.continue():r.abort());
  await page.goto(base);
  const result=await page.evaluate(async lang=>{
   const {Arena3D,Arena2D}=await import(lang+'/workshop/fru-shared/arena.mjs');
   const {getPhases}=await import(lang+'/sims/fru/phases.mjs');
   const arena=new Arena3D(document.getElementById('native')),flat=new Arena2D(document.getElementById('fallback'));
   const colors=[],original=CanvasRenderingContext2D.prototype.fill;
   CanvasRenderingContext2D.prototype.fill=function(...args){if(this.canvas===flat.canvas&&['#fff1af','#d286e5'].includes(this.fillStyle))colors.push(this.fillStyle);return original.apply(this,args);};
   const variants={};
   for(let seed=0;seed<20&&Object.keys(variants).length<2;seed++){
    const phase=getPhases(seed).find(p=>p.id==='p5'),cp=phase.checkpoints.find(c=>phase.steps[c.index+2]?.wingCueAt);
    if(!cp)continue;
    const first=phase.steps[cp.index+2],second=phase.steps[cp.index+3],third=phase.steps[cp.index+4];
    const key=first.wingCueAt(0).light?'light':'dark';if(variants[key])continue;
    const frames=[];
    for(const [step,t] of [[first,0],[first,first.sec*2/3-.01],[first,first.sec*2/3],[second,0],[third,0]]){
     const f={phase,step,pos:step.targets,mem:{facing:{},action:{}},t,elapsed:t,state:'running',hero:'D1',hints:false,flash:[]};arena.render(f);colors.length=0;flat.render(f);
     frames.push({native:arena.snapshot().webgl,towers:arena.snapshot().visibleProps.filter(p=>p.model==='tower').length,glow:arena.boss.wings.filter(w=>w.o.visible).map(w=>w.wm.color.getHexString()),cue:arena.snapshot().bossWingCue,flat:[...colors]});
    }
    variants[key]={seed,checkpoint:cp.index,frames};
   }
   arena.destroy();flat.destroy();return variants;
  },lang);
  for(const key of ['light','dark']){
   const v=result[key];assert.ok(v);
   assert.deepEqual(v.frames.map(f=>f.towers),[2,2,3,2,1]);
   assert.ok(v.frames.every(f=>f.native));
   const first=key==='light'?'fff1af':'d286e5',other=key==='light'?'d286e5':'fff1af';
   assert.ok(v.frames[0].glow.includes(first)&&!v.frames[0].glow.includes(other));
   assert.ok(v.frames[2].glow.includes(first)&&v.frames[2].glow.includes(other));
   assert.ok(v.frames[3].glow.includes(other)&&!v.frames[3].glow.includes(first));
   assert.equal(v.frames[4].glow.length,0);
   assert.ok(v.frames[0].flat.includes('#'+first)&&!v.frames[0].flat.includes('#'+other));
   assert.ok(v.frames[2].flat.includes('#'+first)&&v.frames[2].flat.includes('#'+other));
   assert.ok(v.frames[3].flat.includes('#'+other)&&!v.frames[3].flat.includes('#'+first));
   console.log(lang||'TC',key,'actual native WebGL + fallback raster cue render PASS',v.seed,v.checkpoint);
  }
  await page.close();if(!process.env.FRU_CUE_LIVE)continue;
  // Real route challenge inputs for both variants; validate the live HUD and stage timing.
  for(const [key,v] of Object.entries(result)){
   const p=await browser.newPage();await p.setViewport({width:1200,height:850});
   await p.setRequestInterception(true);p.on('request',r=>r.url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+lang+'/workshop/fru-p5-3d/index.html?audit=1&seed='+v.seed+'&checkpoint='+v.checkpoint+'&role=D1');
   await p.waitForFunction(()=>window.__FRU_3D__?.snapshot()?.view.webgl);
   await p.select('#role','D1');await p.click('#start');
   await p.waitForFunction(()=>window.__FRU_3D__.snapshot().elapsed>.1);
   const before=await p.evaluate(()=>window.__FRU_3D__.snapshot().pos.D1);await p.focus('#arena3d');await p.keyboard.down('d');await p.waitForFunction(b=>Math.hypot(...window.__FRU_3D__.snapshot().pos.D1.map((v,i)=>v-b[i]))>.2,{},before);await p.keyboard.up('d');
   await p.waitForFunction(()=>{const s=window.__FRU_3D__.snapshot();return !!s.view.bossWingCue&&s.t<4.7;},{timeout:120000});
   const first=await p.evaluate(()=>({view:window.__FRU_3D__.snapshot().view,mechanic:document.querySelector('#mechanic').textContent,status:document.querySelector('#partyStatus').textContent}));
   assert.equal(first.view.visibleProps.filter(p=>p.model==='tower').length,2);
   assert.equal(first.mechanic,lang?'Wings Dark and Light':'光與暗的孤翼');
   assert.ok(!/安區待機|4點|8點|Wait in safe|o.clock/.test(first.status));
   assert.deepEqual(first.view.bossWingCue,{light:key==='light',dark:key==='dark'});
   await p.waitForFunction(()=>{const q=window.__FRU_3D__.snapshot().view.bossWingCue;return q?.light&&q?.dark;},{timeout:120000});
   const late=await p.evaluate(()=>window.__FRU_3D__.snapshot().view);
   assert.equal(late.visibleProps.filter(p=>p.model==='tower').length,3);
   await p.close();console.log(lang||'TC',key,'real challenge D key, no tactical HUD, second/third tower sequence PASS');
  }
 }
}finally{await browser.close();server.close();}

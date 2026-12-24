import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const dist=resolve('dist'),prefix='/ff14-raid-hub/';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{let file=new URL(req.url,'http://localhost').pathname;if(!file.startsWith(prefix))throw Error();file=resolve(dist,file.slice(prefix.length)+(file.endsWith('/')?'index.html':''));if(!file.startsWith(dist+'/'))throw Error();res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
try{
 for(const kind of (process.env.FRU_HOURGLASS_VIEWS||'native-tc,fallback-en,direct-tc').split(',')){
  const native=kind.startsWith('native'),direct=kind.startsWith('direct'),locale=kind.endsWith('en')?'en/':'';
  const p=await browser.newPage();await p.setViewport({width:1440,height:900});
  const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  // Instrument the actual Canvas 2D vector drawing commands, including
  // the arena texture used by WebGL. No simulation state is changed.
  await p.evaluateOnNewDocument((fallback)=>{
   if(fallback){const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...xs){return /^webgl/i.test(type)?null:get.call(this,type,...xs)};}
   const proto=CanvasRenderingContext2D.prototype,stroke=proto.stroke,fillRect=proto.fillRect;
   window.__ringCalls=[];window.__pulseCalls=[];
   const cap=(a,v)=>{a.push(v);if(a.length>100)a.shift();};
   proto.stroke=function(...args){
    if(this.strokeStyle==='#ffe367'||this.strokeStyle==='#78c6ff'){
     const m=this.getTransform();cap(window.__ringCalls,{color:this.strokeStyle,a:m.a,b:m.b,alpha:this.globalAlpha,time:performance.now()});
    }
    return stroke.apply(this,args);
   };
   proto.fillRect=function(...args){
    if(this.fillStyle==='#ff9657d0'||this.fillStyle==='rgba(255, 150, 87, 0.815686)'||String(this.fillStyle).startsWith('rgba(255, 150, 87,')){
     const m=this.getTransform();cap(window.__pulseCalls,{width:args[2],height:args[3],a:m.a,b:m.b,alpha:this.globalAlpha,time:performance.now()});
    }
    return fillRect.apply(this,args);
   };
  },!native&&!direct);
  try{
   await p.goto(base+locale+(direct?'#/raid/fru/p3/sim':'#/workshop/fru-p3-3d'));
   const iframe=await p.waitForSelector('iframe');const f=await iframe.contentFrame();
   await f.waitForFunction((direct)=>direct?document.documentElement.dataset.phase==='p3':!!window.__FRU_3D__?.snapshot(),{timeout:60000},direct);
   await f.evaluate(direct=>{const input=document.querySelector('#seed');input.value='17';input.dispatchEvent(new Event('change',{bubbles:true}));},direct);
   if(native){
    assert.equal(await f.evaluate(()=>window.__FRU_3D__.snapshot().view.webgl),true);
    await f.click('#top');
   }
   if(!native&&!direct)assert.equal(await f.evaluate(()=>window.__FRU_3D__.snapshot().view.webgl),false);
   await f.click('#start');
   await f.waitForFunction(()=>window.__ringCalls.length>=9,{timeout:120000});
   const rings=await f.evaluate(()=>window.__ringCalls);
   assert(rings.some(r=>r.color==='#ffe367')&&rings.some(r=>r.color==='#78c6ff'),'both direction colors');
   await f.click('#pause');
   await f.waitForFunction(()=>document.documentElement.dataset.running==='false');
   const paused=await f.evaluate(()=>({clock:document.documentElement.dataset.elapsed,view:window.__FRU_3D__?.snapshot()?.view.visibleProps.filter(p=>p.rotationCue),ring:window.__ringCalls.at(-1)}));
   await pause(250);
   const pausedLater=await f.evaluate(()=>({clock:document.documentElement.dataset.elapsed,view:window.__FRU_3D__?.snapshot()?.view.visibleProps.filter(p=>p.rotationCue),ring:window.__ringCalls.at(-1)}));
   assert.equal(paused.clock,pausedLater.clock);assert.deepEqual(paused.view,pausedLater.view);assert.equal(paused.ring.a,pausedLater.ring.a);assert.equal(paused.ring.b,pausedLater.ring.b);
   await f.click('#pause');
   await f.waitForFunction(([a,b])=>window.__ringCalls.some(r=>r.time>performance.now()-100&&Math.abs(r.a-a)>.1&&Math.abs(r.b-b)>.1),{timeout:10000},[paused.ring.a,paused.ring.b]);
   await f.waitForFunction(()=>window.__pulseCalls.length>0,{timeout:60000});
   const pulse=await f.evaluate(()=>window.__pulseCalls);
   assert(pulse.some(r=>r.width===60&&r.height===5),'actual first laser dimensions');
   await f.waitForFunction(()=>window.__pulseCalls.some(r=>r.width===50&&r.height===5),{timeout:60000});
   if(!direct){
    const v=await f.evaluate(()=>window.__FRU_3D__.snapshot());
    assert.equal(v.mode,'challenge');assert.equal(v.lesson,null);
   }
   assert.deepEqual(errors,[]);console.log(kind,'PASS vector rings both colors, pause freeze, actual first and later pulse geometry');
  }finally{await p.close();}
 }
}finally{await browser.close();server.close();}

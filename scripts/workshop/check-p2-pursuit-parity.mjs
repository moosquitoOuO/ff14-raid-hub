// Bilingual 2D/3D stage-boundary parity through production raid hub paths.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const root=path.resolve('dist');
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'};
const server=http.createServer((req,res)=>{
 let name=new URL(req.url,'http://localhost').pathname.replace(/^\/ff14-raid-hub(?=\/)/,'');
 if(name.endsWith('/'))name+='index.html';const file=path.resolve(root,'.'+name);
 if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+'/ff14-raid-hub/';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const views=[];
try {
 for(const locale of ['','en/'])for(const three of [false,true]){
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+locale+'#/'+(three?'workshop/tea-p2-3d':'raid/tea/p2/sim'));
  const frame=await(await page.waitForSelector(three?'iframe.workshop-game-frame':'iframe.sim-frame')).contentFrame();await frame.waitForFunction(()=>window.__TEA_SIM__);
  if(three)await page.bringToFront();
  if(three)await frame.waitForFunction(()=>__P2_3D__?.snapshot().triangles>1000,{timeout:90000});
  views.push({page,frame,locale,three,errors});
 }
 const roles=['MT','ST','D1','D2','D3','D4','H1','H2'];let n=0;
 for(const seed of (process.env.PULL_PARITY_SEEDS||'1,2').split(',').map(Number))for(const role of roles)for(const mode of ['dps_to_tn','vaccine_to_poison']){
  const run=async({frame})=>frame.evaluate(({seed,role,mode})=>{
   const sim=__TEA_SIM__,h=sim.testHooks,trace=[];
   const snapshot=()=>{const s=sim.getState(),p=s.players;return {
    stage:s.stageIdx,clock:s.stageElapsed,ended:s.ended,players:Object.fromEntries(Object.entries(p).map(([k,v])=>[k,[v.x,v.y,v.facing,v.poison,v.poisonTimer,v.vaccine,v.alive]])),
    bosses:Object.fromEntries(Object.entries(s.bosses).map(([k,v])=>[k,[v.x,v.y,v.facing]])),
    shieldBroken:s.shieldBroken,shieldHitRoles:s.shieldHitRoles,spinLocked:s.spinLocked,punchResolved:s.punchResolved,jumpSnapshot:s.jumpSnapshot,ray:s.rayDirection,pass:s.passedThisStage,ice:s.waterTornadoes.map(w=>[w.x,w.y])};
   };
   h.resetDemoForTest(seed,role,mode);let previous=-1;
   while(!sim.getState().ended){
    let s=sim.getState();if(s.stageIdx!==previous){trace.push(snapshot());previous=s.stageIdx;}
    const remaining=s.stageDuration-s.stageElapsed;
    // Record internal pursuit and cast-lock samples, not only final positions.
    h.stepForTest(Math.max(.05,Math.min(1,Math.ceil(remaining/.05)*.05)));
    trace.push(snapshot());
    if(trace.length>300)throw Error('non-terminating test');
   }
   const title=document.querySelector('#modalTitle').textContent;
   return {trace,success:/示範完成|Demonstration complete|Demo complete/i.test(title),stage:sim.getState().stageIdx,title};
  },{seed,role,mode});
  const results=[];for(const view of views)results.push(await run(view));
  for(const r of results){assert.equal(r.stage,12);assert.ok(r.success,r.title);}
  for(const r of results.slice(1))assert.deepEqual(r.trace,results[0].trace,seed+' '+role+' '+mode);
  n++;if(n%8===0)console.log('identical TC/EN 2D/3D full paths and interval samples',n);
 }
 for(const view of views)assert.deepEqual(view.errors,[]);
 console.log('bilingual four-route parity',n,'full runs each');
}finally{await browser.close();server.close();}

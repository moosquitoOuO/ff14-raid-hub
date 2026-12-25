import {reachLessonAction} from './lesson-action-helper.mjs';
// Real browser and actual trusted keyboard/mouse input against the generated
// workshop entry. The clock is stepped only by the external test harness; no
// model state, movement or skill bypass is used. Engine exhaustive test is separate.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css'};
const server=http.createServer((req,res)=>{if(req.url==="/fullscreen-host"){res.setHeader("content-type","text/html");res.end('<!doctype html><style>body{margin:0}#shell{width:950px;height:680px;background:#111}#shell:fullscreen{width:100vw;height:100vh}iframe{width:100%;height:calc(100% - 36px);border:0}</style><div id="shell"><button id="full" onclick="shell.requestFullscreen()">Fullscreen</button><iframe allowfullscreen src="/public/workshop/tea-p1-3d/index.html?seed=77"></iframe></div>');return;}const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/')||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.statusCode=404;res.end();return;}res.setHeader('content-type',mime[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const errors=[];
function virtualRAF(){let now=performance.now(),q=[],id=0;Object.defineProperty(performance,'now',{value:()=>now});window.requestAnimationFrame=cb=>{q.push([++id,cb]);return id};window.cancelAnimationFrame=n=>{q=q.filter(a=>a[0]!==n)};
  window.__advance=(seconds,render=true)=>{let left=seconds*1000;while(left>.001){const step=Math.min(100,left);now+=step;left-=step;const a=q;q=[];for(const entry of a){const f=entry[1];if(render||f.name==='frame')f(now);else q.push(entry)}}};
}
const roles=['MT','ST','H1','H2','D1','D2','D3','D4'];
function rotation(p,deg){const a=deg*Math.PI/180;return [p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a)]}
const state=page=>page.evaluate(()=>{const v=window.__P1_VIEW__.read(),s=v.state;return {t:s.t,state:s.state,deg:s.deg,seed:v.seed,pair:s.orbPair,role:v.role,players:s.actors,mistakes:s.mistakes,log:s.log,coach:window.__P1_TEACHING__.snapshot(),view:window.__P1_3D__?.snapshot()}});
async function open(role,seed,mode='challenge',fallback=false){
 const p=await browser.newPage();p.on('pageerror',e=>errors.push(e.message));await p.setViewport({width:1440,height:950});
 await p.evaluateOnNewDocument(virtualRAF);if(fallback)await p.evaluateOnNewDocument(()=>{const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(type.startsWith('webgl'))return null;return orig.call(this,type,...args)}});
 await p.goto(base+'/public/workshop/tea-p1-3d/index.html?seed='+seed+'&mode='+mode);
 await p.waitForFunction(()=>window.__P1_TEACHING__,{polling:50});await p.select('#tea-role',role);await p.evaluate(()=>window.__advance(.01));
 assert.equal((await state(p)).state,'ready');
 const canvas=await p.$(fallback?'#arena':'#p1-3d-canvas');assert.ok(canvas);
 if(!fallback){await p.click('.p1-camera button');await p.evaluate(()=>window.__advance(.01));assert.ok((await state(p)).view.overhead)}
 return {p,canvas};
}
async function advance(p,to,render=false){const s=await state(p);if(s.state==='running'&&to>s.t)await p.evaluate(({seconds,render})=>{window.__advance(seconds,false);if(render)window.__advance(.001,true)}, {seconds:to-s.t,render});}
async function runRole(role,seed){
 const {p,canvas}=await open(role,seed);try{
  const before=await state(p);assert.equal(before.seed,seed);const ortho=await canvas.boundingBox(),aspect=ortho.width/ortho.height;
  const clickAt=async pos=>{const [x,z]=rotation(pos,before.deg);await p.mouse.click(ortho.x+ortho.width*(.5+x*20/(50*Math.max(aspect,1))),ortho.y+ortho.height*(.5+z*20/(50*Math.max(1,1/aspect))));};
  const group={ST:[.12,.48],H1:[-.13,.50],H2:[.15,.50],D1:[-.065,.49],D2:[.065,.49],D3:[0,.39],D4:[-.17,.50]},end={ST:[-.71,.48],H2:[-.63,.52],D1:[-.65,.47],D2:[-.67,.43],D3:[-.58,.48],D4:[-.62,.40]},bait={D3:0,D4:1,H2:2},first=[[-.36,-.66],[-.84,-.20],[.84,-.20]],second=[[0,.14],[-.76,.38],[.76,.38]];
  const plan=[
    [8,'key','e'],[19.50,'move',role==='MT'?[0,.88]:role==='ST'?[.12,-.04]:role in bait?first[bait[role]]:group[role]],
    [20,'key',role==='ST'?'q':null],[25,'key','x'],[30.5,'move',role==='ST'?[.12,.48]:null],[30.65,'key',role==='MT'?'q':null],
    [33.06,'move',role in bait?second[bait[role]]:null],[34,'key',role.startsWith('D')?'q':null],[35.5,'key',role==='MT'?'q':null],
    [38.76,'move',role==='MT'?null:group[role]],[40.2,'key','e'],[40.5,'key',role==='H2'?'q':null],
    [41.65,'move',role==='H1'?[-.38,.63]:null],[41.68,'key',role==='H1'?'q':null],[43.02,'move',role==='H1'?[-.46,.77]:null],
    [45.32,'move',role==='H1'?null:role==='MT'?[-.28,.90]:[group[role][0],.78]],
    [46.36,'move',role==='H1'?null:role==='MT'?[-.52,.80]:[-.41+group[role][0]*.3,.77]],
    [48.16,'move',role==='H1'?null:role==='MT'?[-.81,.49]:[-.64,.62]],
    [50.02,'move',role==='H1'?null:role==='MT'?[-.88,.35]:end[role]],[54,'key','e']
  ];
  await p.click('#tea-start');await p.evaluate(()=>window.__advance(.001));
  for(const [t,kind,action] of plan){await advance(p,t);if(action){if(kind==='key')await p.keyboard.press(action);else await clickAt(action)}const s=await state(p);assert.equal(s.state,'running',JSON.stringify({role,t,action,state:s.state,errors:s.mistakes,players:s.players}));}
  await advance(p,70,true);const s=await state(p);assert.equal(s.state,'passed',JSON.stringify({role,s}));assert.deepEqual(s.mistakes,[]);console.log('Full trusted-input clear',role,'seed',seed,'rotation',s.deg,'Embolus',s.pair,'time',s.t.toFixed(2));
 }finally{await p.close();}
}
try{
 if(process.env.P1_TEST_INPUT_ONLY!=='1')for(const [i,r] of roles.entries())await runRole(r,123+i*37);
 const {p,canvas}=await open('MT',21,'tutorial');try{
  await p.click('#tea-start');await p.evaluate(()=>window.__advance(.05,true));let a=await state(p);assert.equal(a.state,'paused');assert.equal(a.coach.blocked,true);assert.ok(a.view.coachMarker);const t=a.t;await p.evaluate(()=>window.__advance(2,true));assert.equal((await state(p)).t,t);await reachLessonAction(p,'#p1-tutorial');await p.click('#p1-tutorial-continue');await p.evaluate(()=>window.__advance(.2,true));assert.equal((await state(p)).state,'running');await p.click('#tea-retry');await p.evaluate(()=>window.__advance(.1,true));assert.equal((await state(p)).coach.seen.length,1);assert.ok((await state(p)).coach.blocked);console.log('Tutorial freezes true clock, visible marker, resumes and resets');
 }finally{await p.close()}
 const fallback=await open('MT',21,'challenge',true);try{assert.ok(await fallback.p.$('.p1-webgl-fallback'));await fallback.p.click('#tea-start');await advance(fallback.p,12,true);const s=await state(fallback.p);assert.equal(s.state,'failed');assert.ok(s.mistakes.length);console.log('WebGL-disabled fallback genuine missing-mitigation failure');}finally{await fallback.p.close()}
 // Real 3D input controls in a separate browser session (virtual test clock,
 // trusted pointer/key events; no write into the state model).
 { const p=await browser.newPage();await p.setViewport({width:1440,height:950});await p.evaluateOnNewDocument(virtualRAF);
 await p.goto(base+'/public/workshop/tea-p1-3d/index.html?seed=123');
 await p.waitForFunction(()=>window.__P1_3D__,{polling:50});await p.evaluate(()=>window.__advance(.001,true));
 await p.click('#tea-start');await p.evaluate(()=>window.__advance(.01,true));
 const cv=await p.$('#p1-3d-canvas'),b=await cv.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
 const before=await state(p);await p.mouse.move(x,y);await p.mouse.down({button:'left'});await p.mouse.move(x+95,y+10,{steps:4});await p.mouse.up({button:'left'});await p.evaluate(()=>window.__advance(.1,true));let after=await state(p);
 assert.notEqual(after.view.orbit,before.view.orbit);assert.deepEqual(after.players.MT.p,before.players.MT.p);assert.deepEqual(after.players.MT.face,before.players.MT.face,'LMB only orbits camera');
 await p.mouse.move(x,y);await p.mouse.down({button:'right'});await p.mouse.move(x+40,y,{steps:3});await p.evaluate(()=>window.__advance(.05,true));
 const locked=await state(p);assert.ok(locked.view.mouseOrbit.held);const face=rotation(locked.players.MT.face,locked.deg),expected=[-Math.sin(locked.view.orbit),-Math.cos(locked.view.orbit)];assert.ok(face[0]*expected[0]+face[1]*expected[1]>.98);
 await p.keyboard.down('w');await p.evaluate(()=>window.__advance(.25,true));await p.keyboard.up('w');const walked=await state(p),delta=rotation([walked.players.MT.p[0]-locked.players.MT.p[0],walked.players.MT.p[1]-locked.players.MT.p[1]],locked.deg),len=Math.hypot(...delta);assert.ok((delta[0]*expected[0]+delta[1]*expected[1])/len>.98);assert.ok(Math.abs(len-.32*.25)<.005);
 await p.mouse.up({button:'right'});await p.evaluate(()=>window.__advance(.05,true));assert.equal((await state(p)).view.mouseOrbit.held,false);
 await cv.focus();await p.keyboard.press('v');await p.evaluate(()=>window.__advance(.01,true));const top=await state(p);assert.equal(top.view.overhead,true);await p.keyboard.down('w');await p.evaluate(()=>window.__advance(.2,true));await p.keyboard.up('w');const north=await state(p),d=rotation([north.players.MT.p[0]-top.players.MT.p[0],north.players.MT.p[1]-top.players.MT.p[1]],top.deg);assert.ok(d[1]<-.055&&Math.abs(d[0])<.001);
 await p.close();console.log('3D camera LMB/RMB, W camera-relative and fixed north overhead verified');}
 {const m=await browser.newPage();await m.setViewport({width:390,height:860,isMobile:true,hasTouch:true});await m.evaluateOnNewDocument(virtualRAF);await m.goto(base+'/public/workshop/tea-p1-3d/index.html?seed=123');await m.waitForFunction(()=>window.__P1_3D__,{polling:50});await m.evaluate(()=>window.__advance(.01,true));assert.ok(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await m.click('.p1-camera button');await m.click('#tea-start');await m.evaluate(()=>window.__advance(.01,true));const mcv=await m.$('#p1-3d-canvas');await mcv.scrollIntoView();const touchRect=await mcv.boundingBox();const prev=await state(m);const cdp=await m.createCDPSession();await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:touchRect.x+touchRect.width*.64,y:touchRect.y+touchRect.height*.45}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await m.evaluate(()=>window.__advance(.2,true));assert.ok(Math.hypot(...(await state(m)).players.MT.p.map((x,i)=>x-prev.players.MT.p[i]))>.03);await m.close();console.log('Mobile width and trusted touch movement verified');}
 const fp=await browser.newPage();await fp.setViewport({width:1440,height:1000});await fp.goto(base+'/fullscreen-host');const f=await (await fp.$('iframe')).contentFrame();await f.waitForFunction(()=>window.__P1_3D__?.snapshot().triangles>1000);const dims=()=>f.evaluate(()=>{const c=document.querySelector('#p1-3d-canvas');return {w:c.clientWidth,h:c.clientHeight,bw:c.width,bh:c.height,full:document.documentElement.dataset.p1Fullscreen}});const small=await dims();await fp.click('#full');await f.waitForFunction(()=>document.documentElement.dataset.p1Fullscreen==="true");await new Promise(r=>setTimeout(r,800));const large=await dims();assert.ok(large.w>small.w&&large.h>small.h&&large.bw>small.bw&&large.bh>small.bh,JSON.stringify({small,large}));console.log('Embedded fullscreen enlarges real WebGL drawing buffer',small,large);await f.click('#tea-start');const time0=await f.evaluate(()=>window.__TEA_P1_STATE__().t);await new Promise(r=>setTimeout(r,850));assert.ok(await f.evaluate(t=>window.__TEA_P1_STATE__().t>t+.1,time0),'real wall clock run advances without test harness');await fp.close();
 assert.deepEqual(errors,[]);
}finally{await browser.close();await new Promise(r=>server.close(r))}

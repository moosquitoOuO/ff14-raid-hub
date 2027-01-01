// Actual TC/EN browser regression: contextual mechanic action buttons must be
// visible and hit-testable together with the live board on touch fullscreen.
// Serve the exact built TC/EN dist locally; no network, analytics or test-hook writes.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import puppeteer from 'puppeteer-core';
const dist=resolve('dist'),prefix='/ff14-raid-hub/'; const mime={'.html':'text/html;charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix))throw Error();let f=resolve(dist,u.pathname.slice(prefix.length));if(f!==dist&&!f.startsWith(dist+'/'))throw Error();if((await stat(f)).isDirectory())f+='/index.html';res.setHeader('Content-Type',mime[extname(f)]||'application/octet-stream');res.end(await readFile(f));}catch{res.writeHead(404).end();}});
const sleep=n=>new Promise(r=>setTimeout(r,n)); const cases=[['ST',5,'actionMitBtn','stMitigated'],['ST',11,'actionTankMitBtn','tankMitigated'],['MT',11,'actionTankMitBtn','tankMitigated'],['D2',7,'actionShieldBtn','shieldHitRoles'],['D4',7,'actionShieldBtn','shieldHitRoles']];
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+prefix,browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});let pass=0,fail=0;
let screens=(process.argv.includes('--quick')||process.argv.includes('--extended')||process.argv.includes('--shield'))?[[320,568,true],[844,390,true]]:[[320,568,true],[844,390,true],[390,844,false],[1280,720,false],[1920,1080,false],[1280,720,true]];
try{for(const locale of ['', 'en/'])for(const [width,height,full] of screens){const touch=width<1000,compact=touch&&full;const scenarios=process.argv.includes('--shield')?cases.filter(c=>c[3]==='shieldHitRoles'):compact&&!process.argv.includes('--quick')&&!process.argv.includes('--regression')?cases:cases.slice(0,1);for(const [role,stage,action,flag] of scenarios){const p=await browser.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));const tag=[locale||'TC',width,height,full,role,stage].join(' ');try{await p.setViewport({width,height,hasTouch:touch,isMobile:touch});await p.setRequestInterception(true);p.on('request',r=>r.method()==='GET'&&(r.url().startsWith(base)||r.url().startsWith('data:'))?r.continue():r.abort());await p.goto(base+locale+'?audit=1#/workshop/tea-p2-3d',{waitUntil:'domcontentloaded',timeout:40000});const f=await (await p.waitForSelector('iframe',{timeout:30000})).contentFrame();await f.waitForFunction(()=>window.__TEA_SIM__&&document.querySelector('#tea-role')&&window.__P2_3D__,{timeout:30000});
if(full){await p[touch?'tap':'click']('.workshop-game-toolbar button');await p.waitForFunction(()=>!!document.fullscreenElement);await f.waitForFunction(()=>document.documentElement.dataset.p2Fullscreen==='true');}
await f.select('#tea-role',role);await f.select('#tea-mode','guide');if(!(await (await f.$('#tea-checkpoint')).isVisible()))await f.tap('.tea-more');await f.select('#tea-checkpoint',String(stage));await f.waitForFunction((r,s)=>{let n=window.__TEA_SIM__.getState();return n.stageIdx===s&&n.playerRole===r},{timeout:3000},role,stage);
if(flag==='shieldHitRoles')await f.select('#tea-speed','0.5');
if(touch){const more=await f.$('.tea-more');if(await more.isVisible()&&await more.evaluate(e=>e.getAttribute('aria-expanded')==='true'))await more.tap();}
if(await f.evaluate(()=>window.__TEA_SIM__.getState().waitingStart)){let overlay=await f.$('#startChallengeBtn');if(await overlay.isVisible())await overlay[touch?'tap':'click']();else await f[touch?'tap':'click']('#tea-start');}
await f.waitForFunction(()=>window.__TEA_SIM__.getState().waitingStart===false&&document.body.dataset.teaRun==='running',{timeout:5000});if(compact)await f.waitForFunction(()=>document.documentElement.dataset.touchFullscreenPlay==='true',{timeout:5000});await sleep(300);
const sel='[data-source="#'+action+'"]';const geom=()=>f.evaluate((sel)=>{const R=e=>{let r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {rect:r.toJSON(),hit:!!h&&(h===e||e.contains(h)),id:e.parentElement.id,disabled:e.disabled,hidden:e.hidden}};return {viewport:[innerWidth,innerHeight],scroll:scrollY,doc:document.documentElement.scrollWidth,mode:document.body.dataset.teaRun,compact:document.documentElement.dataset.touchFullscreenPlay,arena:R(document.querySelector('#p2-3d-canvas')),movement:[...document.querySelectorAll('.tea-touch button')].map(R),buttons:[...document.querySelectorAll(sel)].map(R)}},sel);
let g=await geom();console.log('GEOM',tag,JSON.stringify(g));assert.ok(g.doc<=g.viewport[0]+1,'horizontal overflow');const active=g.buttons.find(x=>x.hit&&x.rect.width>=44&&x.rect.height>=(compact||touch?44:38)&&!x.disabled);assert.ok(active,'action not hit at gameplay scroll');const within=(x)=>x.rect.x>=-1&&x.rect.y>=-1&&x.rect.right<=g.viewport[0]+1&&x.rect.bottom<=g.viewport[1]+1;
assert.ok(within(active),'action clipped in iframe');if(compact){assert.ok(within(g.arena)&&g.arena.rect.width>=180&&g.arena.rect.height>=180,'arena not fully visible');assert.ok(g.movement.length===4&&g.movement.every(x=>within(x)&&x.hit&&x.rect.width>=44&&x.rect.height>=44),'movement not fully hit');assert.equal(g.buttons.filter(x=>x.rect.width>0).length,1,'duplicate action');}
const withinFront=role=>{const s=window.__TEA_SIM__.getState(),a=s.players[role],b=s.bosses.cc,dx=a.x-b.x,dy=a.y-b.y,k=Math.atan2(dy,dx)-b.facing;return Math.hypot(dx,dy)<=.82&&Math.abs(Math.atan2(Math.sin(k),Math.cos(k)))<=Math.PI/3};
if(flag==='shieldHitRoles'&&!await f.evaluate(withinFront,role)){
  // A valid front-side hit is required by the existing shield mechanic. Check
  // that an invalid hit does not consume the action, then move via real input.
  let button=await (await f.$('#'+active.id+' '+sel)).boundingBox();
  await p.touchscreen.tap(button.x+button.width/2,button.y+button.height/2);
  assert.ok(!await f.evaluate(r=>window.__TEA_SIM__.getState().shieldHitRoles.includes(r),role),'invalid shield hit consumed action');
  assert.ok((await geom()).buttons.some(x=>x.hit),'invalid hit hid shield action');
  await f.$eval('#p2-3d-canvas',e=>e.focus({preventScroll:true}));await p.keyboard.press('v');
  await f.waitForFunction(()=>window.__P2_3D__.snapshot().overhead);
  const canvas=await (await f.$('#p2-3d-canvas')).boundingBox();
  const point=await f.evaluate(()=>{const b=window.__TEA_SIM__.getState().bosses.cc;return {x:b.x+Math.cos(b.facing)*.42,y:b.y+Math.sin(b.facing)*.42}});
  const aspect=canvas.width/canvas.height;
  await p.touchscreen.tap(canvas.x+canvas.width*(.5+point.x*20/(50*Math.max(1,aspect))),canvas.y+canvas.height*(.5+point.y*20/(50*Math.max(1,1/aspect))));
  await f.waitForFunction(withinFront,{timeout:25000},role);
  g=await geom();assert.ok(g.buttons.some(x=>x.hit&&within(x)),'valid front move displaced shield action');
}
const node=await f.$('#'+active.id+' '+sel);let bb=await node.boundingBox();if(!full&&(bb.y<0||bb.y+bb.height>height)){await p.evaluate(()=>document.querySelector('iframe').scrollIntoView({block:'start'}));bb=await node.boundingBox();}assert.ok(bb.y>=0&&bb.y+bb.height<=height+1,'outer clip');if(process.env.SCREENSHOT_DIR&&compact&&role==='ST'&&stage===5)await p.screenshot({path:resolve(process.env.SCREENSHOT_DIR,'p2-context-'+(locale?'en':'tc')+'-'+width+'.png')});if(touch)await p.touchscreen.tap(bb.x+bb.width/2,bb.y+bb.height/2);else await p.mouse.click(bb.x+bb.width/2,bb.y+bb.height/2);
await f.waitForFunction((flag,role)=>{let s=window.__TEA_SIM__.getState();return flag==='shieldHitRoles'?s[flag].includes(role):s[flag]===true},{timeout:3000},flag,role);await f.waitForFunction(sel=>[...document.querySelectorAll(sel)].every(e=>!e.getBoundingClientRect().height),{timeout:3000},sel);assert.deepEqual(errs,[]);console.log('PASS',tag);pass++;

}catch(e){console.log('FAIL',tag,e.message);fail++;}finally{await p.close()}}}}finally{await browser.close();server.close();console.log({pass,fail});if(fail)process.exitCode=1;}})();

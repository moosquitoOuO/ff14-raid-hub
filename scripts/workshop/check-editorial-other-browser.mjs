import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import puppeteer from 'puppeteer-core';

// Audit every live non-TEA 2D phase from the real portal registry; sample
// native 3D render, desktop/mobile/EN, user-visible theme and fullscreen.
// Optional BASELINE_DIST produces true before/after evidence with same route.
const src=fs.readFileSync('src/data/raids.ts','utf8').split('export const raids: RaidDefinition[] = [')[1];
const routes=[];
for(const raid of src.split(/^  \{/m).slice(1)){
 const id=raid.match(/^    id: "([^"]+)",/m)?.[1];
 if(id==='tea'||!/^    status: "live",/m.test(raid))continue;
 for(const phase of raid.split(/^      \{/m).slice(1)){
  if(!/^        status: "live",/m.test(phase)||!/^        simulator: \{/m.test(phase))continue;
  const phaseId=phase.match(/^        id: "([^"]+)",/m)?.[1],asset=phase.match(/^          src: assetUrl\("([^"]+)"\),/m)?.[1];
  assert.ok(phaseId&&asset);routes.push({id,phase:phaseId,key:id+'/'+phaseId,asset,kind:'2d'});
 }
}
assert.equal(routes.length,42);
const groups=routes.filter((r,i,a)=>a.findIndex(x=>x.id===r.id)===i);
const native=['uwu-p2-3d','fru-p3-3d'].map(key=>({key,asset:'workshop/'+key+'/index.html',kind:'3d'}));
const allCases=process.env.SIMSTYLE_SCREENSHOTS==='1'?
 [routes.find(r=>r.key==='m6s/p3'),routes.find(r=>r.key==='uwu/p2'),native[1]].flatMap(r=>[[r,'tc',1440,'dark'],[r,'tc',1440,'light']]):
 [...routes.map(r=>[r,'tc',1440,'dark']),...groups.flatMap(r=>[[r,'en',390,'light'],[r,'tc',390,'dark']]),...native.flatMap(r=>[[r,'tc',1440,'dark'],[r,'en',390,'light']])];
const cases=allCases.filter(c=>!process.env.SIMSTYLE_FILTER||new RegExp(process.env.SIMSTYLE_FILTER).test([c[0].key,c[1],c[2],c[3]].join(' ')));
assert.ok(cases.length,'no matching audit cases');
const root=path.resolve(process.env.BASELINE_DIST||'dist'),prefix='/ff14-raid-hub/',baseline=!!process.env.BASELINE_DIST;
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg'};
const app=http.createServer((req,res)=>{
 const n=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 if(!n.startsWith(prefix))return res.writeHead(404).end();
 let f=path.resolve(root,n.slice(prefix.length));if(f!==root&&!f.startsWith(root+'/'))return res.writeHead(403).end();
 if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
 if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
 res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'}).end(fs.readFileSync(f));
});
await new Promise(r=>app.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+app.address().port+prefix;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const wait={timeout:20000,polling:60};
function stateReader(){
 const d=document.documentElement.dataset;
 const s=window.__UWU_3D__?.snapshot()||window.__FRU_3D__?.snapshot()||window.__UWU_RT__?.snapshot();
 if(s)return {time:s.time??s.elapsed,position:s.player??s.pos??s.players,step:s.phase??s.step,webgl:s.view?.webgl};
 if(Number.isFinite(+d.elapsed)&&d.x!==undefined&&d.y!==undefined)return {time:+d.elapsed,position:[+d.x,+d.y],step:d.step};
 return null;
}
const result=(f)=>f.evaluate(stateReader);
let passed=0,failures=0;
try{
 for(const [r,locale,width,theme] of cases){
  const p=await browser.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  const tag=[r.key,locale,width,theme].join(' ');
  try {
   await p.setViewport({width,height:width<700?844:900,isMobile:width<700,hasTouch:width<700,deviceScaleFactor:1});
   await p.goto(base+(locale==='en'?'en/':'')+'#/'+(r.kind==='3d'?'workshop/'+r.key:'raid/'+r.key+'/sim'),{waitUntil:'domcontentloaded'});
   const f=await(await p.waitForSelector(r.kind==='3d'?'iframe.workshop-game-frame':'iframe.sim-frame',{visible:true,timeout:20000})).contentFrame();
   await f.waitForFunction(stateReader,wait);
   if(r.kind==='3d')await f.waitForFunction(()=>window.__UWU_3D__?.snapshot()?.view?.webgl||window.__FRU_3D__?.snapshot()?.view?.webgl,wait);
   const current=await f.evaluate(()=>document.documentElement.dataset.theme);
   if(current!==theme){
    const t=await p.$('.site-header button[aria-label*="模式"],.site-header button[aria-label*=" mode"]');
    assert.ok(t,tag+' missing visible parent theme switch');await t.click();
    await f.waitForFunction(v=>document.documentElement.dataset.theme===v,wait,theme);
   }
   const layout=await f.evaluate(()=>{
    const style=n=>getComputedStyle(n),board=[...document.querySelectorAll('canvas')].find(n=>n.getBoundingClientRect().width>100&&n.getBoundingClientRect().height>100&&style(n).display!=='none');
    const panel=document.querySelector('.readout,.info,.card'), button=document.querySelector('#start'), controls=document.querySelector('.setup,.controls'), header=document.querySelector('header');
    const rect=n=>n.getBoundingClientRect().toJSON();
    return {bg:style(document.body).backgroundColor,panel:style(panel).backgroundColor,ink:style(document.body).color,
      rootAccent:style(document.documentElement).getPropertyValue('--accent').trim(),bodyRadius:style(panel).borderRadius,buttonRadius:style(button).borderRadius,
      buttonBg:style(button).backgroundColor,buttonVisible:rect(button).height>=35,arena:rect(board),pixel:[board.width,board.height],control:rect(controls),
      heading:style(header).borderBottomWidth,lang:document.documentElement.lang,scroll:document.documentElement.scrollWidth,width:innerWidth,
      rootCSS:[...document.styleSheets].some(s=>s.href?.endsWith('/sim-editorial-other.css'))};
   });
   assert.ok(layout.arena.width>150&&layout.arena.height>150,tag+' missing arena');
   assert.ok(layout.buttonVisible,tag+' start unavailable');
   assert.ok(layout.scroll<=layout.width+2,tag+' horizontal overflow '+JSON.stringify(layout));
   assert.equal(layout.lang,locale==='en'?'en':'zh-Hant');
   if(!baseline){
    assert.equal(layout.rootCSS,true,tag+' missing shared style');
    assert.equal(layout.bg,theme==='dark'?'rgb(24, 27, 30)':'rgb(241, 234, 221)',tag+' body theme');
    assert.equal(layout.panel,theme==='dark'?'rgb(36, 41, 46)':'rgb(248, 241, 229)',tag+' panel theme');
    assert.equal(layout.bodyRadius,'4px',tag+' panel radius');
    assert.equal(layout.buttonRadius,'4px',tag+' button radius');
    assert.equal(layout.heading,'1px');
    if(r.kind==='2d'&&r.id==='uwu')assert.equal(layout.rootAccent,theme==='dark'?'#7ad9da':'#107684',tag+' arena palette mutated');
   }
   if(process.env.SIMSTYLE_SCREENSHOTS==='1'){
    const folder=process.env.SIMSTYLE_OUTPUT||'/tmp';fs.mkdirSync(folder,{recursive:true});
    await p.screenshot({path:path.join(folder,(baseline?'before-':'after-')+r.key.replace('/','_')+'-'+theme+'.png'),fullPage:true});
   } else {
    // Run real start and keyboard movement through the player's entry point.
    // All routes start and render; for the first phase of each family and
    // native samples, additionally compare real coordinates after input.
    await f.click('#start');await f.waitForFunction(s=>{
     const x=window.__UWU_3D__?.snapshot()||window.__FRU_3D__?.snapshot()||window.__UWU_RT__?.snapshot();
     const t=x?.time??x?.elapsed??Number(document.documentElement.dataset.elapsed);return t>s.time+.01;
    },wait,await result(f));
    const moveCheck=groups.some(g=>r.key===g.key)||r.kind==='3d';
    if(moveCheck){
     const before=await result(f), board=await f.$(r.kind==='3d'?'.arena-box canvas:not([id="fallback"])':'canvas#arena');
     assert.ok(board,tag+' missing actual input canvas');
     // Mobile players use rendered touch controls, not a desktop keyboard.
     // If a direction is blocked by the arena edge, exercise its opposite.
     if(width<700){
      const arrows=r.kind==='3d'?['[data-move="KeyD"]','[data-move="KeyW"]']:['[data-key="ArrowRight"]','[data-key="ArrowUp"]'];
      let found=false;
      for(const selector of arrows){
       const control=await f.$(selector);if(!control)continue;
       await control.scrollIntoView();const box=await control.boundingBox();if(!box||box.width<10)continue;found=true;
       const touch=await p.touchscreen.touchStart(box.x+box.width/2,box.y+box.height/2);await sleep(350);await touch.end();
       if(JSON.stringify((await result(f)).position)!==JSON.stringify(before.position))break;
      }
      if(!found){
       await board.scrollIntoView();const box=await board.boundingBox();
       assert.ok(box,tag+' no touchable canvas');
       const touch=await p.touchscreen.touchStart(box.x+box.width*.7,box.y+box.height*.5);
       await touch.move(box.x+box.width*.3,box.y+box.height*.4);await sleep(350);await touch.end();
      }
     }else{
      await board.focus();
      for(const key of ['a','d','w']){
       await p.keyboard.down(key);await sleep(280);await p.keyboard.up(key);
       if(JSON.stringify((await result(f)).position)!==JSON.stringify(before.position))break;
      }
     }
     assert.notDeepEqual((await result(f)).position,before.position,tag+' no movement after real '+(width<700?'touch':'WASD'));
    }
   }
   assert.equal(errors.length,0,tag+' page errors: '+errors.join(';'));
   passed++;console.log('PASS '+tag+' '+JSON.stringify({layout,kind:r.kind}));
  }catch(e){failures++;console.error('FAIL '+tag+' '+String(e)+' '+errors.join(';'))}
  finally{await p.close()}
 }
}finally{await browser.close();app.close()}
console.log('Editorial chrome browser: '+passed+'/'+cases.length+' passed; '+failures+' failed.');
if(failures)process.exitCode=1;

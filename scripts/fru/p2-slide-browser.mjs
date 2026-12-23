import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,relative,sep,extname} from 'node:path';
import {rng} from '../../src/content/raids/fru/realtime/rules.mjs';
import build,{p2Patterns} from '../../src/content/raids/fru/realtime/p2.mjs';
const root=resolve('src/content/raids/fru/realtime');
const seed=Array.from({length:512},(_,i)=>i).find(i=>{const p=p2Patterns(rng(i));return p.white===90&&p.stillness;});
assert.ok(Number.isInteger(seed));
const p=build(rng(seed))[0], ss=p.sections.flat().filter(s=>s?.name), prep=ss.find(s=>s.name.startsWith('薄冰・')), [first,second]=ss.filter(s=>s.name.includes('雙劍技・'));
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript'};
// Serve the real UI and real P2 steps; start a test-only fixture at the
// actual Thin Ice cleave so browser timing need not replay DD every time.
const server=createServer(async(req,res)=>{
 try{
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'');
  if(path==='phases.mjs'){
   res.setHeader('Content-Type',mime['.mjs']);
   res.end(`import build from './p2.mjs'; import {rng} from './rules.mjs';
    export function getPhases(seed){const p=build(rng(${seed}))[0],ss=p.sections.flat().filter(s=>s?.name),
    prep=ss.find(s=>s.name.startsWith('薄冰・')),[first,second]=ss.filter(s=>s.name.includes('雙劍技・'));
    const step2=String(seed)==='late-second',firstStep=step2?second:first;
    return [{id:'p2',title:'P2 瀏覽器測試',brief:'',checkpoints:[{index:0,name:'Test actual cleave'}],
     steps:[{...firstStep,initial:step2?first.targets:prep.targets},...(step2?[]:[second]),
      {name:'下一個非薄冰機制',sec:8,targets:second.targets}]}]}`);
   return;
  }
  const file=resolve(root,path||'index.html'),r=relative(root,file);if(r.startsWith('..'+sep))throw Error('bad path');
  res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-gpu']});
try{
 for(const isSecond of [false,true]){
  const page=await browser.newPage();await page.setViewport({width:1280,height:800});
  const err=[];page.on('pageerror',e=>err.push(e.message));
  await page.goto(base+'/index.html?phase=p2&seed='+(isSecond?'late-second':'late-first'));
  await page.waitForFunction(()=>document.documentElement.dataset.phase==='p2');
  const start=isSecond?first.targets.MT:prep.targets.MT,end=isSecond?second.targets.MT:first.targets.MT;
  const sec=isSecond?second.sec:first.sec,key=end[0]>start[0]?'d':'a';
  await page.click('#overlayStart');
  await page.waitForFunction(t=>+document.documentElement.dataset.elapsed>=t,{},sec-.3);
  await page.keyboard.down(key);await page.waitForFunction(()=>+document.documentElement.dataset.step===1);
  await page.keyboard.up(key);
  let at=await page.evaluate(()=>+document.documentElement.dataset.x);
  assert.ok(Math.abs(at-start[0])>0.2&&Math.abs(at-start[0])<8,'snapshot must observe partial slide');
  await page.waitForFunction(t=>+document.documentElement.dataset.elapsed>=t,{},sec+2.6);
  at=await page.evaluate(()=>+document.documentElement.dataset.x);
  assert.ok(Math.abs(at-end[0])<0.25,'forced displacement must finish after crossing snapshot, not cancel at '+at);
  assert.deepEqual(err,[]);
  console.log(isSecond?'second → non-ice carry PASS':'first → second carry PASS');
  await page.close();
 }
}finally{await browser.close();server.close();}

// Real simulator regression in both locales, served from source without rebuilding shared dist.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {dictionary} from '../i18n/dictionaries.mjs';
import {applyLiterals} from '../i18n/tokens.mjs';
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost'),en=url.pathname.startsWith('/en/');
  const path=url.pathname.slice(en?4:1);
  if(path.includes('..'))throw Error('invalid path');
  let source;if(path.startsWith('sims/dsr/'))source='src/content/raids/dsr/realtime/'+path.slice('sims/dsr/'.length);
  else if(path.startsWith('workshop/shared/'))source='public/'+path;
  else throw Error('not mounted');
  const ext=extname(source);let data=await readFile(source);
  if(en&&['.html','.css','.mjs','.svg'].includes(ext)){
   data=applyLiterals(data.toString(),source,dictionary(source),{strict:false}).source;
   if(ext==='.html')data=data.replace(/(<html\b[^>]*\blang=["'])zh(?:-[A-Za-z-]+)?(["'])/i,'$1en$2');
  }
  res.setHeader('Content-Type',mime[ext]||'application/octet-stream');res.end(data);
 }catch(e){res.statusCode=404;res.end(String(e));}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']});
 for(const en of [false,true]){
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:1440,height:1000});
  await page.goto(`http://127.0.0.1:${server.address().port}/${en?'en/':''}sims/dsr/index.html?phase=p7&seed=42&variant=tw-pf&role=D1`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.dataset.phase==='p7');
  assert.deepEqual(await page.evaluate(()=>[document.querySelector('#hints').checked,document.querySelector('#mentor2d-mode').value]),[false,'challenge']);
  await page.click('#overlayStart');await page.waitForFunction(()=>+document.documentElement.dataset.elapsed>.25);
  const x=await page.evaluate(()=>+document.documentElement.dataset.x);
  await page.keyboard.down('d');await new Promise(r=>setTimeout(r,350));await page.keyboard.up('d');
  await page.waitForFunction(x=>+document.documentElement.dataset.x>x+.5,{},x);
  const title=en?'Trinity':'三劍一體',teachTitle=en?'Trinity · D1':'三劍一體・D1',teachStatus=en?'Current closest auto soaker':'本次最近接刀';
  await page.waitForFunction(title=>document.querySelector('#mechanic').textContent===title,{timeout:30000},title);
  await page.click('#pause');await page.waitForFunction(()=>document.documentElement.dataset.running==='false');
  const hud=()=>page.evaluate(()=>({title:document.querySelector('#mechanic').textContent,status:document.querySelector('#status').textContent,party:document.querySelector('#partyStatus').textContent,step:document.documentElement.dataset.step,elapsed:document.documentElement.dataset.elapsed}));
  const challenge=await hud();assert.equal(challenge.title,title);assert(!challenge.status.includes(teachStatus));assert(!challenge.party.includes(teachStatus));assert.match(challenge.status,/Trinity/);
  await page.click('#hints');await page.waitForFunction((title,status)=>document.querySelector('#mechanic').textContent===title&&document.querySelector('#status').textContent.includes(status)&&document.querySelector('#partyStatus').textContent.includes(status),{},teachTitle,teachStatus);
  const hints=await hud();assert.equal(hints.step,challenge.step);assert.equal(hints.elapsed,challenge.elapsed);
  await page.click('#hints');await page.waitForFunction((title,status)=>document.querySelector('#mechanic').textContent===title&&!document.querySelector('#status').textContent.includes(status)&&!document.querySelector('#partyStatus').textContent.includes(status),{},title,teachStatus);
  assert.deepEqual(await hud(),challenge);
  await page.click('#pause');await page.waitForFunction(step=>+document.documentElement.dataset.step>+step,{},challenge.step);
  assert(await page.evaluate(teachTitle=>[...document.querySelectorAll('#log li')].some(li=>li.textContent.includes(teachTitle))||document.querySelector('#result').textContent.includes(teachTitle),teachTitle),'resolved Trinity retains named validation/log');
  assert.deepEqual(errors,[]);console.log(en?'EN':'TC','PASS',challenge);
  await page.close();
 }
}finally{if(browser)await browser.close();server.close();}

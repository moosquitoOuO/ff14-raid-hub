import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=resolve('dist'),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{const file=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+'/'))throw Error();res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const cases=[
 ['fru','p2','D3',/當前一仇承受/,/驅散或換坦/,/Current main enmity takes hit/,/cleansed or tank-swapped/],
 ['fru','p25','D3',/中央向外擊退 10y/,/靠內站/,/Radial knockback 10y/,/Stand close/],
 ['fru','p3','D3',/融合／地獄審判/,/補滿、上盾及減傷/,/Junction \/ Hell's Judgment/,/heal, shield, mitigate/],
 ['fru','p4','D3',/^$/,/看米特隆出現在 A 或 C 側：北側去 4／1、南側去 3／2/,/^$/,/Check whether the Usurper spawns at A or C: use 4\/1 for north, 3\/2 for south/],
 ['fru','p5','D3',/物理全體傷害/,/準備辨識六條地火/,/Physical raidwide/,/prepare to read six exaflare lines/],
 ['m7s','p1','D3',/遠側揮打.*長刀/,/MT 引導/,/Smash There.*(?:blade|sword)/i,/MT bait/],
 ['m8s','p1','D3',/月環.*光牙/,/跟同色搭檔分攤/,/donut.*fang/i,/Stack with same-colour partner/],
 ['m8s','p1','MT',/月環.*光牙/,/25° 分攤引導/,/donut.*fang/i,/25° pair-stack bait/],
];
try{
 for(const locale of ['','/en']) for(const [raid,phase,role,tcLive,tcHint,enLive,enHint] of cases){
  const [live,hint]=locale?[enLive,enHint]:[tcLive,tcHint];
  const page=await browser.newPage();await page.setViewport({width:1200,height:900});
  const errs=[]; page.on('pageerror',e=>errs.push(e.message));
  await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith(base)?r.continue():r.abort());
  await page.goto(base+locale+'/sims/'+raid+'/index.html?seed=12212255&phase='+phase+'&role='+role,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#mentor2d-mode');
  await page.select('#mentor2d-mode','challenge');
  if(await page.$eval('#hints',e=>e.checked))await page.click('#hints');
  const status=()=>page.$eval('#status',e=>e.textContent);
  const check=async(expose)=>{
   await page.waitForFunction((pattern,expect)=>new RegExp(pattern.source,pattern.flags).test(document.querySelector('#status').textContent)===expect,{}, {source:hint.source,flags:hint.flags},expose);
   const actual=await status(); if(!expose)assert.match(actual,live);
   if(raid==='fru'&&phase==='p4'){
    const cast=await page.$eval('#mechanic',e=>e.textContent);
    assert.equal(cast,locale?(expose?'Drachen Armor · Akh Rhai records positions':'Drachen Armor'):(expose?'聖光護甲・天光輪迴記錄':'聖光護甲'));
   }
   return actual;
  };
  const normal=await check(false);
  await page.click('#hints');const hinted=await check(true);
  await page.click('#hints'); await check(false);
  await page.click(raid==='fru'?'#overlayStart':'#start');await page.waitForFunction(()=>document.documentElement.dataset.running==='true');
  await check(false);
  await page.select('#mentor2d-mode','teach');
  await check(true);
  await page.click(raid==='fru'?'#overlayStart':'#start');
  await page.waitForFunction(()=>!document.querySelector('#mentor2d-card').hidden,{timeout:15000});
  await check(true);
  assert.deepEqual(errs,[]);
  console.log(locale||'TC',raid,phase,role,JSON.stringify({normal,hinted}), 'challenge, real start, hints on/off, teach overlay PASS');
  await page.close();
 }
}finally{await browser.close();server.close();}

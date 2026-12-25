// Actual canvas visibility regression with explicit local-only browser route.
// An idle controlled player may fail mechanics; this checks cue visibility,
// not a route clear. No state injection or external analytics submission.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const base=process.env.MMW_ZARI_BASE||'http://127.0.0.1:4401/';assert.match(base,/^http:\/\/(127\.0\.0\.1|localhost):\d+\//);
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 const p=await browser.newPage();await p.setViewport({width:1200,height:930});
 await p.evaluateOnNewDocument(()=>{navigator.sendBeacon=()=>false;window.__beams=[];window.__stars=[];const native=CanvasRenderingContext2D.prototype.fillRect;CanvasRenderingContext2D.prototype.fillRect=function(x,y,w,h){if(w===116&&h===4)window.__beams.push({title:document.querySelector('#mechanic')?.textContent,hints:document.querySelector('#hints')?.checked});return native.call(this,x,y,w,h)};const fill=CanvasRenderingContext2D.prototype.fill;CanvasRenderingContext2D.prototype.fill=function(...args){if(this.fillStyle==='#ffce8e')window.__stars.push(document.querySelector('#mechanic')?.textContent);return fill.call(this,...args)};});
 await p.goto(base+'sims/m7s/index.html?audit=1&seed=1224&role=H1&phase=p2');await p.waitForFunction(()=>document.documentElement.dataset.phase==='p2');await p.select('#checkpoint','17');await p.click('#start');
 // First flower placed; second marks active, previous beam not yet resolved.
 await p.waitForFunction(()=>document.querySelector('#mechanic').textContent.includes('閃過第 1 輪花線'),{timeout:60000});await sleep(250);
 const normal=await p.evaluate(()=>({beams:window.__beams,stars:window.__stars.length}));assert.equal(normal.beams.length,0);assert.ok(normal.stars>0);
 await p.click('#hints');await sleep(250);assert.ok(await p.evaluate(()=>window.__beams.some(x=>x.hints&&x.title.includes('閃過第 1 輪花線'))));
 await p.click('#hints');await p.waitForFunction(()=>document.querySelector('#mechanic').textContent.includes('第 2 輪偶數放花'),{timeout:12000});await sleep(100);
 const resolved=await p.evaluate(()=>window.__beams.filter(x=>!x.hints&&x.title.includes('第 2 輪偶數放花')));assert.ok(resolved.length>0,'actual strike flash should remain in challenge');
 console.log(JSON.stringify({normalPredictionLines:normal.beams.length,normalFlowerBodies:normal.stars,hintedPrediction:true,actualStrikeFlash:resolved.length,seed:1224,role:'H1',coverage:'partial visibility audit only'}));
}finally{await browser.close();}

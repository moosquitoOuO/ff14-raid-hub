import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,relative,sep,extname} from 'node:path';
const root=resolve('src/content/raids/top/realtime');
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript'};
const server=createServer(async(req,res)=>{
 try{const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'');const p=resolve(root,rel||'index.html');
 const r=relative(root,p);if(r.startsWith('..'+sep))throw Error('bad path');
 const body=await readFile(p);res.setHeader('Content-Type',mime[extname(p)]||'application/octet-stream');res.end(body);
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-gpu']});
 for(const phase of ['p1','p2','p3','p4','p5','p6']){
 const page=await browser.newPage();await page.setViewport({width:1280,height:850});
 const err=[];page.on('pageerror',e=>err.push(e.message));
 await page.goto(base+'/index.html?seed=5&phase='+phase,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(p=>document.documentElement.dataset.phase===p,{},phase);
 const a=await page.evaluate(()=>({x:+document.documentElement.dataset.x,y:+document.documentElement.dataset.y}));
 await page.click('#overlayStart');await page.waitForFunction(()=>+document.documentElement.dataset.elapsed>.12);
 const moveStart=await page.evaluate(()=>+document.documentElement.dataset.x),key=moveStart>16?'a':'d';
 await page.focus('#arena');await page.keyboard.down(key);await new Promise(r=>setTimeout(r,320));await page.keyboard.up(key);
 const b=await page.evaluate(()=>({x:+document.documentElement.dataset.x,y:+document.documentElement.dataset.y}));
 assert((b.x-moveStart)*(key==='d'?1:-1)>.2,phase+' movement');
 await page.keyboard.press('i');await page.waitForFunction(()=>document.querySelector('#facing').textContent.includes('北'));
 await page.click('#pause');await page.waitForFunction(()=>document.documentElement.dataset.running==='false');
 const t=await page.evaluate(()=>document.documentElement.dataset.elapsed);await new Promise(r=>setTimeout(r,150));assert.equal(t,await page.evaluate(()=>document.documentElement.dataset.elapsed));
 await page.click('#restart');
 await page.waitForFunction(initial=>document.documentElement.dataset.running==='true'&&+document.documentElement.dataset.elapsed<.75&&Math.abs(+document.documentElement.dataset.x-initial)<.05,{},a.x);
 assert.deepEqual(err,[],phase);
 await page.click('#pause');
 await page.select('#role','D4'); await page.waitForFunction(()=>document.getElementById('role').value==='D4');
 await page.waitForFunction(()=>document.documentElement.dataset.running==='false'&&!document.querySelector('#readyOverlay').hidden);
 await page.click('#overlayStart');await page.waitForFunction(()=>+document.documentElement.dataset.elapsed>.12);
 if(phase==='p3'&&process.env.SCREENSHOT)await page.screenshot({path:process.env.SCREENSHOT});
 await page.close();console.log(phase,'PASS');
 }
 // Seed 1 H1 intercepts the east tether in live canvas, then moves away without relinquishing it.
 const tether=await browser.newPage();await tether.setViewport({width:1280,height:850});
 await tether.evaluateOnNewDocument(()=>{
  const proto=CanvasRenderingContext2D.prototype, move=proto.moveTo,line=proto.lineTo,stroke=proto.stroke,fillText=proto.fillText;
  proto.fillText=function(label,x,y,...a){if(label==='下輪塔'){window.nextTowerPositions??=new Set();window.nextTowerPositions.add(x.toFixed(3)+','+y.toFixed(3));}return fillText.call(this,label,x,y,...a);};
  proto.moveTo=function(x,y){this.__from=[x,y];return move.call(this,x,y);};
  proto.lineTo=function(x,y){this.__to=[x,y];return line.call(this,x,y);};
  proto.stroke=function(...a){if(this.strokeStyle==='#fc6267'&&this.__from?.every(x=>x===0)){
   window.tetherDraws??=[];window.tetherDraws.push(this.__to);if(window.tetherDraws.length>80)window.tetherDraws.shift();
  }return stroke.apply(this,a);};
 });
 await tether.goto(base+'/index.html?seed=1&phase=p1&role=H1');await tether.waitForSelector('#partyStatus .is-you');
 assert(!(await tether.$eval('#partyStatus .is-you',e=>e.textContent)).includes('持線'));
 await tether.click('#overlayStart');await tether.focus('#arena');
 await tether.keyboard.down('s');await tether.waitForFunction(()=>document.querySelector('#partyStatus .is-you').textContent.includes('持線'));await tether.keyboard.up('s');
 // Move away from the segment at which the line was caught. The actual drawn endpoint must follow this player.
 await tether.keyboard.down('w');await tether.waitForFunction(()=>+document.documentElement.dataset.y<-2);await tether.keyboard.up('w');
 await tether.waitForFunction(()=>{const {x,y}=document.documentElement.dataset;return document.querySelector('#partyStatus .is-you').textContent.includes('持線')&&window.tetherDraws?.slice(-8).some(q=>Math.hypot(q[0]-Number(x),q[1]-Number(y))<.2);});
 assert.equal(await tether.$eval('#hints',e=>e.checked),false);assert.match(await tether.$eval('#mechanic',e=>e.textContent),/循環程式 1：接線/);
 await tether.waitForFunction(()=>window.nextTowerPositions?.size===2&&document.querySelector('#mechanic').textContent.includes('衝擊波 1'),{timeout:20000});
 assert.equal(await tether.$eval('#hints',e=>e.checked),false);
 await tether.close();console.log('P1 hints-OFF live tether interception, persistence, canvas endpoint and two future tower previews PASS');
 // Stationary non-numbered player must fail the first eight-player puddle, before a numbered spread.
 const ballot=await browser.newPage();await ballot.setViewport({width:1280,height:850});
 await ballot.evaluateOnNewDocument(()=>{const raf=window.requestAnimationFrame.bind(window);const start=performance.now();window.requestAnimationFrame=cb=>raf(t=>cb(start+(t-start)*3));});
 await ballot.goto(base+'/index.html?seed=5&phase=p1&role=MT');
 await ballot.waitForSelector('#checkpoint');
 const panto=await ballot.$eval('#checkpoint',e=>[...e.options].find(x=>x.textContent.includes('全能之主')).value);
 await ballot.select('#checkpoint',panto);await ballot.click('#overlayStart');
 await ballot.waitForFunction(()=>document.querySelector('#log').textContent.includes('被上一拍飛彈命中P'));
 assert(await ballot.$eval('#log',e=>e.textContent.includes('（腳下地火）')));
 await ballot.close();console.log('P1 first eight-player Ballistic Impact collision PASS');
 // Negative real-player path: seed 5 ST traverses center and moves back outside before ring 1-2.
 const bleed=await browser.newPage(); await bleed.setViewport({width:1280,height:850});
 await bleed.goto(base+'/index.html?seed=5&phase=p2&role=ST');
 await bleed.waitForSelector('#checkpoint');
 const cp=await bleed.$eval('#checkpoint',e=>[...e.options].find(x=>x.textContent.includes('小運動會')).value);
 await bleed.select('#checkpoint',cp);await bleed.click('#overlayStart');await bleed.focus('#arena');
 await bleed.keyboard.down('d');await bleed.waitForFunction(()=>+document.documentElement.dataset.x>-7.8);await bleed.keyboard.up('d');
 await bleed.waitForFunction(()=>document.querySelector('#mechanic').textContent.includes('1-2'));
 await bleed.keyboard.down('d');await bleed.waitForFunction(()=>+document.documentElement.dataset.x>-4.8);await bleed.keyboard.up('d');
 await bleed.keyboard.down('a');await bleed.waitForFunction(()=>+document.documentElement.dataset.x<-13.5);await bleed.keyboard.up('a');
 await bleed.waitForFunction(()=>document.querySelector('#log').textContent.includes('穿越中央持續傷害區'));
 await bleed.close();console.log('P2.5 transient center collision PASS');
 // A real lock state with hints disabled must not hide whether D3 has the marker.
 for(const [seed,marker] of [[3,'距離衰減'],[5,'五人分攤']]){
 const meteor=await browser.newPage();await meteor.setViewport({width:1280,height:850});
 await meteor.evaluateOnNewDocument(()=>{const raf=window.requestAnimationFrame.bind(window);const start=performance.now();window.requestAnimationFrame=cb=>raf(t=>cb(start+(t-start)*3));});
 await meteor.goto(base+'/index.html?seed='+seed+'&phase=p6&role=D3');
 await meteor.waitForSelector('#checkpoint');
 const cp=await meteor.$eval('#checkpoint',e=>[...e.options].find(x=>x.textContent==='宇宙流星').value);
 await meteor.select('#checkpoint',cp);await meteor.click('#overlayStart');
 await meteor.waitForFunction(()=>document.querySelector('#mechanic').textContent.includes('三個距離衰減'),{timeout:30000});
 const d3=await meteor.$eval('#partyStatus .is-you',e=>e.textContent);
 assert(d3.includes(marker)&&d3.includes('凍結・無法移動'),d3);
 assert.equal(await meteor.$eval('#hints',e=>e.checked),false);
 await meteor.close();console.log('P6 D3 '+marker+' while locked PASS');
 }
 const mobile=await browser.newPage();await mobile.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 await mobile.goto(base+'/index.html?seed=5&phase=p5&theme=light');await mobile.waitForSelector('#readyOverlay');
 assert(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.equal(await mobile.evaluate(()=>document.documentElement.dataset.theme),'light');
 await mobile.close();console.log('390px light theme PASS');
}finally{if(browser)await browser.close();server.close();}

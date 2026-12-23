import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-webgl']});
const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.evaluateOnNewDocument(()=>{let now=performance.now(),seq=0,q=new Map();window.requestAnimationFrame=cb=>{q.set(++seq,cb);return seq};window.cancelAnimationFrame=id=>q.delete(id);window.testFrames=n=>{for(let i=0;i<n;i++){now+=50;const a=[...q];q.clear();for(const[,cb]of a)cb(now)}};});
const base=process.env.P4_TEST_BASE||'http://127.0.0.1:8914';
const read=()=>page.evaluate(()=>window.__P4_VIEW__?.read());
const frames=async(n)=>{await page.evaluate(n=>window.testFrames(n),n);await new Promise(r=>setTimeout(r,20));};
try {
 const results=[];
 for(const sprint of [false,true]){
  await page.goto(base+'/workshop/tea-p4-3d/index.html?seed=123');
  await page.waitForFunction(()=>window.__P4_VIEW__);
  await frames(4);await page.waitForFunction(()=>window.__P4_3D__&&document.querySelector('#tea-mode'));
  await page.select('#tea-mode','demo');await page.click('#tea-start');
  for(let i=0;i<100&& (await read()).state.simTime<11;i++)await frames(10);
  if(sprint){await page.focus('[data-testid="arena-canvas"]');await page.keyboard.press('Shift');await frames(3);assert.match(await page.$eval('[data-testid="btn-sprint"]',e=>e.textContent),/疾跑中/);}
  for(let i=0;i<100&& (await read()).state.simTime<13.8;i++)await frames(5);
  const s=await read();assert.equal(s.state.outcome,'playing');assert.ok(s.state.fwMarchStarted);
  const small=s.state.actors.filter(x=>['smallLight','smallDark'].includes(x.fwRole));
  const player=s.state.actors.find(x=>x.isPlayer);
  assert.ok(['smallLight','smallDark'].includes(player.fwRole),'seed must exercise march on player');
  const distance=small.map(x=>[x.slot,x.fwRole,x.marchDist]);assert.ok(distance.every(x=>x[2]===(x[1]==='smallLight'?250:245)));
  results.push(distance);console.log('Sprint '+sprint,player.fwRole,distance);
 }
 assert.deepEqual(results[0],results[1]);assert.deepEqual(errors,[]);console.log('PASS active Sprint and no Sprint have identical canonical Forced March distances');
} finally {await browser.close()}

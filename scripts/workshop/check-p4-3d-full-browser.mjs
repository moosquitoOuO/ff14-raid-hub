import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-webgl','--disable-dev-shm-usage']});
const page=await browser.newPage();
const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.evaluateOnNewDocument(()=>{
 let now=performance.now(),seq=0,q=new Map();
 window.requestAnimationFrame=cb=>{q.set(++seq,cb);return seq};window.cancelAnimationFrame=id=>q.delete(id);
 window.__testFrames=(n)=>{for(let i=0;i<n;i++){now+=50;const a=[...q];q.clear();for(const[,cb]of a)cb(now);}};
});
const base=process.env.P4_TEST_BASE||'http://127.0.0.1:8914';
const read=()=>page.evaluate(()=>window.__P4_VIEW__?.read());
async function frames(n){await page.evaluate(n=>window.__testFrames(n),n);await new Promise(r=>setTimeout(r,5));}
async function load(seed){await page.goto(base+'/workshop/tea-p4-3d/index.html?seed='+seed);await page.waitForFunction(()=>window.__P4_VIEW__);await frames(4);await page.waitForFunction(()=>window.__P4_3D__&&document.querySelector('#tea-mode'));assert.equal((await read()).seed,seed);}
try{
 await page.setViewport({width:1200,height:900});
 for(const seed of [123,44,9182]){
   await load(seed);await page.select('#tea-mode','demo');await page.click('#tea-start');
   let prev='';for(let i=0;i<180;i++){await frames(60);const s=await read();const k=s.state.moduleId+' '+s.completed.length+' '+s.state.exaRound;if(k!==prev){prev=k;console.log(seed,k,s.state.simTime.toFixed(2),s.state.outcome)}if(s.state.outcome!=='playing'){console.log('end',seed,s.state.outcome,s.state.outcomeTitle,s.state.outcomeDetail,s.completed);assert.equal(s.state.outcome,'clear');assert.equal(s.completed.length,5);break;}if(i===179)throw Error('full run did not finish');}
 }
 // Full challenge using actual pointer/keyboard input on the canonical fallback,
 // accelerated frame clock only. Never writes read() state; clicks derive the same
 // publicly visible coaching markers a human uses.
 await load(123);
 await page.click('#tea-start');
 const board=await page.$('[data-testid="arena-canvas"]'),bb=await board.boundingBox();
 const clickPoint=async(p)=>{await page.mouse.click(bb.x+bb.width*(.5+p.x/640),bb.y+bb.height*(.5+p.y/640));};
 const keys=async(k)=>page.keyboard.press(k);
 const until=async(module,time)=>{for(let i=0;i<2000;i++){
   const r=await read();if(r.state.outcome!=="playing")throw Error(r.state.moduleId+" "+r.state.simTime+" "+r.state.outcomeTitle+" "+r.state.outcomeDetail);
   if(r.state.moduleId===module&&r.state.simTime>=time&&!r.transition)return r;
   await frames(r.state.moduleId===module&&time-r.state.simTime<.65?1:10);
 }throw Error("timeout "+module+" "+time)};
 const getCoach=()=>page.evaluate(()=>window.__P4_VIEW__.coach());
 const move=async(module,time,point)=>{await until(module,time);await clickPoint((await getCoach())[point]);};
 const sword=async(module,time,kind)=>{const s=await until(module,time);if(s.attack)await keys('e');if(s.state[kind]==="motion")await keys('Space');};
 const advanceAt=async(module,time)=>until(module,time);
 await move('finalWord',4.1,'fw');await sword('finalWord',9.76,'fwSword1');
 await move('finalWord',10.12,'fw');await sword('finalWord',19.76,'fwSword2');
 for(let i=0;i<2;i++){const s=await until('finalWord',i===0?20.08:23.58);await clickPoint((await getCoach())[s.state.fwGuidanceOrder[i]==="stack"?"stack":"spread"]);}
 await move('alpha',15.56,'alpha');await sword('alpha',23.25,'alphaSword1');await sword('alpha',28.76,'alphaSword2');
 await move('beta',12.54,'beta');await move('beta',23.05,'bait');
 const b=await until('beta',28.26);await clickPoint((await getCoach())[b.state.betaIsShare?'betaStack':'spread']);
 await move('beta',32.46,'donut');
 await until('beta',37.15);
 // During the visual tankbuster interlude, manually regroup in the center.
 for(let i=0;i<80;i++){if((await read()).transition==='exatrines'){await clickPoint({x:0,y:0});break;}await frames(2);}
 await move('exatrines',3.26,'exaFrom');await move('exatrines',5.25,'exaTo');await until('exatrines',9.25);await clickPoint({x:0,y:0});
 // Wait for the second randomized set; both rounds are independent.
 await move('exatrines',45.5+3.26,'exaFrom');await move('exatrines',45.5+5.25,'exaTo');await until('exatrines',45.5+9.25);await clickPoint({x:0,y:0});
 const pr=await until('prison',.3);await clickPoint((await getCoach()).prison);
 for(let i=0;i<300;i++){await frames(10);const s=await read();if(s.state.outcome!=='playing'){console.log('manual full result',s.state.outcome,s.state.outcomeTitle,s.state.outcomeDetail,s.completed);assert.equal(s.state.outcome,'clear');assert.equal(s.completed.length,5);break;}if(i===299)throw Error('manual prison timeout')}
 // Negative case: actual stationary user in Final Word with random sword.
 await load(123);await page.click('#tea-start');await frames(350);const bad=await read();assert.equal(bad.state.outcome,'fail');assert.equal(bad.completed.length,0);
 console.log('Negative full run rejected',bad.state.outcomeTitle);
 assert.deepEqual(errs,[]);console.log('PASS three seeded full demo runs + actual no-action failure; frame-clock accelerated, WebGL-disabled canonical fallback');
}finally{await browser.close()}

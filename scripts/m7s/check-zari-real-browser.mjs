// Run against a local strict bilingual production build. Use only real key and
// button input; read HUD/canvas for verification, never change game state.
// MMW_ZARI_SEED=49 MMW_ZARI_MODE=challenge MMW_ZARI_BASE=http://127.0.0.1:4398/ node ...
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {getPhases} from '../../src/content/raids/m7s/realtime/phases.mjs';
import {m7PhysicalPoint} from '../../src/content/raids/m5s/realtime/waymarks.mjs';
const base=process.env.MMW_ZARI_BASE||'http://127.0.0.1:4398/';assert.match(base,/^http:\/\/(localhost|127\.0\.0\.1):\d+\//);
const seed=process.env.MMW_ZARI_SEED||'1224',mode=process.env.MMW_ZARI_MODE||'challenge',role='H1',phase='p2',locale=process.env.MMW_ZARI_LOCALE||'';
const p2=getPhases(seed).find(p=>p.id===phase),start=p2.checkpoints.find(c=>c.id==='building').index,end=p2.checkpoints.find(c=>c.id==='swing-2b').index;
const titles=p2.steps.map(s=>s.name),lastFourth=p2.steps.findIndex(s=>s.timeline?.[1]===313.647),fifth=p2.steps.findIndex(s=>s.timeline?.[0]===313.853),release=p2.steps.findIndex(s=>s.timeline?.[1]===320.310);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage();await page.setViewport({width:1200,height:930});
 await page.evaluateOnNewDocument(()=>{navigator.sendBeacon=()=>false;const native=CanvasRenderingContext2D.prototype.fillText;window.__markTitles={};window.__markerRoles={};let lastRole=null;CanvasRenderingContext2D.prototype.fillText=function(text,...args){if(/^(MT|ST|H1|H2|D[1-4])$/.test(text))lastRole=text;if(text==='◆'){const title=document.querySelector('#mechanic')?.textContent;window.__markTitles[title]=(window.__markTitles[title]||0)+1;const m=window.__markerRoles[title]??=[];if(lastRole&&!m.includes(lastRole))m.push(lastRole);}return native.call(this,text,...args);};});
 await page.goto(base+locale+`sims/m7s/index.html?audit=1&seed=${seed}&role=${role}&phase=${phase}`);
 await page.waitForFunction(()=>document.documentElement.dataset.phase==='p2');await page.select('#checkpoint',String(start));if(mode==='teach')await page.select('#mentor2d-mode','teach');await page.click('#start');
 const snapshot=()=>page.evaluate(()=>{const d=document.documentElement.dataset,c=document.querySelector('#mentor2d-card');return {x:+d.x,y:+d.y,step:+d.step,elapsed:+d.elapsed,title:document.querySelector('#mechanic').textContent,lesson:!c.hidden,log:document.querySelector('#log').innerText,result:document.querySelector('#result').innerText};});
 let pressed=new Set(),seen=new Map(),lessons=new Set(),lessonTitles=new Set(),fifthCoachCopy='',final=null;
 for(let loop=0;loop<3500;loop++){
   const s=await snapshot();if(s.step>=end){final=s;break;}
   seen.set(s.step,s.title);
   if(s.lesson){
     for(const k of pressed)await page.keyboard.up(k);pressed.clear();await sleep(100);const paused=await snapshot();lessons.add(paused.step);lessonTitles.add(paused.title);seen.set(paused.step,paused.title);
     await page.waitForFunction(()=>document.querySelector('#mentor2d-card').dataset.lessonReady==='true');
     if(paused.title===(locale?'Killer Seeds: wave 5 pair stacks':titles[fifth]))fifthCoachCopy=await page.$eval('#mentor2d-copy',e=>e.textContent);
     for(let n=0;n<15;n++){const next=await page.$eval('#mentor2d-card',e=>!e.querySelector('.lina-lesson-next').hidden&&!e.querySelector('.lina-lesson-nav').hidden);if(!next)break;await page.click('.lina-lesson-next');}
     await page.click('#mentor2d-continue');continue;
   }
   const t=m7PhysicalPoint(phase,p2.steps[s.step]?.targets?.[role]);assert.ok(t);
   const dx=t[0]-s.x,dy=t[1]-s.y,desired=new Set();if(Math.abs(dx)>.27)desired.add(dx>0?'d':'a');if(Math.abs(dy)>.27)desired.add(dy>0?'s':'w');
   for(const k of pressed)if(!desired.has(k))await page.keyboard.up(k);for(const k of desired)if(!pressed.has(k))await page.keyboard.down(k);pressed=desired;await sleep(55);
 }
 for(const k of pressed)await page.keyboard.up(k);
 assert.ok(final,'did not finish checkpoint');
 const {marks,markerRoles}=await page.evaluate(()=>({marks:window.__markTitles,markerRoles:window.__markerRoles}));
 // Stage HUD dataset refreshes every 70ms and may briefly lag the immediate
 // mechanic title at a transition. Verify canvas cues by actual title, not a
 // stale dataset-to-title association.
 const names=locale?['Dodge no. 4 flower lines: return to a safe zone','Wait for wave 5 pair-stack markers','Killer Seeds: wave 5 pair stacks','After wave 5 stacks: keep tethers until release']:[titles[lastFourth],titles[fifth-1],titles[fifth],titles[release]];
 console.log(JSON.stringify({seed,mode,final,marks,markerRoles,fifthCoachCopy,lessonTitles:[...lessonTitles]}));
 assert.equal(marks[names[0]],undefined,'fifth cue leaked during fourth star-line');
 assert.equal(marks[names[1]],undefined,'fifth cue leaked during premarker delay');
 assert.ok(marks[names[2]]>0,'fifth real marker absent');
 assert.deepEqual(markerRoles[names[2]].sort(),[...p2.steps[fifth].marks].sort(),'fifth actual marked role identities');
 const waves=p2.steps.filter(s=>[293.975,299.013,304.009,308.997].includes(s.timeline?.[1]));
 for(const [i,s] of waves.entries()){const title=locale?`Strange Seeds: wave ${i+1} ${i%2?'even':'odd'} flower placement`:s.name;assert.ok(markerRoles[title],`missing whole-string localized wave title: ${title}`);assert.deepEqual(markerRoles[title].sort(),[...s.marks].sort());}
 for(const title of Object.keys(marks))assert.doesNotMatch(title,/waveEvenPlace|waveOddPlace/);
 if(mode==='teach'){const marked=p2.steps[fifth].marks.includes(role);assert.match(fifthCoachCopy,locale?(marked?/You have this wave.s stack marker/:/You are not marked/):(marked?/你是這輪分攤點名/:/你未被點名/));}
 assert.equal(marks[names[3]],undefined,'post-damage stack marker should be gone');
 assert.equal(final.log,'',final.log);
 if(mode==='teach'){assert.ok(lessonTitles.has(names[0])&&lessonTitles.has(names[2])&&lessonTitles.has(names[3]));assert.ok(!lessonTitles.has(names[1]),'micro premarker delay must not insert a lesson');}
 console.log(JSON.stringify({seed,mode,locale:locale||'TC',role,start,end,final,seen:[...seen],lessons:[...lessons],marks,markerRoles,fifthCoachCopy,expectedTitles:titles.slice(start,end)}));
}finally{await browser.close();}

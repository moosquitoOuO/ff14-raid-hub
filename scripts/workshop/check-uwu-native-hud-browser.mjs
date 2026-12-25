import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const base=process.env.UWU_P5_TEST_BASE||'http://127.0.0.1:8962';
const b=await puppeteer.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const cases=[
 {phase:'p2-ifrit',workshop:'p2',chapter:'all',role:'D3',seed:2356228678,tc:'火神現身。',en:'Ifrit appears.',tcTeach:/假安地/,enTeach:/false safe|fake safe|false gap|only.*safe|other.*safe/i},
 {phase:'p3-titan',workshop:'p3',chapter:'all',role:'D4',seed:2487280509,tc:'泰坦現身。',en:'Titan appears.',tcTeach:/D4 等落地/,enTeach:/D4.*(land|landing)/i},
 {phase:'p4-ultima-early',workshop:'p4',chapter:'all',role:'MT',seed:2905351806,tc:'泰坦倒下。',en:'Titan defeated.',tcTeach:/先回中央/,enTeach:/center|middle|move mid/i},
 {phase:'p5-ultima-late',workshop:'p5',chapter:'boom',role:'D3',seed:3016078346,tc:'乙太波動',en:'Aetheric Boom'},
 {phase:'p5-ultima-late',workshop:'p5',chapter:'sup',role:'MT',seed:1225,tc:'亂擊之究極幻想',en:'Ultimate Suppression',tcTeach:/MT 偏南/,enTeach:/MT.*south/i}
];
try{
 for(const c of cases)for(const lang of ['','en/'])for(const dim of ['2d','3d']){
  const p=await b.newPage();await p.setViewport({width:1360,height:960});const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.evaluateOnNewDocument(seed=>{const rand=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>a.length===1&&a instanceof Uint32Array?(a[0]=seed,a):rand(a);},c.seed);
  await p.goto(base+'/'+lang+(dim==='3d'?'workshop/uwu-'+c.workshop+'-3d/index.html':'sims/uwu/'+c.phase+'/index.html')+'?audit=1');
  await p.waitForFunction(dim=>dim==='3d'?!!window.__UWU_3D__:!!window.__UWU_RT__,{polling:100},dim);
  const read=()=>p.evaluate(dim=>dim==='3d'?window.__UWU_3D__.snapshot():window.__UWU_RT__.snapshot(),dim);
  await p.select('#chapter',c.chapter);await p.select('#role',c.role);
  const selector=dim==='3d'?'#mode':'#mentor2d-mode';
  if(dim==='3d'){await p.$eval('#seed',(el,seed)=>{el.value=String(seed);el.dispatchEvent(new Event('change'))},c.seed);assert.equal((await read()).view.webgl,true);}
  await p.select(selector,'challenge');
  await p.click('#start');
  let s=await read(),hud=await p.$eval('#cue',e=>e.textContent),expected=lang?c.en:c.tc;
  assert.equal(s.seed,c.seed);assert.equal(s.status,'running');assert.equal(hud,expected,JSON.stringify({phase:c.phase,chapter:c.chapter,lang,dim,s}));assert.equal(s.cue,expected);
  assert.ok(await p.$eval('#stageIntro',e=>e.hidden));
  const card=dim==='3d'?'#lessonCard':'#mentor2d-card';assert.ok(await p.$eval(card,e=>e.hidden));
  if(dim==='3d'){assert.equal(s.lesson,null);assert.equal(s.view.marker,null);}
  // Change mode only after a new page load; no simulation state is injected.
  await p.goto(base+'/'+lang+(dim==='3d'?'workshop/uwu-'+c.workshop+'-3d/index.html':'sims/uwu/'+c.phase+'/index.html')+'?audit=1');
  await p.waitForFunction(dim=>dim==='3d'?!!window.__UWU_3D__:!!window.__UWU_RT__,{polling:100},dim);
  await p.select('#chapter',c.chapter);await p.select('#role',c.role);if(dim==='3d')await p.$eval('#seed',(el,seed)=>{el.value=String(seed);el.dispatchEvent(new Event('change'))},c.seed);
  await p.select(selector,'teach');await p.click('#start');await p.waitForFunction(card=>!document.querySelector(card).hidden,{polling:100},card);
  s=await read();let teachText=await p.$eval('#cue',e=>e.textContent);
  assert.equal(s.cue,expected);assert.equal(teachText,s.teachingCue);
  assert.ok(!(await p.$eval('#stageIntro',e=>e.hidden)));
  if(c.tcTeach){assert.match(teachText,lang?c.enTeach:c.tcTeach,teachText);assert.notEqual(teachText,hud);}
  if(dim==='3d'){assert.ok(s.paused&&s.lesson);}
  else assert.equal(await p.evaluate(()=>window.__UWU_RT__.teaching().paused),true);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({phase:c.phase,chapter:c.chapter,role:c.role,seed:c.seed,lang:lang||'TC',dim,challenge:hud,teach:teachText,observedUnits:s.units.length,teachingPaused:true,scope:'actual start/mode/initial HUD; not full clear'}));
  await p.close()
 }
}finally{await b.close();}

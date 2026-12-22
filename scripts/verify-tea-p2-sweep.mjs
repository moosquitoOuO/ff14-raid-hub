import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const b=await puppeteer.launch({executablePath:process.env.CHROME_PATH??'/tmp/m678/chrome/chromium',args:['--no-sandbox']});
const page=await b.newPage();
await page.goto((process.env.PREVIEW_URL??'http://127.0.0.1:4240/ff14-raid-hub')+'/#/raid/tea/p2/sim');
const f=await(await page.waitForSelector('iframe.sim-frame')).contentFrame();
await f.waitForFunction(()=>window.__TEA_SIM__);
const roles=['MT','ST','H1','H2','D1','D2','D3','D4'];
const limit=Number(process.env.SEED_LIMIT??64);
const failures=[];
for(const mode of ['dps_to_tn','vaccine_to_poison']){
for(const seed of process.env.SEED_LIST?process.env.SEED_LIST.split(",").map(Number):Array.from({length:limit-Number(process.env.SEED_START??1)+1},(_,i)=>i+Number(process.env.SEED_START??1)))for(const role of process.env.ALL_ROLES==="1"?roles:[roles[(seed-1)%8]]){
 const res=await f.evaluate(({role,seed,mode})=>{
 const sim=window.__TEA_SIM__;sim.testHooks.resetDemoForTest(seed,role,mode);sim.testHooks.stepForTest(210);
 return {ok:document.querySelector('#modalTitle').textContent.includes('通關成功'),stage:sim.getState().stageIdx,logs:sim.testHooks.getLogs().slice(0,3),positions:Object.fromEntries(Object.entries(sim.getState().players).map(([r,p])=>[r,[p.x,p.y,p.poison,p.vaccine]]))};},{role,seed,mode});
 if(!res.ok){failures.push({mode,seed,role,...res});console.log(JSON.stringify(failures.at(-1)));}else if(seed%8===0)console.log('PASS',mode,seed,role);
}
}
await b.close();
assert.equal(failures.length,0,JSON.stringify(failures));
console.log("PASS P2 seeded continuous demo sweep");

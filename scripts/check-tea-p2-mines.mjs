import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",args:["--no-sandbox","--allow-file-access-from-files"]});
const roles=["MT","ST","H1","H2","D1","D2","D3","D4"];
try {
  const page=await browser.newPage();
  const errors=[];page.on("pageerror",e=>errors.push(String(e)));
  await page.goto(new URL("../src/content/raids/tea/p2-sep/simulator/index.html",import.meta.url).href);
  await page.waitForFunction(()=>window.__TEA_SIM__);
  const results=await page.evaluate(()=>{
    const sim=window.__TEA_SIM__, hooks=sim.testHooks;
    function setup(stage,role,seed=1,manual=false){
      hooks.resetDemoForTest(seed,role,"dps_to_tn"); hooks.jumpToStage(stage);
      if(manual)document.querySelector("#demoBtn").click();
    }
    function error(){return hooks.getLogs().find(l=>l.kind==="err")?.text}
    setup(4,"D3");hooks.stepForTest(5.1);
    const first=sim.getState();
    document.querySelector("#demoBtn").click();
    hooks.setPos("D3",.39,.64);hooks.stepForTest(2);
    const second=sim.getState();
    setup(4,"D3");hooks.stepForTest(5.1);document.querySelector("#demoBtn").click();
    hooks.setPos("D3",.2,-.24);hooks.stepForTest(2);const earlyNorth=error();
    setup(4,"D2",1,true);hooks.setPos("D2",.88,.34);hooks.stepForTest(5.1);const otherFarthest=error();
    setup(5,"D2",1,true);let mine=sim.getState().mines[0];hooks.setPos("D2",mine.x,mine.y);hooks.stepForTest(.1);const nonST=error();
    setup(5,"ST",1,true);mine=sim.getState().mines[0];hooks.setPos("ST",mine.x,mine.y);hooks.stepForTest(.1);const noMitigation=error();
    setup(5,"ST",1,true);mine=sim.getState().mines[0];document.querySelector("#actionMitBtn").click();hooks.setPos("ST",mine.x,mine.y);hooks.setPos("H1",mine.x,mine.y-.18);hooks.stepForTest(.1);const collateral=error();
    return {first:{mineCount:first.mines.length,orange:first.orangeZones},second:{mines:second.mines},earlyNorth,otherFarthest,nonST,noMitigation,collateral};
  });
  assert.equal(results.first.mineCount,0);
  assert.deepEqual(results.first.orange.map(p=>p.role).sort(),["D3","D4"]);
  assert.equal(results.second.mines.length,2);
  const custom=results.second.mines.find(m=>m.role==="D3");
  assert.equal(custom.x,.39);assert.equal(custom.y,.64);
  assert.match(results.earlyNorth,/地雷.*(引導|最遠)/);
  assert.match(results.otherFarthest,/飛彈.*最遠/);
  assert.match(results.nonST,/D2.*誤踩地雷/);
  assert.match(results.noMitigation,/ST 未開減傷/);
  assert.match(results.collateral,/H1.*波及/);
  for(let seed=1;seed<=16;seed++)for(const role of roles){
    const outcome=await page.evaluate(({role,seed})=>{
      const sim=window.__TEA_SIM__;sim.testHooks.resetDemoForTest(seed,role,"dps_to_tn");
      sim.testHooks.jumpToStage(4);sim.testHooks.stepForTest(24);
      return {stage:sim.getState().stageIdx,logs:sim.testHooks.getLogs().slice(0,3)};
    },{role,seed});
    assert.equal(outcome.stage,6,JSON.stringify({seed,role,...outcome}));
  }
  assert.deepEqual(errors,[]);
  console.log("PASS two independent bait snapshots, actual placement, five negative cases, 128 role/seed stage runs");
} finally {await browser.close();}
